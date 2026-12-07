import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AudioClip, MediaItem, SubtitleItem, Track, TrackType, VideoClip } from '../types/editor';

export type SelectedTarget =
  | { kind: 'video'; id: string }
  | { kind: 'audio'; id: string }
  | { kind: 'subtitle'; id: string }
  | null;

interface TimelineProps {
  currentTime: number;
  totalDuration: number;
  tracks: Track[];
  mediaItems: MediaItem[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  subtitles: SubtitleItem[];
  selected: SelectedTarget;
  onSeek: (t: number) => void;
  onSelect: (target: SelectedTarget) => void;
  onAddText: () => void;
  onAddTrack: (type: TrackType) => void;
  onMoveTrack: (trackId: string, direction: 'up' | 'down') => void;
  onRemoveTrack: (trackId: string) => void;
  onDropMediaOnTrack: (item: MediaItem, trackId: string, startTime: number) => void;
  onAutoSubtitlesTimeline: () => void;
  whisperBusy: boolean;
  whisperStatus: string;
  onSplitSelected: () => void;
  onDeleteSelected: () => void;
  onUpdateVideoClip: (id: string, patch: Partial<VideoClip>) => void;
  onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) => void;
  onUpdateSubtitle: (id: string, patch: Partial<SubtitleItem>) => void;
}

type DragState = {
  kind: 'video' | 'audio' | 'subtitle' | 'playhead';
  id?: string;
  mode: 'move' | 'trim-left' | 'trim-right' | 'scrub';
  startX: number;
  origStart: number;
  origDuration: number;
  origSourceStart: number;
  maxDuration: number;
};

