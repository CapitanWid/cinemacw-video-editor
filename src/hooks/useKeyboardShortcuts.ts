import { useEffect } from 'react';
import {
  matchesShortcut,
  SHORTCUT_DEFINITIONS,
  type ShortcutActionId,
  type ShortcutMap,
} from '../config/shortcuts';

interface UseKeyboardShortcutsOptions {
  shortcuts: ShortcutMap;
  handlers: Partial<Record<ShortcutActionId, () => void>>;
  disabled?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(el.isContentEditable);
}

/**
 * Registra los atajos globales del editor y los pausa cuando hay modales abiertos
 * o el foco está dentro de un campo editable.
 */
export function useKeyboardShortcuts({
  shortcuts,
  handlers,
  disabled = false,
}: UseKeyboardShortcutsOptions): void {
  useEffect(() => {
    if (disabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (e.code === 'Escape' && document.fullscreenElement) return;

      for (const def of SHORTCUT_DEFINITIONS) {
        const binding = shortcuts[def.id];
        if (!binding) continue;
        if (matchesShortcut(e, binding)) {
          const handler = handlers[def.id];
          if (handler) {
            e.preventDefault();
            handler();
          }
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcuts, handlers, disabled]);
}
