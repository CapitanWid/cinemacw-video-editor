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

export async function renderTimelineAudioWav(
  videoClips: VideoClip[],
  audioClips: AudioClip[],
  outputWavPath: string
): Promise<boolean> {
  const activeVideos = videoClips.filter((c) => c.hasAudio && !c.muted && c.volume > 0);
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
    const inIdx = registerInput(clip.path);
    const label = `wa${idxCounter++}`;
    const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
    filterParts.push(
      `[${inIdx}:a]atrim=start=${clip.sourceStart.toFixed(3)}:duration=${clip.duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${clip.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${label}]`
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
    const endTime = clip.startTime + clip.duration;

    const scaleFactor = Math.max(0.1, (clip.scale ?? 100) / 100);
    const posX = clip.posX ?? 0;
    const posY = clip.posY ?? 0;
    const boxW = Math.max(2, Math.round(width * scaleFactor));
    const boxH = Math.max(2, Math.round(height * scaleFactor));

    const scaleFilter =
      req.fitMode === 'cover'
        ? `scale=${boxW}:${boxH}:force_original_aspect_ratio=increase,crop=${boxW}:${boxH},setsar=1`
        : `scale=${boxW}:${boxH}:force_original_aspect_ratio=decrease,setsar=1`;

    filterParts.push(
      `[${inIdx}:v]trim=start=${clip.sourceStart.toFixed(3)}:duration=${clip.duration.toFixed(3)},setpts=PTS-STARTPTS+${clip.startTime.toFixed(3)}/TB,fps=30,${scaleFilter}[${vLabel}]`
    );
    filterParts.push(
      `[${currentVideoLabel}][${vLabel}]overlay=x='(W-w)/2+(${posX}/100)*W':y='(H-h)/2+(${posY}/100)*H':enable='between(t,${clip.startTime.toFixed(3)},${endTime.toFixed(3)})'[${nextBase}]`
    );
    currentVideoLabel = nextBase;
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
    if (!clip.hasAudio || clip.muted || clip.volume <= 0) return;
    const inIdx = registerInput(clip.path);
    const aLabel = `ac${audioCounter++}`;
    const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
    filterParts.push(
      `[${inIdx}:a]atrim=start=${clip.sourceStart.toFixed(3)}:duration=${clip.duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${clip.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[${aLabel}]`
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
