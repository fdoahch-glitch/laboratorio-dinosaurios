# Hoja de ruta — Laboratorio de Dinosaurios

> Documento vivo del proyecto. Actualizar esta hoja en cada hito: marcar [x] solo cuando el cambio esté integrado y probado; añadir nuevas tareas sin borrar historial ni capacidades existentes.
>
> Rama de trabajo: `feature/faithful-glb-lab`
> Rama estable protegida por flujo de trabajo: `main`
> Última auditoría: 2026-11-30

## Objetivo rector e invariantes

- [ ] **Fidelidad GLB prioritaria:** todo GLB válido importado debe conservarse como referencia fuente y poder visualizarse/reexportarse sin pérdida evitable de geometría, silueta, escala, materiales PBR, texturas, UV, jerarquía, skinning y animaciones.
- [ ] Los controles de edición deben actuar sobre el modelo importado sin reemplazarlo silenciosamente por una aproximación procedural.
- [ ] Separar claramente dos modos: (A) réplica fiel basada en el GLB original y (B) reconstrucción procedural editable derivada del análisis del GLB.
- [ ] Toda operación destructiva será reversible, con duplicado/undo y exportación de respaldo.
- [ ] No eliminar ni simplificar funcionalidades, archivos, modelos, animaciones o recursos existentes sin autorización explícita.
- [ ] Cada mejora debe incluir pruebas de regresión, comparación visual y verificación de exportación.
- [ ] Registrar licencias, procedencia, versión y requisitos de cada dependencia/modelo de IA.

## Estado base auditado

- [x] Repositorio localizado: `fdoahch-glitch/laboratorio-dinosaurios`.
- [x] Rama principal existente: `main`; se creó la rama de trabajo `feature/faithful-glb-lab`.
- [x] Inventariados `index.html`, `js/engine.js`, `js/lab.js`, `README.md` y `pruebas/lab.py`.
- [x] Motor actual usa Three.js r170 y dispone de generación procedural, rig básico, clips propios y exportación GLB.
- [x] Interfaz actual ofrece controles iniciales de proporciones, rasgos, colores, textura y animación.
- [x] Identificada limitación: la referencia GLB se carga como fantasma rosa/alambre; el ajuste actual compara principalmente alto/largo y no reconstruye la malla, materiales o textura del GLB.
- [x] Identificada limitación: el panel actual no importa cualquier GLB desde archivo; las rutas de referencia están codificadas en `REF`.
- [x] Identificada limitación: el exportador actual construye/exporta el dinosaurio procedural y sustituye materiales durante la exportación; no es todavía un flujo de ida y vuelta fiel del GLB importado.
- [ ] Ejecutar y registrar la prueba Playwright de extremo a extremo en un entorno reproducible.

## Auditoría de los GLB disponibles en la sesión (2026-11-30)

Estos archivos se inspeccionaron localmente en la sesión, pero **todavía no están incorporados como binarios en el repositorio**.

| Archivo | Tamaño | Nodos | Joints | Animaciones | Imágenes/texturas | Morph targets |
|---|---:|---:|---:|---:|---:|---:|
| Gonkoken final.glb | 2.74 MiB | 80 | 78 | Idle, Walk, Run, Neck_Look | 3 mapas: normal, basecolor, RM | 0 |
| atacama titán final.glb | 2.51 MiB | 80 | 78 | Idle, Walk, Run, Neck_Look | 3 mapas: normal, basecolor, RM | 0 |
| stegourus final.glb | 2.13 MiB | 32 | 30 | Idle, Walk, Run, Neck_Look | 3 mapas: normal, basecolor, RM | 0 |

Observaciones técnicas:
- Los tres GLB tienen una malla principal skinned y esqueleto/animaciones; no son modelos estáticos.
- No se encontraron morph targets. En Gonkoken y Atacama aparece `Head` y `FacialBone`, pero no un hueso de mandíbula explícito en los nombres inspeccionados; Stegouros tiene `tripo::Head_0`.
- Por tanto, no se debe prometer apertura de boca nativa. Hay que diseñar una etapa de análisis/separación mandibular y añadir controles/rig facial de forma no destructiva, preservando el original.
- Falta confirmar el cuarto GLB mencionado inicialmente; continuar con los tres disponibles y dejar el cuarto como entrada futura.

