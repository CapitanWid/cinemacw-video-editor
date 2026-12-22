import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioClip, MediaItem, SubtitleItem, Track, VideoClip } from '../types/editor';

/**
 * Límite máximo de pasos de historial para Deshacer (y Rehacer).
 * Modifica este valor si más adelante quieres permitir más o menos pasos.
 */
export const MAX_HISTORY_STEPS = 10;

const CONTINUOUS_COMMIT_DELAY_MS = 400;

export interface TimelineSnapshot {
  mediaItems: MediaItem[];
  tracks: Track[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  subtitles: SubtitleItem[];
}

interface UseTimelineHistoryOptions {
  current: TimelineSnapshot;
  onRestore: (snapshot: TimelineSnapshot) => void;
}

function cloneSnapshot(s: TimelineSnapshot): TimelineSnapshot {
  return {
    mediaItems: s.mediaItems.map((m) => ({ ...m })),
    tracks: s.tracks.map((t) => ({ ...t })),
    videoClips: s.videoClips.map((c) => ({
      ...c,
      effects: c.effects ? { ...c.effects } : undefined,
    })),
    audioClips: s.audioClips.map((c) => ({ ...c })),
    subtitles: s.subtitles.map((sub) => ({ ...sub, style: { ...sub.style } })),
  };
}

/**
 * Gestiona el historial en memoria (RAM) de Deshacer / Rehacer para el timeline.
 * Soporta tanto acciones puntuales (recortar, borrar) como continuas (arrastre o sliders).
 */
export function useTimelineHistory({ current, onRestore }: UseTimelineHistoryOptions) {
  const pastRef = useRef<TimelineSnapshot[]>([]);
  const futureRef = useRef<TimelineSnapshot[]>([]);
  const pendingRef = useRef<TimelineSnapshot | null>(null);
  const timerRef = useRef<number | null>(null);
  const currentRef = useRef<TimelineSnapshot>(current);
  currentRef.current = current;

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncFlags = useCallback(() => {
    setCanUndo(pastRef.current.length > 0 || pendingRef.current !== null);
    setCanRedo(futureRef.current.length > 0);
  }, []);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const pushPast = useCallback((snapshot: TimelineSnapshot) => {
    pastRef.current = [...pastRef.current, snapshot].slice(-MAX_HISTORY_STEPS);
    futureRef.current = [];
  }, []);

  const flushPending = useCallback(() => {
    clearPendingTimer();
    if (pendingRef.current) {
      pushPast(pendingRef.current);
      pendingRef.current = null;
      syncFlags();
    }
  }, [clearPendingTimer, pushPast, syncFlags]);

  /**
   * Registra un snapshot antes de una acción puntual (ej. dividir, borrar, añadir pista).
   */
  const recordHistory = useCallback(() => {
    flushPending();
    pushPast(cloneSnapshot(currentRef.current));
    syncFlags();
  }, [flushPending, pushPast, syncFlags]);

  /**
   * Registra un único snapshot agrupado para ediciones continuas (ej. arrastrar clips o sliders).
   */
  const recordContinuousHistory = useCallback(() => {
    if (!pendingRef.current) {
      pendingRef.current = cloneSnapshot(currentRef.current);
      futureRef.current = [];
      syncFlags();
    }
    clearPendingTimer();
    timerRef.current = window.setTimeout(() => {
      flushPending();
    }, CONTINUOUS_COMMIT_DELAY_MS);
  }, [clearPendingTimer, flushPending, syncFlags]);

  const undo = useCallback(() => {
    flushPending();
    if (pastRef.current.length === 0) return;

    const previous = pastRef.current[pastRef.current.length - 1];
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [cloneSnapshot(currentRef.current), ...futureRef.current].slice(
      0,
      MAX_HISTORY_STEPS
    );

    onRestore(cloneSnapshot(previous));
    syncFlags();
  }, [flushPending, onRestore, syncFlags]);

  const redo = useCallback(() => {
    flushPending();
    if (futureRef.current.length === 0) return;

    const [next, ...rest] = futureRef.current;
    futureRef.current = rest;
    pastRef.current = [...pastRef.current, cloneSnapshot(currentRef.current)].slice(
      -MAX_HISTORY_STEPS
    );

    onRestore(cloneSnapshot(next));
    syncFlags();
  }, [flushPending, onRestore, syncFlags]);

  const resetHistory = useCallback(() => {
    clearPendingTimer();
    pendingRef.current = null;
    pastRef.current = [];
    futureRef.current = [];
    syncFlags();
  }, [clearPendingTimer, syncFlags]);

  useEffect(() => clearPendingTimer, [clearPendingTimer]);

  return {
    canUndo,
    canRedo,
    recordHistory,
    recordContinuousHistory,
    undo,
    redo,
    resetHistory,
  };
}
