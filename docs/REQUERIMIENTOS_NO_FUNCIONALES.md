# Requerimientos No Funcionales — CinemaCW

Requerimientos no funcionales inferidos de la arquitectura, dependencias y decisiones técnicas del código actual.

## RNF-01: Privacidad y Funcionamiento Offline
- Toda la edición, generación de subtítulos (Whisper local) y renderizado (FFmpeg) debe ejecutarse localmente en el equipo del usuario sin enviar archivos multimedia a servidores externos *(salvo la descarga inicial automática de pesos de modelos Whisper si no están en caché, y la consulta opcional de solo lectura a la API pública de GitHub Releases para verificar actualizaciones, la cual falla en silencio sin conexión)*.

## RNF-02: Portabilidad y Empaquetado Autónomo (Windows)
- La aplicación debe distribuirse como un instalador `.exe` para Windows x64 (`electron-builder` NSIS) que incluya embebidos `ffmpeg.exe`, `ffprobe.exe` y el ejecutable autónomo de Whisper (`transcribe_whisper.exe`), sin exigir al usuario final instalar Node.js, Python, `pip` ni FFmpeg manualmente.

## RNF-03: Rendimiento y Aceleración por Hardware
- La exportación de video debe intentar usar aceleración por GPU NVIDIA (`h264_nvenc`) y hacer respaldo automático a CPU (`libx264`) si no está disponible.
- La transcripción con Whisper debe intentar ejecutarse en GPU (`cuda`, `float16`) con respaldo automático a CPU (`int8`).
- El historial de Deshacer/Rehacer debe mantenerse en memoria RAM mediante referencias ligeras JSON (sin duplicar binarios de video) y limitarse a 10 pasos para evitar consumo excesivo de memoria.
- La previsualización debe sincronizarse con `requestAnimationFrame` sin bloquear la interfaz.

## RNF-04: Confiabilidad y Recuperación ante Fallos
- El autoguardado debe ejecutarse de forma asíncrona en segundo plano (con *debounce* de 5 segundos) en `userData/autosave.ccw` para no afectar la fluidez de edición, limpiándose únicamente ante cierres normales (`before-quit`).
- El formato de proyecto `.ccw` debe incluir campo de versión (`version: 1`) y validación estructural al abrir archivos.
- La apertura de proyectos con archivos movidos o eliminados no debe provocar el cierre de la aplicación.

## RNF-05: Seguridad en Electron
- La ventana de renderizado debe ejecutarse con `contextIsolation: true` y `nodeIntegration: false`, comunicándose exclusivamente mediante canales IPC explícitos expuestos en `electron/preload.ts`.

## RNF-06: Usabilidad e Idioma
- Toda la interfaz de usuario, menús nativos de Electron, diálogos, mensajes de error y atajos deben presentarse en español de forma clara y consistente.
- Los atajos de teclado deben persistir entre reinicios del `.exe` mediante `localStorage` y usar `KeyboardEvent.code` para ser independientes de *Bloq Mayús*.

## RNF-07: Mantenibilidad
- El código fuente tanto del renderer (`src/`) como del proceso principal (`electron/`) debe estar tipado estrictamente con TypeScript (`tsc --noEmit` y `tsc -p tsconfig.electron.json`).
