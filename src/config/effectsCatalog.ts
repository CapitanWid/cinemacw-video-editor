import type { VideoEffects } from '../types/editor';

export type EffectKey =
  | 'rotation'
  | 'flip'
  | 'zoom'
  | 'grid'
  | 'magnifier'
  | 'grayscale'
  | 'sepia'
  | 'colorAdjust'
  | 'blur'
  | 'areaBlur'
  | 'chroma'
  | 'fade'
  | 'transition'
  | 'rain'
  | 'stars'
  | 'vignette'
  | 'shake'
  | 'glitch'
  | 'frame'
  | 'speed';

export interface EffectCatalogItem {
  key: EffectKey;
  label: string;
  category: 'transform' | 'color' | 'chroma' | 'transition' | 'particles';
}

export const EFFECT_CATALOG: EffectCatalogItem[] = [
  { key: 'rotation', label: 'Rotar video', category: 'transform' },
  { key: 'flip', label: 'Espejo (Voltear)', category: 'transform' },
  { key: 'zoom', label: 'Zoom animado', category: 'transform' },
  { key: 'grid', label: 'Cuadrícula / Mosaico', category: 'transform' },
  { key: 'magnifier', label: 'Lupa / Mira', category: 'transform' },
  { key: 'grayscale', label: 'Blanco y Negro', category: 'color' },
  { key: 'sepia', label: 'Sepia Vintage', category: 'color' },
  { key: 'colorAdjust', label: 'Brillo / Contraste / Sat.', category: 'color' },
  { key: 'blur', label: 'Desenfoque (Blur)', category: 'color' },
  { key: 'areaBlur', label: 'Desenfoque por área', category: 'color' },
  { key: 'chroma', label: 'Croma (Quitar fondo)', category: 'chroma' },
  { key: 'fade', label: 'Fade In / Fade Out', category: 'transition' },
  { key: 'transition', label: 'Transición de entrada', category: 'transition' },
  { key: 'rain', label: 'Lluvia', category: 'particles' },
  { key: 'stars', label: 'Estrellas', category: 'particles' },
  { key: 'vignette', label: 'Viñeta (Bordes)', category: 'color' },
  { key: 'shake', label: 'Temblor (Shake)', category: 'transform' },
  { key: 'glitch', label: 'Glitch / RGB Split', category: 'color' },
  { key: 'frame', label: 'Marco / Bordes', category: 'transform' },
  { key: 'speed', label: 'Velocidad (0.1x–400x)', category: 'transform' },
];

export function isEffectAdded(eff: VideoEffects | undefined, key: EffectKey): boolean {
  if (!eff) return false;
  switch (key) {
    case 'rotation':
      return eff.rotation !== undefined;
    case 'flip':
      return eff.flipH !== undefined || eff.flipV !== undefined;
    case 'zoom':
      return eff.zoomMode !== undefined;
    case 'grid':
      return eff.gridCount !== undefined;
    case 'magnifier':
      return eff.magnifierEnabled !== undefined;
    case 'grayscale':
      return eff.grayscale !== undefined;
    case 'sepia':
      return eff.sepia !== undefined;
    case 'colorAdjust':
      return (
        eff.brightness !== undefined ||
        eff.contrast !== undefined ||
        eff.saturation !== undefined
      );
    case 'blur':
      return eff.blur !== undefined;
    case 'areaBlur':
      return eff.areaBlurEnabled !== undefined;
    case 'chroma':
      return eff.chromaEnabled !== undefined;
    case 'fade':
      return eff.fadeInSec !== undefined || eff.fadeOutSec !== undefined;
    case 'transition':
      return eff.transitionIn !== undefined;
    case 'rain':
      return eff.rainIntensity !== undefined;
    case 'stars':
      return eff.starsIntensity !== undefined;
    case 'vignette':
      return eff.vignetteIntensity !== undefined;
    case 'shake':
      return eff.shakeIntensity !== undefined;
    case 'glitch':
      return eff.glitchIntensity !== undefined;
    case 'frame':
      return eff.frameRadius !== undefined || eff.frameBorderWidth !== undefined;
    case 'speed':
      return eff.speed !== undefined;
  }
}

