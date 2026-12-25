import React, { useEffect, useRef, useState } from 'react';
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

export type SelectedItemRef = { kind: 'video' | 'audio' | 'subtitle'; id: string };
export type SelectedTarget = SelectedItemRef | null;

interface TimelineProps {
  currentTime: number;
  totalDuration: number;
  tracks: Track[];
  mediaItems: MediaItem[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  subtitles: SubtitleItem[];
  selected: SelectedTarget;
  multiSelected: SelectedItemRef[];
  onSeek: (t: number) => void;
  onSelect: (target: SelectedTarget) => void;
  onMultiSelect: (items: SelectedItemRef[]) => void;
  onAddText: () => void;
  onAddTrack: (type: TrackType) => void;
  onMoveTrack: (trackId: string, direction: 'up' | 'down') => void;
  onRemoveTrack: (trackId: string) => void;
  onDropMediaOnTrack: (item: MediaItem, trackId: string, startTime: number) => void;
  onDropExternalFilesOnTrack?: (paths: string[], trackId: string, startTime: number) => void;
  onOpenWhisperModal: () => void;
  onSplitSelected: () => void;
  onDeleteSelected: () => void;
  onUpdateVideoClip: (id: string, patch: Partial<VideoClip>) => void;
  onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) => void;
  onUpdateSubtitle: (id: string, patch: Partial<SubtitleItem>) => void;
  onMoveGroup: (updates: Array<{ kind: 'video' | 'audio' | 'subtitle'; id: string; startTime: number }>) => void;
  scrollPlayheadReq?: { id: number; align: 'start' | 'end' | 'auto' } | null;
  zoomReq?: { id: number; dir: 'in' | 'out' } | null;
}

type GroupOrigPos = {
  kind: 'video' | 'audio' | 'subtitle';
  id: string;
  trackId: string;
  origStart: number;
  duration: number;
};

type DragState = {
  kind: 'video' | 'audio' | 'subtitle' | 'playhead' | 'marquee';
  id?: string;
  origTrackId?: string;
  mode: 'move' | 'trim-left' | 'trim-right' | 'scrub' | 'marquee';
  startX: number;
  startY: number;
  origStart: number;
  origDuration: number;
  origSourceStart: number;
  maxDuration: number;
  groupItems?: GroupOrigPos[];
};

