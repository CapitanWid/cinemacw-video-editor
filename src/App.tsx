import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, Upload } from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { MediaLibrary } from './components/MediaLibrary';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StyleInspector } from './components/StyleInspector';
import { SelectedItemRef, SelectedTarget, Timeline } from './components/Timeline';
import { VideoPreview } from './components/VideoPreview';
import { WhisperModal } from './components/WhisperModal';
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
  ExportResolution,
  FitMode,
  MediaItem,
  SubtitleItem,
  TextStyle,
  Track,
  TrackType,
  VideoClip,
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

  const handleRestoreSnapshot = useCallback((snapshot: TimelineSnapshot) => {
    setTracks(snapshot.tracks);
    setVideoClips(snapshot.videoClips);
    setAudioClips(snapshot.audioClips);
    setSubtitles(snapshot.subtitles);
    setSelected(null);
    setMultiSelected([]);
  }, []);

  const { recordHistory, recordContinuousHistory, undo, redo } = useTimelineHistory({
    current: { tracks, videoClips, audioClips, subtitles },
    onRestore: handleRestoreSnapshot,
  });

  const totalDuration = useMemo(() => {
    const vMax = videoClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const aMax = audioClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const sMax = subtitles.reduce((m, s) => Math.max(m, s.startTime + s.duration), 0);
    return Math.max(10, vMax, aMax, sMax);
  }, [videoClips, audioClips, subtitles]);

  useEffect(() => {
    const offWhisper = window.electronAPI.onWhisperStatus((msg) => setWhisperStatus(msg));
    const offExport = window.electronAPI.onExportProgress((pct) => setExportProgress(pct));
    const offShortcuts = window.electronAPI.onOpenShortcuts(() => setShowShortcuts(true));
    const offUndo = window.electronAPI.onUndo(() => undo());
    const offRedo = window.electronAPI.onRedo(() => redo());
    return () => {
      offWhisper();
      offExport();
      offShortcuts();
      offUndo();
      offRedo();
    };
  }, [undo, redo]);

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

  const handleImport = async () => {
    const items = await window.electronAPI.openMediaDialog();
    if (items.length > 0) {
      setMediaItems((prev) => [...prev, ...items]);
    }
  };

  const handleImportPaths = async (paths: string[]) => {
    const items = await window.electronAPI.importPaths(paths);
    if (items.length > 0) {
      setMediaItems((prev) => [...prev, ...items]);
    }
  };

  const handleAddToTrack = (item: MediaItem, trackId: string, dropStartTime?: number) => {
    if (item.type === 'video') {
      recordHistory();
      const trackEnd = videoClips
        .filter((c) => c.trackId === trackId)
        .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
      const newClip: VideoClip = {
        id: uid('vc'),
        mediaId: item.id,
        name: item.name,
        path: item.path,
        trackId,
        startTime: dropStartTime !== undefined ? Math.max(0, dropStartTime) : trackEnd,
        sourceStart: 0,
        duration: item.duration,
        maxDuration: item.duration,
        volume: 1,
        muted: false,
        hasAudio: item.hasAudio,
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
      const newClip: AudioClip = {
        id: uid('ac'),
        mediaId: item.id,
        name: item.name,
        path: item.path,
        trackId,
        startTime: dropStartTime !== undefined ? Math.max(0, dropStartTime) : trackEnd,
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

  const shortcutHandlers = useMemo(
    () => ({
      playPause: () => setIsPlaying((p) => !p),
      splitClip: handleSplitSelected,
      deleteSelected: handleDeleteSelected,
      undo,
      redo,
    }),
    [handleSplitSelected, handleDeleteSelected, undo, redo]
  );

  useKeyboardShortcuts({
    shortcuts,
    handlers: shortcutHandlers,
    disabled: showWhisperModal || showExport || showShortcuts,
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <Film size={18} />
          <span>CinemaCW</span>
          <span className="badge">Local · Whisper · HD</span>
        </div>
        <div className="topbar-actions">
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
        <MediaLibrary
          mediaItems={mediaItems}
          tracks={tracks}
          onImport={handleImport}
          onImportPaths={handleImportPaths}
          onAddToTrack={handleAddToTrack}
        />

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
    </div>
  );
};
export default App;
