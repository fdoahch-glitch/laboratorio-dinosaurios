"""Integration test for the local geometry service."""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path
import trimesh

ROOT = Path(__file__).resolve().parents[1]
PORT = 8772
URL = f"http://127.0.0.1:{PORT}"


def request(path, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(URL + path, data=data, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=90) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as exc:
        raise AssertionError(f"{path} returned HTTP {exc.code}: {exc.read().decode(errors='replace')}")


def main():
    env = dict(os.environ, DINOLAB_TECH_PORT=str(PORT))
    proc = subprocess.Popen([sys.executable, str(ROOT / "tools" / "technology_service.py")],
                            cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                health = request("/health")
                break
            except Exception:
                time.sleep(.2)
        else:
            raise AssertionError("DinoLabTech no inició")
        assert health["ok"] is True
        assert health["engines"]["trimesh"]["available"] is True, health
        assert health["engines"]["xatlas"]["available"] is True, health
        mesh = trimesh.creation.icosphere(subdivisions=2)
        glb = mesh.export(file_type="glb")
        payload = {"glbBase64": base64.b64encode(glb).decode()}
        analysis = request("/api/trimesh/analyze", payload)
        assert analysis["engine"] == "trimesh" and analysis["vertices"] > 0 and analysis["faces"] > 0, analysis
        unwrapped = request("/api/xatlas/unwrap", payload)
        assert unwrapped["engine"] == "xatlas" and unwrapped["meshesUnwrapped"] == 1, unwrapped
        decoded = base64.b64decode(unwrapped["glbBase64"])
        restored = trimesh.load(file_obj=__import__("io").BytesIO(decoded), file_type="glb", force="mesh")
        assert len(restored.faces) > 0 and restored.visual.uv is not None
        print("DinoLabTech: OK · Trimesh analysis · xatlas UV unwrap")
        print("Optional engines:", {k: v["available"] for k, v in health["engines"].items()})
    finally:
        proc.terminate()
        proc.wait(timeout=10)


if __name__ == "__main__":
    main()
