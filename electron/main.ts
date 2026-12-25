import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, protocol, shell } from 'electron';
import { ChildProcess, execFile, spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { getFfmpegPath, getFfprobePath, getWhisperCommand } from './binPaths';
import { cancelActiveExport, exportProject, renderTimelineAudioWav } from './ffmpegExporter';
import type {
  CinemaProjectFile,
  ExportRequest,
  LoadedProjectResult,
  MediaItem,
  TimelineWhisperOptions,
  UpdateInfo,
  WhisperOptions,
} from '../src/types/editor';

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let hasUnsavedChanges = false;
let forceCloseWindow = false;
let activeWhisperProc: ChildProcess | null = null;
let whisperCancelled = false;

function buildSpanishMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Archivo',
      submenu: [
        {
          label: 'Abrir proyecto...',
          accelerator: 'CmdOrCtrl+O',
          registerAccelerator: false,
          click: () => {
            mainWindow?.webContents.send('menu:openProject');
          },
        },
        {
          label: 'Guardar proyecto',
          accelerator: 'CmdOrCtrl+S',
          registerAccelerator: false,
          click: () => {
            mainWindow?.webContents.send('menu:saveProject');
          },
        },
        {
          label: 'Guardar proyecto como...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => {
            mainWindow?.webContents.send('menu:saveProjectAs');
          },
        },
        { type: 'separator' },
        {
          label: 'Importar medios...',
          accelerator: 'CmdOrCtrl+I',
          click: () => {
            mainWindow?.webContents.send('menu:import');
          },
        },
        { type: 'separator' },
        { label: 'Salir', role: 'quit', accelerator: 'Alt+F4' },
      ],
    },
    {
      label: 'Editar',
      submenu: [
        {
          label: 'Deshacer',
          accelerator: 'CmdOrCtrl+Z',
          registerAccelerator: false,
          click: () => {
            mainWindow?.webContents.send('menu:undo');
          },
        },
        {
          label: 'Rehacer',
          accelerator: 'CmdOrCtrl+Y',
          registerAccelerator: false,
          click: () => {
            mainWindow?.webContents.send('menu:redo');
          },
        },
        { type: 'separator' },
        { label: 'Cortar', role: 'cut' },
        { label: 'Copiar', role: 'copy' },
        { label: 'Pegar', role: 'paste' },
        { label: 'Seleccionar todo', role: 'selectAll' },
      ],
    },
    {
      label: 'Ver',
      submenu: [
        {
          label: 'Recargar medios',
          click: () => {
            mainWindow?.webContents.send('menu:refreshMedia');
          },
        },
        ...(!app.isPackaged
          ? [
              { type: 'separator' as const },
              { label: 'Recargar', role: 'reload' as const },
              { label: 'Herramientas de desarrollo', role: 'toggleDevTools' as const },
            ]
          : []),
        { type: 'separator' },
        { label: 'Acercar', role: 'zoomIn' },
        { label: 'Alejar', role: 'zoomOut' },
        { label: 'Tamaño real', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Pantalla completa', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Configuración',
      submenu: [
        {
          label: 'Atajos de teclado...',
          click: () => {
            mainWindow?.webContents.send('menu:openShortcuts');
          },
        },
        { type: 'separator' },
        {
          label: 'Guía del lienzo',
          submenu: [
            {
              label: 'Mostrar borde del lienzo',
              type: 'checkbox',
              checked: true,
              click: (menuItem) => {
                mainWindow?.webContents.send('menu:toggleCanvasGuide', menuItem.checked);
              },
            },
            {
              label: 'Grosor del borde',
              submenu: Array.from({ length: 10 }, (_, idx) => {
                const px = idx + 1;
                return {
                  label: `${px} px${px === 2 ? ' (por defecto)' : ''}`,
                  type: 'radio' as const,
                  checked: px === 2,
                  click: () => mainWindow?.webContents.send('menu:setCanvasGuideWidth', px),
                };
              }),
            },
            { type: 'separator' },
            {
              label: 'Color: Amarillo (por defecto)',
              type: 'radio',
              checked: true,
              click: () => mainWindow?.webContents.send('menu:setCanvasGuideColor', '#facc15'),
            },
            {
              label: 'Color: Cian',
              type: 'radio',
              click: () => mainWindow?.webContents.send('menu:setCanvasGuideColor', '#38bdf8'),
            },
            {
              label: 'Color: Verde',
              type: 'radio',
              click: () => mainWindow?.webContents.send('menu:setCanvasGuideColor', '#4ade80'),
            },
            {
              label: 'Color: Rojo',
              type: 'radio',
              click: () => mainWindow?.webContents.send('menu:setCanvasGuideColor', '#f87171'),
            },
            {
              label: 'Color: Blanco',
              type: 'radio',
              click: () => mainWindow?.webContents.send('menu:setCanvasGuideColor', '#ffffff'),
            },
            { type: 'separator' },
            {
              label: 'Color personalizado...',
              click: () => mainWindow?.webContents.send('menu:openCanvasGuidePicker'),
            },
          ],
        },
      ],
    },
    {
      label: 'Ventana',
      submenu: [
        { label: 'Minimizar', role: 'minimize' },
        { label: 'Cerrar', role: 'close' },
      ],
    },
    {
      label: 'Ayuda',
      submenu: [
        {
          label: 'Buscar actualizaciones...',
          click: () => {
            mainWindow?.webContents.send('menu:checkUpdates');
          },
        },
        {
          label: 'Actualizar',
          submenu: [
            {
              label: 'Descarga directa (.exe)',
              click: async () => {
                const info = await checkForUpdates();
                await shell.openExternal(info?.downloadUrl || GITHUB_RELEASES_PAGE);
              },
            },
            {
              label: 'Abrir Releases en GitHub',
              click: async () => {
                await shell.openExternal(GITHUB_RELEASES_PAGE);
              },
            },
          ],
        },
        { type: 'separator' },
        {
          label: 'Acerca de CinemaCW',
          click: () => {
            if (!mainWindow) return;
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Acerca de CinemaCW',
              message: `CinemaCW v${app.getVersion()} — Editor de Video Local`,
              detail: 'Edición multipista en formato horizontal y vertical, exportación HD con FFmpeg y subtítulos locales con Whisper.',
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  forceCloseWindow = false;
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0d1117',
    title: `CinemaCW v${app.getVersion()} — Editor de Video`,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });

  mainWindow.on('page-title-updated', (e) => {
    e.preventDefault();
  });

  mainWindow.on('close', (e) => {
    if (forceCloseWindow || !hasUnsavedChanges || !mainWindow) return;
    e.preventDefault();
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['Guardar', 'No guardar', 'Cancelar'],
      defaultId: 0,
      cancelId: 2,
      title: 'Guardar cambios',
      message: '¿Deseas guardar el proyecto antes de cerrar CinemaCW?',
      detail: 'Si sales sin guardar, se perderán los cambios realizados.',
    });
    if (choice === 1) {
      forceCloseWindow = true;
      mainWindow.close();
    } else if (choice === 0) {
      mainWindow.webContents.send('app:saveAndClose');
    }
  });

  if (process.env.VITE_DEV_SERVER_URL || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

app.whenReady().then(() => {
  buildSpanishMenu();

  protocol.registerFileProtocol('media', (request, callback) => {
    const rawUrl = request.url.replace('media://', '').split('?')[0];
    const filePath = decodeURIComponent(rawUrl);
    callback({ path: filePath });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

ipcMain.on('project:setDirty', (_event, dirty: boolean) => {
  hasUnsavedChanges = Boolean(dirty);
});

ipcMain.on('app:confirmClose', () => {
  forceCloseWindow = true;
  mainWindow?.close();
});

app.on('before-quit', () => {
  const autosavePath = getAutosavePath();
  if (fs.existsSync(autosavePath)) {
    try {
      fs.unlinkSync(autosavePath);
    } catch {
      // Ignoramos si no se pudo limpiar al salir
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function extractImageThumbnail(filePath: string): Promise<string | undefined> {
  try {
    const img = nativeImage.createFromPath(filePath);
    if (!img.isEmpty()) {
      return Promise.resolve(img.resize({ width: 160 }).toDataURL());
    }
  } catch {
    // Fallback a FFmpeg si nativeImage no soporta el formato (ej. algún WebP)
  }
  return new Promise((resolve) => {
    const proc = spawn(
      getFfmpegPath(),
      [
        '-i',
        filePath,
        '-frames:v',
        '1',
        '-vf',
        'scale=160:-2,format=yuv420p',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        'pipe:1',
      ],
      { windowsHide: true }
    );
    const chunks: Buffer[] = [];
    proc.stdout.on('data', (d: Buffer) => chunks.push(d));
    proc.on('error', () => resolve(undefined));
    proc.on('close', (code) => {
      if (code === 0 && chunks.length > 0) {
        const b64 = Buffer.concat(chunks).toString('base64');
        resolve(`data:image/jpeg;base64,${b64}`);
      } else {
        resolve(undefined);
      }
    });
  });
}

function extractVideoThumbnail(filePath: string, seekSec: number): Promise<string | undefined> {
  return new Promise((resolve) => {
    const proc = spawn(
      getFfmpegPath(),
      [
        '-ss',
        String(seekSec),
        '-i',
        filePath,
        '-frames:v',
        '1',
        '-vf',
        'scale=160:-1',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-q:v',
        '5',
        '-',
      ],
      { windowsHide: true }
    );
    const chunks: Buffer[] = [];
    proc.stdout.on('data', (c: Buffer) => chunks.push(c));
    proc.on('error', () => resolve(undefined));
    proc.on('close', (code) => {
      if (code === 0 && chunks.length > 0) {
        const b64 = Buffer.concat(chunks).toString('base64');
        resolve(`data:image/jpeg;base64,${b64}`);
      } else {
        resolve(undefined);
      }
    });
  });
}

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif']);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.flv', '.ts', '.wmv']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.aac', '.m4a', '.ogg', '.flac', '.opus', '.wma', '.aiff']);
const SUPPORTED_EXTS = new Set([...IMAGE_EXTS, ...VIDEO_EXTS, ...AUDIO_EXTS]);

async function createPreviewProxy(filePath: string): Promise<string | undefined> {
  try {
    const stat = fs.statSync(filePath);
    const hash = crypto
      .createHash('sha1')
      .update(`${filePath}::${stat.size}::${stat.mtimeMs}`)
      .digest('hex')
      .slice(0, 16);
    const cacheDir = path.join(app.getPath('userData'), 'preview-cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    const proxyPath = path.join(cacheDir, `v4_${hash}.webm`);
    if (fs.existsSync(proxyPath)) {
      return proxyPath;
    }

    return await new Promise((resolve) => {
      const proc = spawn(
        getFfmpegPath(),
        [
          '-y',
          '-i',
          filePath,
          '-map',
          '0:v:0',
          '-map',
          '0:a?',
          '-vf',
          "scale='if(gt(iw,ih),min(720,iw),-2)':'if(gt(iw,ih),-2,min(720,ih))'",
          '-r',
          '30',
          '-c:v',
          'libvpx',
          '-deadline',
          'realtime',
          '-cpu-used',
          '8',
          '-crf',
          '28',
          '-b:v',
          '1500k',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'libvorbis',
          '-q:a',
          '3',
          proxyPath,
        ],
        { windowsHide: true }
      );
      proc.on('error', () => resolve(undefined));
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(proxyPath)) {
          resolve(proxyPath);
        } else {
          resolve(undefined);
        }
      });
    });
  } catch {
    return undefined;
  }
}

async function probeMediaFile(filePath: string): Promise<MediaItem> {
  const ext = path.extname(filePath).toLowerCase();
  const isImage = IMAGE_EXTS.has(ext);
  const { stdout } = await execFileAsync(getFfprobePath(), [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);
  const info = JSON.parse(stdout);
  const streams: Array<{
    codec_type: string;
    codec_name?: string;
    pix_fmt?: string;
    width?: number;
    height?: number;
  }> = info.streams || [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  const rawDuration = Number(info.format?.duration || 0);
  const duration = isImage
    ? ext === '.gif' && Number.isFinite(rawDuration) && rawDuration > 0.2
      ? rawDuration
      : 5
    : Number.isFinite(rawDuration) && rawDuration > 0
      ? rawDuration
      : 5;

  let thumbnail: string | undefined;
  if (isImage) {
    thumbnail = await extractImageThumbnail(filePath);
  } else if (videoStream) {
    thumbnail = await extractVideoThumbnail(filePath, Math.min(0.5, duration / 2));
    if (!thumbnail) {
      thumbnail = await extractVideoThumbnail(filePath, 0);
    }
  }

  let previewPath: string | undefined;
  if (!isImage && videoStream) {
    const codec = (videoStream.codec_name || '').toLowerCase();
    const pixFmt = (videoStream.pix_fmt || '').toLowerCase();
    const needsProxy =
      ext === '.mov' || codec === 'hevc' || codec === 'h265' || codec === 'prores' || pixFmt.includes('10');
    if (needsProxy) {
      previewPath = await createPreviewProxy(filePath);
    }
  }

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: path.basename(filePath),
    path: filePath,
    type: isImage ? 'image' : videoStream ? 'video' : 'audio',
    duration,
    width: videoStream?.width,
    height: videoStream?.height,
    hasAudio: isImage ? false : Boolean(audioStream),
    thumbnail,
    previewPath,
  };
}

async function probeMultiplePaths(filePaths: string[]): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  for (const fp of filePaths) {
    const ext = path.extname(fp).toLowerCase();
    if (!SUPPORTED_EXTS.has(ext)) continue;
    try {
      const probed = await probeMediaFile(fp);
      items.push(probed);
    } catch (err) {
      console.error('Error analizando archivo:', fp, err);
    }
  }
  return items;
}

ipcMain.handle('media:openDialog', async () => {
  if (!mainWindow) return [];
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar medios (Video, Imagen, GIF o Audio)',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Todos los medios soportados',
        extensions: [
          'mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'flv', 'ts', 'wmv',
          'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif',
          'mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus', 'wma', 'aiff',
        ],
      },
      { name: 'Videos', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'flv', 'ts', 'wmv'] },
      { name: 'Imágenes y GIFs', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] },
      { name: 'Audios', extensions: ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus', 'wma', 'aiff'] },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) return [];
  return probeMultiplePaths(result.filePaths);
});

ipcMain.handle('media:importPaths', async (_evt, filePaths: string[]) => {
  return probeMultiplePaths(filePaths);
});

ipcMain.handle('media:checkPaths', async (_evt, filePaths: string[]) => {
  const existing: string[] = [];
  const missing: string[] = [];
  for (const fp of filePaths) {
    if (typeof fp === 'string' && fs.existsSync(fp)) {
      existing.push(fp);
    } else if (typeof fp === 'string') {
      missing.push(fp);
    }
  }
  return { existing, missing };
});

ipcMain.handle('export:saveDialog', async (_evt, defaultName: string) => {
  if (!mainWindow) return null;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar video exportado',
    defaultPath: defaultName,
    filters: [{ name: 'Video MP4', extensions: ['mp4'] }],
  });
  return result.canceled ? null : result.filePath || null;
});

function executeWhisperScript(
  filePath: string,
  model: WhisperOptions['model'],
  language: WhisperOptions['language']
): Promise<{ language: string; segments: Array<{ start: number; end: number; text: string }>; cancelled?: boolean }> {
  const { command, args } = getWhisperCommand(filePath, model, language);

  return new Promise((resolve, reject) => {
    if (whisperCancelled) {
      resolve({ language: '', segments: [], cancelled: true });
      return;
    }

    const proc = spawn(command, args, { windowsHide: true });
    activeWhisperProc = proc;

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (d: Buffer) => {
      stdout += d.toString();
    });

    proc.stderr.on('data', (d: Buffer) => {
      const chunk = d.toString();
      stderr += chunk;
      chunk
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((line) => {
          try {
            const parsed = JSON.parse(line);
            if (parsed.type === 'status' && mainWindow) {
              mainWindow.webContents.send('whisper:status', parsed.message);
            }
          } catch {
            // ignore non-json stderr logs
          }
        });
    });

    proc.on('error', (err) => {
      activeWhisperProc = null;
      if (whisperCancelled) {
        resolve({ language: '', segments: [], cancelled: true });
      } else {
        reject(err);
      }
    });

    proc.on('close', (code) => {
      activeWhisperProc = null;
      if (whisperCancelled) {
        resolve({ language: '', segments: [], cancelled: true });
        return;
      }
      if (code !== 0) {
        reject(new Error(`Whisper falló (código ${code}): ${stderr.slice(-1000)}`));
        return;
      }
      try {
        const data = JSON.parse(stdout.trim());
        resolve(data);
      } catch (e) {
        reject(new Error(`No se pudo leer la salida de Whisper: ${String(e)}`));
      }
    });
  });
}

ipcMain.handle('whisper:cancel', async () => {
  whisperCancelled = true;
  if (activeWhisperProc && activeWhisperProc.pid) {
    try {
      spawn('taskkill', ['/pid', String(activeWhisperProc.pid), '/T', '/F'], { windowsHide: true });
    } catch {
      activeWhisperProc.kill();
    }
    activeWhisperProc = null;
  }
});

ipcMain.handle('whisper:transcribe', async (_evt, opts: WhisperOptions) => {
  whisperCancelled = false;
  return executeWhisperScript(opts.filePath, opts.model, opts.language);
});

ipcMain.handle('whisper:transcribeTimeline', async (_evt, opts: TimelineWhisperOptions) => {
  whisperCancelled = false;
  const tmpWav = path.join(os.tmpdir(), `cinemacw_whisper_tl_${Date.now()}.wav`);
  try {
    if (mainWindow) {
      mainWindow.webContents.send('whisper:status', 'Mezclando audio de la línea de tiempo...');
    }
    const hasAudio = await renderTimelineAudioWav(opts.videoClips, opts.audioClips, tmpWav);
    if (whisperCancelled) {
      return { language: '', segments: [], cancelled: true };
    }
    if (!hasAudio) {
      return { language: 'none', segments: [] };
    }
    return await executeWhisperScript(tmpWav, opts.model, opts.language);
  } finally {
    if (fs.existsSync(tmpWav)) {
      fs.unlinkSync(tmpWav);
    }
  }
});

function getAutosavePath(): string {
  return path.join(app.getPath('userData'), 'autosave.ccw');
}

function parseProjectJson(raw: string): {
  project: CinemaProjectFile;
  missingMediaPaths: string[];
} {
  const parsed = JSON.parse(raw) as Partial<CinemaProjectFile>;
  if (
    !parsed ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.tracks) ||
    !Array.isArray(parsed.videoClips) ||
    !Array.isArray(parsed.audioClips) ||
    !Array.isArray(parsed.subtitles) ||
    !Array.isArray(parsed.mediaItems)
  ) {
    throw new Error('El archivo no tiene un formato válido de proyecto CinemaCW (.ccw).');
  }

  const missingMediaPaths = parsed.mediaItems
    .map((m) => m.path)
    .filter((p) => typeof p === 'string' && !fs.existsSync(p));

  return {
    project: parsed as CinemaProjectFile,
    missingMediaPaths,
  };
}

ipcMain.handle('project:saveDialog', async (_evt, defaultName?: string) => {
  if (!mainWindow) return null;
  const docsDir = app.getPath('documents');
  const fileName = defaultName && defaultName.trim().length > 0 ? defaultName : 'proyecto.ccw';
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar proyecto CinemaCW',
    defaultPath: path.join(docsDir, fileName),
    filters: [{ name: 'Proyecto CinemaCW (*.ccw)', extensions: ['ccw'] }],
  });
  return res.canceled || !res.filePath ? null : res.filePath;
});

