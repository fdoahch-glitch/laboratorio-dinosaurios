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
