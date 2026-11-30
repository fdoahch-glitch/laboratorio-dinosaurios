# Núcleo tecnológico del clonador

El núcleo mantiene el GLB fuente intacto y aplica las operaciones destructivas solo sobre la copia de trabajo. La interfaz visual se construirá después sobre esta API.

## Las 12 tecnologías

1. **ONNX Runtime Web** — sesiones ONNX locales con WASM/CPU; no exige CUDA ni GPU NVIDIA.
2. **MobileSAM** — descarga encoder/decoder ONNX, verifica ambos SHA-256 y segmenta imágenes de referencia mediante puntos positivos/negativos.
3. **three-mesh-bvh** — BVH por malla y raycast acelerado para selección anatómica sobre la superficie.
4. **Trimesh** — análisis local de GLB: geometría, dimensiones, caras, área y estanqueidad.
5. **QuadriFlow** — remallado local por CLI; compilación Windows opcional mediante `tools/build_quadriflow.ps1`.
6. **Instant Meshes** — remallado local; el instalador obtiene el CLI Windows 2026 y verifica su SHA-256 antes de extraer.
7. **Rigify** — metarig generado desde landmarks anatómicos del dinosaurio, no desde un metarig humano genérico; requiere Blender con Rigify.
8. **Heat diffusion** — difusión sobre el grafo de vértices para calcular pesos de skinning; ya se usa al generar rigs para mallas estáticas.
9. **xatlas** — generación de UV por motor local.
10. **glTF Transform** — lectura/escritura WebIO y optimización de la copia GLB.
11. **FABRIK IK** — solucionador local de cinemática inversa para cadenas de huesos.
12. **DINOv2 Small** — Transformers.js con modelo ONNX cuantizado q4; extrae descriptores de mapas base-color durante la generación si se carga el modelo.

**Soporte adicional:** Meshoptimizer comprime la copia GLB al exportar; no se cuenta como una de las doce tecnologías solicitadas.

## API principal

```js
const cloner = DINO_CLONER.clone;
const core = cloner.technologyCore;

// Modelos IA
await cloner.loadMobileSAM();
await cloner.loadDinoV2({ dtype: "q4", device: "wasm" });
const mask = await cloner.segmentReferenceImage(image, {
  points: [{ x: 160, y: 120 }],
  negativePoints: []
});

// Motores locales
await cloner.checkLocalEngines();
const analysis = await cloner.runLocalEngineOnClone("trimesh");
const retopo = await cloner.runLocalEngineOnClone("quadriFlow", { targetFaces: 12000 });
const instant = await cloner.runLocalEngineOnClone("instantMeshes", { targetFaces: 12000 });
const uv = await cloner.runLocalEngineOnClone("xatlas");
const rig = await cloner.runLocalEngineOnClone("rigify");

// Ejecución secuencial, individual o combinada
const result = await cloner.runTechnologyPlan([
  { technology: "fabrikIK", args: { points, target } },
  { technology: "voxelHeatDiffusion", args: { geometry, seeds } }
]);

// Pipeline secuencial que aplica motores geométricos sobre la copia editable
const applied = await cloner.runCloneTechnologyPlan([
  { technology: "trimesh" },
  { technology: "xatlas" },
  { technology: "instantMeshes", options: { targetFaces: 12000 } }
]);
```

## Servicio local Windows

1. Ejecutar `tools/install_technology_service.ps1` desde PowerShell.
2. Iniciar `tools/start_technology_service.bat`.
3. Si se desea QuadriFlow, abrir Developer PowerShell for Visual Studio 2022 y ejecutar `tools/build_quadriflow.ps1`.
4. Instalar Blender con Rigify para habilitar esa operación.

El servicio escucha exclusivamente en `127.0.0.1:8765`. Trimesh y xatlas se instalan en el entorno Python local. QuadriFlow, Instant Meshes y Rigify requieren sus respectivos motores locales; el núcleo informa si faltan en vez de simular que están disponibles.

## Estado de verificación

CI comprueba sintaxis, el laboratorio original, el servicio Trimesh/xatlas, inferencia de los dos modelos ONNX y regresión del clonador/importación/exportación. La disponibilidad de los binarios QuadriFlow y Blender/Rigify se comprueba en el equipo local; no se declara validada en CI si esos motores no están instalados.
