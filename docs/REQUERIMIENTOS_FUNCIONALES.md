# Requerimientos Funcionales — CinemaCW

Requerimientos funcionales inferidos del estado actual implementado en el código fuente.

## RF-01: Importación y Gestión de Medios
- **RF-01.1:** El sistema debe permitir importar archivos multimedia desde el menú/botón **Importar** o arrastrando archivos desde el Explorador de Windows hacia el panel **Medios** o directamente sobre una pista de la línea de tiempo.
- **RF-01.2:** El sistema debe soportar:
  - **Video:** `.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`, `.m4v`, `.flv`, `.ts`, `.wmv`.
  - **Imágenes y GIFs:** `.png`, `.jpg`, `.jpeg`, `.webp`, `.bmp`, `.gif`.
  - **Audio:** `.mp3`, `.wav`, `.aac`, `.m4a`, `.ogg`, `.flac`, `.opus`, `.wma`, `.aiff`.
- **RF-01.3:** El sistema debe extraer metadatos (duración, dimensiones, presencia de audio) y generar miniaturas visuales para videos, imágenes y GIFs.
- **RF-01.4:** El sistema debe evitar duplicados en la biblioteca de Medios comparando rutas normalizadas.
- **RF-01.5:** El sistema debe permitir eliminar medios de la biblioteca con comportamiento híbrido: eliminación inmediata si no están en uso, o confirmación explícita si están vinculados a clips en el timeline (eliminando también sus clips asociados).
- **RF-01.6:** El sistema debe detectar automáticamente medios restaurados en disco al recuperar el foco de la ventana y permitir recargarlos manualmente desde **Ver → Recargar medios**.

## RF-02: Línea de Tiempo Multipista
- **RF-02.1:** El sistema debe soportar múltiples pistas de tipo **Texto**, **Video** y **Audio**, permitiendo crear nuevas pistas, reordenarlas (subir/bajar capa) y eliminar pistas (conservando al menos una de cada tipo si corresponde).
- **RF-02.2:** Al soltar un medio sobre una pista en un segundo específico, debe insertarlo en esa posición; si existe solapamiento con otro clip en esa pista, debe crear automáticamente una nueva pista compatible para evitar colisiones.
- **RF-02.3:** El sistema debe permitir mover clips (bloqueando colisiones y solapamientos dentro de la misma pista, tanto individualmente como en grupo), recortar/dividir el elemento seleccionado en la posición del cabezal (*Dividir*), estirar bordes sin invadir clips vecinos, eliminar clips individuales o múltiples (*marquee* + `Shift`/`Ctrl` clic) y hacer zoom horizontal (`20` a `120 px/s`, botones, `Ctrl + +`/`-` y `Ctrl + Rueda`).
- **RF-02.4:** La línea de tiempo debe mantener fijos la regla superior de tiempo y el scroll horizontal inferior, conservando el scroll vertical a la extrema izquierda, y permitir desplazar el cabezal en pasos de `±10 s` con la rueda del mouse (y desplazarse automáticamente al saltar al inicio/final).

## RF-03: Previsualización y Transformación
- **RF-03.1:** El sistema debe reproducir de forma sincronizada las pistas activas de video, imágenes, GIFs, audio y texto según el orden de capas.
- **RF-03.2:** El usuario debe poder alternar la relación de aspecto entre **Horizontal (`16:9`)** y **Vertical (`9:16`)**, y el modo de ajuste entre **Rellenar (`cover`)** y **Ajustar (`contain`)**.
- **RF-03.3:** El usuario debe poder reposicionar y escalar clips visuales directamente en el lienzo o desde el inspector.
- **RF-03.4:** El previsualizador debe soportar reproducción fluida de archivos `.mov` (iPhone/HEVC) mediante proxy H.264, incluir botón de **Pantalla completa** (salida con `Esc`) y mostrar una guía visual configurable del lienzo (`16:9` / `9:16`, activar/desactivar, grosor `1–10 px` y color).

## RF-04: Subtítulos Locales con Whisper y Estilos
- **RF-04.1:** El sistema debe generar subtítulos automáticos offline a partir de las pistas activas (no silenciadas) de la línea de tiempo usando `faster-whisper`, con selección de modelo (`tiny`, `base`, `small`, `medium`) e idioma (`auto`, `es`, `en`), permitiendo cancelar el proceso en curso.
- **RF-04.2:** El sistema debe permitir añadir bloques de texto manuales y editar su contenido, fuente, tamaño, negrita, cursiva, mayúsculas, colores, contorno, sombra, fondo, posición (`top`, `center`, `bottom`), margen vertical y aplicar un estilo a todos los subtítulos.

