import { ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getFfmpegPath } from './binPaths';
import type { AudioClip, ExportRequest, SubtitleItem, TextStyle, Track, VideoClip } from '../src/types/editor';

function getResolution(aspectRatio: '16:9' | '9:16', resolution: '720p' | '1080p') {
  if (aspectRatio === '16:9') {
    return resolution === '1080p' ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
  }
  return resolution === '1080p' ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
}

function hexToAssColor(hex: string, opacity = 1): string {
  const clean = hex.replace('#', '').padEnd(6, '0');
  const r = clean.slice(0, 2).toUpperCase();
  const g = clean.slice(2, 4).toUpperCase();
  const b = clean.slice(4, 6).toUpperCase();
  const alphaByte = Math.round((1 - Math.max(0, Math.min(1, opacity))) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `&H${alphaByte}${b}${g}${r}`;
}

function formatAssTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const cs = Math.floor((s % 1) * 100);
  return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(text: string): string {
  return text.replace(/\r?\n/g, '\\N');
}

function generateAssContent(
  subtitles: SubtitleItem[],
  tracks: Track[],
  width: number,
  height: number,
  resolution: '720p' | '1080p'
): string {
  const scale = resolution === '720p' ? 720 / 1080 : 1;
  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
  ];

  const styles: string[] = [];
  const events: string[] = [
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  subtitles.forEach((sub, idx) => {
    const st: TextStyle = sub.style;
    const styleName = `S_${idx}`;
    // libass Fontsize mide la caja tipográfica completa (~0.72x de CSS font-size); * 1.38 iguala el tamaño visual del previsualizador
    const fontSize = Math.max(14, Math.round(st.fontSize * scale * 1.38));
    const primary = hexToAssColor(st.textColor, 1);
    const hasBox = st.backgroundOpacity > 0.02;
    const outlineCol = hasBox
      ? hexToAssColor(st.backgroundColor, st.backgroundOpacity)
      : hexToAssColor(st.outlineColor, 1);
    const backCol = hasBox
      ? hexToAssColor(st.backgroundColor, st.backgroundOpacity)
      : hexToAssColor(st.shadowColor, 0.75);
    const borderStyle = hasBox ? 3 : 1;
    const outlineWidth = hasBox
      ? Math.max(8, Math.round(12 * scale))
      : Math.round(st.outlineWidth * scale * 10) / 10;
    const shadowDepth = hasBox ? 0 : Math.round((st.shadowBlur > 0 ? Math.max(1, st.shadowBlur / 2) : 0) * scale * 10) / 10;
    const alignment = st.position === 'top' ? 8 : st.position === 'center' ? 5 : 2;
    const marginV = Math.round((st.marginV / 100) * height);

    styles.push(
      `Style: ${styleName},${st.fontFamily},${fontSize},${primary},${primary},${outlineCol},${backCol},${st.bold ? -1 : 0},${st.italic ? -1 : 0},0,0,100,100,0,0,${borderStyle},${outlineWidth},${shadowDepth},${alignment},40,40,${marginV},1`
    );

    const displayText = st.uppercase ? sub.text.toUpperCase() : sub.text;
    const startStr = formatAssTime(sub.startTime);
    const endStr = formatAssTime(sub.startTime + Math.max(0.1, sub.duration));
    const trackIdx = tracks.findIndex((t) => t.id === sub.trackId);
    const assLayer = trackIdx >= 0 ? Math.max(0, tracks.length - trackIdx) : 0;
    events.push(`Dialogue: ${assLayer},${startStr},${endStr},${styleName},,0,0,0,,${escapeAssText(displayText)}`);
  });

  return [...header, ...styles, ...events].join('\n');
}

function escapeFfmpegFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function parseTimeToSeconds(timeStr: string): number {
  const parts = timeStr.split(':');
  if (parts.length !== 3) return 0;
  return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
}

let activeExportProc: ChildProcess | null = null;
let exportCancelled = false;

export function cancelActiveExport(): void {
  exportCancelled = true;
  if (activeExportProc && activeExportProc.pid) {
    try {
      spawn('taskkill', ['/pid', String(activeExportProc.pid), '/T', '/F'], { windowsHide: true });
    } catch {
      activeExportProc.kill();
    }
    activeExportProc = null;
  }
}

function runFfmpeg(
  args: string[],
  totalDuration: number,
  onProgress: (pct: number) => void,
  trackForCancel = false
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(getFfmpegPath(), args, { windowsHide: true });
    if (trackForCancel) {
      activeExportProc = proc;
    }
    let stderrTail = '';

    proc.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      stderrTail = (stderrTail + text).slice(-4000);
      const matches = text.match(/time=(\d+:\d+:\d+\.\d+)/g);
      if (matches && matches.length > 0) {
        const last = matches[matches.length - 1].replace('time=', '');
        const cur = parseTimeToSeconds(last);
        const pct = Math.min(99, Math.max(1, Math.round((cur / Math.max(0.1, totalDuration)) * 100)));
        onProgress(pct);
      }
    });

    proc.on('error', (err) => {
      if (trackForCancel && activeExportProc === proc) activeExportProc = null;
      reject(err);
    });
    proc.on('close', (code) => {
      if (trackForCancel && activeExportProc === proc) activeExportProc = null;
      if (exportCancelled && trackForCancel) {
        reject(new Error('EXPORT_CANCELLED'));
        return;
      }
      if (code === 0) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`FFmpeg terminó con código ${code}.\n${stderrTail}`));
      }
    });
  });
}