## Fase 1 — Importación y preservación GLB

- [ ] Crear un gestor universal de archivos: GLB/GLTF, validación, vista previa, cancelación y mensajes de error útiles.
- [ ] Mantener el GLB original inmutable como fuente; guardar hash SHA-256 y metadatos de importación.
- [ ] Analizar escenas, nodos, mallas, primitivas, atributos, UV, materiales, texturas, skins, joints, pesos, clips, eventos y morph targets.
- [ ] Crear una ficha técnica por modelo y un mapa de dependencias entre mallas, materiales, huesos y animaciones.
- [ ] Añadir comparación original/edición con overlay, silueta, bounding box y métricas de desviación.
- [ ] Implementar reexportación fiel sin tocar el modelo (round-trip), con pruebas de igualdad estructural y visual.
- [ ] Integrar los GLB de referencia disponibles en `assets/referencias/` cuando los binarios puedan escribirse en el repositorio; no reemplazar los assets existentes.

## Fase 2 — Réplica fiel y motor de reconstrucción

- [ ] Definir perfil de réplica fiel: conservar malla original, transformaciones, escala, UV, materiales PBR, texturas, skeleton, skin weights y clips.
- [ ] Desarrollar descriptor geométrico: dimensiones reales, proporciones, silueta por vistas, centro de masa, regiones anatómicas y densidad de malla.
- [ ] Segmentar regiones: cráneo, mandíbula, cuello, torso, pelvis, extremidades, cola, ojos, garras, placas/armadura y detalles.
- [ ] Generar controles paramétricos ligados a regiones y pesos, con límites para evitar deformaciones inválidas.
- [ ] Crear modo procedural derivado que use el GLB como fuente de forma, paleta y texturas; no usar solo presets genéricos por especie.
- [ ] Definir métrica de fidelidad: error de silueta por vistas, distancia de superficie, proporciones, diferencias de color/textura y preservación de animación.
- [ ] Mantener siempre acceso al original y permitir volver a él con un clic.

## Fase 3 — Rig, boca y animación

- [ ] Detectar huesos existentes y normalizar nombres mediante perfiles por rig, sin renombrar destructivamente.
- [ ] Mapear clips originales Idle/Walk/Run/Neck_Look y conservarlos al importar/exportar.
- [ ] Detectar cabeza, facial bones, mandíbula, lengua y articulaciones mediante nombres, jerarquía, pesos y análisis geométrico.
- [ ] Cuando no exista mandíbula ni morph target, ofrecer separación asistida de mandíbula y creación de hueso/weights adicionales como capa reversible.
- [ ] Añadir controles de apertura/cierre, mordida, rugido, parpadeo y mirada cuando la topología lo permita.
- [ ] Evitar afirmar que cualquier boca puede animarse automáticamente sin segmentación: requerirá revisión visual cuando la malla no tenga separación anatómica.
- [ ] Validar animaciones en Three.js y Babylon.js, incluyendo exportación GLB.

## Fase 4 — Editor anatómico y de apariencia

- [ ] Editores de tamaño global y por región; cabeza, cráneo, hocico, cuello, torso, cola, patas y proporciones.
- [ ] Editores de ojos, pupilas, párpados, dientes, garras, dedos, placas, osteodermos y cuernos.
- [ ] Pincel de pintura 3D sobre UV/superficie, capas, máscara por región, paleta muestreada desde GLB y restauración.
- [ ] Edición de base color, normal, roughness, metallic y AO, manteniendo mapas originales.
- [ ] Proyección de imágenes de referencia sobre el modelo y herramientas de alineación por vistas.
- [ ] Pinceles de escultura y deformación local con historial, simetría y protección de zonas.

## Fase 5 — IA gratuita / local / externa integrada

