# Plan de Pruebas de Efectos y Transiciones — CinemaCW

Documento de verificación funcional y de exportación para los efectos y transiciones implementados en `feat/efectos-transiciones` (según [EFECTOS_Y_TRANSICIONES.md](./EFECTOS_Y_TRANSICIONES.md)).

## Criterio General de Aceptación
Cada efecto o transición debe:
1. Aplicarse desde la pestaña **Efectos** (panel izquierdo) o desde el **Inspector** (panel derecho).
2. Reflejarse en tiempo real en el **Previsualizador**.
3. Mantener consistencia al exportar a **MP4**.
4. Soportar **Deshacer / Rehacer** (`Ctrl + Z` / `Ctrl + Y`) y guardarse/recuperarse en proyectos **`.ccw`**.

---

## Convenciones de Estado

Copia y pega el estado correspondiente en la columna **Estado** de cada caso:

* `🟢 Pasa` — Funciona correctamente según el resultado esperado.
* `🔴 Falla` — No cumple el resultado esperado (detallar en **Observaciones**).
* `🔵 Pendiente` — Aún no ejecutado en la versión actual.
* `🟡 Parcial` — Funciona parcialmente (ej. correcto en preview pero falla al exportar, o viceversa).

---

## Casos de Prueba por Efecto

| ID | Efecto / Transición | Precondiciones | Pasos de prueba | Resultado esperado (Preview y Exportación) | Estado | Observaciones |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **CE-001** | **Rotar video** (`+90°`, `-90°`, ángulo libre) | Clip de video o imagen seleccionado en el timeline. | Aplicar **Rotar +90°** desde Efectos; ajustar slider de rotación en el Inspector; exportar a MP4. | El clip gira exactamente el ángulo indicado en el previsualizador y en el `.mp4` exportado. | `🟢 Pasa` | — |
| **CE-002** | **Voltear / Espejo** (Horizontal y Vertical) | Clip visual seleccionado. | Activar **Espejo H** y luego **Espejo V**; exportar. | La imagen se invierte horizontal/verticalmente tanto en vivo como en la exportación. | `🟢 Pasa` | — |
| **CE-003** | **Zoom animado** (`Acercar` / `Alejar`) | Clip de ≥3s en el timeline. | Aplicar **Zoom Acercar** (30%) y reproducir de inicio a fin; probar **Zoom Alejar**; exportar. | La escala aumenta (o disminuye) progresivamente durante el clip en preview y MP4. | `🟢 Pasa` | — |
| **CE-004** | **Cuadrícula / Mosaico** (`4`, `8`, `9`, `16`) | Clip visual seleccionado. | Probar **Mosaico 4 (2×2)**, **8 (4×2)**, **9 (3×3)** y **16 (4×4)**; exportar uno de ellos. | El clip se divide en la cuadrícula exacta de copias simultáneas en preview y en el `.mp4`. | `🟢 Pasa` | Para una version futura: Agregar bordes entre mosaicos con la posibilidad de elegir colores personalizados |
| **CE-005** | **Filtros de Color** (`B/N`, `Sepia`, `Brillo`, `Contraste`, `Saturación`) | Clip visual seleccionado. | Activar **Blanco y Negro**, luego probar **Sepia** y mover los sliders de Brillo/Contraste/Saturación; exportar. | Los colores cambian en tiempo real en preview y coinciden en el `.mp4`. | `🟢 Pasa` | — |
| **CE-006** | **Desenfoque (`Blur`)** | Clip visual seleccionado. | Aplicar **Desenfoque** y ajustar intensidad (`0–20 px`); exportar. | El clip se difumina proporcionalmente en preview y exportación. | `🟢 Pasa` | — |
| **CE-007** | **Croma (Chroma Key)** | Clip con fondo verde/azul en pista superior (`Video 2`) y fondo en `Video 1`. | Activar **Croma Verde** (o selector de color) y ajustar tolerancia; reproducir y exportar. | El color clave se vuelve transparente revelando la pista inferior en preview y en el `.mp4`. | `🟢 Pasa` | — |
| **CE-008** | **Fade In / Fade Out** | Clip de ≥3s en el timeline. | Configurar `Fade In: 0.8s` y `Fade Out: 0.8s`; reproducir inicio/fin y exportar. | El clip aparece y desaparece suavemente por opacidad al principio y al final. | `🟢 Pasa` | — |
| **CE-009** | **Transiciones tipo diapositiva** (`Disolvencia`, `Slide`, `Wipe`, `Circular`, `Espiral`) | Clip visual de ≥3s seleccionado. | Probar cada transición desde Efectos y ajustar duración (`0.8s`); reproducir desde el inicio del clip y exportar. | La entrada del clip ejecuta la animación elegida en preview y en el `.mp4`. | `🟢 Pasa` | — |
| **CE-010** | **Partículas** (`Lluvia` y `Estrellas`) | Clip visual seleccionado. | Activar **Lluvia** y/o **Estrellas** y ajustar intensidad (`%`); reproducir y exportar. | Se observan gotas cayendo o destellos parpadeantes sobre el clip en preview y exportación. | `🟢 Pasa` | Se recomienda implementar mejoras para hacerlas mas realistas |
| **CE-011** | **Historial (`Ctrl+Z` / `Ctrl+Y`) y Limpieza** | Clip con varios efectos aplicados. | Pulsar **Limpiar** (en Efectos) o **Restablecer** (en Inspector); luego pulsar `Ctrl+Z` y `Ctrl+Y`. | Se quitan los efectos; `Ctrl+Z` los restaura y `Ctrl+Y` vuelve a limpiarlos. | `🟢 Pasa` | — |
| **CE-012** | **Persistencia en `.ccw`** | Proyecto con efectos configurados. | Guardar proyecto (`.ccw`), cerrar/limpiar o reabrir el `.ccw`. | Todos los efectos y parámetros del clip se cargan intactos al abrir el proyecto. | `🟢 Pasa` | — |
| **CE-013** | **Viñeta (Bordes)** | Clip de video activo. | Añadir **Viñeta**, ajustar intensidad `10–100%` y exportar. | Las esquinas y bordes se oscurecen gradualmente tanto en preview como en el MP4. | `🟢 Pasa`` | — |
| **CE-014** | **Temblor (Shake)** | Clip de video activo. | Añadir **Temblor**, ajustar intensidad/velocidad, reproducir y exportar. | El clip vibra suavemente en X/Y/rotación sincronizado con la reproducción y exportación. | `🟢 Pasa` | — |
| **CE-015** | **Glitch / RGB Split** | Clip de video o imagen activo. | Añadir **Glitch / RGB Split**, ajustar intensidad y exportar. | Los canales rojo y azul se desfasan horizontalmente en preview y en el MP4 (`rgbashift`). | `🟡 Parcial` | Divide los canales pero el resultado no es muy agradable a la vista |
| **CE-016** | **Marco / Bordes** | Clip superpuesto en pista superior. | Añadir **Marco / Bordes**, ajustar redondeo, grosor y color, y exportar. | El clip muestra esquinas redondeadas y borde de color en preview y exportación. | `🟢 Pasa` | — |
| **CE-017** | **Velocidad (`0.1x–400x`)** | Clip de video con audio. | Probar `0.5x`, `2x` y `50x` (o `400x`), revisar duración en timeline y exportar. | La duración del clip se recalcula en el timeline; hasta `16x` conserva audio ajustado y arriba de `16x` silencia el audio automáticamente. | `🟢 Pasa` | — |