export const Timeline: React.FC<TimelineProps> = ({
  currentTime,
  totalDuration,
  tracks,
  mediaItems,
  videoClips,
  audioClips,
  subtitles,
  selected,
  onSeek,
  onSelect,
  onAddText,
  onAddTrack,
  onMoveTrack,
  onRemoveTrack,
  onDropMediaOnTrack,
  onAutoSubtitlesTimeline,
  whisperBusy,
  whisperStatus,
  onSplitSelected,
  onDeleteSelected,
  onUpdateVideoClip,
  onUpdateAudioClip,
  onUpdateSubtitle,
}) => {
  const [pxPerSec, setPxPerSec] = useState(48);
  const [newTrackType, setNewTrackType] = useState<TrackType>('video');
  const [dragOverTrackId, setDragOverTrackId] = useState<string | null>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const timelineSeconds = Math.max(30, Math.ceil(totalDuration + 10));
  const timelineWidth = timelineSeconds * pxPerSec;

  const handleMouseMove = (e: MouseEvent) => {
    const d = dragRef.current;
    if (!d) return;

    if (d.mode === 'scrub' && lanesRef.current) {
      const rect = lanesRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left + lanesRef.current.scrollLeft;
      onSeek(Math.max(0, x / pxPerSec));
      return;
    }

    const deltaSec = (e.clientX - d.startX) / pxPerSec;

    // Detectar pista compatible bajo el cursor vertical al mover
    let targetTrackId: string | undefined;
    if (d.mode === 'move' && lanesRef.current) {
      const laneEls = lanesRef.current.querySelectorAll<HTMLElement>('[data-track-id]');
      laneEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
          const tId = el.dataset.trackId;
          const tType = el.dataset.trackType;
          if (tId && tType === d.kind) {
            targetTrackId = tId;
          }
        }
      });
      setDragOverTrackId(targetTrackId ?? null);
    }

    if (d.kind === 'subtitle' && d.id) {
      if (d.mode === 'move') {
        onUpdateSubtitle(d.id, {
          startTime: Math.max(0, d.origStart + deltaSec),
          ...(targetTrackId ? { trackId: targetTrackId } : {}),
        });
      } else if (d.mode === 'trim-left') {
        const clampedDelta = Math.min(deltaSec, d.origDuration - 0.2);
        const newStart = Math.max(0, d.origStart + clampedDelta);
        const actualDelta = newStart - d.origStart;
        onUpdateSubtitle(d.id, {
          startTime: newStart,
          duration: Math.max(0.2, d.origDuration - actualDelta),
        });
      } else if (d.mode === 'trim-right') {
        onUpdateSubtitle(d.id, { duration: Math.max(0.2, d.origDuration + deltaSec) });
      }
      return;
    }

    const updateClip = d.kind === 'video' ? onUpdateVideoClip : onUpdateAudioClip;
    if (!d.id) return;

    if (d.mode === 'move') {
      updateClip(d.id, {
        startTime: Math.max(0, d.origStart + deltaSec),
        ...(targetTrackId ? { trackId: targetTrackId } : {}),
      });
    } else if (d.mode === 'trim-left') {
      const minDelta = Math.max(-d.origSourceStart, -d.origStart);
      const maxDelta = d.origDuration - 0.2;
      const clamped = Math.max(minDelta, Math.min(maxDelta, deltaSec));
      updateClip(d.id, {
        startTime: d.origStart + clamped,
        sourceStart: d.origSourceStart + clamped,
        duration: d.origDuration - clamped,
      });
    } else if (d.mode === 'trim-right') {
      const maxDur = d.maxDuration - d.origSourceStart;
      const newDur = Math.max(0.2, Math.min(maxDur, d.origDuration + deltaSec));
      updateClip(d.id, { duration: newDur });
    }
  };

  const stopDrag = () => {
    dragRef.current = null;
    setDragOverTrackId(null);
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', stopDrag);
  };

  const startDrag = (state: DragState, e: React.MouseEvent) => {
    e.stopPropagation();
    dragRef.current = state;
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', stopDrag);
  };

  const handleRulerMouseDown = (e: React.MouseEvent) => {
    if (!lanesRef.current) return;
    const rect = lanesRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + lanesRef.current.scrollLeft;
    onSeek(Math.max(0, x / pxPerSec));
    startDrag(
      {
        kind: 'playhead',
        mode: 'scrub',
        startX: e.clientX,
        origStart: 0,
        origDuration: 0,
        origSourceStart: 0,
        maxDuration: 0,
      },
      e
    );
  };

  const handleLaneDrop = (e: React.DragEvent, track: Track) => {
    e.preventDefault();
    setDragOverTrackId(null);
    const mediaId = e.dataTransfer.getData('application/x-cinemacw-media');
    if (!mediaId || !lanesRef.current) return;
    const item = mediaItems.find((m) => m.id === mediaId);
    if (!item) return;

    // Validar compatibilidad de tipo
    if (item.type === 'video' && track.type !== 'video') return;
    if (item.type === 'audio' && track.type !== 'audio') return;

    const rect = lanesRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + lanesRef.current.scrollLeft;
    const dropTime = Math.max(0, x / pxPerSec);
    onDropMediaOnTrack(item, track.id, dropTime);
  };

  const ticks: number[] = [];
  const step = pxPerSec >= 60 ? 1 : pxPerSec >= 30 ? 2 : 5;
  for (let s = 0; s <= timelineSeconds; s += step) {
    ticks.push(s);
  }

  return (
    <section className="timeline-section">
      <div className="timeline-toolbar">
        <div className="timeline-actions">
          <button className="btn btn-primary btn-sm" onClick={onAddText}>
            <Type size={14} /> + Añadir Texto
          </button>
          <button
            className="btn btn-sm"
            disabled={!selected}
            onClick={onSplitSelected}
            title="Dividir clip seleccionado en la posición del cursor"
          >
            <Scissors size={14} /> Dividir
          </button>
          <button
            className="btn btn-danger btn-sm"
            disabled={!selected}
            onClick={onDeleteSelected}
            title="Eliminar elemento seleccionado"
          >
            <Trash2 size={14} /> Eliminar
          </button>

          <div className="add-track-group">
            <select
              value={newTrackType}
              onChange={(e) => setNewTrackType(e.target.value as TrackType)}
              className="track-type-select"
              title="Tipo de pista a agregar"
            >
              <option value="video">Pista de Video</option>
              <option value="audio">Pista de Audio</option>
              <option value="subtitle">Pista de Texto</option>
            </select>
            <button
              className="btn btn-sm"
              onClick={() => onAddTrack(newTrackType)}
              title="Añadir nueva pista"
            >
              <Plus size={13} /> Pista
            </button>
          </div>

          <button
            className="btn btn-sm btn-accent"
            disabled={whisperBusy || (videoClips.length === 0 && audioClips.length === 0)}
            onClick={onAutoSubtitlesTimeline}
            title="Escanear todas las pistas activas (no silenciadas) de la línea de tiempo y generar subtítulos"
          >
            <Sparkles size={13} />
            {whisperBusy ? whisperStatus || 'Generando...' : 'Auto-Subtítulos'}
          </button>
        </div>

        <div className="zoom-controls">
          <ZoomOut size={14} />
          <input
            type="range"
            min={20}
            max={120}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
          />
          <ZoomIn size={14} />
        </div>
      </div>

      <div className="timeline-body">
        <div className="track-headers">
          <div className="ruler-corner">Capas / Tiempo</div>
          {tracks.map((track, idx) => {
            const labelCls =
              track.type === 'subtitle'
                ? 'sub-label'
                : track.type === 'video'
                ? 'video-label'
                : 'audio-label';
            const sameTypeCount = tracks.filter((t) => t.type === track.type).length;
            return (
              <div key={track.id} className={`track-label ${labelCls}`}>
                <span className="track-name-text" title={track.name}>
                  {track.name}
                </span>
                <div className="track-order-btns">
                  <button
                    className="track-mini-btn"
                    disabled={idx === 0}
                    onClick={() => onMoveTrack(track.id, 'up')}
                    title="Subir capa (mostrar más al frente)"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    className="track-mini-btn"
                    disabled={idx === tracks.length - 1}
                    onClick={() => onMoveTrack(track.id, 'down')}
                    title="Bajar capa (enviar más atrás)"
                  >
                    <ArrowDown size={11} />
                  </button>
                  {sameTypeCount > 1 && (
                    <button
                      className="track-mini-btn danger"
                      onClick={() => onRemoveTrack(track.id)}
                      title="Eliminar pista"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="timeline-lanes-scroll" ref={lanesRef}>
          <div className="timeline-lanes-canvas" style={{ width: `${timelineWidth}px` }}>
            <div className="timeline-ruler" onMouseDown={handleRulerMouseDown}>
              {ticks.map((s) => (
                <div key={s} className="ruler-tick" style={{ left: `${s * pxPerSec}px` }}>
                  <span>{s}s</span>
                </div>
              ))}
            </div>

            {tracks.map((track) => {
              const isDropTarget = dragOverTrackId === track.id;
              return (
                <div
                  key={track.id}
                  data-track-id={track.id}
                  data-track-type={track.type}
                  className={`track-lane ${track.type}-lane ${isDropTarget ? 'lane-drop-hover' : ''}`}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes('application/x-cinemacw-media')) {
                      e.preventDefault();
                      setDragOverTrackId(track.id);
                    }
                  }}
                  onDragLeave={() => setDragOverTrackId(null)}
                  onDrop={(e) => handleLaneDrop(e, track)}
                >
                  {track.type === 'subtitle' &&
                    subtitles
                      .filter((s) => s.trackId === track.id)
                      .map((sub) => {
                        const isSel = selected?.kind === 'subtitle' && selected.id === sub.id;
                        return (
                          <div
                            key={sub.id}
                            className={`tl-clip tl-sub ${isSel ? 'selected' : ''}`}
                            style={{
                              left: `${sub.startTime * pxPerSec}px`,
                              width: `${Math.max(18, sub.duration * pxPerSec)}px`,
                            }}
                            onMouseDown={(e) => {
                              onSelect({ kind: 'subtitle', id: sub.id });
                              startDrag(
                                {
                                  kind: 'subtitle',
                                  id: sub.id,
                                  mode: 'move',
                                  startX: e.clientX,
                                  origStart: sub.startTime,
                                  origDuration: sub.duration,
                                  origSourceStart: 0,
                                  maxDuration: 9999,
                                },
                                e
                              );
                            }}
                          >
                            <div
                              className="trim-handle left"
                              onMouseDown={(e) => {
                                onSelect({ kind: 'subtitle', id: sub.id });
                                startDrag(
                                  {
                                    kind: 'subtitle',
                                    id: sub.id,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    origStart: sub.startTime,
                                    origDuration: sub.duration,
                                    origSourceStart: 0,
                                    maxDuration: 9999,
                                  },
                                  e
                                );
                              }}
                            />
                            <span className="tl-clip-text">{sub.text || '(Ingresar texto)'}</span>
                            <div
                              className="trim-handle right"
                              onMouseDown={(e) => {
                                onSelect({ kind: 'subtitle', id: sub.id });
                                startDrag(
                                  {
                                    kind: 'subtitle',
                                    id: sub.id,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    origStart: sub.startTime,
                                    origDuration: sub.duration,
                                    origSourceStart: 0,
                                    maxDuration: 9999,
                                  },
                                  e
                                );
                              }}
                            />
                          </div>
                        );
                      })}

                  {track.type === 'video' &&
                    videoClips
                      .filter((c) => c.trackId === track.id)
                      .map((clip) => {
                        const isSel = selected?.kind === 'video' && selected.id === clip.id;
                        return (
                          <div
                            key={clip.id}
                            className={`tl-clip tl-video ${isSel ? 'selected' : ''}`}
                            style={{
                              left: `${clip.startTime * pxPerSec}px`,
                              width: `${Math.max(18, clip.duration * pxPerSec)}px`,
                            }}
                            onMouseDown={(e) => {
                              onSelect({ kind: 'video', id: clip.id });
                              startDrag(
                                {
                                  kind: 'video',
                                  id: clip.id,
                                  mode: 'move',
                                  startX: e.clientX,
                                  origStart: clip.startTime,
                                  origDuration: clip.duration,
                                  origSourceStart: clip.sourceStart,
                                  maxDuration: clip.maxDuration,
                                },
                                e
                              );
                            }}
                          >
                            <div
                              className="trim-handle left"
                              onMouseDown={(e) => {
                                onSelect({ kind: 'video', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'video',
                                    id: clip.id,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    origStart: clip.startTime,
                                    origDuration: clip.duration,
                                    origSourceStart: clip.sourceStart,
                                    maxDuration: clip.maxDuration,
                                  },
                                  e
                                );
                              }}
                            />
                            <span className="tl-clip-text">{clip.name}</span>
                            <button
                              className="tl-mute-btn"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateVideoClip(clip.id, { muted: !clip.muted });
                              }}
                              title={clip.muted ? 'Activar audio' : 'Silenciar'}
                            >
                              {clip.muted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                            </button>
                            <div
                              className="trim-handle right"
                              onMouseDown={(e) => {
                                onSelect({ kind: 'video', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'video',
                                    id: clip.id,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    origStart: clip.startTime,
                                    origDuration: clip.duration,
                                    origSourceStart: clip.sourceStart,
                                    maxDuration: clip.maxDuration,
                                  },
                                  e
                                );
                              }}
                            />
                          </div>
                        );
                      })}

                  {track.type === 'audio' &&
                    audioClips
                      .filter((c) => c.trackId === track.id)
                      .map((clip) => {
                        const isSel = selected?.kind === 'audio' && selected.id === clip.id;
                        return (
                          <div
                            key={clip.id}
                            className={`tl-clip tl-audio ${isSel ? 'selected' : ''}`}
                            style={{
                              left: `${clip.startTime * pxPerSec}px`,
                              width: `${Math.max(18, clip.duration * pxPerSec)}px`,
                            }}
                            onMouseDown={(e) => {
                              onSelect({ kind: 'audio', id: clip.id });
                              startDrag(
                                {
                                  kind: 'audio',
                                  id: clip.id,
                                  mode: 'move',
                                  startX: e.clientX,
                                  origStart: clip.startTime,
                                  origDuration: clip.duration,
                                  origSourceStart: clip.sourceStart,
                                  maxDuration: clip.maxDuration,
                                },
                                e
                              );
                            }}
                          >
                            <div
                              className="trim-handle left"
                              onMouseDown={(e) => {
                                onSelect({ kind: 'audio', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'audio',
                                    id: clip.id,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    origStart: clip.startTime,
                                    origDuration: clip.duration,
                                    origSourceStart: clip.sourceStart,
                                    maxDuration: clip.maxDuration,
                                  },
                                  e
                                );
                              }}
                            />
                            <span className="tl-clip-text">{clip.name}</span>
                            <button
                              className="tl-mute-btn"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateAudioClip(clip.id, { muted: !clip.muted });
                              }}
                              title={clip.muted ? 'Activar audio' : 'Silenciar'}
                            >
                              {clip.muted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                            </button>
                            <div
                              className="trim-handle right"
                              onMouseDown={(e) => {
                                onSelect({ kind: 'audio', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'audio',
                                    id: clip.id,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    origStart: clip.startTime,
                                    origDuration: clip.duration,
                                    origSourceStart: clip.sourceStart,
                                    maxDuration: clip.maxDuration,
                                  },
                                  e
                                );
                              }}
                            />
                          </div>
                        );
                      })}
                </div>
              );
            })}

            <div className="playhead" style={{ left: `${currentTime * pxPerSec}px` }}>
              <div className="playhead-cap" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
