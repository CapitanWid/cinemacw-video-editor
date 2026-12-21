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
