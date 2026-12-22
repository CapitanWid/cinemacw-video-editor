# Especificación de Efectos y Transiciones — CinemaCW

Documento de diseño e implementación para la rama `feat/efectos-transiciones`.  
Todo efecto o transición aquí definido debe mantener **paridad visual** entre el previsualizador (`VideoPreview.tsx`) y la exportación final a MP4 (`ffmpegExporter.ts`), además de persistir en proyectos `.ccw` y soportar **Deshacer / Rehacer** (`Ctrl+Z` / `Ctrl+Y`).

---

## 1. Ubicación en la Interfaz (UI)
- **Panel izquierdo (`Medios` | `Efectos`):** pestaña dedicada para explorar efectos y transiciones organizados por categoría, aplicables con un clic (o arrastre) sobre el clip seleccionado en el timeline.
- **Panel derecho (`StyleInspector`):** al seleccionar un clip de video/imagen en la línea de tiempo, muestra los parámetros ajustables de los efectos activos (ángulos, intensidades, color de croma, duración de transición) y la opción de restablecer o quitar cada efecto.

---

## 2. Catálogo de Efectos por Categoría

### 2.1. Transformación y Movimiento
| Efecto | Descripción y comportamiento esperado | Parámetros | Implementación (Preview / FFmpeg) |
| :--- | :--- | :--- | :--- |
| **Rotar video** | Gira el clip en ángulos rápidos (`90°`, `180°`, `270°`) o ángulo libre. | `rotation`: `-180°` a `180°` (o presets `0°/90°/180°/270°`) | CSS `rotate(...)` / FFmpeg `rotate` o `transpose` |
| **Voltear (Espejo)** | Invierte el clip horizontalmente o verticalmente. | `flipH`: boolean, `flipV`: boolean | CSS `scaleX(-1) scaleY(-1)` / FFmpeg `hflip`, `vflip` |
| **Zoom animado** | Acerca (*Zoom In*) o aleja (*Zoom Out*) suavemente el clip a lo largo de su duración. | `zoomMode`: `none \| in \| out`, `zoomIntensity`: `%` | Interpolación de `scale` según tiempo del clip / FFmpeg `scale` + `crop` dinámico |
| **Cuadrícula / Mosaico** | Divide la imagen del clip en múltiples copias simultáneas en pantalla (`4`, `8`/`9` o `16` celdas). | `gridCount`: `1 \| 4 \| 9 \| 16` *(u `8` en 4×2)* | Grid CSS / FFmpeg `split` + `scale` + `xstack` |

---

### 2.2. Filtros de Color y Estilo
| Efecto | Descripción y comportamiento esperado | Parámetros | Implementación (Preview / FFmpeg) |
| :--- | :--- | :--- | :--- |
| **Blanco y Negro** | Convierte el clip a escala de grises. | `grayscale`: boolean (`0–100%`) | CSS `grayscale()` / FFmpeg `hue=s=0` |
| **Sepia** | Aplica tono cálido vintage al clip. | `sepia`: `0–100%` | CSS `sepia()` / FFmpeg `colorchannelmixer` |
| **Brillo / Contraste / Saturación** | Ajuste fino de iluminación e intensidad de color. | `brightness`, `contrast`, `saturation` | CSS `brightness() contrast() saturate()` / FFmpeg `eq` |
| **Desenfoque (Blur)** | Difumina el clip (útil para fondos o censura suave). | `blur`: `0–20 px` | CSS `blur()` / FFmpeg `gblur` |
| **Desenfoque (Blur) personalizado** | Crea un area con difuminacion (circular, rectangular, ovalada) que se puede personalizar el tamaño y ubicación. | `blur`: `0–20 px` | CSS `blur()` / FFmpeg `gblur` |

---

### 2.3. Croma (Chroma Key)
| Efecto | Descripción y comportamiento esperado | Parámetros | Implementación (Preview / FFmpeg) |
| :--- | :--- | :--- | :--- |
| **Pantalla verde / Color clave** | Vuelve transparente un color específico del clip para revelar las pistas inferiores. Existen colores predefinidos y se puede elegir en una paleta de colores o con un tintero que lee un pixel del previsualizador para usar ese tono | `chromaEnabled`: boolean, `chromaColor`: `#RRGGBB`, `similarity`: `0.01–0.5`, `blend`: `0–0.3` | `<canvas>` en tiempo real sobre el frame / FFmpeg `chromakey` |

