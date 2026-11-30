# Laboratorio de dinosaurios chilenos

Generador procedural 3D (three.js) para crear Gonkoken, Atacama Titán, Stegourus, Chilesaurio y Arackar con esqueleto, animaciones y boca que abre. Se mejora aparte y después se integra a Atrapacuentos Studio exportando GLB.

## Usar
`python3 -m http.server 8770` y abrir http://localhost:8770 (necesita servidor por los módulos ES).

## Qué hay
- `js/engine.js`: motor (torso/cuello/cola continuo, patas, cabeza con mandíbula, rig, animaciones) y 9 especies.
- `js/lab.js`: escena, panel, GLB de referencia (rosa, alambre), ajuste de proporciones y exportar GLB.
- `assets/*.glb`: los 5 GLB de Huellas usados como referencia.
- `vendor/three`: three.js r170 + addons (MIT).
- `pruebas/lab.py`: prueba Playwright (carga, 5 especies, ajuste, exportación).

## Siguiente
Estilo Chitabú (toon + contorno, ojos grandes), rasgos propios de cada especie, pintura 3D y proyección de dibujos Gemini, comprobar el GLB exportado en el motor Babylon del Studio.


## Desarrollo y hoja de ruta

La hoja de ruta técnica viva está en [`docs/HOJA_DE_RUTA.md`](docs/HOJA_DE_RUTA.md). Incluye invariantes de preservación, fases de importación y réplica fiel GLB, rigging, edición anatómica, IA, validación y bitácora de avances. Se trabaja en la rama `feature/faithful-glb-lab`; `main` se mantiene intacta.


## Clonador híbrido GLB (integrado en la rama de trabajo)

En el laboratorio aparece el botón **🧬 Clonador GLB**. Permite importar un GLB/GLTF, calcular SHA-256 del archivo fuente, inspeccionar mallas/triángulos/vértices, materiales PBR, mapas, texturas, esqueleto, pesos, clips y morph targets, y crear una copia de trabajo separada con **GENERAR PROCEDURAL**.

- El archivo original se mantiene como objeto fuente separado y no se usa como destino de edición; se conserva su buffer binario y se puede descargar idéntico al importado.
- La copia clona jerarquía, mallas, esqueleto skinned y materiales; las texturas se clonan para evitar compartir estado mutable.
- El perfil anatómico local estima familia, ejes, proporciones y confianza. Se generan descriptores de silueta y una segmentación espacial inicial por landmarks.
- Si el GLB ya tiene skinning, se conserva. Si falta mandíbula, se añade un hueso auxiliar y pesos iniciales por proximidad en torno al landmark inferior/frontal; requieren revisión. Si no existe rig, el núcleo crea una plantilla inicial y pesos geométricos en la malla compatible de mayor densidad.
- El editor permite seleccionar puntos, mover XYZ, espejar, reparentar, añadir puntos personalizados, eliminar puntos personalizados y deshacer/rehacer. Los landmarks se sincronizan con los huesos generados y se mapean a huesos existentes cuando los nombres permiten una coincidencia.
- Se conservan clips originales y se crean ciclos procedurales auxiliares cuando el clon recibió el rig generado.
- El editor PBR permite cambiar color base, roughness y metallic, y pintar directamente el mapa UV Base Color en una capa de textura independiente. Los demás mapas PBR se conservan.
- La exportación genera un GLB descargable con la copia de trabajo, materiales, textura pintada y animaciones disponibles.
- Los adaptadores IA son opcionales y desacoplados. Se registran desde `window.DINO_CLONER.registerAIAdapter({name, analyze})`; no se envía el GLB a servicios externos automáticamente. Sin adaptadores, el análisis local determinista sigue funcionando.
- Prueba automatizada añadida: `python3 pruebas/clonador.py` (requiere Playwright, Chromium y `assets/gonkoken.glb`).

**Límites actuales explícitos:** el análisis anatómico y la segmentación son heurísticos y deben revisarse; la generación automática de pesos se aplica a una malla estática compatible principal, no sustituye un sistema completo de pesos por todas las partes; el editor de landmarks no equivale aún a un editor de pintura de pesos; separar la mandíbula y reconstruir su topología requiere intervención; el adaptador IA necesita una implementación/modelo compatible registrado. El modo fiel prioriza conservar el GLB y no promete una reconstrucción topológica perfecta.
