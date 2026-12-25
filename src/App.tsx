import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, FolderOpen, Save, Upload, Wand2 } from 'lucide-react';
import { CanvasGuideModal } from './components/CanvasGuideModal';
import { EffectsPanel } from './components/EffectsPanel';
import { ExportModal } from './components/ExportModal';
import { MediaLibrary } from './components/MediaLibrary';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StyleInspector } from './components/StyleInspector';
import { SelectedItemRef, SelectedTarget, Timeline } from './components/Timeline';
import { UpdateModal } from './components/UpdateModal';
import { VideoPreview } from './components/VideoPreview';
import { WhisperModal } from './components/WhisperModal';
import { calcDurationForSpeed } from './config/effectsCatalog';
import {
  getDefaultShortcuts,
  loadShortcuts,
  saveShortcuts,
  type ShortcutActionId,
  type ShortcutBinding,
  type ShortcutMap,
} from './config/shortcuts';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { type TimelineSnapshot, useTimelineHistory } from './hooks/useTimelineHistory';
import type {
  AspectRatio,
  AudioClip,
  CinemaProjectFile,
  ExportResolution,
  FitMode,
  MediaItem,
  SubtitleItem,
  TextStyle,
  Track,
  TrackType,
  UpdateInfo,
  VideoClip,
  VideoEffects,
  WhisperOptions,
} from './types/editor';
import { DEFAULT_TEXT_STYLE } from './utils/stylePresets';

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

const INITIAL_TRACKS: Track[] = [
  { id: 't_sub_1', name: 'Texto 1', type: 'subtitle' },
  { id: 't_vid_2', name: 'Video 2', type: 'video' },
  { id: 't_vid_1', name: 'Video 1', type: 'video' },
  { id: 't_aud_1', name: 'Audio 1', type: 'audio' },
];