type MarqueeRect = {
  left: number;
  top: number;
  width: number;
  height: number;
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
  multiSelected,
  onSeek,
  onSelect,
  onMultiSelect,
  onAddText,
  onAddTrack,
  onMoveTrack,
  onRemoveTrack,
  onDropMediaOnTrack,
  onDropExternalFilesOnTrack,
  onOpenWhisperModal,
  onSplitSelected,
  onDeleteSelected,
  onUpdateVideoClip,
  onUpdateAudioClip,
  onUpdateSubtitle,
  onMoveGroup,
  scrollPlayheadReq,
  zoomReq,
}) => {
  const [pxPerSec, setPxPerSec] = useState(48);
  const [newTrackType, setNewTrackType] = useState<TrackType>('video');
  const [dragOverTrackId, setDragOverTrackId] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const headersRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const timelineSeconds = Math.max(30, Math.ceil(totalDuration + 10));
  const timelineWidth = timelineSeconds * pxPerSec;

  useEffect(() => {
    if (!scrollPlayheadReq || !lanesRef.current) return;
    const lanes = lanesRef.current;
    const x = currentTime * pxPerSec;
    if (scrollPlayheadReq.align === 'start') {
      lanes.scrollLeft = 0;
    } else if (scrollPlayheadReq.align === 'end') {
      lanes.scrollLeft = Math.max(0, x - lanes.clientWidth * 0.75);
    } else {
      if (x < lanes.scrollLeft + 32) {
        lanes.scrollLeft = Math.max(0, x - 32);
      } else if (x > lanes.scrollLeft + lanes.clientWidth - 32) {
        lanes.scrollLeft = Math.max(0, x - lanes.clientWidth + 32);
      }
    }
  }, [scrollPlayheadReq, currentTime, pxPerSec]);

  useEffect(() => {
    if (!zoomReq) return;
    setPxPerSec((p) =>
      zoomReq.dir === 'in'
        ? Math.min(120, Math.round(p * 1.15))
        : Math.max(20, Math.round(p * 0.87))
    );
  }, [zoomReq]);

  const isItemSelected = (kind: 'video' | 'audio' | 'subtitle', id: string) => {
    if (selected?.kind === kind && selected.id === id) return true;
    return multiSelected.some((m) => m.kind === kind && m.id === id);
  };

  const getTrackNeighbors = (
    kind: 'video' | 'audio' | 'subtitle',
    trackId: string,
    excludeIds: Set<string>
  ): Array<{ startTime: number; duration: number }> => {
    const list =
      kind === 'video'
        ? videoClips.filter((c) => c.trackId === trackId && !excludeIds.has(c.id))
        : kind === 'audio'
          ? audioClips.filter((c) => c.trackId === trackId && !excludeIds.has(c.id))
          : subtitles.filter((s) => s.trackId === trackId && !excludeIds.has(s.id));
    return list
      .map((item) => ({ startTime: item.startTime, duration: item.duration }))
      .sort((a, b) => a.startTime - b.startTime);
  };

  const getItemTrackId = (kind: 'video' | 'audio' | 'subtitle', id?: string): string | undefined => {
    if (!id) return undefined;
    if (kind === 'video') return videoClips.find((v) => v.id === id)?.trackId;
    if (kind === 'audio') return audioClips.find((a) => a.id === id)?.trackId;
    return subtitles.find((s) => s.id === id)?.trackId;
  };

  const clampMoveStart = (
    kind: 'video' | 'audio' | 'subtitle',
    id: string,
    trackId: string,
    isSameTrack: boolean,
    origStart: number,
    dur: number,
    desiredStart: number
  ): { startTime: number; fits: boolean } => {
    const neighbors = getTrackNeighbors(kind, trackId, new Set([id]));
    if (isSameTrack) {
      let minStart = 0;
      let maxStart = Infinity;
      for (const n of neighbors) {
        const nEnd = n.startTime + n.duration;
        if (nEnd <= origStart + 0.01) {
          minStart = Math.max(minStart, nEnd);
        } else if (n.startTime >= origStart + dur - 0.01) {
          maxStart = Math.min(maxStart, n.startTime - dur);
        }
      }
      if (maxStart < minStart) maxStart = minStart;
      return { startTime: Math.max(minStart, Math.min(maxStart, desiredStart)), fits: true };
    }

    // Al cambiar de pista: buscar si cabe en el punto deseado o ajustarse al hueco válido más cercano
    const gaps: Array<{ start: number; end: number }> = [];
    let cursor = 0;
    for (const n of neighbors) {
      if (n.startTime - cursor >= dur - 0.001) {
        gaps.push({ start: cursor, end: n.startTime });
      }
      cursor = Math.max(cursor, n.startTime + n.duration);
    }
    gaps.push({ start: cursor, end: Infinity });

    let bestStart = desiredStart;
    let bestDist = Infinity;
    for (const g of gaps) {
      const gMax = g.end === Infinity ? Infinity : g.end - dur;
      if (gMax < g.start - 0.001) continue;
      const candidate = Math.max(g.start, Math.min(gMax, desiredStart));
      const dist = Math.abs(candidate - desiredStart);
      if (dist < bestDist) {
        bestDist = dist;
        bestStart = candidate;
      }
    }
    return { startTime: bestStart, fits: bestDist < Infinity };
  };

  const handleMouseMove = (e: MouseEvent) => {
    const d = dragRef.current;
    if (!d) return;

    if (d.mode === 'marquee' && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const x1 = d.startX - rect.left;
      const y1 = d.startY - rect.top;
      const x2 = e.clientX - rect.left;
      const y2 = e.clientY - rect.top;
      setMarquee({
        left: Math.min(x1, x2),
        top: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
      });
      return;
    }

    if (d.mode === 'scrub' && lanesRef.current) {
      const rect = lanesRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left + lanesRef.current.scrollLeft;
      onSeek(Math.max(0, x / pxPerSec));
      return;
    }

    const deltaSec = (e.clientX - d.startX) / pxPerSec;

    // Movimiento masivo horizontal de todos los clips seleccionados (bloqueando colisiones en cada pista)
    if (d.mode === 'move' && d.groupItems && d.groupItems.length > 1) {
      const minOrig = Math.min(...d.groupItems.map((g) => g.origStart));
      const groupIds = new Set(d.groupItems.map((g) => g.id));
      let minDelta = -minOrig;
      let maxDelta = Infinity;
      for (const g of d.groupItems) {
        const neighbors = getTrackNeighbors(g.kind, g.trackId, groupIds);
        for (const n of neighbors) {
          const nEnd = n.startTime + n.duration;
          if (nEnd <= g.origStart + 0.01) {
            minDelta = Math.max(minDelta, nEnd - g.origStart);
          } else if (n.startTime >= g.origStart + g.duration - 0.01) {
            maxDelta = Math.min(maxDelta, n.startTime - (g.origStart + g.duration));
          }
        }
      }
      if (maxDelta < minDelta) maxDelta = minDelta;
      const clampedDelta = Math.max(minDelta, Math.min(maxDelta, deltaSec));
      onMoveGroup(
        d.groupItems.map((g) => ({
          kind: g.kind,
          id: g.id,
          startTime: Math.max(0, g.origStart + clampedDelta),
        }))
      );
      return;
    }

    // Detectar pista compatible bajo el cursor vertical al mover un solo clip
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

    if (d.kind === 'playhead' || d.kind === 'marquee' || !d.id) return;
    const activeTrackId = d.origTrackId ?? getItemTrackId(d.kind, d.id);

    // Límites de vecinos para trim-left y trim-right
    let neighborMinStart = 0;
    let neighborMaxEnd = Infinity;
    if ((d.mode === 'trim-left' || d.mode === 'trim-right') && activeTrackId) {
      const neighbors = getTrackNeighbors(d.kind, activeTrackId, new Set([d.id]));
      for (const n of neighbors) {
        const nEnd = n.startTime + n.duration;
        if (nEnd <= d.origStart + 0.01) {
          neighborMinStart = Math.max(neighborMinStart, nEnd);
        } else if (n.startTime >= d.origStart + d.origDuration - 0.01) {
          neighborMaxEnd = Math.min(neighborMaxEnd, n.startTime);
        }
      }
    }

    if (d.kind === 'subtitle') {
      if (d.mode === 'move') {
        const destTrack = targetTrackId ?? activeTrackId;
        const desired = Math.max(0, d.origStart + deltaSec);
        const clamped = destTrack
          ? clampMoveStart(
              'subtitle',
              d.id,
              destTrack,
              destTrack === activeTrackId,
              d.origStart,
              d.origDuration,
              desired
            )
          : { startTime: desired, fits: true };
        onUpdateSubtitle(d.id, {
          startTime: clamped.startTime,
          ...(targetTrackId && clamped.fits ? { trackId: targetTrackId } : {}),
        });
      } else if (d.mode === 'trim-left') {
        const clampedDelta = Math.min(deltaSec, d.origDuration - 0.2);
        const newStart = Math.max(neighborMinStart, d.origStart + clampedDelta);
        const actualDelta = newStart - d.origStart;
        onUpdateSubtitle(d.id, {
          startTime: newStart,
          duration: Math.max(0.2, d.origDuration - actualDelta),
        });
      } else if (d.mode === 'trim-right') {
        const maxDur = Math.max(0.2, neighborMaxEnd - d.origStart);
        onUpdateSubtitle(d.id, {
          duration: Math.max(0.2, Math.min(maxDur, d.origDuration + deltaSec)),
        });
      }
      return;
    }

    const updateClip = d.kind === 'video' ? onUpdateVideoClip : onUpdateAudioClip;

    if (d.mode === 'move') {
      const destTrack = targetTrackId ?? activeTrackId;
      const desired = Math.max(0, d.origStart + deltaSec);
      const clamped = destTrack
        ? clampMoveStart(
            d.kind,
            d.id,
            destTrack,
            destTrack === activeTrackId,
            d.origStart,
            d.origDuration,
            desired
          )
        : { startTime: desired, fits: true };
      updateClip(d.id, {
        startTime: clamped.startTime,
        ...(targetTrackId && clamped.fits ? { trackId: targetTrackId } : {}),
      });
    } else if (d.mode === 'trim-left') {
      const minDelta = Math.max(-d.origSourceStart, neighborMinStart - d.origStart);
      const maxDelta = d.origDuration - 0.2;
      const clamped = Math.max(minDelta, Math.min(maxDelta, deltaSec));
      updateClip(d.id, {
        startTime: d.origStart + clamped,
        sourceStart: d.origSourceStart + clamped,
        duration: d.origDuration - clamped,
      });
    } else if (d.mode === 'trim-right') {
      const maxDur = Math.min(d.maxDuration - d.origSourceStart, neighborMaxEnd - d.origStart);
      const newDur = Math.max(0.2, Math.min(maxDur, d.origDuration + deltaSec));
      updateClip(d.id, { duration: newDur });
    }
  };

  const stopDrag = (e: MouseEvent) => {
    const d = dragRef.current;
    if (d?.mode === 'marquee' && canvasRef.current && lanesRef.current) {
      const cRect = canvasRef.current.getBoundingClientRect();
      const x1 = d.startX - cRect.left;
      const y1 = d.startY - cRect.top;
      const x2 = e.clientX - cRect.left;
      const y2 = e.clientY - cRect.top;
      const selLeft = Math.min(x1, x2);
      const selRight = Math.max(x1, x2);
      const selTop = Math.min(y1, y2);
      const selBottom = Math.max(y1, y2);

      const timeStart = selLeft / pxPerSec;
      const timeEnd = selRight / pxPerSec;

      const matchedTrackIds = new Set<string>();
      const laneEls = lanesRef.current.querySelectorAll<HTMLElement>('[data-track-id]');
      laneEls.forEach((el) => {
        const lRect = el.getBoundingClientRect();
        const relTop = lRect.top - cRect.top;
        const relBottom = lRect.bottom - cRect.top;
        if (relBottom >= selTop && relTop <= selBottom && el.dataset.trackId) {
          matchedTrackIds.add(el.dataset.trackId);
        }
      });

      const found: SelectedItemRef[] = [];
      videoClips.forEach((c) => {
        if (matchedTrackIds.has(c.trackId) && c.startTime + c.duration >= timeStart && c.startTime <= timeEnd) {
          found.push({ kind: 'video', id: c.id });
        }
      });
      audioClips.forEach((c) => {
        if (matchedTrackIds.has(c.trackId) && c.startTime + c.duration >= timeStart && c.startTime <= timeEnd) {
          found.push({ kind: 'audio', id: c.id });
        }
      });
      subtitles.forEach((s) => {
        if (matchedTrackIds.has(s.trackId) && s.startTime + s.duration >= timeStart && s.startTime <= timeEnd) {
          found.push({ kind: 'subtitle', id: s.id });
        }
      });

      onMultiSelect(found);
      if (found.length === 1) {
        onSelect(found[0]);
      } else {
        onSelect(null);
      }
      setMarquee(null);
    }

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

  const buildGroupOrigPositions = (): GroupOrigPos[] => {
    return multiSelected
      .map((item) => {
        if (item.kind === 'video') {
          const c = videoClips.find((v) => v.id === item.id);
          return c
            ? { kind: 'video' as const, id: c.id, trackId: c.trackId, origStart: c.startTime, duration: c.duration }
            : null;
        }
        if (item.kind === 'audio') {
          const c = audioClips.find((a) => a.id === item.id);
          return c
            ? { kind: 'audio' as const, id: c.id, trackId: c.trackId, origStart: c.startTime, duration: c.duration }
            : null;
        }
        const s = subtitles.find((sb) => sb.id === item.id);
        return s
          ? { kind: 'subtitle' as const, id: s.id, trackId: s.trackId, origStart: s.startTime, duration: s.duration }
          : null;
      })
      .filter((x): x is GroupOrigPos => x !== null);
  };

  const handleClipMouseDown = (
    e: React.MouseEvent,
    kind: 'video' | 'audio' | 'subtitle',
    id: string,
    origStart: number,
    origDuration: number,
    origSourceStart: number,
    maxDuration: number
  ) => {
    if (e.shiftKey) {
      // Shift + click/arrastrar inicia selección masiva de área
      startDrag(
        {
          kind: 'marquee',
          mode: 'marquee',
          startX: e.clientX,
          startY: e.clientY,
          origStart: 0,
          origDuration: 0,
          origSourceStart: 0,
          maxDuration: 0,
        },
        e
      );
      return;
    }

    const inGroup = multiSelected.length > 1 && multiSelected.some((m) => m.kind === kind && m.id === id);
    if (!inGroup) {
      if (multiSelected.length > 0) onMultiSelect([]);
      onSelect({ kind, id });
    }

    startDrag(
      {
        kind,
        id,
        origTrackId: getItemTrackId(kind, id),
        mode: 'move',
        startX: e.clientX,
        startY: e.clientY,
        origStart,
        origDuration,
        origSourceStart,
        maxDuration,
        groupItems: inGroup ? buildGroupOrigPositions() : undefined,
      },
      e
    );
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.shiftKey) {
      startDrag(
        {
          kind: 'marquee',
          mode: 'marquee',
          startX: e.clientX,
          startY: e.clientY,
          origStart: 0,
          origDuration: 0,
          origSourceStart: 0,
          maxDuration: 0,
        },
        e
      );
    } else {
      // Al hacer clic vacío se desactiva la selección masiva
      if (multiSelected.length > 0) onMultiSelect([]);
      onSelect(null);
    }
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
        startY: e.clientY,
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
    if (!lanesRef.current) return;

    const rect = lanesRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + lanesRef.current.scrollLeft;
    const dropTime = Math.max(0, x / pxPerSec);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onDropExternalFilesOnTrack) {
      const paths: string[] = [];
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const p = window.electronAPI.getPathForFile(e.dataTransfer.files[i]);
        if (p) paths.push(p);
      }
      if (paths.length > 0) {
        onDropExternalFilesOnTrack(paths, track.id, dropTime);
      }
      return;
    }

    const mediaId = e.dataTransfer.getData('application/x-cinemacw-media');
    if (!mediaId) return;
    const item = mediaItems.find((m) => m.id === mediaId);
    if (!item) return;

    if ((item.type === 'video' || item.type === 'image') && track.type !== 'video') return;
    if (item.type === 'audio' && track.type !== 'audio') return;

    onDropMediaOnTrack(item, track.id, dropTime);
  };

  const ticks: number[] = [];
  const step = pxPerSec >= 60 ? 1 : pxPerSec >= 30 ? 2 : 5;
  for (let s = 0; s <= timelineSeconds; s += step) {
    ticks.push(s);
  }

  const hasAnySelection = Boolean(selected) || multiSelected.length > 0;

  return (
    <section className="timeline-section">
      <div className="timeline-toolbar">
        <div className="timeline-actions">
          <button className="btn btn-primary btn-sm" onClick={onAddText}>
            <Type size={14} /> + Añadir Texto
          </button>
          <button
            className="btn btn-danger btn-sm"
            disabled={!hasAnySelection}
            onClick={onDeleteSelected}
            title="Eliminar elemento(s) seleccionado(s)"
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
            disabled={videoClips.length === 0 && audioClips.length === 0}
            onClick={onOpenWhisperModal}
            title="Abrir asistente de subtítulos automáticos con Whisper"
          >
            <Sparkles size={13} /> Auto-Subtítulos
          </button>

          <button
            className="btn btn-sm"
            disabled={!selected}
            onClick={onSplitSelected}
            title="Dividir clip seleccionado en la posición del cursor"
          >
            <Scissors size={14} /> Dividir
          </button>

          {multiSelected.length > 1 && (
            <span className="multi-badge">{multiSelected.length} seleccionados (arrastra para mover)</span>
          )}
        </div>

        <div
          className="zoom-controls"
          onWheel={(e) => {
            e.preventDefault();
            setPxPerSec((p) =>
              e.deltaY < 0 ? Math.min(120, Math.round(p * 1.1)) : Math.max(20, Math.round(p * 0.9))
            );
          }}
        >
          <button
            className="zoom-icon-btn"
            onClick={() => setPxPerSec((p) => Math.max(20, Math.round(p * 0.9)))}
            title="Alejar (Ctrl + -)"
          >
            <ZoomOut size={14} />
          </button>
          <input
            type="range"
            min={20}
            max={120}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
          />
          <button
            className="zoom-icon-btn"
            onClick={() => setPxPerSec((p) => Math.min(120, Math.round(p * 1.1)))}
            title="Acercar (Ctrl + +)"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      <div className="timeline-body">
        <div
          className="track-headers"
          ref={headersRef}
          onScroll={() => {
            if (headersRef.current && lanesRef.current) {
              lanesRef.current.scrollTop = headersRef.current.scrollTop;
            }
          }}
        >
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

        <div
          className="timeline-lanes-scroll"
          ref={lanesRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setPxPerSec((p) =>
                e.deltaY < 0
                  ? Math.min(120, Math.round(p * 1.1))
                  : Math.max(20, Math.round(p * 0.9))
              );
              return;
            }
            if (e.shiftKey) {
              if (headersRef.current && e.deltaY !== 0) {
                headersRef.current.scrollTop += e.deltaY;
              }
              return;
            }
            if (e.deltaY !== 0) {
              e.preventDefault();
              const stepSec = e.deltaY > 0 ? 10 : -10;
              const nextTime = Math.max(0, Math.min(totalDuration, Number((currentTime + stepSec).toFixed(3))));
              onSeek(nextTime);
              const lanes = lanesRef.current;
              if (lanes) {
                const x = nextTime * pxPerSec;
                if (x < lanes.scrollLeft + 32) {
                  lanes.scrollLeft = Math.max(0, x - 32);
                } else if (x > lanes.scrollLeft + lanes.clientWidth - 32) {
                  lanes.scrollLeft = Math.max(0, x - lanes.clientWidth + 32);
                }
              }
            }
          }}
        >
          <div
            ref={canvasRef}
            className="timeline-lanes-canvas"
            style={{ width: `${timelineWidth}px` }}
            onMouseDown={handleCanvasMouseDown}
          >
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
                    if (
                      e.dataTransfer.types.includes('application/x-cinemacw-media') ||
                      (track.type !== 'subtitle' && e.dataTransfer.types.includes('Files'))
                    ) {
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
                        const isSel = isItemSelected('subtitle', sub.id);
                        return (
                          <div
                            key={sub.id}
                            className={`tl-clip tl-sub ${isSel ? 'selected' : ''}`}
                            style={{
                              left: `${sub.startTime * pxPerSec}px`,
                              width: `${Math.max(18, sub.duration * pxPerSec)}px`,
                            }}
                            onMouseDown={(e) =>
                              handleClipMouseDown(e, 'subtitle', sub.id, sub.startTime, sub.duration, 0, 9999)
                            }
                          >
                            <div
                              className="trim-handle left"
                              onMouseDown={(e) => {
                                onMultiSelect([]);
                                onSelect({ kind: 'subtitle', id: sub.id });
                                startDrag(
                                  {
                                    kind: 'subtitle',
                                    id: sub.id,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    startY: e.clientY,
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
                                onMultiSelect([]);
                                onSelect({ kind: 'subtitle', id: sub.id });
                                startDrag(
                                  {
                                    kind: 'subtitle',
                                    id: sub.id,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    startY: e.clientY,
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
                        const isSel = isItemSelected('video', clip.id);
                        return (
                          <div
                            key={clip.id}
                            className={`tl-clip tl-video ${isSel ? 'selected' : ''}`}
                            style={{
                              left: `${clip.startTime * pxPerSec}px`,
                              width: `${Math.max(18, clip.duration * pxPerSec)}px`,
                            }}
                            onMouseDown={(e) =>
                              handleClipMouseDown(
                                e,
                                'video',
                                clip.id,
                                clip.startTime,
                                clip.duration,
                                clip.sourceStart,
                                clip.maxDuration
                              )
                            }
                          >
                            <div
                              className="trim-handle left"
                              onMouseDown={(e) => {
                                onMultiSelect([]);
                                onSelect({ kind: 'video', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'video',
                                    id: clip.id,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    startY: e.clientY,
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
                                onMultiSelect([]);
                                onSelect({ kind: 'video', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'video',
                                    id: clip.id,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    startY: e.clientY,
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
                        const isSel = isItemSelected('audio', clip.id);
                        return (
                          <div
                            key={clip.id}
                            className={`tl-clip tl-audio ${isSel ? 'selected' : ''}`}
                            style={{
                              left: `${clip.startTime * pxPerSec}px`,
                              width: `${Math.max(18, clip.duration * pxPerSec)}px`,
                            }}
                            onMouseDown={(e) =>
                              handleClipMouseDown(
                                e,
                                'audio',
                                clip.id,
                                clip.startTime,
                                clip.duration,
                                clip.sourceStart,
                                clip.maxDuration
                              )
                            }
                          >
                            <div
                              className="trim-handle left"
                              onMouseDown={(e) => {
                                onMultiSelect([]);
                                onSelect({ kind: 'audio', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'audio',
                                    id: clip.id,
                                    mode: 'trim-left',
                                    startX: e.clientX,
                                    startY: e.clientY,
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
                                onMultiSelect([]);
                                onSelect({ kind: 'audio', id: clip.id });
                                startDrag(
                                  {
                                    kind: 'audio',
                                    id: clip.id,
                                    mode: 'trim-right',
                                    startX: e.clientX,
                                    startY: e.clientY,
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

            {marquee && (
              <div
                className="marquee-box"
                style={{
                  left: `${marquee.left}px`,
                  top: `${marquee.top}px`,
                  width: `${marquee.width}px`,
                  height: `${marquee.height}px`,
                }}
              />
            )}

            <div className="playhead" style={{ left: `${currentTime * pxPerSec}px` }}>
              <div className="playhead-cap" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