- [ ] Diseñar adaptadores desacoplados para herramientas IA; nunca hacer que la aplicación dependa de un único proveedor.
- [ ] Evaluar TripoSR (MIT) como opción de reconstrucción auxiliar de imagen a 3D; no usarlo para prometer clonación fiel de un GLB.
- [ ] Evaluar TRELLIS.2 (MIT en su repositorio; revisar licencias de dependencias y pesos asociados) como generación complementaria multi-vista/3D; requiere GPU NVIDIA de gama alta según requisitos publicados.
- [ ] Evaluar Blender + Rigify (libre/open source) para rigging y correcciones avanzadas mediante proceso opcional local.
- [ ] Evaluar three-mesh-bvh para raycast acelerado, selección de triángulos, pintura y herramientas de superficie.
- [ ] Evaluar glTF Transform y meshoptimizer/gltfpack para optimización opcional; jamás sobrescribir el GLB fuente y verificar que se preserven skins/animaciones/texturas.
- [ ] Incorporar registro de licencia, versión, pesos, hashes, hardware mínimo y consentimiento antes de descargas pesadas.
- [ ] Ofrecer modo sin IA que permita importar, editar y exportar con herramientas deterministas.

## Fase 6 — Especies chilenas y presets anatómicos

- [ ] Gonkoken: pico de pato, cráneo y proporciones hadrosauroideas; validar contra referencia.
- [ ] Atacama Titán: escala y proporciones de saurópodo/titanosaurio; cuello, tronco y cola.
- [ ] Stegouros: armadura y cola característica; evitar cuernos craneales incorrectos.
- [ ] Chilesaurus: anatomía propia, no preset genérico de terópodo.
- [ ] Arackar: proporciones propias de titanosaurio y diferenciación respecto de Atacama Titán.
- [ ] Permitir especies nuevas sin limitar el laboratorio a estas cinco.

## Fase 7 — Calidad, rendimiento y compatibilidad

- [ ] Pruebas automáticas para importación, edición, undo/redo, animación y round-trip.
- [ ] Comparación visual con capturas normalizadas desde frente, lado, atrás y tres cuartos.
- [ ] Validación de GLB exportado con Khronos glTF Validator.
- [ ] Pruebas en navegadores de escritorio y Android; perfiles de calidad según GPU/VRAM.
- [ ] Optimización opcional con KTX2/Basis, Meshopt/Draco y LOD sin alterar el original.
- [ ] Compatibilidad de exportación con Babylon.js/Atrapacuentos Studio.

## Fase 8 — Documentación y entregas

- [ ] Actualizar README, guía de importación, controles, formatos y licencias.
- [ ] Mantener bitácora de cambios y decisiones técnicas.
- [ ] En cada entrega: resumen, archivos modificados, pruebas ejecutadas, resultados y limitaciones reales.
- [ ] Marcar tareas [x] únicamente tras integración y pruebas satisfactorias.

## Investigación inicial — enlaces oficiales

- TripoSR (MIT): https://github.com/VAST-AI-Research/TripoSR
- TRELLIS.2 (MIT; revisar dependencias): https://github.com/microsoft/TRELLIS.2
- three-mesh-bvh (BVH, selección/pintura): https://github.com/gkjohnson/three-mesh-bvh
- glTF Transform (optimización glTF): https://github.com/donmccurdy/glTF-Transform
- meshoptimizer / gltfpack: https://github.com/zeux/meshoptimizer
- Blender / Rigify: https://www.blender.org/ y https://docs.blender.org/manual/en/latest/addons/rigging/rigify/

---
Historial:
- 2026-11-30: auditoría inicial del repositorio y de tres GLB adjuntos; creación de rama de trabajo y esta hoja de ruta. No se declara completada todavía ninguna integración de modelos binarios ni corrección funcional.

## Especificación funcional ampliada — Identificador y clonador procedural universal

Requisito del usuario (2026-11-30): importar un dinosaurio en GLB, pulsar **GENERAR PROCEDURAL** y obtener un clon derivado editable, con análisis de anatomía, rig automático, animaciones, editor de puntos/huesos y clonación de materiales/texturas. Debe funcionar integrado en el laboratorio. El flujo básico no dependerá de la GPU del usuario ni de servicios externos.