export function getEffectDefaultPatch(key: EffectKey): Partial<VideoEffects> {
  switch (key) {
    case 'rotation':
      return { rotation: 0 };
    case 'flip':
      return { flipH: true, flipV: false };
    case 'zoom':
      return { zoomMode: 'in', zoomIntensity: 30 };
    case 'grid':
      return { gridCount: 4 };
    case 'magnifier':
      return {
        magnifierEnabled: true,
        magnifierX: 50,
        magnifierY: 50,
        magnifierSize: 30,
        magnifierZoom: 2.0,
        magnifierCrosshair: true,
        magnifierColor: '#ef4444',
      };
    case 'grayscale':
      return { grayscale: true };
    case 'sepia':
      return { sepia: 80 };
    case 'colorAdjust':
      return { brightness: 0, contrast: 15, saturation: 0 };
    case 'blur':
      return { blur: 6 };
    case 'areaBlur':
      return {
        areaBlurEnabled: true,
        areaBlurShape: 'rect',
        areaBlurX: 50,
        areaBlurY: 50,
        areaBlurW: 30,
        areaBlurH: 25,
        areaBlurStrength: 14,
      };
    case 'chroma':
      return {
        chromaEnabled: true,
        chromaColor: '#00ff00',
        chromaSimilarity: 0.18,
        chromaBlend: 0.08,
      };
    case 'fade':
      return { fadeInSec: 0.6, fadeOutSec: 0.6 };
    case 'transition':
      return { transitionIn: 'fade', transitionDuration: 0.8 };
    case 'rain':
      return { rainIntensity: 65 };
    case 'stars':
      return { starsIntensity: 70 };
    case 'vignette':
      return { vignetteIntensity: 55 };
    case 'shake':
      return { shakeIntensity: 35, shakeSpeed: 5 };
    case 'glitch':
      return { glitchIntensity: 45 };
    case 'frame':
      return { frameRadius: 12, frameBorderWidth: 4, frameBorderColor: '#ffffff' };
    case 'speed':
      return { speed: 2 };
  }
}

export function getEffectRemovePatch(key: EffectKey): Partial<VideoEffects> {
  switch (key) {
    case 'rotation':
      return { rotation: undefined };
    case 'flip':
      return { flipH: undefined, flipV: undefined };
    case 'zoom':
      return { zoomMode: undefined, zoomIntensity: undefined };
    case 'grid':
      return { gridCount: undefined };
    case 'magnifier':
      return {
        magnifierEnabled: undefined,
        magnifierX: undefined,
        magnifierY: undefined,
        magnifierSize: undefined,
        magnifierZoom: undefined,
        magnifierCrosshair: undefined,
        magnifierColor: undefined,
      };
    case 'grayscale':
      return { grayscale: undefined };
    case 'sepia':
      return { sepia: undefined };
    case 'colorAdjust':
      return { brightness: undefined, contrast: undefined, saturation: undefined };
    case 'blur':
      return { blur: undefined };
    case 'areaBlur':
      return {
        areaBlurEnabled: undefined,
        areaBlurShape: undefined,
        areaBlurX: undefined,
        areaBlurY: undefined,
        areaBlurW: undefined,
        areaBlurH: undefined,
        areaBlurStrength: undefined,
      };
    case 'chroma':
      return {
        chromaEnabled: undefined,
        chromaColor: undefined,
        chromaSimilarity: undefined,
        chromaBlend: undefined,
      };
    case 'fade':
      return { fadeInSec: undefined, fadeOutSec: undefined };
    case 'transition':
      return { transitionIn: undefined, transitionDuration: undefined };
    case 'rain':
      return { rainIntensity: undefined };
    case 'stars':
      return { starsIntensity: undefined };
    case 'vignette':
      return { vignetteIntensity: undefined };
    case 'shake':
      return { shakeIntensity: undefined, shakeSpeed: undefined };
    case 'glitch':
      return { glitchIntensity: undefined };
    case 'frame':
      return {
        frameRadius: undefined,
        frameBorderWidth: undefined,
        frameBorderColor: undefined,
      };
    case 'speed':
      return { speed: undefined };
  }
}

/**
 * Calcula la nueva duración del clip en el timeline al cambiar la velocidad.
 */
export function calcDurationForSpeed(
  clip: { duration: number; maxDuration: number; sourceStart: number; isImage?: boolean; effects?: VideoEffects },
  nextSpeed: number | undefined
): number {
  if (clip.isImage) return clip.duration;
  const oldSpeed = Math.max(0.1, Math.min(400, clip.effects?.speed ?? 1));
  const targetSpeed = Math.max(0.1, Math.min(400, nextSpeed ?? 1));
  const sourceSpan = Math.min(
    Math.max(0.1, clip.maxDuration - clip.sourceStart),
    clip.duration * oldSpeed
  );
  return Number(Math.max(0.2, sourceSpan / targetSpeed).toFixed(3));
}
