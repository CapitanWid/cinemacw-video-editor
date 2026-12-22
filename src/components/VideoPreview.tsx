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
  aspectRatio: AspectRatio;
  refreshKey: number;
  onMouseDownMove?: (e: React.MouseEvent, clip: VideoClip) => void;
  onDragMagnifier?: (e: React.MouseEvent, clip: VideoClip) => void;
}

function isImageClip(clip: VideoClip | null): boolean {
  if (!clip) return false;
  return Boolean(clip.isImage) || /\.(png|jpe?g|webp|bmp|gif)$/i.test(clip.path);
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function getGridDims(gridCount: number): { cols: number; rows: number } {
  if (gridCount === 4) return { cols: 2, rows: 2 };
  if (gridCount === 8) return { cols: 4, rows: 2 };
  if (gridCount === 9) return { cols: 3, rows: 3 };
  if (gridCount === 16) return { cols: 4, rows: 4 };
  return { cols: 1, rows: 1 };
}

function computeClipVisualStyle(
  clip: VideoClip,
  isActive: boolean,
  currentTime: number
): React.CSSProperties {
  const eff = clip.effects || {};
  const scale = clip.scale ?? 100;
  const posX = clip.posX ?? 0;
  const posY = clip.posY ?? 0;
  const duration = Math.max(0.1, clip.duration);
  const elapsed = Math.max(0, Math.min(duration, currentTime - clip.startTime));

  // Zoom animado
  let zoomMult = 1;
  const zoomMode = eff.zoomMode ?? 'none';
  const zoomAmp = (eff.zoomIntensity ?? 30) / 100;
  if (zoomMode === 'in') {
    zoomMult = 1 + zoomAmp * (elapsed / duration);
  } else if (zoomMode === 'out') {
    zoomMult = 1 + zoomAmp * (1 - elapsed / duration);
  }

  // Fades
  let opacity = isActive ? 1 : 0;
  const fadeIn = eff.fadeInSec ?? 0;
  const fadeOut = eff.fadeOutSec ?? 0;
  if (isActive && fadeIn > 0 && elapsed < fadeIn) {
    opacity *= Math.max(0, Math.min(1, elapsed / fadeIn));
  }
  if (isActive && fadeOut > 0 && duration - elapsed < fadeOut) {
    opacity *= Math.max(0, Math.min(1, (duration - elapsed) / fadeOut));
  }

  // Transición de entrada
  let extraTx = 0;
  let extraTy = 0;
  let extraRot = 0;
  let extraScale = 1;
  let clipPath: string | undefined;
  const tr = eff.transitionIn ?? 'none';
  const trDur = Math.max(0.1, eff.transitionDuration ?? 0.8);
  if (isActive && tr !== 'none' && elapsed < trDur) {
    const p = Math.max(0, Math.min(1, elapsed / trDur));
    if (tr === 'fade') opacity *= p;
    else if (tr === 'slideleft') extraTx = (1 - p) * 100;
    else if (tr === 'slideright') extraTx = -(1 - p) * 100;
    else if (tr === 'slideup') extraTy = (1 - p) * 100;
    else if (tr === 'slidedown') extraTy = -(1 - p) * 100;
    else if (tr === 'wipeleft') clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
    else if (tr === 'circleopen') clipPath = `circle(${p * 75}% at 50% 50%)`;
    else if (tr === 'spiral') {
      extraRot = (1 - p) * 360;
      extraScale = 0.2 + 0.8 * p;
      opacity *= p;
    }
  }

  // Temblor / Camera Shake
  if (isActive && (eff.shakeIntensity ?? 0) > 0) {
    const amp = ((eff.shakeIntensity ?? 0) / 100) * 3.5;
    const spd = (eff.shakeSpeed ?? 5) * 4.5;
    extraTx += Math.sin(elapsed * spd * 1.3) * amp + Math.cos(elapsed * spd * 2.1) * amp * 0.5;
    extraTy += Math.cos(elapsed * spd * 1.7) * amp + Math.sin(elapsed * spd * 2.7) * amp * 0.5;
    extraRot += Math.sin(elapsed * spd * 1.1) * (amp * 0.6);
  }

  const rot = (eff.rotation ?? 0) + extraRot;
  const sx = ((scale / 100) * zoomMult * extraScale) * (eff.flipH ? -1 : 1);
  const sy = ((scale / 100) * zoomMult * extraScale) * (eff.flipV ? -1 : 1);

  const filters: string[] = [];
  if (eff.grayscale) filters.push('grayscale(1)');
  if ((eff.sepia ?? 0) > 0) filters.push(`sepia(${(eff.sepia ?? 0) / 100})`);
  if ((eff.brightness ?? 0) !== 0) filters.push(`brightness(${1 + (eff.brightness ?? 0) / 100})`);
  if ((eff.contrast ?? 0) !== 0) filters.push(`contrast(${1 + (eff.contrast ?? 0) / 100})`);
  if ((eff.saturation ?? 0) !== 0) filters.push(`saturate(${Math.max(0, 1 + (eff.saturation ?? 0) / 100)})`);
  if ((eff.blur ?? 0) > 0) filters.push(`blur(${eff.blur}px)`);
  if (isActive && (eff.glitchIntensity ?? 0) > 0) filters.push(`url(#glitch-${clip.id})`);

  const borderWidth = eff.frameBorderWidth ?? 0;
  const hasFrame = eff.frameRadius !== undefined || eff.frameBorderWidth !== undefined;

  return {
    opacity,
    pointerEvents: isActive ? 'auto' : 'none',
    cursor: isActive ? 'move' : 'default',
    transform: `translate(${posX + extraTx}%, ${posY + extraTy}%) rotate(${rot}deg) scale(${sx}, ${sy})`,
    transformOrigin: 'center center',
    filter: filters.length > 0 ? filters.join(' ') : undefined,
    clipPath,
    ...(hasFrame
      ? {
          borderRadius: `${eff.frameRadius ?? 0}%`,
          overflow: 'hidden',
          boxSizing: 'border-box' as const,
          border: borderWidth > 0 ? `${borderWidth}px solid ${eff.frameBorderColor ?? '#ffffff'}` : undefined,
        }
      : {}),
  };
}

const TrackVideoLayer: React.FC<TrackVideoLayerProps> = ({
  clip,
  isActive,
  currentTime,
  isPlaying,
  fitMode,
  aspectRatio,
  refreshKey,
  onMouseDownMove,
  onDragMagnifier,
}) => {
  const vidRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const magCanvasRef = useRef<HTMLCanvasElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const clipIsImage = isImageClip(clip);

  const eff = clip?.effects || {};
  const needsFxCanvas = Boolean(eff.chromaEnabled) || (eff.gridCount ?? 1) > 1;
  const hasMagnifier = Boolean(eff.magnifierEnabled);
  const hasParticles = (eff.rainIntensity ?? 0) > 0 || (eff.starsIntensity ?? 0) > 0;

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

    const speed = Math.max(0.1, Math.min(400, eff.speed ?? 1));
    vid.volume = isActive && !clip.muted && speed <= 16 ? Math.min(1, clip.volume) : 0;
    vid.muted = !isActive || clip.muted || speed > 16;

    const targetTime = isActive
      ? Math.min(
          Math.max(0, clip.maxDuration - 0.05),
          clip.sourceStart + (currentTime - clip.startTime) * speed
        )
      : clip.sourceStart;

    if (speed <= 16) {
      if (Math.abs(vid.playbackRate - speed) > 0.01) {
        vid.playbackRate = speed;
      }
      if (vid.readyState >= 1) {
        if (Math.abs(vid.currentTime - targetTime) > (isPlaying && isActive ? 0.25 * Math.max(1, speed) : 0.06)) {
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
    } else {
      // Por encima de 16x Chromium no soporta playbackRate nativo: avanzar por seek
      if (!vid.paused) vid.pause();
      if (vid.readyState >= 1) {
        if (!vid.seeking && Math.abs(vid.currentTime - targetTime) > 0.04) {
          vid.currentTime = Math.max(0, targetTime);
        }
      } else {
        vid.onloadedmetadata = () => {
          vid.currentTime = Math.max(0, targetTime);
        };
      }
    }
  }, [clip, clipIsImage, isActive, currentTime, isPlaying, refreshKey]);

  // Renderiza Mosaico (4/8/9/16) y/o Croma sobre canvas cuando están activos
  useEffect(() => {
    if (!clip || !isActive || !needsFxCanvas) return;
    let raf = 0;

    const draw = () => {
      const canvas = fxCanvasRef.current;
      const source: HTMLVideoElement | HTMLImageElement | null = clipIsImage
        ? imgRef.current
        : vidRef.current;
      if (!canvas || !source) return;

      const srcW = clipIsImage
        ? (source as HTMLImageElement).naturalWidth
        : (source as HTMLVideoElement).videoWidth;
      const srcH = clipIsImage
        ? (source as HTMLImageElement).naturalHeight
        : (source as HTMLVideoElement).videoHeight;
      if (srcW <= 0 || srcH <= 0) {
        if (isPlaying) raf = requestAnimationFrame(draw);
        return;
      }

      const gridCount = eff.gridCount ?? 1;
      let cw: number;
      let ch: number;
      if (gridCount > 1) {
        cw = aspectRatio === '16:9' ? 640 : 360;
        ch = aspectRatio === '16:9' ? 360 : 640;
      } else {
        const maxDim = 480;
        const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
        cw = Math.max(2, Math.round(srcW * ratio));
        ch = Math.max(2, Math.round(srcH * ratio));
      }
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: Boolean(eff.chromaEnabled) });
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);
      const { cols, rows } = getGridDims(gridCount);
      const cellW = cw / cols;
      const cellH = ch / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dx = c * cellW;
          const dy = r * cellH;
          if (gridCount === 1) {
            ctx.drawImage(source, dx, dy, cellW, cellH);
          } else if (fitMode === 'cover') {
            const srcAspect = srcW / srcH;
            const cellAspect = cellW / cellH;
            let sx = 0;
            let sy = 0;
            let sw = srcW;
            let sh = srcH;
            if (srcAspect > cellAspect) {
              sw = srcH * cellAspect;
              sx = (srcW - sw) / 2;
            } else {
              sh = srcW / cellAspect;
              sy = (srcH - sh) / 2;
            }
            ctx.drawImage(source, sx, sy, sw, sh, dx, dy, cellW, cellH);
          } else {
            const fitRatio = Math.min(cellW / srcW, cellH / srcH);
            const dw = srcW * fitRatio;
            const dh = srcH * fitRatio;
            ctx.drawImage(source, dx + (cellW - dw) / 2, dy + (cellH - dh) / 2, dw, dh);
          }
        }
      }

      if (eff.chromaEnabled) {
        const [kr, kg, kb] = hexToRgbTuple(eff.chromaColor || '#00ff00');
        const sim = (eff.chromaSimilarity ?? 0.18) * 442; // max RGB distance ~441.6
        const blend = (eff.chromaBlend ?? 0.08) * 442;
        const imgData = ctx.getImageData(0, 0, cw, ch);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const dr = data[i] - kr;
          const dg = data[i + 1] - kg;
          const db = data[i + 2] - kb;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);
          if (dist < sim) {
            data[i + 3] = 0;
          } else if (blend > 0 && dist < sim + blend) {
            data[i + 3] = Math.round(data[i + 3] * ((dist - sim) / blend));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      if (isPlaying) {
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [
    clip,
    clipIsImage,
    isActive,
    isPlaying,
    currentTime,
    fitMode,
    aspectRatio,
    needsFxCanvas,
    eff.gridCount,
    eff.chromaEnabled,
    eff.chromaColor,
    eff.chromaSimilarity,
    eff.chromaBlend,
  ]);

  // Renderiza Lupa / Mira circular con zoom sobre el punto elegido
  useEffect(() => {
    if (!clip || !isActive || !hasMagnifier) return;
    let raf = 0;

    const drawMag = () => {
      const canvas = magCanvasRef.current;
      const source: HTMLVideoElement | HTMLImageElement | null = clipIsImage
        ? imgRef.current
        : vidRef.current;
      if (!canvas || !source) return;

      const srcW = clipIsImage
        ? (source as HTMLImageElement).naturalWidth
        : (source as HTMLVideoElement).videoWidth;
      const srcH = clipIsImage
        ? (source as HTMLImageElement).naturalHeight
        : (source as HTMLVideoElement).videoHeight;
      if (srcW <= 0 || srcH <= 0) {
        if (isPlaying) raf = requestAnimationFrame(drawMag);
        return;
      }

      const d = 240;
      if (canvas.width !== d || canvas.height !== d) {
        canvas.width = d;
        canvas.height = d;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, d, d);

      const stageW = aspectRatio === '16:9' ? 1920 : 1080;
      const stageH = aspectRatio === '16:9' ? 1080 : 1920;
      const minStage = Math.min(stageW, stageH);
      const lensSizePct = eff.magnifierSize ?? 30;
      const zoom = Math.max(1.2, Math.min(4.0, eff.magnifierZoom ?? 2.0));
      const mx = (eff.magnifierX ?? 50) / 100;
      const my = (eff.magnifierY ?? 50) / 100;
      const lensStagePx = (lensSizePct / 100) * minStage;
      const viewSize = lensStagePx / zoom;
      const cx = mx * stageW;
      const cy = my * stageH;

      // Tamaño base del video/imagen en el lienzo según fitMode
      const stageAspect = stageW / stageH;
      const srcAspect = srcW / srcH;
      let drawW = stageW;
      let drawH = stageH;
      if (fitMode === 'cover') {
        if (srcAspect > stageAspect) {
          drawH = stageH;
          drawW = stageH * srcAspect;
        } else {
          drawW = stageW;
          drawH = stageW / srcAspect;
        }
      } else {
        if (srcAspect > stageAspect) {
          drawW = stageW;
          drawH = stageW / srcAspect;
        } else {
          drawH = stageH;
          drawW = stageH * srcAspect;
        }
      }

      const clipScale = (clip.scale ?? 100) / 100;
      const posX = clip.posX ?? 0;
      const posY = clip.posY ?? 0;
      const duration = Math.max(0.1, clip.duration);
      const elapsed = Math.max(0, Math.min(duration, currentTime - clip.startTime));
      let zoomMult = 1;
      if (eff.zoomMode === 'in') {
        zoomMult = 1 + ((eff.zoomIntensity ?? 30) / 100) * (elapsed / duration);
      } else if (eff.zoomMode === 'out') {
        zoomMult = 1 + ((eff.zoomIntensity ?? 30) / 100) * (1 - elapsed / duration);
      }
      const rotRad = ((eff.rotation ?? 0) * Math.PI) / 180;
      const sx = clipScale * zoomMult * (eff.flipH ? -1 : 1);
      const sy = clipScale * zoomMult * (eff.flipV ? -1 : 1);

      ctx.save();
      ctx.beginPath();
      ctx.arc(d / 2, d / 2, d / 2 - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, d, d);

      ctx.save();
      ctx.translate(d / 2, d / 2);
      ctx.scale(d / viewSize, d / viewSize);
      ctx.translate(-cx, -cy);
      ctx.translate(stageW / 2 + (posX / 100) * stageW, stageH / 2 + (posY / 100) * stageH);
      ctx.rotate(rotRad);
      ctx.scale(sx, sy);
      ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const color = eff.magnifierColor || '#ef4444';
      if (eff.magnifierCrosshair ?? true) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        // Líneas de mira con pequeño hueco central
        ctx.moveTo(0, d / 2);
        ctx.lineTo(d / 2 - 12, d / 2);
        ctx.moveTo(d / 2 + 12, d / 2);
        ctx.lineTo(d, d / 2);
        ctx.moveTo(d / 2, 0);
        ctx.lineTo(d / 2, d / 2 - 12);
        ctx.moveTo(d / 2, d / 2 + 12);
        ctx.lineTo(d / 2, d);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(d / 2, d / 2, 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(d / 2, d / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(d / 2, d / 2, d / 2 - 2, 0, Math.PI * 2);
      ctx.stroke();

      if (isPlaying) raf = requestAnimationFrame(drawMag);
    };

    drawMag();
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [
    clip,
    clipIsImage,
    isActive,
    isPlaying,
    currentTime,
    fitMode,
    aspectRatio,
    hasMagnifier,
    eff.magnifierX,
    eff.magnifierY,
    eff.magnifierSize,
    eff.magnifierZoom,
    eff.magnifierCrosshair,
    eff.magnifierColor,
  ]);

  // Renderiza partículas (lluvia / estrellas) deterministas respecto a currentTime
  useEffect(() => {
    if (!clip || !isActive || !hasParticles) return;
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const cw = aspectRatio === '16:9' ? 640 : 360;
    const ch = aspectRatio === '16:9' ? 360 : 640;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);

    const hash = (i: number, seed: number) => {
      const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
      return s - Math.floor(s);
    };

    const t = Math.max(0, currentTime - clip.startTime);
    const rain = eff.rainIntensity ?? 0;
    if (rain > 0) {
      const drops = Math.round((rain / 100) * 160);
      const slope = 0.18; // inclinación de caída hacia la izquierda
      ctx.lineCap = 'round';
      for (let i = 0; i < drops; i++) {
        const speed = 380 + hash(i, 3) * 260;
        const len = 14 + hash(i, 4) * 18;
        const spanX = cw + 80;
        const spanY = ch + 60;
        const rawX = hash(i, 1) * spanX - t * speed * slope;
        const rawY = hash(i, 2) * spanY + t * speed;
        const x = (((rawX % spanX) + spanX) % spanX) - 40;
        const y = (((rawY % spanY) + spanY) % spanY) - 30;
        const alpha = 0.28 + hash(i, 5) * 0.45;
        ctx.strokeStyle = `rgba(195, 232, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1 + hash(i, 6) * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * slope, y + len);
        ctx.stroke();
      }
    }

    const stars = eff.starsIntensity ?? 0;
    if (stars > 0) {
      const count = Math.round((stars / 100) * 85);
      for (let i = 0; i < count; i++) {
        const x = 12 + hash(i, 11) * (cw - 24);
        const y = 12 + hash(i, 12) * (ch - 24);
        const baseR = 3.5 + hash(i, 13) * 6.5;
        const freq = 1.6 + hash(i, 14) * 2.8;
        const phase = hash(i, 15) * Math.PI * 2;
        const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * freq + phase), 2);
        if (twinkle < 0.04) continue;
        const r = baseR * (0.5 + 0.5 * twinkle);

        // Halo suave
        ctx.fillStyle = `rgba(255, 248, 195, ${(0.28 * twinkle).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
        ctx.fill();

        // Destello de 4 puntas
        const inner = r * 0.18;
        ctx.fillStyle = `rgba(255, 250, 210, ${(0.92 * twinkle).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x + inner, y - inner, x + r, y);
        ctx.quadraticCurveTo(x + inner, y + inner, x, y + r);
        ctx.quadraticCurveTo(x - inner, y + inner, x - r, y);
        ctx.quadraticCurveTo(x - inner, y - inner, x, y - r);
        ctx.closePath();
        ctx.fill();

        // Núcleo brillante
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * twinkle).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.8, r * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [clip, isActive, hasParticles, currentTime, eff.rainIntensity, eff.starsIntensity, aspectRatio]);

  if (!clip) return null;

  const visualStyle = computeClipVisualStyle(clip, isActive, currentTime);
  const sourceHiddenStyle: React.CSSProperties = needsFxCanvas
    ? { opacity: 0, pointerEvents: 'none' }
    : visualStyle;

  const hasVignette = (eff.vignetteIntensity ?? 0) > 0;
  const glitchAmp = eff.glitchIntensity ?? 0;
  const glitchShift =
    glitchAmp > 0
      ? Math.max(
          2,
          Math.round(
            ((glitchAmp / 100) * 16) *
              (0.75 + 0.5 * Math.abs(Math.sin(Math.max(0, currentTime - clip.startTime) * 24)))
          )
        )
      : 0;

  return (
    <>
      {glitchAmp > 0 && isActive && (
        <svg style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }} aria-hidden="true">
          <defs>
            <filter id={`glitch-${clip.id}`} x="-10%" y="0%" width="120%" height="100%">
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="r"
              />
              <feOffset in="r" dx={glitchShift} dy={0} result="rShift" />
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="g"
              />
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="b"
              />
              <feOffset in="b" dx={-glitchShift} dy={0} result="bShift" />
              <feBlend in="rShift" in2="g" mode="screen" result="rg" />
              <feBlend in="rg" in2="bShift" mode="screen" />
            </filter>
          </defs>
        </svg>
      )}
      {clipIsImage ? (
        <img
          ref={imgRef}
          src={toFileUrl(clip.path, refreshKey)}
          alt={clip.name}
          draggable={false}
          className={`preview-video-layer ${fitMode === 'cover' ? 'fit-cover' : 'fit-contain'}`}
          style={sourceHiddenStyle}
          onMouseDown={(e) => {
            if (!needsFxCanvas && isActive && onMouseDownMove) {
              onMouseDownMove(e, clip);
            }
          }}
        />
      ) : (
        <video
          ref={vidRef}
          className={`preview-video-layer ${fitMode === 'cover' ? 'fit-cover' : 'fit-contain'}`}
          style={sourceHiddenStyle}
          onMouseDown={(e) => {
            if (!needsFxCanvas && isActive && onMouseDownMove) {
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
      )}

      {needsFxCanvas && (
        <canvas
          ref={fxCanvasRef}
          className={`preview-video-layer ${
            (eff.gridCount ?? 1) > 1 || fitMode === 'contain' ? 'fit-contain' : 'fit-cover'
          }`}
          style={visualStyle}
          onMouseDown={(e) => {
            if (isActive && onMouseDownMove) {
              onMouseDownMove(e, clip);
            }
          }}
        />
      )}

      {hasParticles && isActive && (
        <canvas
          ref={particleCanvasRef}
          className="preview-video-layer"
          style={{ ...visualStyle, pointerEvents: 'none' }}
        />
      )}

      {hasVignette && isActive && (
        <div
          className="preview-video-layer"
          style={{
            transform: visualStyle.transform,
            transformOrigin: 'center center',
            opacity: visualStyle.opacity,
            clipPath: visualStyle.clipPath,
            borderRadius: visualStyle.borderRadius,
            pointerEvents: 'none',
            background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 42%, rgba(0,0,0,${(
              ((eff.vignetteIntensity ?? 0) / 100) *
              0.88
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {hasMagnifier && isActive && clip && (
        <canvas
          ref={magCanvasRef}
          onMouseDown={(e) => onDragMagnifier?.(e, clip)}
          title="Arrastra para mover la lupa / mira"
          style={{
            position: 'absolute',
            left: `${eff.magnifierX ?? 50}%`,
            top: `${eff.magnifierY ?? 50}%`,
            ...(aspectRatio === '16:9'
              ? { height: `${eff.magnifierSize ?? 30}%`, width: 'auto', aspectRatio: '1 / 1' }
              : { width: `${eff.magnifierSize ?? 30}%`, height: 'auto', aspectRatio: '1 / 1' }),
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            cursor: 'move',
            zIndex: 9,
            pointerEvents: 'auto',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.55)',
          }}
        />
      )}
    </>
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

  const handleDragAreaBlurInPreview = (e: React.MouseEvent, clip: VideoClip) => {
    if (!stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = clip.effects?.areaBlurX ?? 50;
    const origY = clip.effects?.areaBlurY ?? 50;

    const onMove = (ev: MouseEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      onUpdateVideoClip(clip.id, {
        effects: {
          ...(clip.effects || {}),
          areaBlurX: Math.max(0, Math.min(100, Math.round(origX + dxPct))),
          areaBlurY: Math.max(0, Math.min(100, Math.round(origY + dyPct))),
        },
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleDragMagnifierInPreview = (e: React.MouseEvent, clip: VideoClip) => {
    if (!stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = clip.effects?.magnifierX ?? 50;
    const origY = clip.effects?.magnifierY ?? 50;

    const onMove = (ev: MouseEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      onUpdateVideoClip(clip.id, {
        effects: {
          ...(clip.effects || {}),
          magnifierX: Math.max(0, Math.min(100, Math.round(origX + dxPct))),
          magnifierY: Math.max(0, Math.min(100, Math.round(origY + dyPct))),
        },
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
              aspectRatio={aspectRatio}
              refreshKey={mediaRefreshKey}
              onMouseDownMove={handleDragVideoInPreview}
              onDragMagnifier={handleDragMagnifierInPreview}
            />
          ))}

          {videoLayers.map((layer) => {
            if (!layer.isActive || !layer.clip?.effects?.areaBlurEnabled) return null;
            const clip = layer.clip;
            const eff = clip.effects!;
            const shape = eff.areaBlurShape ?? 'rect';
            const isSymmetric =
              shape === 'square' ||
              shape === 'circle' ||
              shape === 'triangle' ||
              shape === 'diamond';
            const bx = eff.areaBlurX ?? 50;
            const by = eff.areaBlurY ?? 50;
            const bw = eff.areaBlurW ?? 30;
            const bh = eff.areaBlurH ?? 25;
            const strength = eff.areaBlurStrength ?? 14;
            const isSel = selectedVideoId === clip.id;

            const sizeStyle: React.CSSProperties = isSymmetric
              ? aspectRatio === '16:9'
                ? { height: `${bw}%`, width: 'auto', aspectRatio: '1 / 1' }
                : { width: `${bw}%`, height: 'auto', aspectRatio: '1 / 1' }
              : { width: `${bw}%`, height: `${bh}%` };

            const clipPath =
              shape === 'triangle'
                ? 'polygon(50% 0%, 0% 100%, 100% 100%)'
                : shape === 'diamond'
                  ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                  : undefined;

            return (
              <div
                key={`areablur_${clip.id}`}
                onMouseDown={(e) => handleDragAreaBlurInPreview(e, clip)}
                title="Arrastra para mover el área de desenfoque"
                style={{
                  position: 'absolute',
                  left: `${bx}%`,
                  top: `${by}%`,
                  ...sizeStyle,
                  transform: 'translate(-50%, -50%)',
                  borderRadius: shape === 'circle' || shape === 'oval' ? '50%' : '4px',
                  clipPath,
                  backdropFilter: `blur(${strength}px)`,
                  WebkitBackdropFilter: `blur(${strength}px)`,
                  border:
                    isSel && !clipPath ? '2px dashed rgba(250, 204, 21, 0.9)' : 'none',
                  outline:
                    isSel && clipPath ? '1px dashed rgba(250, 204, 21, 0.75)' : undefined,
                  cursor: 'move',
                  zIndex: 8,
                  pointerEvents: 'auto',
                }}
              />
            );
          })}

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