### Flujo de usuario obligatorio

1. Importar GLB/GLTF y mostrar el original sin conversión destructiva.
2. Ejecutar **GENERAR PROCEDURAL**.
3. Crear informe de reconocimiento: morfología probable, orientación, escala, mallas, materiales, UV, texturas, huesos, pesos, clips, morphs y confianza por región.
4. Analizar silueta y geometría en múltiples vistas y construir un descriptor de forma.
5. Segmentar regiones anatómicas y mostrar las detecciones para corregirlas manualmente.
6. Generar o reparar el rig según la anatomía identificada.
7. Generar animaciones compatibles y preservar/retargetear clips existentes.
8. Abrir el editor: marcadores de articulaciones, huesos, pesos, mandíbula, boca, ojos y puntos de control.
9. Clonar/aprovechar materiales y mapas originales; habilitar pintura y edición por capas.
10. Comparar original y resultado, validar deformaciones y exportar GLB.

### Módulos que deben programarse

- **Identificador anatómico:** clasificación morfológica (bípedo, cuadrúpedo, saurópodo, ornitópodo, tireóforo y variantes), orientación, centro, ejes, proporciones, bounding boxes y landmarks.
- **Analizador de malla/silueta:** vistas ortográficas frontal/lateral/superior/trasera; silueta binaria, contorno, secciones y distancias de superficie. Mantener topología original en modo fiel.
- **Segmentador asistido:** cráneo, hocico, mandíbula superior/inferior, cuello, tronco, pelvis, cola, extremidades, dedos, garras, ojos, dientes, placas, cuernos y osteodermos. Cada región tendrá confianza y corrección manual.
- **Generador de rig por plantillas anatómicas:** esqueletos adaptativos para bípedos, cuadrúpedos, saurópodos, ornitópodos y tireóforos; articulaciones editables; simetría; jerarquía; límites de rotación; controles IK/FK.
- **Editor de puntos de rig:** colocar, mover, añadir, duplicar, espejar, reparentar y eliminar huesos; ajuste en vistas frontal/lateral/3D; validar jerarquía y pesos.
- **Rig facial/mandíbula:** detectar cabeza y hocico; permitir corte guiado de mandíbula; crear hueso Jaw y pesos; controles abrir/cerrar/morder; morph targets cuando la topología lo permita. Reversible y sin alterar la fuente.
- **Transferencia de pesos:** reutilizar pesos existentes; si no existen, inferencia geométrica con distancias/volúmenes, suavizado, heatmap y pintura manual.
- **Clonador de texturas/materiales:** conservar Base Color, Normal, Roughness, Metallic, AO, UV y sampler; extraer paleta automáticamente; bake/proyección solo cuando sea necesario; capas, máscaras, pinceles y muestreador de color.
- **Animador procedural:** Idle, Walk, Run, Turn, Look, Bite y Jaw Open/Close según morfología; retargetear clips compatibles. No aplicar un ciclo humano genérico.
- **Comparador de fidelidad:** overlay y diferencias de silueta, medidas, superficie, color, textura y pose.
- **Exportador:** GLB con malla, materiales PBR, UV, skeleton, inverse bind matrices, JOINTS/WEIGHTS, clips y morph targets; validar y reimportar en el visor.

### Arquitectura: dos capas y dos resultados

- **Capa A — Original inmutable:** conservar GLB con hash, metadatos y respaldo. Debe poder reexportarse sin cambios.
- **Capa B — Clon de trabajo:** copia editable derivada, con rig y herramientas añadidas. Toda modificación tendrá historial/undo y podrá descartarse.
- **Resultado fiel:** reutilizar geometría y materiales originales y añadir rig/controles sin reconstruir innecesariamente la malla.
- **Resultado procedural:** cuando se requiera nueva topología/geometría, derivarla de la fuente y comparar desviaciones. Nunca etiquetar una aproximación como clon perfecto.

### Diseño para hardware modesto

