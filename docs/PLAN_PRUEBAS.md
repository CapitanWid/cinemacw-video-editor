# Plan de Pruebas — CinemaCW

## 1. Objetivo
Verificar que las funcionalidades implementadas en CinemaCW cumplan con los [Requerimientos Funcionales](./REQUERIMIENTOS_FUNCIONALES.md) y [Requerimientos No Funcionales](./REQUERIMIENTOS_NO_FUNCIONALES.md), asegurando estabilidad antes de integrar cambios a `develop` / `main` y publicar cada instalador `.exe`.

## 2. Estrategia y Niveles de Prueba
1. **Verificación Estática y Compilación:**
   - `npx tsc --noEmit` (tipado estricto de `src/`).
   - `npm run build` (`vite build` + `tsc -p tsconfig.electron.json`).
2. **Smoke Test de Binarios Empaquetados:**
   - `npm run build:whisper` y ejecución de `transcribe_whisper.exe --help`.
   - Verificación de presencia de `ffmpeg.exe`, `ffprobe.exe` y `resources/whisper/transcribe_whisper.exe` tras `npm run package`.
3. **Pruebas Funcionales End-to-End (Manuales):**
   - Ejecución de flujos críticos sobre la app en desarrollo (`npm run dev`) y sobre el instalador `CinemaCW Setup.exe` en un equipo Windows limpio.

---

## 3. Casos de Prueba Funcionales

## Convenciones de Estado

Copia y pega el estado correspondiente en la columna **Estado** de cada caso:

* `🟢 Pasa` — Funciona correctamente según el resultado esperado.
* `🔴 Falla` — No cumple el resultado esperado (detallar en **Observaciones**).
* `🔵 Pendiente` — Aún no ejecutado en la versión actual.
* `🟡 Parcial` — Funciona parcialmente (ej. correcto en preview pero falla al exportar, o viceversa).

---

| ID | Título | RF Asociado | Precondiciones | Pasos resumidos | Resultado esperado | Estado | Observaciones |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **CP-001** | Importación de imágenes, GIFs, video y audio sin duplicados | RF-01.1 – RF-01.4 | App abierta con Medios vacío. | Importar `.png`, `.gif`, `.mp4` y `.mp3`; volver a importar el mismo `.png`. | Se generan miniaturas para todos los medios visuales y el `.png` repetido no se duplica en la lista. | `🟢 Pasa` | — |
| **CP-002** | Arrastrar archivo directo a pista con solapamiento | RF-01.1, RF-02.2 | Pista `Video 1` con un clip en `15s–25s`. | Arrastrar un `.mp4` desde Windows sobre `Video 1` en el segundo `10` (duración `20s`). | El archivo aparece en Medios, se inserta en el segundo `10` en una nueva pista `Video 2` sin solaparse. | `🟡 Parcial` |Funciona al añadir nuevo medio, pero al arrastrar entre pistas los clips se solapan. Lo mismo ocurre con las pistas de audio|
| **CP-003** | Eliminación híbrida de medios y `Ctrl+Z` / `Ctrl+Y` | RF-01.5, RF-06.1 | Medio en uso en 1 o más clips del timeline. | Clic en el icono rojo de basura del medio; confirmar advertencia; luego pulsar `Ctrl+Z` y `Ctrl+Y`. | Se elimina el medio y sus clips vinculados tras confirmar; `Ctrl+Z` restaura ambos y `Ctrl+Y` vuelve a eliminarlos. | `🟢 Pasa` | — |
| **CP-004** | Recorte de clip y atajos configurables | RF-02.3, RF-05.1 – RF-05.3 | Clip seleccionado y cabezal dentro del clip. | Pulsar `Shift + R`; abrir **Configuración → Atajos de teclado...** y reasignar un atajo. | El clip se divide en el cabezal; mientras el modal está abierto no se disparan atajos de fondo y la nueva combinación persiste tras reiniciar. | `🟢 Pasa` | Los atajos configurables permiten elegir una  sola tecla o una combinacion de 2 o mas teclas |
| **CP-005** | Guardado, apertura `.ccw` y medios faltantes | RF-07.1, RF-07.2, RF-01.6 | Proyecto con clips y subtítulos editados. | Guardar con `Ctrl+S` (elige ruta en `Documentos`); mover una imagen en Windows y abrir el `.ccw`; restaurar la imagen y volver a la ventana. | Al abrir alerta la ruta faltante; al restaurarla y enfocar la ventana (o usar **Ver → Recargar medios**), se recarga sin reiniciar la app. | `🟢 Pasa` | — |
| **CP-006** | Recuperación ante cierre inesperado | RF-07.3 | Edición en timeline y espera >5s. | Terminar el proceso abruptamente (`Ctrl+C` o Administrador de tareas) y volver a abrir la app. | Aparece el diálogo de recuperación (`autosave.ccw`) y al aceptar restaura pistas, clips y subtítulos. | `🟢 Pasa` | — |
| **CP-007** | Generación de subtítulos Whisper en `.exe` | RF-04.1, RNF-02 | Instalador `CinemaCW Setup.exe` en PC sin Python. | Agregar video/audio con voz y ejecutar **Generar Subtítulos**. | Se mezcla el audio y `transcribe_whisper.exe` genera bloques de subtítulos sin requerir Python ni `pip` externos. | `🟢 Pasa` | — |
| **CP-008** | Exportación final a MP4 | RF-08.1, RNF-03 | Timeline con video, imagen/GIF, audio y texto. | Exportar en `1080p` (`16:9` o `9:16`). | FFmpeg empaquetado genera el `.mp4` con capas, GIF animado, audio mezclado y subtítulos `.ass` quemados. | `🟢 Pasa` | — |
| **CP-009** | Verificación de actualizaciones | RF-09.1 – RF-09.4, RNF-01 | Versión instalada inferior al último Release en GitHub (y prueba sin internet). | Abrir la app con internet; pulsar **Ahorita no, joven**; probar **Ayuda → Actualizar**; repetir sin internet. | Con nueva versión muestra modal + botón rojo **Actualizar** tras posponer; sin internet no muestra error al iniciar. | `🔵 Pendiente` | — |

