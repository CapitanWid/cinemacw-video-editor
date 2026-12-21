import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Smartphone,
} from 'lucide-react';
import type { AspectRatio, AudioClip, FitMode, SubtitleItem, Track, VideoClip } from '../types/editor';

interface VideoPreviewProps {
  aspectRatio: AspectRatio;
  fitMode: FitMode;
  currentTime: number;
  totalDuration: number;
  isPlaying: boolean;
  tracks: Track[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  subtitles: SubtitleItem[];
  selectedSubtitleId: string | null;
  selectedVideoId: string | null;
  mediaRefreshKey?: number;
  canvasGuideEnabled?: boolean;
  canvasGuideColor?: string;
  canvasGuideWidth?: number;
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onChangeAspectRatio: (ar: AspectRatio) => void;
  onChangeFitMode: (fm: FitMode) => void;
  onSelectSubtitle: (id: string) => void;
  onUpdateVideoClip: (id: string, patch: Partial<VideoClip>) => void;
}

function toFileUrl(filePath: string, refreshKey = 0): string {
  const base = `file:///${filePath.replace(/\\/g, '/')}`;
  return refreshKey > 0 ? `${base}?v=${refreshKey}` : base;
}

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  const ds = Math.floor((s % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}.${ds}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface TrackVideoLayerProps {
  clip: VideoClip | null;
  isActive: boolean;
  currentTime: number;
  isPlaying: boolean;
  fitMode: FitMode;
  refreshKey: number;
  onMouseDownMove?: (e: React.MouseEvent, clip: VideoClip) => void;
}

function isImageClip(clip: VideoClip | null): boolean {
  if (!clip) return false;
  return Boolean(clip.isImage) || /\.(png|jpe?g|webp|bmp|gif)$/i.test(clip.path);
}

const TrackVideoLayer: React.FC<TrackVideoLayerProps> = ({
  clip,
  isActive,
  currentTime,
  isPlaying,
  fitMode,
  refreshKey,
  onMouseDownMove,
}) => {
  const vidRef = useRef<HTMLVideoElement>(null);
  const clipIsImage = isImageClip(clip);

  useEffect(() => {
    if (clipIsImage) return;
    const vid = vidRef.current;
    if (!vid) return;

    if (!clip) {
      if (!vid.paused) vid.pause();
      return;
    }

    const expectedSrc = toFileUrl(clip.previewPath || clip.path, refreshKey);
    if (
      vid.dataset.clipId !== clip.id ||
      vid.dataset.refreshKey !== String(refreshKey) ||
      vid.dataset.clipSrc !== expectedSrc
    ) {
      vid.src = expectedSrc;
      vid.dataset.clipId = clip.id;
      vid.dataset.refreshKey = String(refreshKey);
      vid.dataset.clipSrc = expectedSrc;
      vid.load();
    }

    vid.volume = isActive && !clip.muted ? Math.min(1, clip.volume) : 0;
    vid.muted = !isActive || clip.muted;

    const targetTime = isActive
      ? clip.sourceStart + (currentTime - clip.startTime)
      : clip.sourceStart;

    if (vid.readyState >= 1) {
      if (Math.abs(vid.currentTime - targetTime) > (isPlaying && isActive ? 0.25 : 0.06)) {
        vid.currentTime = Math.max(0, targetTime);
      }
    } else {
      vid.onloadedmetadata = () => {
        vid.currentTime = Math.max(0, targetTime);
      };
    }

    if (isPlaying && isActive) {
      if (vid.paused) vid.play().catch(() => {});
    } else {
      if (!vid.paused) vid.pause();
    }
  }, [clip, clipIsImage, isActive, currentTime, isPlaying, refreshKey]);

  if (!clip) return null;

  const scale = clip.scale ?? 100;
  const posX = clip.posX ?? 0;
  const posY = clip.posY ?? 0;

  if (clipIsImage) {
    return (
      <img
        src={toFileUrl(clip.path, refreshKey)}
        alt={clip.name}
        draggable={false}
        className={`preview-video-layer ${fitMode === 'cover' ? 'fit-cover' : 'fit-contain'}`}
        style={{
          opacity: isActive ? 1 : 0,
          pointerEvents: isActive ? 'auto' : 'none',
          cursor: isActive ? 'move' : 'default',
          transform: `translate(${posX}%, ${posY}%) scale(${scale / 100})`,
          transformOrigin: 'center center',
        }}
        onMouseDown={(e) => {
          if (isActive && onMouseDownMove) {
            onMouseDownMove(e, clip);
          }
        }}
      />
    );
  }

  return (
    <video
      ref={vidRef}
      className={`preview-video-layer ${fitMode === 'cover' ? 'fit-cover' : 'fit-contain'}`}
      style={{
        opacity: isActive ? 1 : 0,
        pointerEvents: isActive ? 'auto' : 'none',
        cursor: isActive ? 'move' : 'default',
        transform: `translate(${posX}%, ${posY}%) scale(${scale / 100})`,
        transformOrigin: 'center center',
      }}
      onMouseDown={(e) => {
        if (isActive && onMouseDownMove) {
          onMouseDownMove(e, clip);
        }
      }}
      onError={(e) => {
        const el = e.currentTarget;
        console.error(
          'Error reproduciendo video en preview:',
          el.error?.code,
          el.error?.message,
          el.src
        );
      }}
      preload="auto"
      playsInline
    />
  );
};

export const VideoPreview: React.FC<VideoPreviewProps> = ({
  aspectRatio,
  fitMode,
  currentTime,
  totalDuration,
  isPlaying,
  tracks,
  videoClips,
  audioClips,
  subtitles,
  selectedSubtitleId,
  selectedVideoId,
  mediaRefreshKey = 0,
  canvasGuideEnabled = true,
  canvasGuideColor = '#facc15',
  canvasGuideWidth = 2,
  onTogglePlay,
  onSeek,
  onChangeAspectRatio,
  onChangeFitMode,
  onSelectSubtitle,
  onUpdateVideoClip,
}) => {
  const previewSectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const [stageHeight, setStageHeight] = useState(420);
  const [showTransformMenu, setShowTransformMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === previewSectionRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    const el = previewSectionRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setStageHeight(entry.contentRect.height);
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const videoLayers = useMemo(() => {
    const vTracks = [...tracks].filter((t) => t.type === 'video').reverse();
    return vTracks.map((track) => {
      const trackClips = videoClips
        .filter((c) => c.trackId === track.id)
        .sort((a, b) => a.startTime - b.startTime);

      const active =
        trackClips.find((c) => currentTime >= c.startTime && currentTime < c.startTime + c.duration) ||
        null;

      const upcoming = active
        ? active
        : trackClips.find((c) => c.startTime >= currentTime) || trackClips[trackClips.length - 1] || null;

      return {
        trackId: track.id,
        clip: upcoming,
        isActive: Boolean(active),
      };
    });
  }, [tracks, videoClips, currentTime]);

  const hasAnyActiveVideo = videoLayers.some((l) => l.isActive);

  // Clip objetivo para el panel de ajuste % / posición: el seleccionado, o el más al frente activo
  const targetTransformClip = useMemo(() => {
    if (selectedVideoId) {
      const found = videoClips.find((c) => c.id === selectedVideoId);
      if (found) return found;
    }
    const activeFront = [...videoLayers].reverse().find((l) => l.isActive && l.clip);
    return activeFront?.clip || null;
  }, [selectedVideoId, videoClips, videoLayers]);

  const activeSubtitles = useMemo(() => {
    const orderMap = new Map<string, number>();
    tracks.forEach((t, i) => orderMap.set(t.id, i));
    return subtitles
      .filter((s) => currentTime >= s.startTime && currentTime < s.startTime + s.duration)
      .sort((a, b) => (orderMap.get(b.trackId) ?? 0) - (orderMap.get(a.trackId) ?? 0));
  }, [tracks, subtitles, currentTime]);

  useEffect(() => {
    audioClips.forEach((clip) => {
      const el = audioRefs.current.get(clip.id);
      if (!el) return;
      const isActive = currentTime >= clip.startTime && currentTime < clip.startTime + clip.duration;
      el.volume = clip.muted ? 0 : Math.min(1, clip.volume);
      el.muted = clip.muted;

      if (isActive && isPlaying) {
        const target = clip.sourceStart + (currentTime - clip.startTime);
        if (Math.abs(el.currentTime - target) > 0.25) {
          el.currentTime = Math.max(0, target);
        }
        if (el.paused) el.play().catch(() => {});
      } else {
        if (!el.paused) el.pause();
      }
    });
  }, [audioClips, currentTime, isPlaying]);

  const handleDragVideoInPreview = (e: React.MouseEvent, clip: VideoClip) => {
    if (!stageRef.current) return;
    e.preventDefault();
    const rect = stageRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origPosX = clip.posX ?? 0;
    const origPosY = clip.posY ?? 0;

    const onMove = (ev: MouseEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      onUpdateVideoClip(clip.id, {
        posX: Math.round(Math.max(-200, Math.min(200, origPosX + dxPct))),
        posY: Math.round(Math.max(-100, Math.min(100, origPosY + dyPct))),
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const refHeight = aspectRatio === '16:9' ? 1080 : 1920;
  const previewScale = stageHeight / refHeight;

  return (
    <section ref={previewSectionRef} className="preview-section">
      <div className="preview-toolbar">
        <div className="pill-group">
          <button
            className={`pill-btn ${aspectRatio === '16:9' ? 'active' : ''}`}
            onClick={() => onChangeAspectRatio('16:9')}
          >
            <Monitor size={14} /> Horizontal 16:9
          </button>
          <button
            className={`pill-btn ${aspectRatio === '9:16' ? 'active' : ''}`}
            onClick={() => onChangeAspectRatio('9:16')}
          >
            <Smartphone size={14} /> Vertical 9:16
          </button>
        </div>

        <div className="fit-controls-wrap">
          <div className="pill-group">
            <button
              className={`pill-btn ${fitMode === 'cover' ? 'active' : ''}`}
              onClick={() => onChangeFitMode('cover')}
              title="Llenar todo el lienzo (recorta bordes si es necesario)"
            >
              <Maximize2 size={13} /> Rellenar
            </button>
            <button
              className={`pill-btn ${fitMode === 'contain' ? 'active' : ''}`}
              onClick={() => onChangeFitMode('contain')}
              title="Mostrar video completo con barras negras"
            >
              <Minimize2 size={13} /> Ajustar
            </button>
          </div>

          <button
            className={`btn btn-sm gear-fit-btn ${showTransformMenu ? 'btn-primary' : ''}`}
            onClick={() => setShowTransformMenu((v) => !v)}
            title="Ajustar % de tamaño y posición libre del clip"
          >
            <Minimize2 size={13} />
            <Settings size={11} />
          </button>

          {showTransformMenu && (
            <div className="transform-popover">
              <div className="transform-popover-title">
                Ajuste libre del clip
              </div>
              {targetTransformClip ? (
                <>
                  <div className="transform-clip-name">{targetTransformClip.name}</div>
                  <div>
                    <label className="field-label">
                      Tamaño: {targetTransformClip.scale ?? 100}%
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={400}
                      step={1}
                      value={targetTransformClip.scale ?? 100}
                      onChange={(e) =>
                        onUpdateVideoClip(targetTransformClip.id, { scale: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="row-2">
                    <div>
                      <label className="field-label">Posición X: {targetTransformClip.posX ?? 0}%</label>
                      <input
                        type="range"
                        min={-200}
                        max={200}
                        step={1}
                        value={targetTransformClip.posX ?? 0}
                        onChange={(e) =>
                          onUpdateVideoClip(targetTransformClip.id, { posX: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <label className="field-label">Posición Y: {targetTransformClip.posY ?? 0}%</label>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={targetTransformClip.posY ?? 0}
                        onChange={(e) =>
                          onUpdateVideoClip(targetTransformClip.id, { posY: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                  <div className="transform-hint">
                    También puedes arrastrar el video en el visor en cualquier dirección.
                  </div>
                  <button
                    className="btn btn-xs full-width"
                    onClick={() =>
                      onUpdateVideoClip(targetTransformClip.id, { scale: 100, posX: 0, posY: 0 })
                    }
                  >
                    Restablecer posición y tamaño
                  </button>
                </>
              ) : (
                <div className="transform-hint">
                  Coloca el cursor sobre un clip de video o selecciónalo en el timeline.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="preview-stage-wrapper">
        <div
          ref={stageRef}
          className={`preview-stage ${aspectRatio === '9:16' ? 'ratio-9-16' : 'ratio-16-9'}`}
          style={
            canvasGuideEnabled
              ? { border: `${canvasGuideWidth}px solid ${canvasGuideColor}` }
              : undefined
          }
        >
          {!hasAnyActiveVideo && (
            <div className="preview-empty">
              {videoClips.length === 0
                ? 'Arrastra un video a la línea de tiempo'
                : 'Sin video en este segundo'}
            </div>
          )}

          {videoLayers.map((layer) => (
            <TrackVideoLayer
              key={layer.trackId}
              clip={layer.clip}
              isActive={layer.isActive}
              currentTime={currentTime}
              isPlaying={isPlaying}
              fitMode={fitMode}
              refreshKey={mediaRefreshKey}
              onMouseDownMove={handleDragVideoInPreview}
            />
          ))}

          {audioClips.map((ac) => (
            <audio
              key={`${ac.id}_${mediaRefreshKey}`}
              ref={(el) => {
                if (el) audioRefs.current.set(ac.id, el);
                else audioRefs.current.delete(ac.id);
              }}
              src={toFileUrl(ac.path, mediaRefreshKey)}
              preload="auto"
            />
          ))}

          <div className="subtitle-overlay-layer">
            {activeSubtitles.map((sub) => {
              const st = sub.style;
              const fontSizePx = Math.max(6, Math.round(st.fontSize * previewScale));
              const strokePx = Math.max(0, st.outlineWidth * previewScale);
              const text = st.uppercase ? sub.text.toUpperCase() : sub.text;

              const posStyle: React.CSSProperties =
                st.position === 'top'
                  ? { top: `${st.marginV}%`, transform: 'translateX(-50%)' }
                  : st.position === 'center'
                  ? { top: '50%', transform: 'translate(-50%, -50%)' }
                  : { bottom: `${st.marginV}%`, transform: 'translateX(-50%)' };

              const hasBg = st.backgroundOpacity > 0.02;

              // Simular contorno nítido igual que libass usando textShadow multidireccional
              const shadows: string[] = [];
              if (!hasBg && strokePx > 0.2) {
                const r = Math.max(1, Math.round(strokePx));
                const offsets = [
                  [-r, -r], [0, -r], [r, -r],
                  [-r, 0],           [r, 0],
                  [-r, r],  [0, r],  [r, r],
                ];
                offsets.forEach(([ox, oy]) => {
                  shadows.push(`${ox}px ${oy}px 0 ${st.outlineColor}`);
                });
              }
              if (!hasBg && st.shadowBlur > 0) {
                shadows.push(`0 2px ${Math.max(2, Math.round(st.shadowBlur * previewScale))}px ${st.shadowColor}`);
              }

              return (
                <div
                  key={sub.id}
                  onClick={() => onSelectSubtitle(sub.id)}
                  className={`preview-subtitle ${selectedSubtitleId === sub.id ? 'selected' : ''}`}
                  style={{
                    ...posStyle,
                    fontFamily: st.fontFamily,
                    fontSize: `${fontSizePx}px`,
                    fontWeight: st.bold ? 800 : 400,
                    fontStyle: st.italic ? 'italic' : 'normal',
                    color: st.textColor,
                    backgroundColor: hasBg ? hexToRgba(st.backgroundColor, st.backgroundOpacity) : 'transparent',
                    padding: hasBg
                      ? `${Math.round(6 * previewScale + 2)}px ${Math.round(14 * previewScale + 4)}px`
                      : '2px 6px',
                    borderRadius: hasBg ? `${Math.round(8 * previewScale + 2)}px` : '0px',
                    textShadow: shadows.length > 0 ? shadows.join(', ') : undefined,
                  }}
                >
                  {text}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="preview-controls" style={{ position: 'relative' }}>
        <button className="btn btn-sm" onClick={() => onSeek(0)} title="Ir al inicio">
          <RotateCcw size={14} />
        </button>
        <button className="btn btn-primary btn-sm play-btn" onClick={onTogglePlay}>
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          {isPlaying ? 'Pausar' : 'Reproducir'}
        </button>
        <div className="timecode">
          {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
        </div>
        <button
          className="btn btn-sm"
          style={{ position: 'absolute', right: 0 }}
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'}
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>
    </section>
  );
};
