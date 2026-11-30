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
