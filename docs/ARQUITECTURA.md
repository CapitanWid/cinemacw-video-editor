# Arquitectura de CinemaCW

CinemaCW es una aplicación de escritorio para Windows construida con **Electron + React + TypeScript + Vite**, apoyada en **FFmpeg/FFprobe** y **faster-whisper** para procesamiento multimedia local.

## Diagrama general

```mermaid
flowchart LR
  UI["Renderer (React + Vite) - src/App.tsx, Timeline, VideoPreview, Modals"]
  Preload["Preload Bridge (contextBridge) - electron/preload.ts"]
  Main["Main Process (Electron / Node) - electron/main.ts y binPaths.ts"]
  FFmpeg["FFmpeg / FFprobe - ffmpeg-static y ffprobe-static"]
  Whisper["Whisper Local - transcribe_whisper.exe / .py"]
  Disk["Sistema de archivos - Proyectos .ccw, autosave.ccw, medios"]

  UI <-->|window.electronAPI| Preload
  Preload <-->|ipcRenderer / ipcMain| Main
  Main --> FFmpeg
  Main --> Whisper
  Main <--> Disk
```

## Estructura de directorios

- `src/` — Interfaz de usuario en React + TypeScript:
  - `App.tsx`: estado global del proyecto, coordinación de paneles, historial, guardado/apertura y atajos.
  - `components/`:
    - `MediaLibrary.tsx`: biblioteca de medios importados, miniaturas, arrastre y eliminación.
    - `VideoPreview.tsx`: previsualización multipista en tiempo real (`16:9` / `9:16`), reproducción sincronizada y posicionamiento visual.
    - `Timeline.tsx`: pistas, regla de tiempo fija, cabezal (*playhead*), recorte, arrastre en grupo y selección múltiple.
    - `StyleInspector.tsx`: edición de texto, estilos de subtítulos (presets) y propiedades de clips (volumen, escala, posición).
    - `WhisperModal.tsx`, `ExportModal.tsx`, `ShortcutsModal.tsx`, `UpdateModal.tsx`: diálogos modales de subtítulos, exportación, atajos y aviso de actualizaciones.
  - `config/shortcuts.ts`: definición de acciones, formateo, comparación por `KeyboardEvent.code` y persistencia en `localStorage`.
  - `hooks/`:
    - `useKeyboardShortcuts.ts`: listener global con pausa en modales y campos editables.
    - `useTimelineHistory.ts`: pila de snapshots en RAM (`MAX_HISTORY_STEPS = 10`) con coalescencia de ediciones continuas.
  - `types/editor.ts`: contratos TypeScript compartidos entre frontend y Electron.
  - `utils/stylePresets.ts`: fuentes y presets visuales de texto.

- `electron/` — Proceso principal de Electron:
  - `main.ts`: ventana principal, menú nativo en español (`Archivo`, `Editar`, `Ver`, `Configuración`, `Ventana`, `Ayuda`), protocolo `media://`, análisis de medios (`ffprobe`), miniaturas (`nativeImage` + `ffmpeg`), gestión de proyectos `.ccw` y autoguardado (`autosave.ccw`).
  - `preload.ts`: exposición segura de APIs hacia el renderer vía `contextBridge`.
  - `ffmpegExporter.ts`: mezcla de audio temporal para Whisper (`renderTimelineAudioWav`), generación de subtítulos `.ass` y exportación multipista a MP4 (`exportProject`).
  - `binPaths.ts`: resolución de rutas para `ffmpeg`, `ffprobe` y `transcribe_whisper.exe` en desarrollo y producción.

- `scripts/` — Motor de transcripción local:
  - `transcribe_whisper.py`: decodificación de audio y transcripción palabra a palabra con `faster-whisper`, agrupando bloques cortos de subtítulos en JSON.

## Flujos clave

1. **Previsualización vs. Exportación:**  
   La previsualización renderiza capas HTML (`<video>`, `<img>`, `<audio>` y superposición de subtítulos) sincronizadas por `requestAnimationFrame`. Al exportar, `ffmpegExporter.ts` construye un `filter_complex` de FFmpeg que compone capas en orden de pistas, aplica escala/posición, quema subtítulos `.ass` y mezcla pistas de audio.
2. **Persistencia de proyecto (`.ccw`) y recuperación:**  
   Los archivos `.ccw` almacenan un JSON versionado (`version: 1`) con referencias a rutas en disco (sin duplicar archivos de video). Además, se escribe un borrador ligero en `%APPDATA%/.../autosave.ccw` cada 5 segundos de inactividad tras editar, limpiándose al cerrar normalmente la aplicación.
3. **Empaquetado autónomo:**  
   `npm run package` compila Vite (`dist/`), Electron (`dist-electron/`) y PyInstaller (`dist-whisper/transcribe_whisper/`), generando un instalador NSIS en `release/` con FFmpeg, FFprobe y Whisper embebidos.
