# Plan de Gestión de la Calidad — CinemaCW

## 1. Propósito y Alcance
Establecer los atributos de calidad, métricas, estrategia de reutilización y convenciones de desarrollo para **CinemaCW** (editor de video local para Windows basado en Electron, React, TypeScript, FFmpeg y faster-whisper).

## 2. Modelo de Calidad (basado en ISO/IEC 25010)

| Característica ISO/IEC 25010 | Aplicación en CinemaCW | RNF Asociados |
| :--- | :--- | :--- |
| **Adecuación Funcional** | Cobertura completa del flujo de edición local multipista, subtítulos automáticos y exportación HD. | RF-01 a RF-08 |
| **Eficiencia de Desempeño** | Previsualización sincronizada (`requestAnimationFrame`), historial ligero en RAM (10 pasos) y codificación GPU/CPU. | RNF-03 |
| **Usabilidad / Capacidad de Interacción** | Interfaz en español, regla y barra horizontal fijas en timeline, atajos configurables y confirmaciones antes de borrados destructivos. | RNF-06 |
| **Fiabilidad** | Autoguardado asíncrono (`autosave.ccw`), recuperación ante cierres inesperados y tolerancia a medios movidos/faltantes. | RNF-04 |
| **Seguridad** | Procesamiento 100% local/offline de medios y aislamiento Electron (`contextIsolation: true`, `nodeIntegration: false`). | RNF-01, RNF-05 |
| **Mantenibilidad** | Tipado estricto con TypeScript, separación por componentes/hooks y módulos dedicados (`shortcuts.ts`, `binPaths.ts`). | RNF-07 |
| **Portabilidad** | Instalador autónomo NSIS para Windows con `ffmpeg`, `ffprobe` y `transcribe_whisper.exe` embebidos. | RNF-02 |

## 3. Métricas de Calidad y Criterios

| Métrica | Descripción | Criterio esperado |
| :--- | :--- | :--- |
| **Errores de compilación/tipado** | Errores reportados por `tsc --noEmit` y `npm run build` antes de cada merge. | `0` errores |
| **Dependencias externas en `.exe`** | Herramientas que el usuario final deba instalar manualmente en Windows. | `0` (todo embebido en `release/`) |
| **Límite de historial en RAM** | Máximo de snapshots retenidos por `useTimelineHistory`. | `10` pasos (`MAX_HISTORY_STEPS = 10`) |
| **Latencia de autoguardado** | Tiempo de espera tras última edición para persistir borrador en `userData`. | `5s` (escritura asíncrona no bloqueante) |
| **Regresiones en flujos críticos** | Fallos en importación, recorte, Whisper o exportación en versión candidata. | `0` fallos críticos |

## 4. Estrategia de Reutilización
- **Hooks y utilidades compartidas:**
  - `src/hooks/useKeyboardShortcuts.ts` y `src/config/shortcuts.ts`: registro único para cualquier atajo nuevo sin duplicar listeners.
  - `src/hooks/useTimelineHistory.ts`: gestión centralizada de Deshacer/Rehacer con coalescencia para ediciones continuas.
  - `electron/binPaths.ts`: resolución unificada de binarios (`ffmpeg`, `ffprobe`, `transcribe_whisper`) para desarrollo y producción.
- **Componentes de UI:** modales consistentes (`.modal-backdrop`, `.modal-card`) y estilos centralizados en `src/index.css`.

## 5. Convenciones de Trabajo y Control de Versiones
- **GitFlow:**
  - `main`: código estable listo para empaquetar (`npm run package`) y publicar en GitHub Releases.
  - `develop`: rama de integración continua.
  - Ramas de trabajo desde `develop`: `feat/<nombre>`, `fix/<nombre>`, `docs/<nombre>`, integradas con `git merge --no-ff` para conservar trazabilidad en el historial.
- **Commits:** formato Conventional Commits en español (`feat(módulo): ...`, `fix(módulo): ...`, `docs: ...`).
- **Versionado Semántico (`MAJOR.MINOR.PATCH`):** `PATCH` para correcciones (`1.0.1`), `MINOR` para nuevas funcionalidades (`1.1.0`), `MAJOR` para cambios estructurales mayores.