- El flujo determinista (inspección, silueta, landmarks, rig por plantillas, pesos geométricos, texturas y exportación) debe correr localmente en navegador/CPU/WebGL2, con procesamiento por lotes y cancelación.
- IA externa o modelos pesados serán adaptadores opcionales, no requisitos. Mostrar proveedor, coste, licencia y privacidad.
- Priorizar inferencia ligera, modelos cuantizados/ONNX/WebGPU cuando haya soporte y fallback CPU. No exigir NVIDIA/CUDA.
- No enviar GLB a servicios externos sin consentimiento explícito ni descargar pesos de varios GB automáticamente.

### Investigación externa inicial (evaluar; no copiar código sin revisar licencia)

- AnimStudio: https://github.com/Sheggyb/AnimStudio — editor web GLB, rig/animación/exportación; AGPL-3.0, revisar obligaciones.
- Octorig Studio: https://github.com/Octonove/octorig-studio — rigging revisable, inferencia UniRig y controles faciales; verificar dependencias/licencias.
- AutoRig Workbench: https://github.com/sambena/autorig-workbench — Blender headless y auditoría de rig; proyecto alfa, no asumir calidad de producción.
- three-mesh-bvh: https://github.com/gkjohnson/three-mesh-bvh — selección/raycast acelerado para editor de superficie.
- glTF Transform: https://github.com/donmccurdy/glTF-Transform — transformaciones glTF; operar sobre copias.
- Rig a Model: https://github.com/nirholas/three.ws — orientado a humano; no adoptar directamente para dinosaurios sin adaptar plantillas.
- TRELLIS.2 / TripoSR: generación auxiliar desde imágenes; no son núcleo de clonación GLB ni garantizan fidelidad. No serán dependencias del flujo principal.

### Criterios de aceptación

- [ ] Importar GLB no modifica ni reemplaza la fuente; hash original verificable.
- [ ] **GENERAR PROCEDURAL** crea clon de trabajo e informe anatómico reproducible.
- [ ] Regiones detectadas corregibles manualmente.
- [ ] El usuario puede añadir/mover huesos y crear mandíbula si el detector falla.
- [ ] Rig y pesos inspeccionables/pintables y probados en poses extremas.
- [ ] Texturas y mapas PBR conservados; muestreo de colores y edición por capas.
- [ ] Clips generados/previsualizados según morfología; conservar clips originales.
- [ ] GLB exportado reimportable con geometría, materiales, jerarquía, pesos y animaciones.
- [ ] Comparación visual de silueta/materiales e informe de desviaciones.
- [ ] Flujo básico sin IA externa ni GPU NVIDIA.

### Nuevas tareas de hoja de ruta

- [ ] Definir contratos de datos para SourceAsset, AnatomyProfile, LandmarkSet, RigDefinition, SkinningData, MaterialProfile, TextureSet, AnimationSet y CloneReport.
- [ ] Implementar botón y pipeline asíncrono **GENERAR PROCEDURAL**, con etapas, progreso, cancelación y reanudación.
- [ ] Crear vistas ortográficas y captura de siluetas.
- [ ] Crear editor visual de landmarks y articulaciones.
- [ ] Implementar rigging procedural por familias anatómicas no humanas.
- [ ] Implementar editor de pesos y rig facial/mandíbula.
- [ ] Implementar clonador PBR y editor de texturas por capas.
- [ ] Implementar generación/retarget de animaciones para bípedos, cuadrúpedos y saurópodos.
- [ ] Implementar comparador de fidelidad y validación de exportación.

Historial:
- 2026-11-30: ampliación de especificación a petición del usuario: identificador anatómico, botón de generación procedural, rigging editable, mandíbula asistida, clonador de texturas y flujo sin dependencia de GPU/IA pesada. La especificación está documentada; estas funciones aún no se declaran implementadas.


## Implementación integrada — 2026-11-30

Se incorporó una primera implementación funcional del flujo híbrido en código (no solo especificación), en los archivos `js/clone-pipeline.js`, `js/clone-ui.js` y su integración en `js/lab.js`. Se añadió `pruebas/clonador.py` como prueba de extremo a extremo. **La prueba todavía no se ha ejecutado en un navegador real desde este entorno**, por lo que no se marca como validada.

