export type ShortcutActionId =
  | 'playPause'
  | 'splitClip'
  | 'deleteSelected'
  | 'copySelected'
  | 'cutSelected'
  | 'pasteSelected'
  | 'selectAll'
  | 'clearSelection'
  | 'toggleMute'
  | 'stepBackward'
  | 'stepForward'
  | 'jumpToStart'
  | 'jumpToEnd'
  | 'zoomInTimeline'
  | 'zoomOutTimeline'
  | 'undo'
  | 'redo'
  | 'saveProject'
  | 'openProject';

export interface ShortcutBinding {
  code: string;
  shift?: boolean;
  ctrl?: boolean;
  alt?: boolean;
}

export interface ShortcutDefinition {
  id: ShortcutActionId;
  label: string;
  description: string;
  defaultBinding: ShortcutBinding;
}

export type ShortcutMap = Record<ShortcutActionId, ShortcutBinding>;

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  {
    id: 'playPause',
    label: 'Reproducir / Pausar',
    description: 'Inicia o detiene la reproducción en la línea de tiempo.',
    defaultBinding: { code: 'Space' },
  },
  {
    id: 'splitClip',
    label: 'Dividir / Recortar clip',
    description: 'Divide el clip de video, audio o texto seleccionado en la posición del cabezal.',
    defaultBinding: { code: 'KeyR', shift: true },
  },
  {
    id: 'deleteSelected',
    label: 'Eliminar seleccionado',
    description: 'Elimina el clip o elementos seleccionados en la línea de tiempo.',
    defaultBinding: { code: 'Delete' },
  },
  {
    id: 'copySelected',
    label: 'Copiar selección',
    description: 'Copia los clips o subtítulos seleccionados al portapapeles.',
    defaultBinding: { code: 'KeyC', ctrl: true },
  },
  {
    id: 'cutSelected',
    label: 'Cortar selección',
    description: 'Corta los clips o subtítulos seleccionados al portapapeles.',
    defaultBinding: { code: 'KeyX', ctrl: true },
  },
  {
    id: 'pasteSelected',
    label: 'Pegar en cabezal',
    description: 'Pega los clips o subtítulos copiados en la posición del cabezal.',
    defaultBinding: { code: 'KeyV', ctrl: true },
  },
  {
    id: 'selectAll',
    label: 'Seleccionar todo',
    description: 'Selecciona todos los clips y subtítulos de la línea de tiempo.',
    defaultBinding: { code: 'KeyA', ctrl: true },
  },
  {
    id: 'clearSelection',
    label: 'Deseleccionar todo',
    description: 'Limpia la selección actual en la línea de tiempo.',
    defaultBinding: { code: 'Escape' },
  },
  {
    id: 'toggleMute',
    label: 'Silenciar / activar audio',
    description: 'Alterna el silencio (mute) en los clips de video o audio seleccionados.',
    defaultBinding: { code: 'KeyM' },
  },
  {
    id: 'stepBackward',
    label: 'Retroceder 0.5 s',
    description: 'Mueve el cabezal 0.5 segundos hacia atrás.',
    defaultBinding: { code: 'ArrowLeft' },
  },
  {
    id: 'stepForward',
    label: 'Avanzar 0.5 s',
    description: 'Mueve el cabezal 0.5 segundos hacia adelante.',
    defaultBinding: { code: 'ArrowRight' },
  },
  {
    id: 'jumpToStart',
    label: 'Ir al inicio (0.0 s)',
    description: 'Lleva el cabezal al segundo 0.0 del proyecto.',
    defaultBinding: { code: 'ArrowLeft', ctrl: true },
  },
  {
    id: 'jumpToEnd',
    label: 'Ir al final del proyecto',
    description: 'Lleva el cabezal al extremo derecho del último clip.',
    defaultBinding: { code: 'ArrowRight', ctrl: true },
  },
  {
    id: 'zoomInTimeline',
    label: 'Acercar línea de tiempo',
    description: 'Aumenta el zoom horizontal de la línea de tiempo.',
    defaultBinding: { code: 'Equal', ctrl: true },
  },
  {
    id: 'zoomOutTimeline',
    label: 'Alejar línea de tiempo',
    description: 'Reduce el zoom horizontal de la línea de tiempo.',
    defaultBinding: { code: 'Minus', ctrl: true },
  },
  {
    id: 'undo',
    label: 'Deshacer',
    description: 'Revierte el último cambio realizado en la línea de tiempo.',
    defaultBinding: { code: 'KeyZ', ctrl: true },
  },
  {
    id: 'redo',
    label: 'Rehacer',
    description: 'Vuelve a aplicar el último cambio deshecho en la línea de tiempo.',
    defaultBinding: { code: 'KeyY', ctrl: true },
  },
  {
    id: 'saveProject',
    label: 'Guardar proyecto',
    description: 'Guarda el proyecto actual (.ccw) en disco.',
    defaultBinding: { code: 'KeyS', ctrl: true },
  },
  {
    id: 'openProject',
    label: 'Abrir proyecto',
    description: 'Abre un archivo de proyecto CinemaCW (.ccw).',
    defaultBinding: { code: 'KeyO', ctrl: true },
  },
];

