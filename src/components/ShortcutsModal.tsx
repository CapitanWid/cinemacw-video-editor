import React, { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import {
  areBindingsEqual,
  bindingFromKeyboardEvent,
  formatShortcut,
  SHORTCUT_DEFINITIONS,
  type ShortcutActionId,
  type ShortcutBinding,
  type ShortcutMap,
} from '../config/shortcuts';

interface ShortcutsModalProps {
  shortcuts: ShortcutMap;
  onChangeShortcut: (actionId: ShortcutActionId, binding: ShortcutBinding) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  shortcuts,
  onChangeShortcut,
  onResetDefaults,
  onClose,
}) => {
  const [recordingId, setRecordingId] = useState<ShortcutActionId | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (recordingId) {
        e.preventDefault();
        e.stopPropagation();

        if (e.code === 'Escape') {
          setRecordingId(null);
          return;
        }

        const captured = bindingFromKeyboardEvent(e);
        if (!captured) return;

        const conflict = SHORTCUT_DEFINITIONS.find(
          (def) => def.id !== recordingId && areBindingsEqual(shortcuts[def.id], captured)
        );
        if (conflict) {
          setConflictMsg(
            `La combinación "${formatShortcut(captured)}" ya está asignada a "${conflict.label}".`
          );
          return;
        }

        setConflictMsg(null);
        onChangeShortcut(recordingId, captured);
        setRecordingId(null);
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingId, shortcuts, onChangeShortcut, onClose]);

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ width: 520 }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Keyboard size={16} /> Atajos de teclado
          </h3>
          <button className="btn btn-sm" onClick={onClose} title="Cerrar">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Haz clic en un atajo y presiona la nueva combinación (por ejemplo, mantener{' '}
            <strong>Shift</strong> y presionar <strong>R</strong>). Pulsa <strong>Esc</strong> para
            cancelar.
          </div>

          {conflictMsg && (
            <div
              style={{
                fontSize: 12,
                padding: '8px 10px',
                borderRadius: 6,
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                color: '#fca5a5',
              }}
            >
              {conflictMsg}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {SHORTCUT_DEFINITIONS.map((def) => {
              const isRecording = recordingId === def.id;
              const binding = shortcuts[def.id];
              return (
                <div
                  key={def.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    background: 'var(--bg-card)',
                    border: `1px solid ${isRecording ? 'var(--primary)' : 'var(--border)'}`,
                    borderRadius: 6,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{def.label}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {def.description}
                    </span>
                  </div>

                  <button
                    className={`btn btn-sm ${isRecording ? 'btn-primary' : ''}`}
                    style={{ minWidth: 130, justifyContent: 'center', fontFamily: 'monospace' }}
                    onClick={() => {
                      setConflictMsg(null);
                      setRecordingId((prev) => (prev === def.id ? null : def.id));
                    }}
                  >
                    {isRecording ? 'Presiona tecla...' : formatShortcut(binding)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            className="btn btn-sm"
            onClick={() => {
              setConflictMsg(null);
              setRecordingId(null);
              onResetDefaults();
            }}
          >
            <RotateCcw size={13} /> Restablecer por defecto
          </button>
          <button className="btn btn-primary btn-sm" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