function buildAtempoChain(speed: number): string {
  const filters: string[] = [];
  let rem = speed;
  while (rem > 2.0) {
    filters.push('atempo=2.0');
    rem /= 2.0;
  }
  while (rem < 0.5) {
    filters.push('atempo=0.5');
    rem /= 0.5;
  }
  if (Math.abs(rem - 1.0) > 0.001) {
    filters.push(`atempo=${rem.toFixed(4)}`);
  }
  return filters.join(',');
}

export async function renderTimelineAudioWav(
  videoClips: VideoClip[],
  audioClips: AudioClip[],
  outputWavPath: string
): Promise<boolean> {
  const activeVideos = videoClips.filter(
    (c) =>
      c.hasAudio &&
      !c.muted &&
      c.volume > 0 &&
      Math.max(0.1, Math.min(400, c.effects?.speed ?? 1)) <= 16
  );
  const activeAudios = audioClips.filter((c) => !c.muted && c.volume > 0);

  if (activeVideos.length === 0 && activeAudios.length === 0) {
    return false;
  }

  const maxVideo = activeVideos.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  const maxAudio = activeAudios.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  const totalDuration = Math.max(0.5, maxVideo, maxAudio);

  const inputPaths: string[] = [];
  const pathToInputIdx = new Map<string, number>();
  const registerInput = (p: string): number => {
    if (!pathToInputIdx.has(p)) {
      pathToInputIdx.set(p, inputPaths.length);
      inputPaths.push(p);
    }
    return pathToInputIdx.get(p)!;
  };

  const filterParts: string[] = [];
  const audioLabels: string[] = [];
  let idxCounter = 0;

  activeVideos.forEach((clip) => {
    const speed = Math.max(0.1, Math.min(400, clip.effects?.speed ?? 1));
    const inIdx = registerInput(clip.path);
    const label = `wa${idxCounter++}`;
    const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
    const srcDur = Math.max(0.05, clip.duration * speed);
    const atempo = speed !== 1 ? `,${buildAtempoChain(speed)}` : '';
    filterParts.push(
      `[${inIdx}:a]atrim=start=${clip.sourceStart.toFixed(3)}:duration=${srcDur.toFixed(3)},asetpts=PTS-STARTPTS${atempo},volume=${clip.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${label}]`
    );
    audioLabels.push(`[${label}]`);
  });

  activeAudios.forEach((clip) => {
    const inIdx = registerInput(clip.path);
    const label = `wa${idxCounter++}`;
    const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
    filterParts.push(
      `[${inIdx}:a]atrim=start=${clip.sourceStart.toFixed(3)}:duration=${clip.duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${clip.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${label}]`
    );
    audioLabels.push(`[${label}]`);
  });

  filterParts.push(
    `${audioLabels.join('')}amix=inputs=${audioLabels.length}:duration=longest:dropout_transition=0,aresample=16000,apad=whole_dur=${totalDuration.toFixed(3)}[aout]`
  );

  const inputArgs: string[] = [];
  inputPaths.forEach((p) => inputArgs.push('-i', p));

  const args = [
    '-y',
    ...inputArgs,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[aout]',
    '-t',
    totalDuration.toFixed(3),
    '-ac',
    '1',
    '-ar',
    '16000',
    '-c:a',
    'pcm_s16le',
    outputWavPath,
  ];

  await runFfmpeg(args, totalDuration, () => {});
  return true;
}