ipcMain.handle('project:write', async (_evt, filePath: string, data: CinemaProjectFile) => {
  await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
});

ipcMain.handle('project:openDialog', async (): Promise<LoadedProjectResult | null> => {
  if (!mainWindow) return null;
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir proyecto CinemaCW',
    defaultPath: app.getPath('documents'),
    properties: ['openFile'],
    filters: [{ name: 'Proyecto CinemaCW (*.ccw)', extensions: ['ccw'] }],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  const filePath = res.filePaths[0];
  const raw = await fs.promises.readFile(filePath, 'utf-8');
  const { project, missingMediaPaths } = parseProjectJson(raw);
  return { filePath, project, missingMediaPaths };
});

ipcMain.handle('project:autosaveWrite', async (_evt, data: CinemaProjectFile) => {
  await fs.promises.writeFile(getAutosavePath(), JSON.stringify(data), 'utf-8');
});

ipcMain.handle('project:autosaveCheck', async () => {
  const autosavePath = getAutosavePath();
  if (!fs.existsSync(autosavePath)) return null;
  try {
    const raw = await fs.promises.readFile(autosavePath, 'utf-8');
    return parseProjectJson(raw);
  } catch {
    return null;
  }
});

ipcMain.handle('project:autosaveClear', async () => {
  const autosavePath = getAutosavePath();
  if (fs.existsSync(autosavePath)) {
    await fs.promises.unlink(autosavePath);
  }
});

