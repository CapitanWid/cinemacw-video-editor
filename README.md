# CinemaCW — Editor de Video Local para Windows

Editor de video de escritorio con pistas dinámicas por capas (Video, Audio, Texto/Subtítulos), formato **Horizontal (16:9)** y **Vertical (9:16)**, exportación en **HD / Full HD (MP4)** con FFmpeg y generación automática de subtítulos 100% local con **Whisper**.

---

## Cómo abrir el editor

Abre una terminal (PowerShell) en la carpeta del proyecto ejemplo (`d:\ruta\cinemaCW`) y ejecuta:

```powershell
npm run dev
```

> Si PowerShell te indica que no reconoce `npm`, agrega Node.js a la sesión actual y vuelve a ejecutarlo:
> ```powershell
> $env:Path = "$env:LOCALAPPDATA\Programs\nodejs;$env:Path"
> npm run dev
> ```

---

## Otros comandos útiles

| Comando | Descripción |
| :--- | :--- |
| `npm install` | Instala las dependencias de Node.js (solo la primera vez o al agregar paquetes). |
| `npm run build` | Compila la interfaz (Vite) y el proceso principal de Electron (TypeScript). |
| `npm run package` | Compila el proyecto y genera el instalador `.exe` para Windows en la carpeta `release/`. |

---

## Requisitos del entorno (Windows)

- **Node.js** (v22+ / v26 portátil en `%LOCALAPPDATA%\Programs\nodejs`)
- **FFmpeg y FFprobe** deben estar disponibles en el `PATH`
- **Python 3** con `faster-whisper` instalado (`python -m pip install --user faster-whisper`) para los subtítulos automáticos locales