export async function exportProject(
  req: ExportRequest,
  onProgress: (pct: number) => void
): Promise<string | null> {
  exportCancelled = false;
  const { width, height } = getResolution(req.aspectRatio, req.resolution);

  const maxVideo = req.videoClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  const maxAudio = req.audioClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  const maxSub = req.subtitles.reduce((m, s) => Math.max(m, s.startTime + s.duration), 0);
  const totalDuration = Math.max(1, maxVideo, maxAudio, maxSub);

  // Pista más arriba en `req.tracks` (menor índice) debe quedar AL FRENTE (pintarse al final en overlay)
  const trackOrderMap = new Map<string, number>();
  req.tracks.forEach((t, i) => trackOrderMap.set(t.id, i));

  const sortedVideos = [...req.videoClips].sort((a, b) => {
    const orderA = trackOrderMap.get(a.trackId) ?? 999;
    const orderB = trackOrderMap.get(b.trackId) ?? 999;
    if (orderA !== orderB) return orderB - orderA; // Mayor índice (más abajo) primero, menor índice (más arriba) al final
    return a.startTime - b.startTime;
  });

  // Deduplicate input file paths (with optional pre-input flags for images/GIFs)
  const inputSpecs: Array<{ path: string; preArgs: string[] }> = [];
  const specToInputIdx = new Map<string, number>();
  const registerInput = (p: string, preArgs: string[] = []): number => {
    const key = `${preArgs.join(' ')}::${p}`;
    if (!specToInputIdx.has(key)) {
      specToInputIdx.set(key, inputSpecs.length);
      inputSpecs.push({ path: p, preArgs });
    }
    return specToInputIdx.get(key)!;
  };

  const isGifPath = (p: string) => p.toLowerCase().endsWith('.gif');
  const isImageClip = (c: VideoClip) =>
    Boolean(c.isImage) || /\.(png|jpe?g|webp|bmp|gif)$/i.test(c.path);
  const getVideoPreArgs = (c: VideoClip): string[] => {
    if (!isImageClip(c)) return [];
    return isGifPath(c.path) ? ['-ignore_loop', '0'] : ['-loop', '1'];
  };

  sortedVideos.forEach((c) => registerInput(c.path, getVideoPreArgs(c)));
  req.audioClips.forEach((a) => registerInput(a.path));

  const filterParts: string[] = [];
  filterParts.push(`color=c=black:s=${width}x${height}:d=${totalDuration.toFixed(3)}:r=30[base0]`);

  let currentVideoLabel = 'base0';

  sortedVideos.forEach((clip, idx) => {
    const inIdx = registerInput(clip.path, getVideoPreArgs(clip));
    const vLabel = `vc${idx}`;
    const nextBase = `base${idx + 1}`;
    const dur = Math.max(0.1, clip.duration);
    const endTime = clip.startTime + dur;
    const eff = clip.effects || {};

    const scaleFactor = Math.max(0.1, (clip.scale ?? 100) / 100);
    const posX = clip.posX ?? 0;
    const posY = clip.posY ?? 0;
    const boxW = Math.max(2, Math.round((width * scaleFactor) / 2) * 2);
    const boxH = Math.max(2, Math.round((height * scaleFactor) / 2) * 2);

    const scaleFilter =
      req.fitMode === 'cover'
        ? `scale=${boxW}:${boxH}:force_original_aspect_ratio=increase,crop=${boxW}:${boxH},setsar=1`
        : `scale=${boxW}:${boxH}:force_original_aspect_ratio=decrease,setsar=1`;

    const speed = clip.isImage ? 1 : Math.max(0.1, Math.min(400, eff.speed ?? 1));
    const srcDur = clip.isImage ? dur : Math.max(0.05, dur * speed);

    // Cadena base en tiempo local (t = 0..dur)
    const chain: string[] = [
      `trim=start=${clip.sourceStart.toFixed(3)}:duration=${srcDur.toFixed(3)}`,
      speed !== 1 ? `setpts=(PTS-STARTPTS)/${speed.toFixed(4)}` : 'setpts=PTS-STARTPTS',
      'fps=30',
      scaleFilter,
    ];

    // Zoom animado
    const zoomMode = eff.zoomMode ?? 'none';
    const zoomAmp = (eff.zoomIntensity ?? 30) / 100;
    if (zoomMode === 'in') {
      chain.push(
        `scale=w='trunc(${boxW}*(1+${zoomAmp.toFixed(3)}*(t/${dur.toFixed(3)}))/2)*2':h='trunc(${boxH}*(1+${zoomAmp.toFixed(3)}*(t/${dur.toFixed(3)}))/2)*2':eval=frame`,
        `crop=${boxW}:${boxH}`
      );
    } else if (zoomMode === 'out') {
      chain.push(
        `scale=w='trunc(${boxW}*(1+${zoomAmp.toFixed(3)}*(1-t/${dur.toFixed(3)}))/2)*2':h='trunc(${boxH}*(1+${zoomAmp.toFixed(3)}*(1-t/${dur.toFixed(3)}))/2)*2':eval=frame`,
        `crop=${boxW}:${boxH}`
      );
    }

    // Color y desenfoque
    if (eff.grayscale) {
      chain.push('hue=s=0');
    }
    const sepia = (eff.sepia ?? 0) / 100;
    if (sepia > 0) {
      const inv = 1 - sepia;
      const r1 = (inv + sepia * 0.393).toFixed(3);
      const r2 = (sepia * 0.769).toFixed(3);
      const r3 = (sepia * 0.189).toFixed(3);
      const g1 = (sepia * 0.349).toFixed(3);
      const g2 = (inv + sepia * 0.686).toFixed(3);
      const g3 = (sepia * 0.168).toFixed(3);
      const b1 = (sepia * 0.272).toFixed(3);
      const b2 = (sepia * 0.534).toFixed(3);
      const b3 = (inv + sepia * 0.131).toFixed(3);
      chain.push(`colorchannelmixer=${r1}:${r2}:${r3}:0:${g1}:${g2}:${g3}:0:${b1}:${b2}:${b3}:0`);
    }
    const br = (eff.brightness ?? 0) / 100;
    const ct = 1 + (eff.contrast ?? 0) / 100;
    const sat = Math.max(0, 1 + (eff.saturation ?? 0) / 100);
    if (br !== 0 || ct !== 1 || sat !== 1) {
      chain.push(`eq=brightness=${br.toFixed(2)}:contrast=${ct.toFixed(2)}:saturation=${sat.toFixed(2)}`);
    }
    if ((eff.blur ?? 0) > 0) {
      chain.push(`gblur=sigma=${(eff.blur ?? 0).toFixed(1)}`);
    }
    if ((eff.vignetteIntensity ?? 0) > 0) {
      const vigAngle = (0.35 + ((eff.vignetteIntensity ?? 0) / 100) * 0.95).toFixed(3);
      chain.push(`vignette=angle=${vigAngle}`);
    }
    if ((eff.glitchIntensity ?? 0) > 0) {
      const shift = Math.max(2, Math.round(((eff.glitchIntensity ?? 0) / 100) * 16));
      chain.push(`format=rgba,rgbashift=rh=${shift}:bh=-${shift}`);
    }

    // Espejo H / V
    if (eff.flipH) chain.push('hflip');
    if (eff.flipV) chain.push('vflip');

    // Marco / Bordes
    const frameBw = Math.round(eff.frameBorderWidth ?? 0);
    if (frameBw > 0) {
      const borderHex = (eff.frameBorderColor || '#ffffff').replace('#', '0x');
      chain.push(`drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${frameBw}`);
    }

    // Croma
    if (eff.chromaEnabled) {
      const hex = (eff.chromaColor || '#00ff00').replace('#', '0x');
      const sim = (eff.chromaSimilarity ?? 0.18).toFixed(2);
      const blend = (eff.chromaBlend ?? 0.08).toFixed(2);
      chain.push(`format=rgba,chromakey=${hex}:${sim}:${blend}`);
    } else {
      chain.push('format=yuva420p');
    }

    let preLabel = `pre_${idx}`;
    const gridCount = eff.gridCount ?? 1;
    if (gridCount > 1) {
      const cols = gridCount === 4 ? 2 : gridCount === 8 ? 4 : gridCount === 9 ? 3 : 4;
      const rows = gridCount === 4 ? 2 : gridCount === 8 ? 2 : gridCount === 9 ? 3 : 4;
      const cellW = Math.max(2, Math.floor(boxW / cols / 2) * 2);
      const cellH = Math.max(2, Math.floor(boxH / rows / 2) * 2);
      const splitOut: string[] = [];
      const layoutCoords: string[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const gIdx = r * cols + c;
          splitOut.push(`[g_${idx}_${gIdx}]`);
          layoutCoords.push(`${c * cellW}_${r * cellH}`);
        }
      }
      const cellScale =
        req.fitMode === 'cover'
          ? `scale=${cellW}:${cellH}:force_original_aspect_ratio=increase,crop=${cellW}:${cellH},setsar=1`
          : `scale=${cellW}:${cellH}:force_original_aspect_ratio=decrease,pad=${cellW}:${cellH}:(ow-iw)/2:(oh-ih)/2:color=black@0,setsar=1`;
      filterParts.push(
        `[${inIdx}:v]${chain.join(',')},${cellScale},split=${gridCount}${splitOut.join('')}`
      );
      filterParts.push(
        `${splitOut.join('')}xstack=inputs=${gridCount}:layout=${layoutCoords.join('|')}[${preLabel}]`
      );
    } else {
      filterParts.push(`[${inIdx}:v]${chain.join(',')}[${preLabel}]`);
    }

    // Esquinas redondeadas (Marco) mediante máscara estática de 1 fotograma
    const frameRadius = Math.max(0, Math.min(50, eff.frameRadius ?? 0));
    if (frameRadius > 0) {
      const mW = Math.max(64, Math.round(boxW / 4));
      const mH = Math.max(64, Math.round(boxH / 4));
      const rad = Math.max(1, Math.round((frameRadius / 100) * Math.min(mW, mH)));
      const maskLabel = `fmask_${idx}`;
      const nextPre = `pfr_${idx}`;
      const maskExpr = `if(gt(hypot(max(0,abs(X-${mW / 2})-(${mW / 2}-${rad})),max(0,abs(Y-${mH / 2})-(${mH / 2}-${rad}))),${rad}),0,255)`;
      filterParts.push(
        `nullsrc=s=${mW}x${mH}:d=0.04:r=25,format=gray,geq=lum='${maskExpr}',scale=${boxW}:${boxH}:flags=bilinear,loop=-1:size=1:start=0[${maskLabel}]`
      );
      filterParts.push(`[${preLabel}][${maskLabel}]alphamerge[${nextPre}]`);
      preLabel = nextPre;
    }

    // Rotación / Transición / Fades / Desfase a tiempo global
    const postChain: string[] = [];
    const rotDeg = eff.rotation ?? 0;
    const tr = eff.transitionIn ?? 'none';
    const trDur = Math.max(0.1, eff.transitionDuration ?? 0.8);

    if (tr === 'spiral') {
      const baseRad = (rotDeg * Math.PI) / 180;
      postChain.push(
        `rotate='if(lt(t,${trDur.toFixed(3)}),${baseRad.toFixed(4)}+(1-t/${trDur.toFixed(3)})*2*PI,${baseRad.toFixed(4)})':fillcolor=none:ow='rotw(${baseRad.toFixed(4)})':oh='roth(${baseRad.toFixed(4)})'`,
        `fade=t=in:st=0:d=${trDur.toFixed(3)}:alpha=1`
      );
    } else if (rotDeg !== 0) {
      const rad = (rotDeg * Math.PI) / 180;
      postChain.push(
        `rotate=${rad.toFixed(4)}:fillcolor=none:ow='rotw(${rad.toFixed(4)})':oh='roth(${rad.toFixed(4)})'`
      );
    }

    if (tr === 'fade' || tr === 'circleopen') {
      postChain.push(`fade=t=in:st=0:d=${trDur.toFixed(3)}:alpha=1`);
    } else if (tr === 'wipeleft') {
      postChain.push(
        `crop=w='if(lt(t,${trDur.toFixed(3)}),max(2,iw*(t/${trDur.toFixed(3)})),iw)':h=ih:x=0:y=0`
      );
    }

    if ((eff.fadeInSec ?? 0) > 0) {
      postChain.push(`fade=t=in:st=0:d=${(eff.fadeInSec ?? 0).toFixed(3)}:alpha=1`);
    }
    if ((eff.fadeOutSec ?? 0) > 0) {
      const fadeOutSt = Math.max(0, dur - (eff.fadeOutSec ?? 0));
      postChain.push(
        `fade=t=out:st=${fadeOutSt.toFixed(3)}:d=${(eff.fadeOutSec ?? 0).toFixed(3)}:alpha=1`
      );
    }

    // Partículas opcionales (lluvia / estrellas) sobre el clip
    const rain = eff.rainIntensity ?? 0;
    const stars = eff.starsIntensity ?? 0;
    if (rain > 0 || stars > 0) {
      const postFxLabel = `pfx_${idx}`;
      if (postChain.length > 0) {
        filterParts.push(`[${preLabel}]${postChain.join(',')}[${postFxLabel}]`);
        preLabel = postFxLabel;
        postChain.length = 0;
      }
      const pW = Math.max(180, Math.round(boxW / 6));
      const pH = Math.max(180, Math.round(boxH / 6));
      if (rain > 0) {
        const rainLabel = `rain_${idx}`;
        const nextPre = `pr_${idx}`;
        const density = (0.25 + (rain / 100) * 0.72).toFixed(3);
        const rainExpr = [
          'st(0,X+Y*0.18)',
          'st(1,floor(ld(0)/5))',
          'st(2,sin(ld(1)*127.1)*43758.5453)',
          'st(3,ld(2)-floor(ld(2)))',
          'st(4,sin(ld(1)*311.7)*43758.5453)',
          'st(5,ld(4)-floor(ld(4)))',
          'st(6,Y-T*(220+ld(3)*140)+ld(5)*400)',
          `if(lt(ld(5),${density})*lt(mod(ld(0),5),1.3)*lt(mod(ld(6),95+ld(5)*55),10+ld(3)*8),110+ld(3)*70,0)`,
        ].join(';');
        filterParts.push(
          `nullsrc=s=${pW}x${pH}:d=${dur.toFixed(3)}:r=30,format=rgba,geq=r=195:g=232:b=255:a='${rainExpr}',scale=${boxW}:${boxH}:flags=bilinear,setsar=1[${rainLabel}]`
        );
        filterParts.push(`[${preLabel}][${rainLabel}]overlay=0:0:shortest=1[${nextPre}]`);
        preLabel = nextPre;
      }
      if (stars > 0) {
        const starsLabel = `stars_${idx}`;
        const nextPre = `ps_${idx}`;
        const density = (0.15 + (stars / 100) * 0.70).toFixed(3);
        const starsExpr = [
          'st(0,sin(floor(X/20)*127.1+floor(Y/20)*311.7)*43758.5453)',
          'st(1,ld(0)-floor(ld(0)))',
          'st(2,sin(floor(X/20)*269.5+floor(Y/20)*183.3)*43758.5453)',
          'st(3,ld(2)-floor(ld(2)))',
          'st(4,abs(mod(X,20)-10-(ld(1)-0.5)*10))',
          'st(5,abs(mod(Y,20)-10-(ld(3)-0.5)*10))',
          'st(6,max(0,1-(ld(4)*0.3+ld(5)*1.1)/3.5)+max(0,1-(ld(5)*0.3+ld(4)*1.1)/3.5)+max(0,1-hypot(ld(4),ld(5))/2.8))',
          'st(7,pow(0.5+0.5*sin(T*(2+ld(3)*2.5)+ld(1)*6.283),2))',
          `if(lt(ld(1),${density}),min(255,220*min(1,ld(6))*ld(7)),0)`,
        ].join(';');
        filterParts.push(
          `nullsrc=s=${pW}x${pH}:d=${dur.toFixed(3)}:r=30,format=rgba,geq=r=255:g=248:b=195:a='${starsExpr}',scale=${boxW}:${boxH}:flags=bilinear,setsar=1[${starsLabel}]`
        );
        filterParts.push(`[${preLabel}][${starsLabel}]overlay=0:0:shortest=1[${nextPre}]`);
        preLabel = nextPre;
      }
    }

    postChain.push(`setpts=PTS+${clip.startTime.toFixed(3)}/TB`);
    filterParts.push(`[${preLabel}]${postChain.join(',')}[${vLabel}]`);

    const stStr = clip.startTime.toFixed(3);
    const trDStr = trDur.toFixed(3);
    let xExpr = `(W-w)/2+(${posX}/100)*W`;
    let yExpr = `(H-h)/2+(${posY}/100)*H`;
    if (tr === 'slideleft') xExpr = `${xExpr}+max(0,1-(t-${stStr})/${trDStr})*W`;
    else if (tr === 'slideright') xExpr = `${xExpr}-max(0,1-(t-${stStr})/${trDStr})*W`;
    else if (tr === 'slideup') yExpr = `${yExpr}+max(0,1-(t-${stStr})/${trDStr})*H`;
    else if (tr === 'slidedown') yExpr = `${yExpr}-max(0,1-(t-${stStr})/${trDStr})*H`;

    if ((eff.shakeIntensity ?? 0) > 0) {
      const ampPx = Math.max(2, Math.round(((eff.shakeIntensity ?? 0) / 100) * (width * 0.035)));
      const spd = ((eff.shakeSpeed ?? 5) * 4.5).toFixed(2);
      xExpr = `${xExpr}+(sin(t*${spd}*1.3)+0.5*cos(t*${spd}*2.1))*${ampPx}`;
      yExpr = `${yExpr}+(cos(t*${spd}*1.7)+0.5*sin(t*${spd}*2.7))*${ampPx}`;
    }

    filterParts.push(
      `[${currentVideoLabel}][${vLabel}]overlay=x='${xExpr}':y='${yExpr}':enable='between(t,${stStr},${endTime.toFixed(3)})'[${nextBase}]`
    );
    currentVideoLabel = nextBase;

    // Desenfoque por área (Rectángulo, Óvalo, Cuadrado, Círculo, Triángulo, Rombo)
    if (eff.areaBlurEnabled) {
      const abShape = eff.areaBlurShape ?? 'rect';
      const isSymmetric =
        abShape === 'square' ||
        abShape === 'circle' ||
        abShape === 'triangle' ||
        abShape === 'diamond';
      const minDim = Math.min(width, height);
      const abW = isSymmetric
        ? Math.max(4, Math.min(minDim, Math.round((((eff.areaBlurW ?? 30) / 100) * minDim) / 2) * 2))
        : Math.max(4, Math.min(width, Math.round((((eff.areaBlurW ?? 30) / 100) * width) / 2) * 2));
      const abH = isSymmetric
        ? abW
        : Math.max(4, Math.min(height, Math.round((((eff.areaBlurH ?? 25) / 100) * height) / 2) * 2));
      const rawX = Math.round(((eff.areaBlurX ?? 50) / 100) * width - abW / 2);
      const rawY = Math.round(((eff.areaBlurY ?? 50) / 100) * height - abH / 2);
      const abX = Math.max(0, Math.min(width - abW, rawX));
      const abY = Math.max(0, Math.min(height - abH, rawY));
      const abSigma = Math.max(1, eff.areaBlurStrength ?? 14);
      const abBase = `ab_base_${idx}`;
      const abSrc = `ab_src_${idx}`;
      const abOut = `ab_out_${idx}`;

      filterParts.push(`[${currentVideoLabel}]split=2[${abBase}][${abSrc}]`);
      if (abShape === 'rect' || abShape === 'square') {
        const abBlur = `ab_blur_${idx}`;
        filterParts.push(
          `[${abSrc}]crop=${abW}:${abH}:${abX}:${abY},gblur=sigma=${abSigma.toFixed(1)}[${abBlur}]`
        );
        filterParts.push(
          `[${abBase}][${abBlur}]overlay=${abX}:${abY}:enable='between(t,${stStr},${endTime.toFixed(3)})'[${abOut}]`
        );
      } else {
        const abBlurRaw = `ab_braw_${idx}`;
        const abMask = `ab_mask_${idx}`;
        const abBlur = `ab_blur_${idx}`;
        const lumExpr =
          abShape === 'triangle'
            ? 'if(lte(abs(X-64),Y/2),255,0)'
            : abShape === 'diamond'
              ? 'if(lte(abs(X-64)+abs(Y-64),64),255,0)'
              : 'if(lte(pow((X-64)/64,2)+pow((Y-64)/64,2),1),255,0)';
        filterParts.push(
          `[${abSrc}]crop=${abW}:${abH}:${abX}:${abY},gblur=sigma=${abSigma.toFixed(1)},format=rgba[${abBlurRaw}]`
        );
        filterParts.push(
          `nullsrc=s=128x128:d=0.1:r=1,format=gray,geq=lum='${lumExpr}',scale=${abW}:${abH},loop=-1:size=1:start=0[${abMask}]`
        );
        filterParts.push(`[${abBlurRaw}][${abMask}]alphamerge[${abBlur}]`);
        filterParts.push(
          `[${abBase}][${abBlur}]overlay=${abX}:${abY}:shortest=1:enable='between(t,${stStr},${endTime.toFixed(3)})'[${abOut}]`
        );
      }
      currentVideoLabel = abOut;
    }

    // Lupa / Mira circular con zoom
    if (eff.magnifierEnabled) {
      const minDim = Math.min(width, height);
      const lensD = Math.max(
        16,
        Math.min(minDim, Math.round((((eff.magnifierSize ?? 30) / 100) * minDim) / 2) * 2)
      );
      const zoom = Math.max(1.2, Math.min(4.0, eff.magnifierZoom ?? 2.0));
      const cropW = Math.max(4, Math.round((lensD / zoom) / 2) * 2);
      const cropH = cropW;
      const cx = Math.round(((eff.magnifierX ?? 50) / 100) * width);
      const cy = Math.round(((eff.magnifierY ?? 50) / 100) * height);
      const srcX = Math.max(0, Math.min(width - cropW, Math.round(cx - cropW / 2)));
      const srcY = Math.max(0, Math.min(height - cropH, Math.round(cy - cropH / 2)));
      const dstX = Math.max(0, Math.min(width - lensD, Math.round(cx - lensD / 2)));
      const dstY = Math.max(0, Math.min(height - lensD, Math.round(cy - lensD / 2)));
      const magColor = (eff.magnifierColor || '#ef4444').replace('#', '0x');

      const magBase = `mag_base_${idx}`;
      const magSrc = `mag_src_${idx}`;
      const magRaw = `mag_raw_${idx}`;
      const magMask = `mag_mask_${idx}`;
      const magCirc = `mag_circ_${idx}`;
      const magOut = `mag_out_${idx}`;

      filterParts.push(`[${currentVideoLabel}]split=2[${magBase}][${magSrc}]`);
      const half = Math.floor(lensD / 2);
      const crosshairFilters =
        eff.magnifierCrosshair ?? true
          ? `,drawbox=x=0:y=${half - 1}:w=${half - 10}:h=2:color=${magColor}@0.9:t=fill,drawbox=x=${half + 10}:y=${half - 1}:w=${half - 10}:h=2:color=${magColor}@0.9:t=fill,drawbox=x=${half - 1}:y=0:w=2:h=${half - 10}:color=${magColor}@0.9:t=fill,drawbox=x=${half - 1}:y=${half + 10}:w=2:h=${half - 10}:color=${magColor}@0.9:t=fill`
          : '';
      filterParts.push(
        `[${magSrc}]crop=${cropW}:${cropH}:${srcX}:${srcY},scale=${lensD}:${lensD},format=rgba${crosshairFilters}[${magRaw}]`
      );
      filterParts.push(
        `nullsrc=s=128x128:d=0.1:r=1,format=gray,geq=lum='if(lte(pow((X-64)/64,2)+pow((Y-64)/64,2),1),255,0)',scale=${lensD}:${lensD},loop=-1:size=1:start=0[${magMask}]`
      );
      filterParts.push(`[${magRaw}][${magMask}]alphamerge[${magCirc}]`);
      filterParts.push(
        `[${magBase}][${magCirc}]overlay=${dstX}:${dstY}:shortest=1:enable='between(t,${stStr},${endTime.toFixed(3)})'[${magOut}]`
      );
      currentVideoLabel = magOut;
    }
  });

  // Subtitles via temporary ASS file
  let tmpAssPath: string | null = null;
  if (req.subtitles.length > 0) {
    tmpAssPath = path.join(os.tmpdir(), `cinemacw_subs_${Date.now()}.ass`);
    const assContent = generateAssContent(req.subtitles, req.tracks, width, height, req.resolution);
    fs.writeFileSync(tmpAssPath, assContent, 'utf-8');
    const escapedAss = escapeFfmpegFilterPath(tmpAssPath);
    filterParts.push(`[${currentVideoLabel}]ass='${escapedAss}'[vout]`);
    currentVideoLabel = 'vout';
  }

  // Audio mixing
  const audioLabels: string[] = [];
  let audioCounter = 0;

  sortedVideos.forEach((clip) => {
    const speed = clip.isImage ? 1 : Math.max(0.1, Math.min(400, clip.effects?.speed ?? 1));
    if (!clip.hasAudio || clip.muted || clip.volume <= 0 || speed > 16) return;
    const inIdx = registerInput(clip.path);
    const aLabel = `ac${audioCounter++}`;
    const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
    const srcDur = Math.max(0.05, clip.duration * speed);
    const atempo = speed !== 1 ? `,${buildAtempoChain(speed)}` : '';
    filterParts.push(
      `[${inIdx}:a]atrim=start=${clip.sourceStart.toFixed(3)}:duration=${srcDur.toFixed(3)},asetpts=PTS-STARTPTS${atempo},volume=${clip.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${aLabel}]`
    );
    audioLabels.push(`[${aLabel}]`);
  });

  req.audioClips.forEach((clip) => {
    if (clip.muted || clip.volume <= 0) return;
    const inIdx = registerInput(clip.path);
    const aLabel = `ac${audioCounter++}`;
    const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
    filterParts.push(
      `[${inIdx}:a]atrim=start=${clip.sourceStart.toFixed(3)}:duration=${clip.duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${clip.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${aLabel}]`
    );
    audioLabels.push(`[${aLabel}]`);
  });

  if (audioLabels.length > 0) {
    filterParts.push(
      `${audioLabels.join('')}amix=inputs=${audioLabels.length}:duration=longest:dropout_transition=0,apad=whole_dur=${totalDuration.toFixed(3)}[aout]`
    );
  } else {
    filterParts.push(`anullsrc=r=44100:cl=stereo:d=${totalDuration.toFixed(3)}[aout]`);
  }

  const inputArgs: string[] = [];
  inputSpecs.forEach((spec) => {
    inputArgs.push(...spec.preArgs, '-i', spec.path);
  });

  const filterComplex = filterParts.join(';');

  const buildArgs = (videoCodec: string) => [
    '-y',
    ...inputArgs,
    '-filter_complex',
    filterComplex,
    '-map',
    `[${currentVideoLabel}]`,
    '-map',
    '[aout]',
    '-t',
    totalDuration.toFixed(3),
    '-c:v',
    videoCodec,
    ...(videoCodec === 'h264_nvenc' ? ['-preset', 'p4', '-cq', '21'] : ['-preset', 'veryfast', '-crf', '20']),
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    req.outputPath,
  ];

  try {
    try {
      await runFfmpeg(buildArgs('h264_nvenc'), totalDuration, onProgress, true);
    } catch (err) {
      if (exportCancelled || (err instanceof Error && err.message === 'EXPORT_CANCELLED')) {
        if (fs.existsSync(req.outputPath)) {
          try {
            fs.unlinkSync(req.outputPath);
          } catch {
            // Ignoramos si el archivo parcial no pudo eliminarse
          }
        }
        return null;
      }
      await runFfmpeg(buildArgs('libx264'), totalDuration, onProgress, true);
    }
    return req.outputPath;
  } catch (err) {
    if (exportCancelled || (err instanceof Error && err.message === 'EXPORT_CANCELLED')) {
      if (fs.existsSync(req.outputPath)) {
        try {
          fs.unlinkSync(req.outputPath);
        } catch {
          // Ignoramos si el archivo parcial no pudo eliminarse
        }
      }
      return null;
    }
    throw err;
  } finally {
    if (tmpAssPath && fs.existsSync(tmpAssPath)) {
      fs.unlinkSync(tmpAssPath);
    }
  }
}
