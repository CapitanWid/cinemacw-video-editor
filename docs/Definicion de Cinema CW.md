# Requerimientos del Proyecto: Editor de Video para Windows

## 1. Objetivo
Crear un editor de video de escritorio para **Windows** (ejecutable en entorno local durante el desarrollo y empaquetable a `.exe` en una fase posterior) enfocado en edición rápida para formato **horizontal (16:9)** y **vertical (9:16)**, con soporte multipista, exportación en **HD / Full HD** y un sistema completo de **textos y subtítulos con estilos** (manuales y generados automáticamente en local con **Whisper**).

---

## 2. Stack Tecnológico Propuesto
- **Interfaz y aplicación de escritorio:** Electron + React + TypeScript
- **Motor de procesamiento y exportación:** FFmpeg (local)
- **Transcripción automática de subtítulos:** Whisper local (`faster-whisper` o `whisper.cpp`), 100% offline, sin APIs externas ni dependencias de terceros en la nube
- **Empaquetado futuro:** `electron-builder` para generar `.exe` en Windows

---

## 3. Requerimientos Funcionales

### 3.1. Gestión de Medios (Clips)
- Importar múltiples archivos de video (MP4, MOV, MKV, WebM, etc.) y audio (MP3, WAV, AAC, etc.) desde el equipo.
- Panel de biblioteca de medios para visualizar los clips importados y añadirlos a la línea de tiempo.

### 3.2. Línea de Tiempo (Timeline) Multipista
- Soporte para **múltiples pistas**:
  - Pistas de **video** acoplado a su pista de audio correspondiente. 
  - Pistas de **audio** (música, voz, efectos), con control de volumen (aumentar o disminuir)  y silenciado (mute).
  - Pista(s) de **textos y subtítulos**.
- Operaciones básicas de edición sobre clips:
  - **Añadir** clips a la pista deseada.
  - **Mover** clips horizontalmente en el tiempo (arrastrar y soltar).
  - **Recortar (Trim)** inicio y fin de un clip arrastrando sus bordes.
  - **Dividir (Split)** un clip en dos partes en la posición actual del cursor de reproducción.
  - **Eliminar** clips de la línea de tiempo.
  - **Zoom** en la línea de tiempo para edición precisa.

### 3.3. Formatos Vertical y Horizontal (Aspect Ratio)
- Selector de formato del proyecto con cambio instantáneo en la vista previa:
  - El primer video que se importa define el tamaño del lienzo: Horizontal o vertical.
  - **Horizontal (16:9)** — por ejemplo `1280x720` (HD) / `1920x1080` (Full HD).
  - **Vertical (9:16)** — por ejemplo `720x1280` (HD) / `1080x1920` (Full HD).
- Opciones de ajuste del video dentro del lienzo (escalar para llenar/recortar o ajustar completo con fondo).

### 3.4. Subtítulos y Textos
- **Creación manual:**
  - Añadir bloques de texto/subtítulo en cualquier segundo de la línea de tiempo.
  - Editar el texto, mover su posición temporal y ajustar su duración en la pista.
  - Opciones para ubicarlo: arriba, abajo, centro, con la combinación de izquierda, centro, derecha.
  -Ajustar el tamaño del texto.
- **Generación automática local (Whisper):**
  - Botón para transcribir el audio del proyecto/clip seleccionado usando **Whisper local** (sin conexión a internet ni costos por API).
  - Generación automática de bloques de subtítulos sincronizados por tiempo (`inicio` y `fin`) directamente en la pista de subtítulos.
  - Posibilidad de editar manualmente cualquier subtítulo generado para corregir texto o tiempos, cuando se selleciona el texto, en un area especifica para el texto, se resalta de amarillo el segmento que se esta editando, es decir los subtitulos se guardan con un formato de tiempo:texto que se muestra, como el de youtube, para editarlo facilmente solo haciendo click en el subtitulo.
- *(Opcional en fase de pulido)* Importar y exportar archivos `.srt`.

### 3.5. Estilos de Texto y Actualización en Vivo
- **Actualización dinámica al seleccionar:** Al hacer clic en cualquier bloque de texto o subtítulo en el timeline, el panel de propiedades se actualiza automáticamente con sus valores actuales, y cualquier cambio se refleja **en tiempo real** en la vista previa.
- **Estilos predefinidos (presets):** Múltiples plantillas listas para usar (ej. estilo Reels/TikTok con contorno grueso, caja de fondo redondeada, subtítulo clásico de cine, título destacado, etc.).
- **Personalización detallada:**
  - Tipografía (fuentes disponibles en Windows).
  - Tamaño de fuente y peso (normal / negrita / cursiva).
  - Color del texto.
  - Contorno / borde (color y grosor).
  - Sombra.
  - Fondo / caja detrás del texto (color, opacidad).
  - Posición en pantalla (arriba, centro, abajo o coordenadas) y alineación.
- Opción para aplicar un estilo a un solo bloque o a **todos los subtítulos** de la pista.

### 3.6. Previsualización y Exportación en HD
- Reproductor integrado con controles de Play/Pausa, barra de tiempo y vista previa fiel al formato elegido (16:9 o 9:16) mostrando los textos/subtítulos superpuestos.
- **Exportación de video final** mediante FFmpeg en formato **MP4 (H.264 + AAC)**:
  - **HD (720p):** `1280x720` (16:9) o `720x1280` (9:16).
  - **Full HD (1080p):** `1920x1080` (16:9) o `1080x1920` (9:16).
- Indicador de progreso durante el renderizado y selección de carpeta de destino.

---

## 4. Requerimientos Técnicos y de Entorno
- **Sistema Operativo:** Windows 10 / 11.
- **Ejecución:** En primera instancia correrá en modo local desde el proyecto; posteriormente se empaquetará como instalador/ejecutable `.exe` independiente.
- **Privacidad y funcionamiento offline:** Tanto el renderizado (FFmpeg) como la generación de subtítulos (Whisper) se ejecutan 100% en la máquina del usuario.

---

## 5. Plan por Fases (Propuesta)
1. **Fase 0 — Verificación del entorno:** Comprobar Node.js, Python, FFmpeg y soporte de hardware (CPU/GPU) en tu Windows.
2. **Fase 1 — MVP Funcional:** Estructura Electron + React, importación de clips, timeline multipista (video/audio), recorte/división, cambio Vertical/Horizontal, textos manuales con estilos en vivo y exportación en HD.
3. **Fase 2 — Whisper Local y Estilos Avanzados:** Integración de Whisper local para auto-subtitulado, más presets de estilos y aplicación masiva de estilos.
4. **Fase 3 — Pulido y `.exe`:** Mejoras de usabilidad (deshacer/rehacer, guardado de proyecto, atajos de teclado) y empaquetado final en `.exe` para Windows.
