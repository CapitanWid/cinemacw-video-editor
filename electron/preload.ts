import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  ExportRequest,
  MediaItem,
  TimelineWhisperOptions,
  WhisperOptions,
  WhisperSegment,
} from '../src/types/editor';

export interface ElectronAPI {
  openMediaDialog: () => Promise<MediaItem[]>;
  importPaths: (filePaths: string[]) => Promise<MediaItem[]>;
  getPathForFile: (file: File) => string;
  saveExportDialog: (defaultName: string) => Promise<string | null>;
  runWhisper: (opts: WhisperOptions) => Promise<{ language: string; segments: WhisperSegment[] }>;
  runWhisperTimeline: (
    opts: TimelineWhisperOptions
  ) => Promise<{ language: string; segments: WhisperSegment[]; cancelled?: boolean }>;
  cancelWhisper: () => Promise<void>;
  onWhisperStatus: (cb: (msg: string) => void) => () => void;
  exportVideo: (req: ExportRequest) => Promise<string>;
  onExportProgress: (cb: (pct: number) => void) => () => void;
  onOpenShortcuts: (cb: () => void) => () => void;
  onUndo: (cb: () => void) => () => void;
  onRedo: (cb: () => void) => () => void;
}

const api: ElectronAPI = {
  openMediaDialog: () => ipcRenderer.invoke('media:openDialog'),
  importPaths: (filePaths: string[]) => ipcRenderer.invoke('media:importPaths', filePaths),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  saveExportDialog: (defaultName: string) => ipcRenderer.invoke('export:saveDialog', defaultName),
  runWhisper: (opts: WhisperOptions) => ipcRenderer.invoke('whisper:transcribe', opts),
  runWhisperTimeline: (opts: TimelineWhisperOptions) =>
    ipcRenderer.invoke('whisper:transcribeTimeline', opts),
  cancelWhisper: () => ipcRenderer.invoke('whisper:cancel'),
  onWhisperStatus: (cb: (msg: string) => void) => {
    const handler = (_: unknown, msg: string) => cb(msg);
    ipcRenderer.on('whisper:status', handler);
    return () => ipcRenderer.removeListener('whisper:status', handler);
  },
  exportVideo: (req: ExportRequest) => ipcRenderer.invoke('export:run', req),
  onExportProgress: (cb: (pct: number) => void) => {
    const handler = (_: unknown, pct: number) => cb(pct);
    ipcRenderer.on('export:progress', handler);
    return () => ipcRenderer.removeListener('export:progress', handler);
  },
  onOpenShortcuts: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:openShortcuts', handler);
    return () => ipcRenderer.removeListener('menu:openShortcuts', handler);
  },
  onUndo: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:undo', handler);
    return () => ipcRenderer.removeListener('menu:undo', handler);
  },
  onRedo: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:redo', handler);
    return () => ipcRenderer.removeListener('menu:redo', handler);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
