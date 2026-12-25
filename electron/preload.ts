import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  CinemaProjectFile,
  ExportRequest,
  LoadedProjectResult,
  MediaItem,
  TimelineWhisperOptions,
  UpdateInfo,
  WhisperOptions,
  WhisperSegment,
} from '../src/types/editor';

export interface ElectronAPI {
  openMediaDialog: () => Promise<MediaItem[]>;
  importPaths: (filePaths: string[]) => Promise<MediaItem[]>;
  checkMediaPaths: (filePaths: string[]) => Promise<{ existing: string[]; missing: string[] }>;
  getPathForFile: (file: File) => string;
  saveExportDialog: (defaultName: string) => Promise<string | null>;
  runWhisper: (opts: WhisperOptions) => Promise<{ language: string; segments: WhisperSegment[] }>;
  runWhisperTimeline: (
    opts: TimelineWhisperOptions
  ) => Promise<{ language: string; segments: WhisperSegment[]; cancelled?: boolean }>;
  cancelWhisper: () => Promise<void>;
  onWhisperStatus: (cb: (msg: string) => void) => () => void;
  exportVideo: (req: ExportRequest) => Promise<string | null>;
  cancelExport: () => Promise<void>;
  onExportProgress: (cb: (pct: number) => void) => () => void;
  onOpenShortcuts: (cb: () => void) => () => void;
  onUndo: (cb: () => void) => () => void;
  onRedo: (cb: () => void) => () => void;
  saveProjectDialog: (defaultName?: string) => Promise<string | null>;
  writeProjectFile: (filePath: string, data: CinemaProjectFile) => Promise<void>;
  openProjectDialog: () => Promise<LoadedProjectResult | null>;
  writeAutosave: (data: CinemaProjectFile) => Promise<void>;
  checkAutosave: () => Promise<{ project: CinemaProjectFile; missingMediaPaths: string[] } | null>;
  clearAutosave: () => Promise<void>;
  onOpenProject: (cb: () => void) => () => void;
  onSaveProject: (cb: () => void) => () => void;
  onSaveProjectAs: (cb: () => void) => () => void;
  onRefreshMedia: (cb: () => void) => () => void;
  checkForUpdates: () => Promise<UpdateInfo | null>;
  openExternalUrl: (url: string) => Promise<void>;
  onCheckUpdates: (cb: () => void) => () => void;
  onToggleCanvasGuide: (cb: (enabled: boolean) => void) => () => void;
  onSetCanvasGuideColor: (cb: (color: string) => void) => () => void;
  onSetCanvasGuideWidth: (cb: (width: number) => void) => () => void;
  onOpenCanvasGuidePicker: (cb: () => void) => () => void;
  setProjectDirty: (dirty: boolean) => void;
  confirmAppClose: () => void;
  onSaveAndClose: (cb: () => void) => () => void;
}

const api: ElectronAPI = {
  openMediaDialog: () => ipcRenderer.invoke('media:openDialog'),
  importPaths: (filePaths: string[]) => ipcRenderer.invoke('media:importPaths', filePaths),
  checkMediaPaths: (filePaths: string[]) => ipcRenderer.invoke('media:checkPaths', filePaths),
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
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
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
  saveProjectDialog: (defaultName?: string) =>
    ipcRenderer.invoke('project:saveDialog', defaultName),
  writeProjectFile: (filePath: string, data: CinemaProjectFile) =>
    ipcRenderer.invoke('project:write', filePath, data),
  openProjectDialog: () => ipcRenderer.invoke('project:openDialog'),
  writeAutosave: (data: CinemaProjectFile) => ipcRenderer.invoke('project:autosaveWrite', data),
  checkAutosave: () => ipcRenderer.invoke('project:autosaveCheck'),
  clearAutosave: () => ipcRenderer.invoke('project:autosaveClear'),
  onOpenProject: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:openProject', handler);
    return () => ipcRenderer.removeListener('menu:openProject', handler);
  },
  onSaveProject: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:saveProject', handler);
    return () => ipcRenderer.removeListener('menu:saveProject', handler);
  },
  onSaveProjectAs: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:saveProjectAs', handler);
    return () => ipcRenderer.removeListener('menu:saveProjectAs', handler);
  },
  onRefreshMedia: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:refreshMedia', handler);
    return () => ipcRenderer.removeListener('menu:refreshMedia', handler);
  },
  checkForUpdates: () => ipcRenderer.invoke('app:checkUpdates'),
  openExternalUrl: (url: string) => ipcRenderer.invoke('app:openExternal', url),
  onCheckUpdates: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:checkUpdates', handler);
    return () => ipcRenderer.removeListener('menu:checkUpdates', handler);
  },
  setProjectDirty: (dirty: boolean) => ipcRenderer.send('project:setDirty', dirty),
  confirmAppClose: () => ipcRenderer.send('app:confirmClose'),
  onSaveAndClose: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('app:saveAndClose', handler);
    return () => ipcRenderer.removeListener('app:saveAndClose', handler);
  },
  onToggleCanvasGuide: (cb: (enabled: boolean) => void) => {
    const handler = (_: unknown, enabled: boolean) => cb(enabled);
    ipcRenderer.on('menu:toggleCanvasGuide', handler);
    return () => ipcRenderer.removeListener('menu:toggleCanvasGuide', handler);
  },
  onSetCanvasGuideColor: (cb: (color: string) => void) => {
    const handler = (_: unknown, color: string) => cb(color);
    ipcRenderer.on('menu:setCanvasGuideColor', handler);
    return () => ipcRenderer.removeListener('menu:setCanvasGuideColor', handler);
  },
  onSetCanvasGuideWidth: (cb: (width: number) => void) => {
    const handler = (_: unknown, width: number) => cb(width);
    ipcRenderer.on('menu:setCanvasGuideWidth', handler);
    return () => ipcRenderer.removeListener('menu:setCanvasGuideWidth', handler);
  },
  onOpenCanvasGuidePicker: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:openCanvasGuidePicker', handler);
    return () => ipcRenderer.removeListener('menu:openCanvasGuidePicker', handler);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
