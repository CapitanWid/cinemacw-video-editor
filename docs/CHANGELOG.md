# Changelog — CinemaCW

Todos los cambios relevantes del proyecto se documentan en este archivo siguiendo [Versionado Semántico](https://semver.org/lang/es/).

## [1.1.0] — Empaquetado autónomo, Vista previa mejorada y Efectos
### Añadido
- **Empaquetado autónomo para Windows** sin dependencias externas requeridas en el equipo destino:
  - Integración de `ffmpeg-static` y `ffprobe-static` con `asarUnpack`.
  - Compilación de `scripts/transcribe_whisper.py` en binario independiente (`transcribe_whisper.exe`) mediante PyInstaller (`npm run build:whisper`) incluido en `extraResources`.
  - Módulo `electron/binPaths.ts` para resolver dinámicamente `ffmpeg`, `ffprobe` y `transcribe_whisper.exe` tanto en desarrollo como en el `.exe` instalado.
- **Notificador de actualizaciones (GitHub Releases):**
  - Consulta automática al iniciar a `releases/latest` de GitHub (`CapitanWid/cinemacw-video-editor`) comparando `tag_name` contra `app.getVersion()`.
  - Modal de actualización con notas de la versión, botón **Descargar ahora** (descarga directa del `.exe`), **Ver en GitHub** y **"Ahorita no, joven"**.
  - Botón rojo **Actualizar** en la barra superior (antes de **Abrir**) visible únicamente cuando existe una versión más reciente.
  - Opciones en **Ayuda → Buscar actualizaciones...**, **Ayuda → Actualizar** (*Descarga directa (.exe)* / *Abrir Releases en GitHub*) y versión visible en **Acerca de CinemaCW**.
- **Previsualizador, UI y Línea de Tiempo:**
  - Soporte en vivo para videos de iPhone (`.mov` / HEVC) mediante generación automática de proxy H.264 para previsualización.
  - Botón de **Pantalla completa** en el previsualizador (salida con `Esc`).
  - Guía visual del lienzo (`16:9` y `9:16`) configurable desde **Configuración** (activar/desactivar, grosor `1–10 px` y color personalizado).
  - Pestañas conectadas (**Medios** / **Efectos**) con borde de selección integrado al panel.
  - Bloqueo de colisiones al arrastrar, mover en grupo o estirar bordes de clips dentro de la misma pista.
  - Nuevos atajos (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+A`, `Esc`, `M`, `←`/`→` `±0.5s`, `Ctrl+←`/`→` inicio/final con scroll automático, `Ctrl++`/`-` zoom) y control con rueda del mouse (`±10s` y `Ctrl+Rueda` zoom).
  - Botón rojo para **cancelar exportación** en curso con diálogo de confirmación y bloqueo seguro de botones de generar subtítulos/exportar mientras hay procesos activos.
- **Módulo de Efectos y Transiciones (Preview + Exportación FFmpeg):**
  - Pestaña **Efectos** modular con adición unitaria (`+`) por clip y tarjetas editables/eliminables en el Inspector (con soporte `Ctrl+Z` / `Ctrl+Y` y persistencia `.ccw`).
  - **Transformaciones y composición:** Rotar (`±90°` y ángulo libre `-180°` a `+180°`), Espejo H/V, Zoom animado (`In`/`Out`), Cuadrícula/Mosaico (`4`, `8`, `9`, `16`), **Lupa / Mira** interactiva, **Temblor (Shake)**, **Marco / Bordes redondeados** y **Velocidad (`0.1x–400x`)** con silenciado automático arriba de `16x`.
  - **Color y filtros:** Blanco y Negro, Sepia, Brillo/Contraste/Saturación, Desenfoque (`Blur`), **Desenfoque por área** (6 figuras configurables), **Viñeta**, **Glitch / RGB Split** y **Croma (Chroma Key)**.
  - **Transiciones y partículas:** Fade In/Out, transiciones de entrada (Disolvencia, Slide, Wipe, Apertura circular, Espiral), **Lluvia** y **Estrellas**.
- **Documentación técnica y de calidad** en `docs/` (`ARQUITECTURA.md`, `REQUERIMIENTOS_FUNCIONALES.md`, `REQUERIMIENTOS_NO_FUNCIONALES.md`, `PLAN_CALIDAD.md`, `PLAN_PRUEBAS.md`, `EFECTOS_Y_TRANSICIONES.md` y `PLAN_PRUEBAS_EFECTOS.md`).

### Corregido
- Alineación entre la previsualización de subtítulos y el renderizado `.ass` en la exportación MP4.
- Partículas de lluvia y estrellas en previsualización y FFmpeg con distribución orgánica y proporción correcta del lienzo.
- Posicionamiento de la lupa sobre clips transformados (escala, posición, rotación y zoom) en el previsualizador.

## [1.0.1] — Corrección de script Whisper en instalador
### Corregido
- Se movió `scripts/` a `extraResources` en `package.json` para que `transcribe_whisper.py` quede accesible fuera de `app.asar` en `resources/scripts/` dentro de la versión instalada.

## [1.0.0] — Versión inicial (MVP)
### Añadido
- **Edición multipista:** pistas ilimitadas de Texto, Video y Audio con reordenamiento de capas, recorte/división, arrastre en grupo, selección múltiple (*marquee*) y zoom de línea de tiempo.
- **Medios ampliados:** soporte para video (`.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`, `.m4v`, `.flv`, `.ts`, `.wmv`), imágenes estáticas (`.png`, `.jpg`, `.jpeg`, `.webp`, `.bmp`), GIFs animados (`.gif`) y audio (`.mp3`, `.wav`, `.aac`, `.m4a`, `.ogg`, `.flac`, `.opus`, `.wma`, `.aiff`).
- **Gestión de medios:** arrastre directo desde Windows hacia las pistas (con creación automática de pista si hay solapamiento), deduplicación por ruta completa, eliminación híbrida con confirmación, miniaturas con `nativeImage` + FFmpeg y recarga automática/manual (**Ver → Recargar medios**).
- **Previsualización y transformaciones:** formato horizontal (`16:9`) y vertical (`9:16`), ajuste *Rellenar* (`cover`) o *Ajustar* (`contain`), escala y posición interactiva sobre el lienzo.
- **Subtítulos locales con Whisper:** transcripción offline (`faster-whisper`) sobre pistas activas de la línea de tiempo con modelos `tiny`, `base`, `small` y `medium` en español, inglés o detección automática, más presets de estilo y subtítulos `.ass` quemados al exportar.
- **Atajos de teclado configurables:** gestor centralizado con persistencia en `localStorage`, bloqueo en modales y modal en **Configuración → Atajos de teclado...** (`Espacio`, `Shift + R`, `Supr`, `Ctrl + Z`, `Ctrl + Y`, `Ctrl + S`, `Ctrl + O`).
- **Deshacer / Rehacer:** historial en RAM de hasta 10 pasos (`MAX_HISTORY_STEPS = 10`) con agrupación de ediciones continuas.
- **Proyectos `.ccw` y autoguardado:** guardar, guardar como y abrir archivos `.ccw` con validación de medios faltantes y recuperación tras cierres inesperados (`autosave.ccw`).
- **Línea de tiempo fija:** regla de tiempo superior fija (`sticky`), barra horizontal fija en la base y scroll vertical a la izquierda sincronizado.
- **Exportación MP4:** renderizado con FFmpeg en `720p` y `1080p` usando aceleración NVIDIA (`h264_nvenc`) con respaldo automático a CPU (`libx264`).