---

## 4. Diseño de Pruebas No Funcionales (ISO/IEC 25010)

| ID | Atributo de Calidad | RNF Asociado | Objetivo de la prueba | Criterio de aceptación | Estado | Observaciones |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **PN-01** | Portabilidad / Instalabilidad | RNF-02 | Validar ejecución autónoma del instalador en Windows sin herramientas de desarrollo. | Instalación y ejecución completa de edición, Whisper y exportación MP4 sin Python ni FFmpeg externos. | `🟢 Pasa` | Probada en 2 dispositivos, uno con GPU, y uno que solo tiene disponible CPU |
| **PN-02** | Fiabilidad / Recuperabilidad | RNF-04 | Validar integridad del autoguardado y apertura ante medios faltantes. | El autoguardado no bloquea la UI (async 5s) y la app no colapsa si faltan archivos en un `.ccw`. | `🟡 Parcial` | En las pruebas realizadas funciona, no se ha evidenciado su funcionamiento en un entorno real |
| **PN-03** | Eficiencia de Desempeño | RNF-03 | Verificar uso acotado de memoria en edición continua y aceleración GPU/CPU. | Historial acotado a `MAX_HISTORY_STEPS = 10`; exportación usa `h264_nvenc` o cae limpiamente a `libx264`. | `🔵 Pendiente` | — |
| **PN-04** | Seguridad | RNF-05 | Verificar aislamiento entre renderer y sistema operativo. | `contextIsolation: true`, `nodeIntegration: false` y comunicación únicamente vía `electron/preload.ts`. | `🔵 Pendiente` | — |

## 5. Criterios de Aceptación para Release
1. `npx tsc --noEmit` y `npm run build` con código de salida `0`.
2. `CP-001` a `CP-008` verificados sin errores bloqueantes en la versión candidata.
3. Merge limpio en `main` mediante Pull Request desde `develop`.