## RF-05: Atajos de Teclado Configurables
- **RF-05.1:** El sistema debe ejecutar acciones globales mediante atajos configurables: `Espacio` (reproducir/pausar), `Shift + R` (dividir), `Supr` (eliminar), `Ctrl + C` (copiar), `Ctrl + X` (cortar), `Ctrl + V` (pegar en cabezal), `Ctrl + A` (seleccionar todo), `Esc` (deseleccionar), `M` (silenciar/activar audio), `←` / `→` (`±0.5 s`), `Ctrl + ←` / `→` (ir al inicio `0.0 s` / final del último clip), `Ctrl + +` / `-` (zoom del timeline), `Ctrl + Z` (deshacer), `Ctrl + Y` (rehacer), `Ctrl + S` (guardar) y `Ctrl + O` (abrir).
- **RF-05.2:** Desde **Configuración → Atajos de teclado...**, el usuario debe poder reasignar cualquier combinación, evitar conflictos duplicados y restablecer los valores por defecto.
- **RF-05.3:** Los atajos globales deben pausarse automáticamente cuando haya modales abiertos o el foco esté en campos de entrada editables.

## RF-06: Historial Deshacer / Rehacer
- **RF-06.1:** El sistema debe permitir deshacer y rehacer cambios en medios, pistas, clips y subtítulos hasta un límite configurado de **10 pasos** (`MAX_HISTORY_STEPS = 10`).
- **RF-06.2:** Las ediciones continuas (arrastre de clips o deslizadores) deben agruparse en un único paso de historial.

## RF-07: Guardado, Apertura y Autoguardado de Proyectos
- **RF-07.1:** El sistema debe permitir guardar y abrir proyectos en formato **`.ccw`** desde **Archivo**, la barra superior o atajos (`Ctrl + S`, `Ctrl + Shift + S`, `Ctrl + O`), solicitando ruta en `Documentos` al guardar por primera vez.
- **RF-07.2:** Al abrir un proyecto `.ccw`, debe validar la existencia de los archivos referenciados y alertar si faltan medios.
- **RF-07.3:** El sistema debe realizar un autoguardado periódico tras ediciones (`autosave.ccw`) y ofrecer la recuperación de la sesión si ocurrió un cierre inesperado.

## RF-08: Exportación de Video
- **RF-08.1:** El sistema debe exportar el proyecto final a **MP4** en resolución **HD (`720p`)** o **Full HD (`1080p`)**, respetando formato, ajuste, capas, audio mezclado, imágenes/GIFs, efectos/transiciones y subtítulos quemados (`.ass`), mostrando el progreso en tiempo real y permitiendo **cancelar** la exportación en curso con confirmación.

## RF-09: Verificación de Actualizaciones
- **RF-09.1:** Al iniciar la aplicación (y manualmente desde **Ayuda → Buscar actualizaciones...**), el sistema debe consultar el último Release publicado en GitHub (`releases/latest`) y compararlo con la versión instalada (`app.getVersion()`).
- **RF-09.2:** Si existe una versión más nueva, debe mostrar un modal con las notas de la versión y las opciones **Descargar ahora**, **Ver en GitHub** y **Ahorita no, joven**.
- **RF-09.3:** Mientras haya una actualización disponible, debe mostrarse un botón rojo **Actualizar** en la barra superior (antes de **Abrir**) para reabrir el modal de actualización en cualquier momento.
- **RF-09.4:** El menú **Ayuda → Actualizar** debe ofrecer acceso directo tanto a la descarga directa del `.exe` como a la página de Releases en GitHub.

## RF-10: Efectos y Transiciones de Video
- **RF-10.1:** El panel izquierdo debe presentar pestañas conectadas (**Medios** y **Efectos**) para añadir efectos de forma modular (`+`, uno por categoría/tipo por clip) y editarlos o eliminarlos desde el **Inspector**.
- **RF-10.2:** El sistema debe aplicar y exportar con consistencia entre previsualización y FFmpeg: rotar (`±90°` y libre), espejo H/V, zoom animado, cuadrícula (`4/8/9/16`), lupa/mira, temblor (*shake*), marco/bordes redondeados, velocidad (`0.1x–400x` con silenciado automático arriba de `16x`), blanco y negro, sepia, brillo/contraste/saturación, blur, desenfoque por área (6 figuras), viñeta, glitch/RGB split, croma, fade in/out, transiciones de entrada y partículas (lluvia y estrellas).
