export type AspectRatio = '16:9' | '9:16';
export type FitMode = 'cover' | 'contain';
export type ExportResolution = '720p' | '1080p';
export type TrackType = 'video' | 'audio' | 'subtitle';

export interface Track {
  id: string;
  name: string;
  type: TrackType;
}

export interface MediaItem {
  id: string;
  name: string;
  path: string;
  type: 'video' | 'image' | 'audio';
  duration: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
  thumbnail?: string; // data:image/jpeg;base64,...
  previewPath?: string; // proxy H.264 para previsualización (.mov / HEVC)
}

export type ZoomEffectMode = 'none' | 'in' | 'out';
export type AreaBlurShape = 'rect' | 'oval' | 'square' | 'circle' | 'triangle' | 'diamond';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'slideleft'
  | 'slideright'
  | 'slideup'
  | 'slidedown'
  | 'wipeleft'
  | 'circleopen'
  | 'spiral';

export interface VideoEffects {
  rotation?: number; // -180..180
  flipH?: boolean;
  flipV?: boolean;
  zoomMode?: ZoomEffectMode;
  zoomIntensity?: number; // 10..80 (%)
  grayscale?: boolean;
  sepia?: number; // 0..100
  brightness?: number; // -50..50
  contrast?: number; // -50..50
  saturation?: number; // -100..100
  blur?: number; // 0..20
  fadeInSec?: number; // 0..3
  fadeOutSec?: number; // 0..3
  gridCount?: 1 | 4 | 8 | 9 | 16;
  chromaEnabled?: boolean;
  chromaColor?: string; // #RRGGBB
  chromaSimilarity?: number; // 0.01..0.5
  chromaBlend?: number; // 0..0.3
  transitionIn?: TransitionType;
  transitionDuration?: number; // 0.3..2
  rainIntensity?: number; // 0..100
  starsIntensity?: number; // 0..100
  areaBlurEnabled?: boolean;
  areaBlurShape?: AreaBlurShape;
  areaBlurX?: number; // 0..100 (%)
  areaBlurY?: number; // 0..100 (%)
  areaBlurW?: number; // 5..100 (%)
  areaBlurH?: number; // 5..100 (%)
  areaBlurStrength?: number; // 2..40 (px)
  magnifierEnabled?: boolean;
  magnifierX?: number; // 0..100 (%)
  magnifierY?: number; // 0..100 (%)
  magnifierSize?: number; // 10..80 (%)
  magnifierZoom?: number; // 1.2..4.0
  magnifierCrosshair?: boolean;
  magnifierColor?: string; // #RRGGBB
  vignetteIntensity?: number; // 0..100
  shakeIntensity?: number; // 1..100
  shakeSpeed?: number; // 1..10
  glitchIntensity?: number; // 1..100
  frameRadius?: number; // 0..50 (%)
  frameBorderWidth?: number; // 0..20 (px)
  frameBorderColor?: string; // #RRGGBB
  speed?: number; // 0.1..400
}

export interface VideoClip {
  id: string;
  mediaId: string;
  name: string;
  path: string;
  trackId: string;
  startTime: number; // position on timeline (s)
  sourceStart: number; // trim in source file (s)
  duration: number; // visible duration on timeline (s)
  maxDuration: number; // total source duration (s)
  volume: number; // 0..1.5
  muted: boolean;
  hasAudio: boolean;
  isImage?: boolean;
  previewPath?: string;
  scale?: number; // % (100 = normal)
  posX?: number; // % offset (-100..100)
  posY?: number; // % offset (-100..100)
  effects?: VideoEffects;
}

export interface AudioClip {
  id: string;
  mediaId: string;
  name: string;
  path: string;
  trackId: string;
  startTime: number;
  sourceStart: number;
  duration: number;
  maxDuration: number;
  volume: number; // 0..1.5
  muted: boolean;
}

export type TextPosition = 'top' | 'center' | 'bottom';

export interface TextStyle {
  presetId: string;
  fontFamily: string;
  fontSize: number; // px in 1080p reference
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  textColor: string; // #RRGGBB
  outlineColor: string; // #RRGGBB
  outlineWidth: number; // 0..12
  shadowColor: string;
  shadowBlur: number;
  backgroundColor: string; // #RRGGBB
  backgroundOpacity: number; // 0..1
  position: TextPosition;
  marginV: number; // vertical margin % (5..45)
}

export interface SubtitleItem {
  id: string;
  trackId: string;
  text: string;
  startTime: number;
  duration: number;
  style: TextStyle;
}

export interface ExportRequest {
  outputPath: string;
  aspectRatio: AspectRatio;
  resolution: ExportResolution;
  fitMode: FitMode;
  tracks: Track[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  subtitles: SubtitleItem[];
}

export interface WhisperSegment {
  start: number;
  end: number;
  text: string;
}

export interface WhisperOptions {
  filePath: string;
  model: 'tiny' | 'base' | 'small' | 'medium';
  language: 'auto' | 'es' | 'en';
}

export interface TimelineWhisperOptions {
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  model: 'tiny' | 'base' | 'small' | 'medium';
  language: 'auto' | 'es' | 'en';
}

export interface CinemaProjectFile {
  version: 1;
  savedAt: string;
  aspectRatio: AspectRatio;
  fitMode: FitMode;
  currentTime: number;
  mediaItems: MediaItem[];
  tracks: Track[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  subtitles: SubtitleItem[];
}

export interface LoadedProjectResult {
  filePath: string;
  project: CinemaProjectFile;
  missingMediaPaths: string[];
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  htmlUrl: string;
  downloadUrl: string;
  hasUpdate: boolean;
}