### Integrado en código
- [x] Importación de GLB y GLTF autocontenido desde archivo y cálculo SHA-256 del original.
- [x] Separación entre objeto fuente y clon de trabajo; la fuente se mantiene disponible para volver a visualizarla y se conserva el buffer binario para descargar el archivo original idéntico.
- [x] Clonado de jerarquía skinned mediante SkeletonUtils para evitar que el clon comparta los huesos vivos del original.
- [x] Informe inicial de mallas, vértices, triángulos, huesos, mallas skinned, clips, materiales PBR, mapas, texturas y morph targets.
- [x] Perfil geométrico local inicial de familia, orientación probable, proporciones y confianza.
- [x] Descriptor de silueta en vistas frontal, lateral y superior.
- [x] Segmentación espacial inicial por proximidad a landmarks, con conteos por región y revisión manual.
- [x] Clonado independiente de materiales y objetos de textura para aislar la edición de la fuente.
- [x] Controles PBR iniciales de color base, roughness y metallic, más pintura UV 2D sobre un mapa Base Color aislado.
- [x] Conservación del rig y clips originales existentes.
- [x] Plantilla de rig inicial para una malla estática compatible, con pesos geométricos de proximidad y advertencia de revisión.
- [x] Para GLB skinned sin mandíbula detectada, se incorpora un hueso auxiliar Clone_jaw con pesos iniciales de proximidad en una región inferior/frontal; no equivale a una separación anatómica validada y requiere corrección.
- [x] Editor de landmarks: seleccionar, editar XYZ, espejar, reparentar, añadir puntos, eliminar puntos personalizados y undo/redo; los landmarks de la plantilla sincronizan sus huesos.
- [x] Ciclos procedurales auxiliares Idle/Walk/Run/Turn/Look/Jaw cuando se genera la plantilla de rig.
- [x] Exportación GLB del clon y panel integrado en el laboratorio existente.
- [x] API para registrar adaptadores IA opcionales, sin transmitir archivos ni activar servicios externos por defecto.

### Pendiente de completar antes de declarar el sistema terminado
- [ ] Ejecutar `pruebas/clonador.py` y `pruebas/lab.py` en Chromium/SwiftShader; corregir todos los errores.
- [ ] Resolver dependencias externas de GLTF y admitir paquetes GLTF con recursos externos.
- [ ] Segmentar y riggear todas las mallas relacionadas, no solo la malla estática principal.
- [ ] Validar el hueso mandibular auxiliar en cada anatomía; crear separación topológica precisa y herramientas de pintura/transferencia de pesos.
- [ ] Inferencia anatómica más precisa por familia (bípedo, ornitópodo, saurópodo, cuadrúpedo y tireóforo) y validación con los cinco dinosaurios.
- [ ] Pesos por volumen/heat diffusion, editor de pesos con heatmap y simetría.
- [ ] Reconstrucción/segmentación de mandíbula real, pesos y controles faciales verificables; no basta el landmark.
- [ ] Controles IK/FK, límites articulares, editor de jerarquía de huesos y validación de poses extremas.
- [ ] Generación de locomoción específica por morfología y retarget de clips; los ciclos iniciales actuales son auxiliares.
- [ ] Adaptador IA concreto y libre, con modelo/licencia/versiones documentados, ejecución local CPU/ONNX cuando sea posible y consentimiento para cualquier servicio externo.
- [ ] Comparador de silueta/superficie/color con métricas cuantitativas y vista superpuesta.
- [ ] Editor de pintura PBR por capas múltiples, máscaras por región, proyección de imágenes y undo/redo de pincel (la primera capa UV Base Color ya está integrada).
- [ ] Validación round-trip con Khronos glTF Validator y compatibilidad Babylon.js.
- [ ] Pruebas Android y perfiles de memoria/rendimiento.

Historial:
- 2026-11-30: implementación inicial del flujo importador/clonador híbrido, análisis geométrico, landmarks, rig básico, clips auxiliares, exportación y prueba automatizada añadida. No se declara terminado ni probado hasta ejecutar las pruebas y completar las funciones pendientes.