const STORAGE_KEY = 'cinemacw:shortcuts:v1';

export function getDefaultShortcuts(): ShortcutMap {
  return SHORTCUT_DEFINITIONS.reduce((acc, def) => {
    acc[def.id] = { ...def.defaultBinding };
    return acc;
  }, {} as ShortcutMap);
}

export function loadShortcuts(): ShortcutMap {
  const defaults = getDefaultShortcuts();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<ShortcutActionId, ShortcutBinding>>;
    for (const def of SHORTCUT_DEFINITIONS) {
      const candidate = parsed?.[def.id];
      if (candidate && typeof candidate.code === 'string' && candidate.code.length > 0) {
        defaults[def.id] = {
          code: candidate.code,
          shift: Boolean(candidate.shift),
          ctrl: Boolean(candidate.ctrl),
          alt: Boolean(candidate.alt),
        };
      }
    }
  } catch {
    // Si localStorage falla o contiene JSON inválido, usamos los valores por defecto.
  }
  return defaults;
}

export function saveShortcuts(map: ShortcutMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignoramos errores de cuota o acceso a almacenamiento.
  }
}

export function matchesShortcut(e: KeyboardEvent, binding: ShortcutBinding): boolean {
  if (Boolean(e.shiftKey) !== Boolean(binding.shift)) return false;
  if (Boolean(e.ctrlKey || e.metaKey) !== Boolean(binding.ctrl)) return false;
  if (Boolean(e.altKey) !== Boolean(binding.alt)) return false;
  if (e.code === binding.code) return true;
  if (binding.code === 'Equal' && (e.code === 'NumpadAdd' || e.key === '+')) return true;
  if (binding.code === 'Minus' && (e.code === 'NumpadSubtract' || e.key === '-')) return true;
  return false;
}

export function areBindingsEqual(a: ShortcutBinding, b: ShortcutBinding): boolean {
  return (
    a.code === b.code &&
    Boolean(a.shift) === Boolean(b.shift) &&
    Boolean(a.ctrl) === Boolean(b.ctrl) &&
    Boolean(a.alt) === Boolean(b.alt)
  );
}

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
]);

export function bindingFromKeyboardEvent(e: KeyboardEvent): ShortcutBinding | null {
  if (MODIFIER_CODES.has(e.code)) return null;
  return {
    code: e.code,
    shift: e.shiftKey || undefined,
    ctrl: e.ctrlKey || e.metaKey || undefined,
    alt: e.altKey || undefined,
  };
}

const CODE_LABELS: Record<string, string> = {
  Space: 'Espacio',
  Delete: 'Supr',
  Escape: 'Esc',
  Backspace: 'Retroceso',
  Enter: 'Enter',
  NumpadEnter: 'Enter',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Minus: '-',
  Equal: '+',
  NumpadAdd: '+',
  NumpadSubtract: '-',
};

function formatKeyCode(code: string): string {
  if (CODE_LABELS[code]) return CODE_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}

export function formatShortcut(binding: ShortcutBinding): string {
  const parts: string[] = [];
  if (binding.ctrl) parts.push('Ctrl');
  if (binding.alt) parts.push('Alt');
  if (binding.shift) parts.push('Shift');
  parts.push(formatKeyCode(binding.code));
  return parts.join(' + ');
}