---

### 2.4. Transiciones (Entrada, Salida y Tipo Diapositivas)
| Transición | Descripción y comportamiento esperado | Parámetros | Implementación (Preview / FFmpeg) |
| :--- | :--- | :--- | :--- |
| **Fade In / Fade Out** | Aparición y desvanecimiento suave al inicio y/o final del clip. | `fadeInSec`, `fadeOutSec` (`0–3s`) | Interpolación `opacity` / FFmpeg `fade=t=in`, `fade=t=out` |
| **Transición entre clips** | Paso animado entre dos clips contiguos en la misma pista: Disolvencia (*Dissolve*), Deslizamiento (*Slide* izq/der/arr/abj), Barrido (*Wipe*), Apertura circular y Giro en espiral. | `transitionType`, `durationSec` (`0.3–2s`) | CSS `transform` / `clip-path` / `opacity` en ventana de solapamiento / FFmpeg `xfade` |

---

### 2.5. Partículas y Capas Ambientales *(Fase posterior)*
| Efecto | Descripción y comportamiento esperado | Parámetros | Implementación (Preview / FFmpeg) |
| :--- | :--- | :--- | :--- |
| **Lluvia** | Gotas cayendo superpuestas sobre el clip. | `rainIntensity` (`0–100%`) | Overlay animado `<canvas>` / filtro/overlay FFmpeg |
| **Estrellas / Destellos** | Partículas luminosas parpadeantes sobre el clip. | `starsIntensity` (`0–100%`) | Overlay animado `<canvas>` / overlay FFmpeg |

### 2.6. Efectos Modernos y Velocidad
| Efecto | Descripción y comportamiento esperado | Parámetros | Implementación (Preview / FFmpeg) |
| :--- | :--- | :--- | :--- |
| **Viñeta (Bordes)** | Oscurecimiento radial suave en las esquinas y bordes del clip. | `vignetteIntensity` (`10–100%`) | Gradiente radial CSS / FFmpeg `vignette` |
| **Temblor (Shake)** | Vibración dinámica de cámara en X/Y y rotación leve. | `shakeIntensity` (`5–100%`), `shakeSpeed` (`1–10`) | `transform` animado / `overlay` animado |
| **Glitch / RGB Split** | Separación horizontal de canales rojo y azul. | `glitchIntensity` (`10–100%`) | Filtro SVG `<feColorMatrix>` + `<feOffset>` / FFmpeg `rgbashift` |
| **Marco / Bordes** | Redondeo de esquinas y borde sólido configurable (ideal PiP/Reacción). | `frameRadius` (`0–50%`), `frameBorderWidth` (`0–20px`), `frameBorderColor` | CSS `borderRadius` + `border` / FFmpeg `drawbox` + `alphamerge` |
| **Velocidad** | Cámara lenta o rápida (`0.1x–400x`) ajustando duración del clip y audio (`atempo`). Arriba de `16x` silencia el audio automáticamente. | `speed` (`0.1–400`) | `playbackRate` (`≤16x`) o seek (`>16x`) / FFmpeg `setpts` + `atempo` |

---

## 3. Orden Recomendado de Implementación
1. **Fase 1 (Base + Transformaciones y Color):** pestaña **Efectos**, controles en `StyleInspector`, **Rotar**, **Voltear**, **Blanco y negro / Sepia / Brillo / Contraste / Saturación / Blur**, **Fade In / Fade Out** y **Zoom animado**.
2. **Fase 2 (Avanzados de composición):** **Cuadrícula / Mosaico (`4 / 8 / 16`)** y **Croma (Chroma Key)**.
3. **Fase 3 (Transiciones entre clips y Partículas):** **Transiciones (`xfade`)** entre clips contiguos y overlays de **Lluvia / Estrellas**.
