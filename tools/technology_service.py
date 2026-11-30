"""Servicio local para motores geométricos del Laboratorio de Dinosaurios.
Ejecutar: python tools/technology_service.py
Solo escucha en loopback; no expone el modelo ni archivos a Internet.
"""
from __future__ import annotations
import base64, io, json, os, shutil, subprocess, tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOST = "127.0.0.1"
PORT = int(os.environ.get("DINOLAB_TECH_PORT", "8765"))
ROOT = Path(__file__).resolve().parents[1]
MAX_BODY = 300 * 1024 * 1024


def _decode(payload):
    raw = payload.get("glbBase64")
    if not isinstance(raw, str) or not raw:
        raise ValueError("Falta glbBase64")
    return base64.b64decode(raw, validate=True)


def _encode(data):
    return base64.b64encode(data).decode("ascii")


def _trimesh_analyze(data):
    import trimesh
    loaded = trimesh.load(io.BytesIO(data), file_type="glb", force="scene", process=False)
    scene = loaded if isinstance(loaded, trimesh.Scene) else trimesh.Scene(loaded)
    geometries = []
    vertices = faces = 0
    for name, mesh in scene.geometry.items():
        if not isinstance(mesh, trimesh.Trimesh):
            continue
        v, f = len(mesh.vertices), len(mesh.faces)
        vertices += v
        faces += f
        geometries.append({
            "name": str(name), "vertices": v, "faces": f,
            "bounds": mesh.bounds.tolist() if mesh.bounds is not None else None,
            "area": float(mesh.area), "isWatertight": bool(mesh.is_watertight),
            "components": int(mesh.body_count),
        })
    return {"engine": "trimesh", "geometryCount": len(geometries),
            "vertices": vertices, "faces": faces, "geometries": geometries}


def _xatlas_unwrap(data, options):
    import trimesh
    import xatlas
    scene = trimesh.load(io.BytesIO(data), file_type="glb", force="scene", process=False)
    if not isinstance(scene, trimesh.Scene):
        scene = trimesh.Scene(scene)
    changed = 0
    for name, source in list(scene.geometry.items()):
        if not isinstance(source, trimesh.Trimesh) or len(source.faces) == 0:
            continue
        vmapping, indices, uvs = xatlas.parametrize(source.vertices, source.faces)
        material = getattr(getattr(source, "visual", None), "material", None)
        visual = trimesh.visual.TextureVisuals(uv=uvs, material=material.copy() if material else None)
        mapped = trimesh.Trimesh(vertices=source.vertices[vmapping], faces=indices,
                                  visual=visual, process=False)
        scene.geometry[name] = mapped
        changed += 1
    if changed == 0:
        raise RuntimeError("No se encontraron mallas trianguladas para generar UV")
    output = scene.export(file_type="glb")
    if isinstance(output, str):
        output = output.encode("utf-8")
    return {"engine": "xatlas", "meshesUnwrapped": changed, "glbBase64": _encode(output)}


def _run_remesher(engine, data, options):
    import trimesh
    executable_env = "DINOLAB_QUADRIFLOW" if engine == "quadriFlow" else "DINOLAB_INSTANTMESHES"
    executable = os.environ.get(executable_env) or shutil.which("QuadriFlow" if engine == "quadriFlow" else "InstantMeshes2026CLI") or shutil.which("InstantMeshes")
    if not executable:
        raise RuntimeError(f"No se encontró el ejecutable. Configura {executable_env} con la ruta local.")
    faces = max(100, int(options.get("targetFaces", 12000)))
    with tempfile.TemporaryDirectory(prefix="dinolab-remesh-") as tmp:
        inp, out = Path(tmp) / "input.obj", Path(tmp) / "output.obj"
        loaded = trimesh.load(io.BytesIO(data), file_type="glb", force="scene", process=False)
        mesh = loaded.dump(concatenate=True) if isinstance(loaded, trimesh.Scene) else loaded
        mesh.export(inp)
        args_template = os.environ.get(executable_env + "_ARGS")
        if args_template:
            template = json.loads(args_template)
            args = [str(x).format(input=str(inp), output=str(out), faces=faces) for x in template]
        elif engine == "quadriFlow":
            args = ["-i", str(inp), "-o", str(out), "-f", str(faces)]
        elif "instantmeshes2026cli" in Path(executable).name.lower():
            args = ["-f", str(faces), "-i", "-o", str(out), str(inp)]
        else:
            args = [str(inp), "-o", str(out), "-f", str(faces)]
        result = subprocess.run([executable, *args], capture_output=True, text=True,
                                timeout=int(options.get("timeout", 600)), check=False)
        if result.returncode != 0 or not out.exists():
            raise RuntimeError((result.stderr or result.stdout or "El remallador no generó salida")[-3000:])
        remeshed = trimesh.load(out, file_type="obj", force="mesh", process=False)
        exported = remeshed.export(file_type="glb")
        if isinstance(exported, str):
            exported = exported.encode("utf-8")
        return {"engine": engine, "targetFaces": faces,
                "actualFaces": int(len(remeshed.faces)), "glbBase64": _encode(exported),
                "stdout": result.stdout[-1000:]}



