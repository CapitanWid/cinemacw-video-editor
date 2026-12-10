import { app, BrowserWindow, dialog, ipcMain, Menu, protocol } from 'electron';
import { ChildProcess, execFile, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { exportProject, renderTimelineAudioWav } from './ffmpegExporter';
import type { ExportRequest, MediaItem, TimelineWhisperOptions, WhisperOptions } from '../src/types/editor';

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let activeWhisperProc: ChildProcess | null = null;
let whisperCancelled = false;

function buildSpanishMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Archivo',
      submenu: [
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
        { label: 'Recargar', role: 'reload' },
        { label: 'Herramientas de desarrollo', role: 'toggleDevTools' },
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
          label: 'Acerca de CinemaCW',
          click: () => {
            if (!mainWindow) return;
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Acerca de CinemaCW',
              message: 'CinemaCW — Editor de Video Local',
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
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0d1117',
    title: 'CinemaCW — Editor de Video',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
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
    const filePath = decodeURIComponent(request.url.replace('media://', ''));
    callback({ path: filePath });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function extractVideoThumbnail(filePath: string, seekSec: number): Promise<string | undefined> {
  return new Promise((resolve) => {
    const proc = spawn(
      'ffmpeg',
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

async function probeMediaFile(filePath: string): Promise<MediaItem> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);
  const info = JSON.parse(stdout);
  const streams: Array<{ codec_type: string; width?: number; height?: number }> = info.streams || [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  const rawDuration = Number(info.format?.duration || 5);
  const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 5;

  let thumbnail: string | undefined;
  if (videoStream) {
    thumbnail = await extractVideoThumbnail(filePath, Math.min(0.5, duration / 2));
    if (!thumbnail) {
      thumbnail = await extractVideoThumbnail(filePath, 0);
    }
  }

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: path.basename(filePath),
    path: filePath,
    type: videoStream ? 'video' : 'audio',
    duration,
    width: videoStream?.width,
    height: videoStream?.height,
    hasAudio: Boolean(audioStream),
    thumbnail,
  };
}

const SUPPORTED_EXTS = new Set([
  '.mp4', '.mov', '.mkv', '.webm', '.avi', '.mp3', '.wav', '.aac', '.m4a', '.ogg',
]);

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
    title: 'Importar videos o audios',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Multimedia (Video y Audio)',
        extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'mp3', 'wav', 'aac', 'm4a', 'ogg'],
      },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) return [];
  return probeMultiplePaths(result.filePaths);
});

ipcMain.handle('media:importPaths', async (_evt, filePaths: string[]) => {
  return probeMultiplePaths(filePaths);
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
  const scriptPath = app.isPackaged
    ? path.join(process.resourcesPath, 'scripts', 'transcribe_whisper.py')
    : path.join(__dirname, '..', '..', 'scripts', 'transcribe_whisper.py');

  return new Promise((resolve, reject) => {
    if (whisperCancelled) {
      resolve({ language: '', segments: [], cancelled: true });
      return;
    }

    const proc = spawn(
      'python',
      [scriptPath, '--input', filePath, '--model', model, '--language', language],
      { windowsHide: true }
    );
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

ipcMain.handle('export:run', async (_evt, req: ExportRequest) => {
  return exportProject(req, (pct) => {
    if (mainWindow) {
      mainWindow.webContents.send('export:progress', pct);
    }
  });
});
