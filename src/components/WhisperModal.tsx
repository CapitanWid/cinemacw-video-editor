import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { WhisperOptions } from '../types/editor';

interface WhisperModalProps {
  model: WhisperOptions['model'];
  language: WhisperOptions['language'];
  busy: boolean;
  status: string;
  onChangeModel: (m: WhisperOptions['model']) => void;
  onChangeLanguage: (l: WhisperOptions['language']) => void;
  onGenerate: () => Promise<number | null>; // devuelve cantidad de subtítulos generados o null si cancelado
  onCancelProcess: () => Promise<void>;
  onClose: () => void;
}

function estimateProgress(status: string): number {
  const s = status.toLowerCase();
  if (s.includes('mezclando')) return 20;
  if (s.includes('preparando')) return 35;
  if (s.includes('cargando')) return 55;
  if (s.includes('transcribiendo')) return 80;
  return 15;
}

export const WhisperModal: React.FC<WhisperModalProps> = ({
  model,
  language,
  busy,
  status,
  onChangeModel,
  onChangeLanguage,
  onGenerate,
  onCancelProcess,
  onClose,
}) => {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [doneCount, setDoneCount] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStart = async () => {
    setErrorMsg(null);
    setDoneCount(null);
    try {
      const count = await onGenerate();
      if (count !== null) {
        setDoneCount(count);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRequestCancel = () => {
    if (busy) {
      setConfirmCancel(true);
    } else {
      onClose();
    }
  };

  const handleConfirmCancel = async () => {
    setConfirmCancel(false);
    await onCancelProcess();
    onClose();
  };

  const progressPct = busy ? estimateProgress(status) : doneCount !== null ? 100 : 0;
  const isDone = doneCount !== null && !busy;

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ position: 'relative' }}>
        <div className="modal-header">
          <h3>
            <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Generar Subtítulos (Whisper Local)
          </h3>
          <button className="btn btn-sm" disabled={busy} onClick={onClose} title="Cerrar">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="whisper-modal-desc">
            Escanea todas las pistas de video y audio activas (no silenciadas) de tu línea de tiempo y genera bloques cortos sincronizados.
          </div>

          <div className="row-2">
            <div>
              <label className="field-label">Modelo de Whisper</label>
              <select
                value={model}
                disabled={busy}
                onChange={(e) => {
                  setDoneCount(null);
                  setErrorMsg(null);
                  onChangeModel(e.target.value as WhisperOptions['model']);
                }}
              >
                <option value="tiny">Ligero (rápido)</option>
                <option value="base">Básico</option>
                <option value="small">Pequeño (recomendado)</option>
                <option value="medium">Mediano (preciso)</option>
              </select>
            </div>
            <div>
              <label className="field-label">Idioma del audio</label>
              <select
                value={language}
                disabled={busy}
                onChange={(e) => {
                  setDoneCount(null);
                  setErrorMsg(null);
                  onChangeLanguage(e.target.value as WhisperOptions['language']);
                }}
              >
                <option value="es">Español</option>
                <option value="en">Inglés</option>
                <option value="auto">Automático</option>
              </select>
            </div>
          </div>

          {busy && (
            <div className="progress-box">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="progress-label">{status || 'Procesando con Whisper...'}</div>
            </div>
          )}

          {doneCount !== null && !busy && (
            <div className="alert-success">
              <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {doneCount > 0
                ? `Se generaron ${doneCount} bloques de subtítulos en la pista de Texto.`
                : 'No se detectó voz en las pistas activas.'}
            </div>
          )}

          {errorMsg && <div className="alert-error">{errorMsg}</div>}
        </div>

        <div className="modal-footer">
          <button
            className={`btn ${isDone ? 'btn-primary' : ''}`}
            onClick={handleRequestCancel}
          >
            {busy ? 'Cancelar' : isDone ? 'Listo' : 'Cerrar'}
          </button>
          {!isDone && (
            <button className="btn btn-primary" disabled={busy} onClick={handleStart}>
              <Sparkles size={14} /> {busy ? 'Generando...' : 'Generar Subtítulos'}
            </button>
          )}
        </div>

        {confirmCancel && (
          <div className="mini-confirm-overlay">
            <div className="mini-confirm-card">
              <div className="mini-confirm-title">
                <AlertTriangle size={16} color="#f59e0b" />
                ¿Cancelar generación?
              </div>
              <p className="mini-confirm-text">
                Se perderá el avance actual y no se agregará ningún texto a la línea de tiempo.
              </p>
              <div className="mini-confirm-actions">
                <button className="btn btn-sm" onClick={() => setConfirmCancel(false)}>
                  Seguir generando
                </button>
                <button className="btn btn-danger btn-sm" onClick={handleConfirmCancel}>
                  Sí, cancelar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