const GITHUB_RELEASES_API =
  'https://api.github.com/repos/CapitanWid/cinemacw-video-editor/releases/latest';
const GITHUB_RELEASES_PAGE = 'https://github.com/CapitanWid/cinemacw-video-editor/releases';

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

async function checkForUpdates(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'CinemaCW-Updater',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      tag_name?: string;
      name?: string;
      body?: string;
      html_url?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };
    const rawTag = (data.tag_name || '').trim();
    if (!rawTag) return null;

    const currentVersion = app.getVersion();
    const latestVersion = rawTag.replace(/^v/i, '');
    const exeAsset = data.assets?.find(
      (a) => a.browser_download_url && a.name?.toLowerCase().endsWith('.exe')
    );
    const htmlUrl = data.html_url || GITHUB_RELEASES_PAGE;
    const downloadUrl = exeAsset?.browser_download_url || htmlUrl;

    return {
      currentVersion,
      latestVersion,
      releaseName: data.name || `CinemaCW v${latestVersion}`,
      releaseNotes: (data.body || '').trim(),
      htmlUrl,
      downloadUrl,
      hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
    };
  } catch {
    return null;
  }
}

ipcMain.handle('app:checkUpdates', async () => {
  return checkForUpdates();
});

ipcMain.handle('app:openExternal', async (_evt, url: string) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    await shell.openExternal(url);
  }
});

ipcMain.handle('export:run', async (_evt, req: ExportRequest) => {
  return exportProject(req, (pct) => {
    if (mainWindow) {
      mainWindow.webContents.send('export:progress', pct);
    }
  });
});

ipcMain.handle('export:cancel', async () => {
  cancelActiveExport();
});
