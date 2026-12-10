export type ShortcutActionId =
  | 'playPause'
  | 'splitClip'
  | 'deleteSelected'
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
  if (e.code !== binding.code) return false;
  if (Boolean(e.shiftKey) !== Boolean(binding.shift)) return false;
  if (Boolean(e.ctrlKey || e.metaKey) !== Boolean(binding.ctrl)) return false;
  if (Boolean(e.altKey) !== Boolean(binding.alt)) return false;
  return true;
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
  Equal: '=',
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