def _run_rigify(data, payload, options):
    blender = os.environ.get("DINOLAB_BLENDER") or shutil.which("blender")
    script = ROOT / "tools" / "rigify_dinosaur.py"
    if not blender:
        raise RuntimeError("Blender no está instalado. Configura DINOLAB_BLENDER con blender.exe.")
    if not script.is_file():
        raise RuntimeError("No se encontró el generador Rigify de dinosaurios.")
    landmarks = payload.get("landmarks") or []
    if len(landmarks) < 4:
        raise RuntimeError("Rigify requiere landmarks anatómicos del clon.")
    with tempfile.TemporaryDirectory(prefix="dinolab-rigify-") as tmp:
        inp, out = Path(tmp) / "input.glb", Path(tmp) / "rigified.glb"
        inp.write_bytes(data)
        command = [blender, "--background", "--python", str(script), "--",
                   "--input", str(inp), "--output", str(out),
                   "--landmarks", json.dumps(landmarks, separators=(",", ":"))]
        result = subprocess.run(command, capture_output=True, text=True,
                                timeout=int(options.get("timeout", 900)), check=False)
        if result.returncode != 0 or not out.exists():
            raise RuntimeError((result.stderr or result.stdout or "Rigify no generó el GLB")[-5000:])
        output = out.read_bytes()
        return {"engine": "rigify", "glbBase64": _encode(output),
                "stdout": result.stdout[-2000:]}

def _engine_status():
    status = {
        "trimesh": {"available": False},
        "xatlas": {"available": False},
        "quadriFlow": {"available": bool(os.environ.get("DINOLAB_QUADRIFLOW") or shutil.which("QuadriFlow"))},
        "instantMeshes": {"available": bool(os.environ.get("DINOLAB_INSTANTMESHES") or shutil.which("InstantMeshes2026CLI") or shutil.which("InstantMeshes"))},
        "rigify": {"available": bool(os.environ.get("DINOLAB_BLENDER") or shutil.which("blender")), "detail": "Metarig anatómico generado desde landmarks; requiere Blender con addon Rigify."},
    }
    try:
        import trimesh
        status["trimesh"] = {"available": True, "version": getattr(trimesh, "__version__", "unknown")}
    except Exception as exc:
        status["trimesh"]["detail"] = str(exc)
    try:
        import xatlas
        status["xatlas"] = {"available": True, "version": getattr(xatlas, "__version__", "installed")}
    except Exception as exc:
        status["xatlas"]["detail"] = str(exc)
    return status


class Handler(BaseHTTPRequestHandler):
    server_version = "DinoLabTech/1.0"

    def _send(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        origin = self.headers.get("Origin", "")
        if origin.startswith("http://127.0.0.1:") or origin.startswith("http://localhost:"):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self._send(204, {})

    def do_GET(self):
        if self.path == "/health":
            self._send(200, {"ok": True, "service": "DinoLabTech", "engines": _engine_status()})
        else:
            self._send(404, {"error": "Not found"})

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY:
                return self._send(413, {"error": "Tamaño de solicitud inválido"})
            payload = json.loads(self.rfile.read(length))
            parts = self.path.strip("/").split("/")
            if len(parts) != 3 or parts[0] != "api":
                return self._send(404, {"error": "Endpoint desconocido"})
            engine, operation = parts[1], parts[2]
            data = _decode(payload) if "glbBase64" in payload else b""
            options = payload.get("options") or {}
            if engine == "trimesh" and operation == "analyze":
                result = _trimesh_analyze(data)
            elif engine == "xatlas" and operation == "unwrap":
                result = _xatlas_unwrap(data, options)
            elif engine in ("quadriFlow", "instantMeshes") and operation == "remesh":
                result = _run_remesher(engine, data, options)
            elif engine == "rigify" and operation == "rig":
                result = _run_rigify(data, payload, options)
            else:
                return self._send(404, {"error": f"Operación no soportada: {engine}/{operation}"})
            self._send(200, result)
        except Exception as exc:
            self._send(500, {"error": str(exc)})

    def log_message(self, fmt, *args):
        print("[DinoLabTech]", fmt % args)


if __name__ == "__main__":
    print(f"DinoLabTech escuchando solo en http://{HOST}:{PORT}")
    print("Motores:", json.dumps(_engine_status(), ensure_ascii=False))
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
