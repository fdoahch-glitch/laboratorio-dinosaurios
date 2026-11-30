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

- El original permanece separado e inmutable. Para GLB se conserva y descarga el buffer binario exacto; para GLTF se conserva el JSON principal y se registran/hashéan los recursos externos seleccionados por separado.
- La copia clona jerarquía, geometrías, esqueleto skinned, materiales y objetos de textura para que las ediciones no modifiquen la fuente. GLTF admite recursos externos seleccionados junto al archivo principal.
- El perfil anatómico local estima familia, ejes, proporciones y confianza. Se generan descriptores de silueta y una segmentación espacial inicial por landmarks.
- Si el GLB ya tiene skinning, se conserva y el hueso mandibular auxiliar se añade a cada esqueleto que lo necesita. Si faltan rigs, se crea una plantilla por cada malla estática compatible. Los pesos se estiman por proximidad y requieren revisión anatómica.
- El editor permite seleccionar puntos, mover XYZ, espejar, reparentar huesos originales o generados, añadir y eliminar puntos personalizados que crean/eliminan huesos con pesos iniciales, y deshacer/rehacer. Los marcadores permanecen fuera de la jerarquía exportada.
- Se conservan clips originales y se crean ciclos procedurales auxiliares cuando el clon recibió el rig generado.
- El editor PBR permite cambiar color base, roughness y metallic, y pintar el mapa UV Base Color en una textura independiente con historial acotado de deshacer/rehacer. Los demás mapas PBR se conservan.
- El comparador calcula diferencias de dimensiones, cobertura de silueta y desviación de posiciones de vértices. La exportación genera un GLB descargable con la copia de trabajo, materiales, textura pintada, rig y clips disponibles.
- Los adaptadores IA son opcionales y desacoplados. Se registran desde `window.DINO_CLONER.registerAIAdapter({name, analyze})`; no se envía el GLB a servicios externos automáticamente. Sin adaptadores, el análisis local determinista sigue funcionando.
- Pruebas automatizadas: `python3 pruebas/lab.py` y `python3 pruebas/clonador.py` (requieren Playwright, Chromium y los GLB del repositorio). Se añadió GitHub Actions para ejecutar sintaxis y regresiones en Chromium.

**Límites actuales explícitos:** el análisis anatómico y la segmentación son heurísticos y deben revisarse; los pesos por proximidad no sustituyen la pintura manual de pesos ni un solucionador volumétrico; la mandíbula auxiliar no separa por sí sola la topología de la mandíbula real; todavía no se integra un modelo IA preentrenado: solo existe el contrato para registrar adaptadores opcionales. El modo fiel prioriza conservar la geometría original y no promete una reconstrucción topológica perfecta.