export const App: React.FC = () => {
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [tracks, setTracks] = useState<Track[]>(INITIAL_TRACKS);
  const [videoClips, setVideoClips] = useState<VideoClip[]>([]);
  const [audioClips, setAudioClips] = useState<AudioClip[]>([]);
  const [subtitles, setSubtitles] = useState<SubtitleItem[]>([]);

  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [fitMode, setFitMode] = useState<FitMode>('cover');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selected, setSelected] = useState<SelectedTarget>(null);
  const [multiSelected, setMultiSelected] = useState<SelectedItemRef[]>([]);
  const [clipboard, setClipboard] = useState<{
    videos: VideoClip[];
    audios: AudioClip[];
    subtitles: SubtitleItem[];
  } | null>(null);
  const [scrollPlayheadReq, setScrollPlayheadReq] = useState<{
    id: number;
    align: 'start' | 'end' | 'auto';
  } | null>(null);
  const [zoomReq, setZoomReq] = useState<{ id: number; dir: 'in' | 'out' } | null>(null);

  const [whisperModel, setWhisperModel] = useState<WhisperOptions['model']>('small');
  const [whisperLang, setWhisperLang] = useState<WhisperOptions['language']>('es');
  const [whisperBusy, setWhisperBusy] = useState(false);
  const [whisperStatus, setWhisperStatus] = useState('');
  const [showWhisperModal, setShowWhisperModal] = useState(false);

  const [showExport, setShowExport] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const [showShortcuts, setShowShortcuts] = useState(false);
  const [shortcuts, setShortcuts] = useState<ShortcutMap>(() => loadShortcuts());
  const [projectPath, setProjectPath] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [missingMediaPaths, setMissingMediaPaths] = useState<string[]>([]);
  const [mediaRefreshKey, setMediaRefreshKey] = useState(0);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const skipNextDirtyRef = useRef(false);
  const [canvasGuideEnabled, setCanvasGuideEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('cinemacw:canvasGuide:v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [canvasGuideColor, setCanvasGuideColor] = useState<string>(() => {
    try {
      return window.localStorage.getItem('cinemacw:canvasGuideColor:v1') || '#facc15';
    } catch {
      return '#facc15';
    }
  });
  const [canvasGuideWidth, setCanvasGuideWidth] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem('cinemacw:canvasGuideWidth:v1'));
      return Number.isFinite(saved) && saved >= 1 && saved <= 10 ? saved : 2;
    } catch {
      return 2;
    }
  });
  const [showCanvasGuideModal, setShowCanvasGuideModal] = useState(false);
  const [leftTab, setLeftTab] = useState<'media' | 'effects'>('media');

  const handleRestoreSnapshot = useCallback((snapshot: TimelineSnapshot) => {
    setMediaItems(snapshot.mediaItems);
    setTracks(snapshot.tracks);
    setVideoClips(snapshot.videoClips);
    setAudioClips(snapshot.audioClips);
    setSubtitles(snapshot.subtitles);
    setSelected(null);
    setMultiSelected([]);
  }, []);

  const { recordHistory, recordContinuousHistory, undo, redo, resetHistory } = useTimelineHistory({
    current: { mediaItems, tracks, videoClips, audioClips, subtitles },
    onRestore: handleRestoreSnapshot,
  });

  const projectEnd = useMemo(() => {
    const vMax = videoClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const aMax = audioClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const sMax = subtitles.reduce((m, s) => Math.max(m, s.startTime + s.duration), 0);
    return Math.max(0, vMax, aMax, sMax);
  }, [videoClips, audioClips, subtitles]);

  const totalDuration = useMemo(() => Math.max(10, projectEnd), [projectEnd]);

  const buildProjectPayload = useCallback((): CinemaProjectFile => {
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      aspectRatio,
      fitMode,
      currentTime,
      mediaItems,
      tracks,
      videoClips,
      audioClips,
      subtitles,
    };
  }, [aspectRatio, fitMode, currentTime, mediaItems, tracks, videoClips, audioClips, subtitles]);

  const applyLoadedProject = useCallback(
    (project: CinemaProjectFile, filePath: string | null, missingMediaPaths: string[]) => {
      setIsPlaying(false);
      setAspectRatio(project.aspectRatio || '16:9');
      setFitMode(project.fitMode || 'cover');
      setCurrentTime(Math.max(0, project.currentTime || 0));
      setMediaItems(project.mediaItems || []);
      setTracks(project.tracks && project.tracks.length > 0 ? project.tracks : INITIAL_TRACKS);
      setVideoClips(project.videoClips || []);
      setAudioClips(project.audioClips || []);
      setSubtitles(project.subtitles || []);
      setSelected(null);
      setMultiSelected([]);
      setProjectPath(filePath);
      setMissingMediaPaths(missingMediaPaths);
      setMediaRefreshKey((k) => k + 1);
      skipNextDirtyRef.current = true;
      setIsDirty(false);
      resetHistory();

      if (missingMediaPaths.length > 0) {
        alert(
          `El proyecto se abrió, pero no se encontraron ${missingMediaPaths.length} archivo(s) de medios:\n\n${missingMediaPaths.join('\n')}`
        );
      }
    },
    [resetHistory]
  );

  const handleSaveProject = useCallback(
    async (forceDialog = false): Promise<boolean> => {
      let targetPath = forceDialog ? null : projectPath;
      if (!targetPath) {
        const defaultName = projectPath
          ? projectPath.split(/[\\/]/).pop() || 'proyecto.ccw'
          : 'proyecto.ccw';
        targetPath = await window.electronAPI.saveProjectDialog(defaultName);
        if (!targetPath) return false;
      }
      await window.electronAPI.writeProjectFile(targetPath, buildProjectPayload());
      await window.electronAPI.clearAutosave();
      setProjectPath(targetPath);
      setIsDirty(false);
      setSaveNotice('Guardado');
      window.setTimeout(() => setSaveNotice(null), 2000);
      return true;
    },
    [projectPath, buildProjectPayload]
  );

  // Marca cambios sin guardar y los sincroniza con el proceso principal para confirmar al cerrar
  useEffect(() => {
    if (skipNextDirtyRef.current) {
      skipNextDirtyRef.current = false;
      return;
    }
    const isEmptyInitial =
      mediaItems.length === 0 &&
      videoClips.length === 0 &&
      audioClips.length === 0 &&
      subtitles.length === 0 &&
      tracks === INITIAL_TRACKS;
    if (isEmptyInitial) {
      setIsDirty(false);
      return;
    }
    setIsDirty(true);
  }, [mediaItems, tracks, videoClips, audioClips, subtitles]);

  useEffect(() => {
    window.electronAPI.setProjectDirty(isDirty);
  }, [isDirty]);

  const handleOpenProject = useCallback(async () => {
    try {
      const res = await window.electronAPI.openProjectDialog();
      if (!res) return;
      applyLoadedProject(res.project, res.filePath, res.missingMediaPaths);
    } catch (err) {
      alert(`No se pudo abrir el proyecto:\n${err instanceof Error ? err.message : String(err)}`);
    }
  }, [applyLoadedProject]);

  const handleManualCheckUpdates = useCallback(async () => {
    const info = await window.electronAPI.checkForUpdates();
    if (!info) {
      alert('No se pudo verificar actualizaciones. Revisa tu conexión a internet.');
      return;
    }
    setUpdateInfo(info);
    if (info.hasUpdate) {
      setShowUpdateModal(true);
    } else {
      alert(`Ya tienes la última versión instalada (v${info.currentVersion}).`);
    }
  }, []);

  // Comprobar actualizaciones automáticamente al abrir la app
  useEffect(() => {
    let active = true;
    window.electronAPI.checkForUpdates().then((info) => {
      if (!active || !info) return;
      setUpdateInfo(info);
      if (info.hasUpdate) {
        setShowUpdateModal(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Comprobar autoguardado de recuperación al iniciar
  useEffect(() => {
    let active = true;
    window.electronAPI.checkAutosave().then((res) => {
      if (!active || !res) return;
      const shouldRecover = window.confirm(
        'Se encontró una sesión sin guardar de un cierre inesperado. ¿Deseas recuperarla?'
      );
      if (shouldRecover) {
        applyLoadedProject(res.project, null, res.missingMediaPaths);
      }
      window.electronAPI.clearAutosave();
    });
    return () => {
      active = false;
    };
  }, [applyLoadedProject]);

  // Autoguardado ligero en segundo plano (5s tras la última edición)
  useEffect(() => {
    const hasContent =
      mediaItems.length > 0 ||
      videoClips.length > 0 ||
      audioClips.length > 0 ||
      subtitles.length > 0;
    if (!hasContent) return;

    const timer = window.setTimeout(() => {
      window.electronAPI.writeAutosave(buildProjectPayload()).catch(() => {});
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [mediaItems, videoClips, audioClips, subtitles, aspectRatio, fitMode, buildProjectPayload]);

  const normalizeMediaPath = (p: string) => p.trim().toLowerCase();

  const handleRefreshMedia = useCallback(
    async (onlyIfRestored = false) => {
      if (mediaItems.length === 0) {
        if (!onlyIfRestored) setMediaRefreshKey((k) => k + 1);
        return;
      }
      const { missing } = await window.electronAPI.checkMediaPaths(mediaItems.map((m) => m.path));
      const hadMissing = missingMediaPaths.length > 0;
      const restoredSome = hadMissing && missing.length < missingMediaPaths.length;

      setMissingMediaPaths(missing);
      if (!onlyIfRestored || restoredSome) {
        setMediaRefreshKey((k) => k + 1);
      }
    },
    [mediaItems, missingMediaPaths]
  );

  // Auto-detectar medios restaurados al volver a la ventana
  useEffect(() => {
    if (missingMediaPaths.length === 0) return;
    const onFocus = () => {
      handleRefreshMedia(true);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [missingMediaPaths.length, handleRefreshMedia]);

  useEffect(() => {
    const offWhisper = window.electronAPI.onWhisperStatus((msg) => setWhisperStatus(msg));
    const offExport = window.electronAPI.onExportProgress((pct) => setExportProgress(pct));
    const offShortcuts = window.electronAPI.onOpenShortcuts(() => setShowShortcuts(true));
    const offUndo = window.electronAPI.onUndo(() => undo());
    const offRedo = window.electronAPI.onRedo(() => redo());
    const offOpenProject = window.electronAPI.onOpenProject(() => {
      handleOpenProject();
    });
    const offSaveProject = window.electronAPI.onSaveProject(() => {
      handleSaveProject(false);
    });
    const offSaveProjectAs = window.electronAPI.onSaveProjectAs(() => {
      handleSaveProject(true);
    });
    const offRefreshMedia = window.electronAPI.onRefreshMedia(() => {
      handleRefreshMedia(false);
    });
    const offCheckUpdates = window.electronAPI.onCheckUpdates(() => {
      handleManualCheckUpdates();
    });
    const offToggleGuide = window.electronAPI.onToggleCanvasGuide((enabled) => {
      setCanvasGuideEnabled(enabled);
      try {
        window.localStorage.setItem('cinemacw:canvasGuide:v1', String(enabled));
      } catch {
        // Ignoramos errores de almacenamiento
      }
    });
    const offSetGuideColor = window.electronAPI.onSetCanvasGuideColor((color) => {
      setCanvasGuideColor(color);
      try {
        window.localStorage.setItem('cinemacw:canvasGuideColor:v1', color);
      } catch {
        // Ignoramos errores de almacenamiento
      }
    });
    const offSetGuideWidth = window.electronAPI.onSetCanvasGuideWidth((w) => {
      const clamped = Math.min(10, Math.max(1, Math.round(w)));
      setCanvasGuideWidth(clamped);
      try {
        window.localStorage.setItem('cinemacw:canvasGuideWidth:v1', String(clamped));
      } catch {
        // Ignoramos errores de almacenamiento
      }
    });
    const offOpenGuidePicker = window.electronAPI.onOpenCanvasGuidePicker(() => {
      setShowCanvasGuideModal(true);
    });
    const offSaveAndClose = window.electronAPI.onSaveAndClose(async () => {
      const saved = await handleSaveProject(false);
      if (saved) {
        window.electronAPI.confirmAppClose();
      }
    });
    return () => {
      offWhisper();
      offExport();
      offShortcuts();
      offUndo();
      offRedo();
      offOpenProject();
      offSaveProject();
      offSaveProjectAs();
      offRefreshMedia();
      offCheckUpdates();
      offToggleGuide();
      offSetGuideColor();
      offSetGuideWidth();
      offOpenGuidePicker();
      offSaveAndClose();
    };
  }, [undo, redo, handleOpenProject, handleSaveProject, handleRefreshMedia, handleManualCheckUpdates]);

  // Bucle de reproducción
  const lastFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current !== null) {
        const dt = (now - lastFrameRef.current) / 1000;
        setCurrentTime((prev) => {
          const next = prev + dt;
          if (next >= totalDuration) {
            setIsPlaying(false);
            return totalDuration;
          }
          return next;
        });
      }
      lastFrameRef.current = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration]);

  const appendUniqueMedia = (incoming: MediaItem[]): MediaItem[] => {
    const existingSet = new Set(mediaItems.map((m) => normalizeMediaPath(m.path)));
    const uniqueNew: MediaItem[] = [];
    for (const item of incoming) {
      const key = normalizeMediaPath(item.path);
      if (!existingSet.has(key)) {
        existingSet.add(key);
        uniqueNew.push(item);
      }
    }
    if (uniqueNew.length > 0) {
      recordHistory();
      setMediaItems((prev) => [...prev, ...uniqueNew]);
    }
    return uniqueNew;
  };

  const handleImport = async () => {
    const items = await window.electronAPI.openMediaDialog();
    if (items.length > 0) {
      appendUniqueMedia(items);
    }
  };

  const handleImportPaths = async (paths: string[]) => {
    const items = await window.electronAPI.importPaths(paths);
    if (items.length > 0) {
      appendUniqueMedia(items);
    }
  };

  const handleRemoveMedia = (item: MediaItem) => {
    const usedVideoCount = videoClips.filter((c) => c.mediaId === item.id).length;
    const usedAudioCount = audioClips.filter((c) => c.mediaId === item.id).length;
    const totalUsed = usedVideoCount + usedAudioCount;

    if (totalUsed > 0) {
      const ok = window.confirm(
        `Este archivo ("${item.name}") se está usando en ${totalUsed} clip(s) de la línea de tiempo.\n\nSi lo eliminas de Medios, también se borrarán esos clips de las pistas. ¿Deseas continuar?`
      );
      if (!ok) return;
    }

    recordHistory();
    setMediaItems((prev) => prev.filter((m) => m.id !== item.id));
    if (usedVideoCount > 0) {
      setVideoClips((prev) => prev.filter((c) => c.mediaId !== item.id));
    }
    if (usedAudioCount > 0) {
      setAudioClips((prev) => prev.filter((c) => c.mediaId !== item.id));
    }
    setSelected(null);
    setMultiSelected([]);
  };

  const hasTrackOverlap = (
    clips: Array<{ trackId: string; startTime: number; duration: number }>,
    trackId: string,
    start: number,
    duration: number
  ): boolean => {
    const end = start + duration;
    return clips.some(
      (c) => c.trackId === trackId && c.startTime < end - 0.01 && c.startTime + c.duration > start + 0.01
    );
  };

  const handleAddToTrack = (item: MediaItem, trackId: string, dropStartTime?: number) => {
    if (item.type === 'video' || item.type === 'image') {
      recordHistory();
      const trackEnd = videoClips
        .filter((c) => c.trackId === trackId)
        .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
      const startTime = dropStartTime !== undefined ? Math.max(0, dropStartTime) : trackEnd;
      let targetTrackId = trackId;

      if (
        dropStartTime !== undefined &&
        hasTrackOverlap(videoClips, trackId, startTime, item.duration)
      ) {
        const count = tracks.filter((t) => t.type === 'video').length + 1;
        const newTrack: Track = { id: uid('trk'), name: `Video ${count}`, type: 'video' };
        setTracks((prev) => [newTrack, ...prev]);
        targetTrackId = newTrack.id;
      }

      const newClip: VideoClip = {
        id: uid('vc'),
        mediaId: item.id,
        name: item.name,
        path: item.path,
        trackId: targetTrackId,
        startTime,
        sourceStart: 0,
        duration: item.duration,
        maxDuration: item.type === 'image' ? 3600 : item.duration,
        volume: 1,
        muted: false,
        hasAudio: item.hasAudio,
        isImage: item.type === 'image',
        previewPath: item.previewPath,
        scale: 100,
        posX: 0,
        posY: 0,
      };
      setVideoClips((prev) => [...prev, newClip]);
      setSelected({ kind: 'video', id: newClip.id });
    } else {
      recordHistory();
      const trackEnd = audioClips
        .filter((c) => c.trackId === trackId)
        .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
      const startTime = dropStartTime !== undefined ? Math.max(0, dropStartTime) : trackEnd;
      let targetTrackId = trackId;

      if (
        dropStartTime !== undefined &&
        hasTrackOverlap(audioClips, trackId, startTime, item.duration)
      ) {
        const count = tracks.filter((t) => t.type === 'audio').length + 1;
        const newTrack: Track = { id: uid('trk'), name: `Audio ${count}`, type: 'audio' };
        setTracks((prev) => [...prev, newTrack]);
        targetTrackId = newTrack.id;
      }

      const newClip: AudioClip = {
        id: uid('ac'),
        mediaId: item.id,
        name: item.name,
        path: item.path,
        trackId: targetTrackId,
        startTime,
        sourceStart: 0,
        duration: item.duration,
        maxDuration: item.duration,
        volume: 1,
        muted: false,
      };
      setAudioClips((prev) => [...prev, newClip]);
      setSelected({ kind: 'audio', id: newClip.id });
    }
  };

  const handleDropExternalFilesOnTrack = async (
    paths: string[],
    trackId: string,
    dropStartTime: number
  ) => {
    const targetTrack = tracks.find((t) => t.id === trackId);
    if (!targetTrack || targetTrack.type === 'subtitle') return;

    const probed = await window.electronAPI.importPaths(paths);
    if (probed.length === 0) return;

    const existingByPath = new Map(mediaItems.map((m) => [normalizeMediaPath(m.path), m]));
    const newlyAdded: MediaItem[] = [];
    const resolvedItems: MediaItem[] = [];

    for (const item of probed) {
      const key = normalizeMediaPath(item.path);
      const existing = existingByPath.get(key);
      if (existing) {
        resolvedItems.push(existing);
      } else {
        existingByPath.set(key, item);
        newlyAdded.push(item);
        resolvedItems.push(item);
      }
    }

    if (newlyAdded.length > 0) {
      setMediaItems((prev) => [...prev, ...newlyAdded]);
    }

    let cursorTime = Math.max(0, dropStartTime);
    let incompatibleCount = 0;
    for (const item of resolvedItems) {
      const isCompatible =
        (targetTrack.type === 'video' && (item.type === 'video' || item.type === 'image')) ||
        (targetTrack.type === 'audio' && item.type === 'audio');
      if (!isCompatible) {
        incompatibleCount++;
        continue;
      }
      handleAddToTrack(item, trackId, cursorTime);
      cursorTime += item.duration;
    }

    if (incompatibleCount > 0) {
      alert(
        'Algunos archivos se agregaron a Medios, pero no coinciden con el tipo de pista donde los soltaste.'
      );
    }
  };

  const handleAddTrack = (type: TrackType) => {
    recordHistory();
    const count = tracks.filter((t) => t.type === type).length + 1;
    const prefix = type === 'video' ? 'Video' : type === 'audio' ? 'Audio' : 'Texto';
    const newTrack: Track = {
      id: uid('trk'),
      name: `${prefix} ${count}`,
      type,
    };
    // Insertar pistas de texto o video arriba para mayor comodidad, audio al final
    setTracks((prev) => (type === 'audio' ? [...prev, newTrack] : [newTrack, ...prev]));
  };

  const handleMoveTrack = (trackId: string, direction: 'up' | 'down') => {
    recordHistory();
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === trackId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
      return copy;
    });
  };

  const handleRemoveTrack = (trackId: string) => {
    recordHistory();
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    setVideoClips((prev) => prev.filter((c) => c.trackId !== trackId));
    setAudioClips((prev) => prev.filter((c) => c.trackId !== trackId));
    setSubtitles((prev) => prev.filter((s) => s.trackId !== trackId));
  };

  const handleAutoSubtitlesTimeline = async (): Promise<number | null> => {
    const targetSubTrack = tracks.find((t) => t.type === 'subtitle');
    if (!targetSubTrack) {
      throw new Error('Agrega al menos una pista de Texto para generar subtítulos.');
    }

    setWhisperBusy(true);
    setWhisperStatus('Analizando pistas activas...');
    try {
      const res = await window.electronAPI.runWhisperTimeline({
        videoClips,
        audioClips,
        model: whisperModel,
        language: whisperLang,
      });
      if (res.cancelled) {
        return null;
      }
      if (!res.segments || res.segments.length === 0) {
        return 0;
      }

      const generated: SubtitleItem[] = res.segments
        .map((seg) => ({
          id: uid('sub'),
          trackId: targetSubTrack.id,
          text: seg.text,
          startTime: Math.max(0, seg.start),
          duration: Math.max(0.4, seg.end - seg.start),
          style: { ...DEFAULT_TEXT_STYLE },
        }))
        .filter((s) => s.duration >= 0.2);

      if (generated.length > 0) {
        recordHistory();
      }
      setSubtitles((prev) => [...prev, ...generated]);
      if (generated.length > 0) {
        setSelected({ kind: 'subtitle', id: generated[0].id });
      }
      return generated.length;
    } finally {
      setWhisperBusy(false);
      setWhisperStatus('');
    }
  };

  const handleCancelWhisper = async () => {
    await window.electronAPI.cancelWhisper();
    setWhisperBusy(false);
    setWhisperStatus('');
  };

  const handleAddText = () => {
    const targetSubTrack = tracks.find((t) => t.type === 'subtitle');
    if (!targetSubTrack) {
      alert('Agrega primero una pista de Texto.');
      return;
    }
    recordHistory();
    const newSub: SubtitleItem = {
      id: uid('sub'),
      trackId: targetSubTrack.id,
      text: '',
      startTime: currentTime,
      duration: 3,
      style: { ...DEFAULT_TEXT_STYLE },
    };
    setSubtitles((prev) => [...prev, newSub]);
    setSelected({ kind: 'subtitle', id: newSub.id });
  };

  const handleSplitSelected = useCallback(() => {
    if (!selected) return;
    recordHistory();
    if (selected.kind === 'video') {
      const clip = videoClips.find((c) => c.id === selected.id);
      if (!clip) return;
      const offset = currentTime - clip.startTime;
      if (offset <= 0.15 || offset >= clip.duration - 0.15) return;
      recordHistory();
      const right: VideoClip = {
        ...clip,
        id: uid('vc'),
        startTime: currentTime,
        sourceStart: clip.sourceStart + offset,
        duration: clip.duration - offset,
      };
      setVideoClips((prev) => [
        ...prev.map((c) => (c.id === clip.id ? { ...c, duration: offset } : c)),
        right,
      ]);
      setSelected({ kind: 'video', id: right.id });
    } else if (selected.kind === 'audio') {
      const clip = audioClips.find((c) => c.id === selected.id);
      if (!clip) return;
      const offset = currentTime - clip.startTime;
      if (offset <= 0.15 || offset >= clip.duration - 0.15) return;
      recordHistory();
      const right: AudioClip = {
        ...clip,
        id: uid('ac'),
        startTime: currentTime,
        sourceStart: clip.sourceStart + offset,
        duration: clip.duration - offset,
      };
      setAudioClips((prev) => [
        ...prev.map((c) => (c.id === clip.id ? { ...c, duration: offset } : c)),
        right,
      ]);
      setSelected({ kind: 'audio', id: right.id });
    } else if (selected.kind === 'subtitle') {
      const sub = subtitles.find((s) => s.id === selected.id);
      if (!sub) return;
      const offset = currentTime - sub.startTime;
      if (offset <= 0.15 || offset >= sub.duration - 0.15) return;
      recordHistory();
      const right: SubtitleItem = {
        ...sub,
        id: uid('sub'),
        startTime: currentTime,
        duration: sub.duration - offset,
        style: { ...sub.style },
      };
      setSubtitles((prev) => [
        ...prev.map((s) => (s.id === sub.id ? { ...s, duration: offset } : s)),
        right,
      ]);
      setSelected({ kind: 'subtitle', id: right.id });
    }
  }, [selected, currentTime, videoClips, audioClips, subtitles]);

  const handleDeleteSelected = useCallback(() => {
    if (multiSelected.length > 0) {
      recordHistory();
      const vidIds = new Set(multiSelected.filter((m) => m.kind === 'video').map((m) => m.id));
      const audIds = new Set(multiSelected.filter((m) => m.kind === 'audio').map((m) => m.id));
      const subIds = new Set(multiSelected.filter((m) => m.kind === 'subtitle').map((m) => m.id));
      if (vidIds.size > 0) setVideoClips((prev) => prev.filter((c) => !vidIds.has(c.id)));
      if (audIds.size > 0) setAudioClips((prev) => prev.filter((c) => !audIds.has(c.id)));
      if (subIds.size > 0) setSubtitles((prev) => prev.filter((s) => !subIds.has(s.id)));
      setMultiSelected([]);
      setSelected(null);
      return;
    }
    if (!selected) return;
    recordHistory();
    if (selected.kind === 'video') {
      setVideoClips((prev) => prev.filter((c) => c.id !== selected.id));
    } else if (selected.kind === 'audio') {
      setAudioClips((prev) => prev.filter((c) => c.id !== selected.id));
    } else if (selected.kind === 'subtitle') {
      setSubtitles((prev) => prev.filter((s) => s.id !== selected.id));
    }
    setSelected(null);
  }, [selected, multiSelected, recordHistory]);

  const handleMoveGroup = useCallback(
    (updates: Array<{ kind: 'video' | 'audio' | 'subtitle'; id: string; startTime: number }>) => {
      if (updates.length > 0) recordContinuousHistory();
      const vidMap = new Map<string, number>();
      const audMap = new Map<string, number>();
      const subMap = new Map<string, number>();
      updates.forEach((u) => {
        if (u.kind === 'video') vidMap.set(u.id, u.startTime);
        else if (u.kind === 'audio') audMap.set(u.id, u.startTime);
        else subMap.set(u.id, u.startTime);
      });
      if (vidMap.size > 0) {
        setVideoClips((prev) =>
          prev.map((c) => (vidMap.has(c.id) ? { ...c, startTime: vidMap.get(c.id)! } : c))
        );
      }
      if (audMap.size > 0) {
        setAudioClips((prev) =>
          prev.map((c) => (audMap.has(c.id) ? { ...c, startTime: audMap.get(c.id)! } : c))
        );
      }
      if (subMap.size > 0) {
        setSubtitles((prev) =>
          prev.map((s) => (subMap.has(s.id) ? { ...s, startTime: subMap.get(s.id)! } : s))
        );
      }
    },
    [recordContinuousHistory]
  );

  const handleCopySelected = useCallback(() => {
    const targets = multiSelected.length > 0 ? multiSelected : selected ? [selected] : [];
    if (targets.length === 0) return;
    const vidIds = new Set(targets.filter((t) => t.kind === 'video').map((t) => t.id));
    const audIds = new Set(targets.filter((t) => t.kind === 'audio').map((t) => t.id));
    const subIds = new Set(targets.filter((t) => t.kind === 'subtitle').map((t) => t.id));

    const videos = videoClips
      .filter((c) => vidIds.has(c.id))
      .map((c) => ({ ...c, effects: c.effects ? { ...c.effects } : undefined }));
    const audios = audioClips.filter((c) => audIds.has(c.id)).map((c) => ({ ...c }));
    const subs = subtitles
      .filter((s) => subIds.has(s.id))
      .map((s) => ({ ...s, style: { ...s.style } }));

    if (videos.length === 0 && audios.length === 0 && subs.length === 0) return;
    setClipboard({ videos, audios, subtitles: subs });
  }, [multiSelected, selected, videoClips, audioClips, subtitles]);

  const handleCutSelected = useCallback(() => {
    handleCopySelected();
    handleDeleteSelected();
  }, [handleCopySelected, handleDeleteSelected]);

  const handlePasteSelected = useCallback(() => {
    if (!clipboard) return;
    const allItems = [...clipboard.videos, ...clipboard.audios, ...clipboard.subtitles];
    if (allItems.length === 0) return;

    recordHistory();
    const minStart = Math.min(...allItems.map((item) => item.startTime));
    const pasteBase = Math.max(0, currentTime);

    const nextTracks = [...tracks];
    const nextVideos = [...videoClips];
    const nextAudios = [...audioClips];
    const nextSubs = [...subtitles];
    const pastedRefs: SelectedItemRef[] = [];

    const resolveTrackId = (
      preferredTrackId: string,
      type: TrackType,
      startTime: number,
      duration: number
    ): string => {
      const overlaps = (tid: string) => {
        const list =
          type === 'video'
            ? nextVideos.filter((c) => c.trackId === tid)
            : type === 'audio'
              ? nextAudios.filter((c) => c.trackId === tid)
              : nextSubs.filter((s) => s.trackId === tid);
        const end = startTime + duration;
        return list.some((c) => startTime < c.startTime + c.duration - 0.01 && end > c.startTime + 0.01);
      };

      if (nextTracks.some((t) => t.id === preferredTrackId && t.type === type) && !overlaps(preferredTrackId)) {
        return preferredTrackId;
      }
      const freeTrack = nextTracks.find((t) => t.type === type && !overlaps(t.id));
      if (freeTrack) return freeTrack.id;

      const count = nextTracks.filter((t) => t.type === type).length + 1;
      const prefix = type === 'video' ? 'Video' : type === 'audio' ? 'Audio' : 'Texto';
      const newTrack: Track = { id: uid(`t_${type}`), name: `${prefix} ${count}`, type };
      if (type === 'audio') nextTracks.push(newTrack);
      else nextTracks.unshift(newTrack);
      return newTrack.id;
    };

    clipboard.videos.forEach((v) => {
      const startTime = Number((pasteBase + (v.startTime - minStart)).toFixed(3));
      const trackId = resolveTrackId(v.trackId, 'video', startTime, v.duration);
      const id = uid('v');
      nextVideos.push({ ...v, id, trackId, startTime, effects: v.effects ? { ...v.effects } : undefined });
      pastedRefs.push({ kind: 'video', id });
    });

    clipboard.audios.forEach((a) => {
      const startTime = Number((pasteBase + (a.startTime - minStart)).toFixed(3));
      const trackId = resolveTrackId(a.trackId, 'audio', startTime, a.duration);
      const id = uid('a');
      nextAudios.push({ ...a, id, trackId, startTime });
      pastedRefs.push({ kind: 'audio', id });
    });

    clipboard.subtitles.forEach((s) => {
      const startTime = Number((pasteBase + (s.startTime - minStart)).toFixed(3));
      const trackId = resolveTrackId(s.trackId, 'subtitle', startTime, s.duration);
      const id = uid('s');
      nextSubs.push({ ...s, id, trackId, startTime, style: { ...s.style } });
      pastedRefs.push({ kind: 'subtitle', id });
    });

    setTracks(nextTracks);
    setVideoClips(nextVideos);
    setAudioClips(nextAudios);
    setSubtitles(nextSubs);
    if (pastedRefs.length > 1) {
      setMultiSelected(pastedRefs);
      setSelected(pastedRefs[0]);
    } else if (pastedRefs.length === 1) {
      setMultiSelected([]);
      setSelected(pastedRefs[0]);
    }
  }, [clipboard, currentTime, tracks, videoClips, audioClips, subtitles, recordHistory]);

  const handleSelectAll = useCallback(() => {
    const allRefs: SelectedItemRef[] = [
      ...videoClips.map((c) => ({ kind: 'video' as const, id: c.id })),
      ...audioClips.map((c) => ({ kind: 'audio' as const, id: c.id })),
      ...subtitles.map((s) => ({ kind: 'subtitle' as const, id: s.id })),
    ];
    if (allRefs.length === 0) return;
    setMultiSelected(allRefs);
    setSelected(allRefs[0]);
  }, [videoClips, audioClips, subtitles]);

  const handleClearSelection = useCallback(() => {
    setMultiSelected([]);
    setSelected(null);
  }, []);

  const handleToggleMuteSelected = useCallback(() => {
    const targets = multiSelected.length > 0 ? multiSelected : selected ? [selected] : [];
    const vidIds = new Set(targets.filter((t) => t.kind === 'video').map((t) => t.id));
    const audIds = new Set(targets.filter((t) => t.kind === 'audio').map((t) => t.id));
    if (vidIds.size === 0 && audIds.size === 0) return;

    const allMuted =
      videoClips.filter((c) => vidIds.has(c.id)).every((c) => c.muted) &&
      audioClips.filter((c) => audIds.has(c.id)).every((c) => c.muted);
    const nextMuted = !allMuted;

    recordHistory();
    if (vidIds.size > 0) {
      setVideoClips((prev) => prev.map((c) => (vidIds.has(c.id) ? { ...c, muted: nextMuted } : c)));
    }
    if (audIds.size > 0) {
      setAudioClips((prev) => prev.map((c) => (audIds.has(c.id) ? { ...c, muted: nextMuted } : c)));
    }
  }, [multiSelected, selected, videoClips, audioClips, recordHistory]);

  const shortcutHandlers = useMemo(
    () => ({
      playPause: () => setIsPlaying((p) => !p),
      splitClip: handleSplitSelected,
      deleteSelected: handleDeleteSelected,
      copySelected: handleCopySelected,
      cutSelected: handleCutSelected,
      pasteSelected: handlePasteSelected,
      selectAll: handleSelectAll,
      clearSelection: handleClearSelection,
      toggleMute: handleToggleMuteSelected,
      stepBackward: () => {
        setIsPlaying(false);
        setCurrentTime((t) => Math.max(0, Number((t - 0.5).toFixed(3))));
        setScrollPlayheadReq((r) => ({ id: (r?.id ?? 0) + 1, align: 'auto' }));
      },
      stepForward: () => {
        setIsPlaying(false);
        setCurrentTime((t) => Math.min(totalDuration, Number((t + 0.5).toFixed(3))));
        setScrollPlayheadReq((r) => ({ id: (r?.id ?? 0) + 1, align: 'auto' }));
      },
      jumpToStart: () => {
        setIsPlaying(false);
        setCurrentTime(0);
        setScrollPlayheadReq((r) => ({ id: (r?.id ?? 0) + 1, align: 'start' }));
      },
      jumpToEnd: () => {
        setIsPlaying(false);
        setCurrentTime(projectEnd);
        setScrollPlayheadReq((r) => ({ id: (r?.id ?? 0) + 1, align: 'end' }));
      },
      zoomInTimeline: () => setZoomReq((z) => ({ id: (z?.id ?? 0) + 1, dir: 'in' })),
      zoomOutTimeline: () => setZoomReq((z) => ({ id: (z?.id ?? 0) + 1, dir: 'out' })),
      undo,
      redo,
      saveProject: () => {
        handleSaveProject(false);
      },
      openProject: () => {
        handleOpenProject();
      },
    }),
    [
      handleSplitSelected,
      handleDeleteSelected,
      handleCopySelected,
      handleCutSelected,
      handlePasteSelected,
      handleSelectAll,
      handleClearSelection,
      handleToggleMuteSelected,
      totalDuration,
      projectEnd,
      undo,
      redo,
      handleSaveProject,
      handleOpenProject,
    ]
  );

  useKeyboardShortcuts({
    shortcuts,
    handlers: shortcutHandlers,
    disabled:
      showWhisperModal || showExport || showShortcuts || showUpdateModal || showCanvasGuideModal,
  });

  const handleChangeShortcut = useCallback(
    (actionId: ShortcutActionId, binding: ShortcutBinding) => {
      setShortcuts((prev) => {
        const next = { ...prev, [actionId]: binding };
        saveShortcuts(next);
        return next;
      });
    },
    []
  );

  const handleResetShortcuts = useCallback(() => {
    const defaults = getDefaultShortcuts();
    setShortcuts(defaults);
    saveShortcuts(defaults);
  }, []);

  const selectedSubtitle =
    selected?.kind === 'subtitle'
      ? subtitles.find((s) => s.id === selected.id) || null
      : null;
  const selectedVideo =
    selected?.kind === 'video'
      ? videoClips.find((c) => c.id === selected.id) || null
      : null;
  const selectedAudio =
    selected?.kind === 'audio'
      ? audioClips.find((c) => c.id === selected.id) || null
      : null;

  const handleStartExport = async (resolution: ExportResolution): Promise<string | null> => {
    const defaultName = `video_${aspectRatio === '9:16' ? 'vertical' : 'horizontal'}_${resolution}.mp4`;
    const outputPath = await window.electronAPI.saveExportDialog(defaultName);
    if (!outputPath) return null;

    setExporting(true);
    setExportProgress(0);
    try {
      const savedPath = await window.electronAPI.exportVideo({
        outputPath,
        aspectRatio,
        resolution,
        fitMode,
        tracks,
        videoClips,
        audioClips,
        subtitles,
      });
      return savedPath;
    } finally {
      setExporting(false);
    }
  };

  const handleCancelExport = async () => {
    await window.electronAPI.cancelExport();
    setExporting(false);
    setExportProgress(0);
  };

  const handleApplyEffect = useCallback(
    (clipId: string, patch: Partial<VideoEffects>, replace = false) => {
      recordHistory();
      setVideoClips((prev) =>
        prev.map((c) => {
          if (c.id !== clipId) return c;
          if (replace) {
            const duration =
              c.effects?.speed !== undefined ? calcDurationForSpeed(c, 1) : c.duration;
            return { ...c, duration, effects: undefined };
          }
          const duration =
            patch.speed !== undefined ? calcDurationForSpeed(c, patch.speed) : c.duration;
          return { ...c, duration, effects: { ...(c.effects || {}), ...patch } };
        })
      );
    },
    [recordHistory]
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <Film size={18} />
          <span>CinemaCW</span>
          <span className="badge">
            {projectPath ? projectPath.split(/[\\/]/).pop() : 'Local · Whisper · HD'}
          </span>
          {saveNotice && <span className="badge">{saveNotice}</span>}
        </div>
        <div className="topbar-actions">
          {updateInfo?.hasUpdate && (
            <button
              className="btn btn-sm"
              style={{
                background: '#dc2626',
                borderColor: '#ef4444',
                color: '#ffffff',
                fontWeight: 600,
              }}
              onClick={() => setShowUpdateModal(true)}
              title={`Nueva versión disponible: v${updateInfo.latestVersion}`}
            >
              Actualizar
            </button>
          )}
          <button className="btn btn-sm" onClick={handleOpenProject} title="Abrir proyecto (.ccw)">
            <FolderOpen size={14} /> Abrir
          </button>
          <button
            className="btn btn-sm"
            onClick={() => handleSaveProject(false)}
            title="Guardar proyecto (.ccw)"
          >
            <Save size={14} /> Guardar
          </button>
          <button
            className="btn btn-primary"
            disabled={videoClips.length === 0 && audioClips.length === 0}
            onClick={() => {
              setIsPlaying(false);
              setShowExport(true);
            }}
          >
            <Upload size={15} /> Exportar HD
          </button>
        </div>
      </header>

      <main className="workspace-main">
        {leftTab === 'media' ? (
          <MediaLibrary
            mediaItems={mediaItems}
            tracks={tracks}
            onImport={handleImport}
            onImportPaths={handleImportPaths}
            onAddToTrack={handleAddToTrack}
            onRemoveMedia={handleRemoveMedia}
            onSwitchToEffects={() => setLeftTab('effects')}
          />
        ) : (
          <aside className="panel media-panel">
            <div className="panel-tabs-header">
              <div className="panel-tabs-group">
                <button
                  type="button"
                  className="panel-tab"
                  onClick={() => setLeftTab('media')}
                  title="Ir a Medios"
                  aria-selected="false"
                >
                  Medios
                </button>
                <button type="button" className="panel-tab active" aria-selected="true">
                  <Wand2 size={13} /> Efectos
                </button>
              </div>
            </div>
            <EffectsPanel selectedVideo={selectedVideo} onApplyEffect={handleApplyEffect} />
          </aside>
        )}

        <VideoPreview
          aspectRatio={aspectRatio}
          fitMode={fitMode}
          currentTime={currentTime}
          totalDuration={totalDuration}
          isPlaying={isPlaying}
          tracks={tracks}
          videoClips={videoClips}
          audioClips={audioClips}
          subtitles={subtitles}
          selectedSubtitleId={selectedSubtitle?.id || null}
          selectedVideoId={selectedVideo?.id || null}
          mediaRefreshKey={mediaRefreshKey}
          canvasGuideEnabled={canvasGuideEnabled}
          canvasGuideColor={canvasGuideColor}
          canvasGuideWidth={canvasGuideWidth}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(Math.max(0, t));
          }}
          onChangeAspectRatio={setAspectRatio}
          onChangeFitMode={setFitMode}
          onSelectSubtitle={(id) => setSelected({ kind: 'subtitle', id })}
          onUpdateVideoClip={(id, patch) => {
            recordContinuousHistory();
            setVideoClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
          }}
        />

        <StyleInspector
          selectedSubtitle={selectedSubtitle}
          selectedVideo={selectedVideo}
          selectedAudio={selectedAudio}
          onUpdateSubtitle={(id, patch) => {
            recordContinuousHistory();
            setSubtitles((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
          }}
          onUpdateSubtitleStyle={(id, stylePatch) => {
            recordContinuousHistory();
            setSubtitles((prev) =>
              prev.map((s) => (s.id === id ? { ...s, style: { ...s.style, ...stylePatch } } : s))
            );
          }}
          onApplyStyleToAll={(style: TextStyle) => {
            recordHistory();
            setSubtitles((prev) => prev.map((s) => ({ ...s, style: { ...style } })));
          }}
          onUpdateVideoClip={(id, patch) => {
            recordContinuousHistory();
            setVideoClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
          }}
          onUpdateAudioClip={(id, patch) => {
            recordContinuousHistory();
            setAudioClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
          }}
        />
      </main>

      <Timeline
        currentTime={currentTime}
        totalDuration={totalDuration}
        tracks={tracks}
        mediaItems={mediaItems}
        videoClips={videoClips}
        audioClips={audioClips}
        subtitles={subtitles}
        selected={selected}
        multiSelected={multiSelected}
        onSeek={(t) => {
          setIsPlaying(false);
          setCurrentTime(Math.max(0, t));
        }}
        onSelect={setSelected}
        onMultiSelect={setMultiSelected}
        onAddText={handleAddText}
        onAddTrack={handleAddTrack}
        onMoveTrack={handleMoveTrack}
        onRemoveTrack={handleRemoveTrack}
        onDropMediaOnTrack={handleAddToTrack}
        onDropExternalFilesOnTrack={handleDropExternalFilesOnTrack}
        onOpenWhisperModal={() => {
          setIsPlaying(false);
          setShowWhisperModal(true);
        }}
        onSplitSelected={handleSplitSelected}
        onDeleteSelected={handleDeleteSelected}
        onUpdateVideoClip={(id, patch) => {
          recordContinuousHistory();
          setVideoClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
        }}
        onUpdateAudioClip={(id, patch) => {
          recordContinuousHistory();
          setAudioClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
        }}
        onUpdateSubtitle={(id, patch) => {
          recordContinuousHistory();
          setSubtitles((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
        }}
        onMoveGroup={handleMoveGroup}
        scrollPlayheadReq={scrollPlayheadReq}
        zoomReq={zoomReq}
      />

      {showWhisperModal && (
        <WhisperModal
          model={whisperModel}
          language={whisperLang}
          busy={whisperBusy}
          status={whisperStatus}
          onChangeModel={setWhisperModel}
          onChangeLanguage={setWhisperLang}
          onGenerate={handleAutoSubtitlesTimeline}
          onCancelProcess={handleCancelWhisper}
          onClose={() => setShowWhisperModal(false)}
        />
      )}

      {showExport && (
        <ExportModal
          aspectRatio={aspectRatio}
          fitMode={fitMode}
          onClose={() => setShowExport(false)}
          onStartExport={handleStartExport}
          onCancelExport={handleCancelExport}
          progress={exportProgress}
          exporting={exporting}
        />
      )}

      {showShortcuts && (
        <ShortcutsModal
          shortcuts={shortcuts}
          onChangeShortcut={handleChangeShortcut}
          onResetDefaults={handleResetShortcuts}
          onClose={() => setShowShortcuts(false)}
        />
      )}

      {showUpdateModal && updateInfo && (
        <UpdateModal
          info={updateInfo}
          onDownloadDirect={() => {
            window.electronAPI.openExternalUrl(updateInfo.downloadUrl);
            setShowUpdateModal(false);
          }}
          onOpenReleases={() => {
            window.electronAPI.openExternalUrl(updateInfo.htmlUrl);
            setShowUpdateModal(false);
          }}
          onClose={() => setShowUpdateModal(false)}
        />
      )}

      {showCanvasGuideModal && (
        <CanvasGuideModal
          enabled={canvasGuideEnabled}
          color={canvasGuideColor}
          width={canvasGuideWidth}
          onChangeEnabled={(enabled) => {
            setCanvasGuideEnabled(enabled);
            try {
              window.localStorage.setItem('cinemacw:canvasGuide:v1', String(enabled));
            } catch {
              // Ignoramos errores de almacenamiento
            }
          }}
          onChangeColor={(color) => {
            setCanvasGuideColor(color);
            try {
              window.localStorage.setItem('cinemacw:canvasGuideColor:v1', color);
            } catch {
              // Ignoramos errores de almacenamiento
            }
          }}
          onChangeWidth={(w) => {
            const clamped = Math.min(10, Math.max(1, Math.round(w)));
            setCanvasGuideWidth(clamped);
            try {
              window.localStorage.setItem('cinemacw:canvasGuideWidth:v1', String(clamped));
            } catch {
              // Ignoramos errores de almacenamiento
            }
          }}
          onClose={() => setShowCanvasGuideModal(false)}
        />
      )}
    </div>
  );
};
export default App;
