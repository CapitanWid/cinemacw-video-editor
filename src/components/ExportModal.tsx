import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Upload, X } from 'lucide-react';
import type { AspectRatio, ExportResolution, FitMode } from '../types/editor';

interface ExportModalProps {
  aspectRatio: AspectRatio;
  fitMode: FitMode;
  onClose: () => void;
  onStartExport: (resolution: ExportResolution) => Promise<string | null>;
  onCancelExport: () => Promise<void>;
  progress: number;
  exporting: boolean;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  aspectRatio,
  fitMode,
  onClose,
  onStartExport,
  onCancelExport,
  progress,
  exporting,
}) => {
  const [resolution, setResolution] = useState<ExportResolution>('1080p');
  const [donePath, setDonePath] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const dims =
    aspectRatio === '16:9'
      ? resolution === '1080p'
        ? '1920 × 1080 (Full HD)'
        : '1280 × 720 (HD)'
      : resolution === '1080p'
        ? '1080 × 1920 (Full HD Vertical)'
        : '720 × 1280 (HD Vertical)';

  const handleExport = async () => {
    setErrorMsg(null);
    setDonePath(null);
    try {
      const res = await onStartExport(resolution);
      if (res) setDonePath(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleConfirmCancel = async () => {
    setConfirmCancel(false);
    await onCancelExport();
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ position: 'relative' }}>
        <div className="modal-header">
          <h3>Exportar Video MP4</h3>
          <button className="btn btn-sm" disabled={exporting} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="export-summary">
            <div>
              <strong>Formato:</strong> {aspectRatio === '16:9' ? 'Horizontal (16:9)' : 'Vertical (9:16)'}
            </div>
            <div>
              <strong>Ajuste:</strong> {fitMode === 'cover' ? 'Rellenar (Crop)' : 'Ajustar (Fit)'}
            </div>
            <div>
              <strong>Dimensiones finales:</strong> {dims}
            </div>
          </div>

          <label className="field-label">Calidad de exportación</label>
          <div className="toggle-row">
            <button
              className={`btn ${resolution === '720p' ? 'btn-primary' : ''}`}
              disabled={exporting}
              onClick={() => {
                setDonePath(null);
                setErrorMsg(null);
                setResolution('720p');
              }}
            >
              HD (720p)
            </button>
            <button
              className={`btn ${resolution === '1080p' ? 'btn-primary' : ''}`}
              disabled={exporting}
              onClick={() => {
                setDonePath(null);
                setErrorMsg(null);
                setResolution('1080p');
              }}
            >
              Full HD (1080p)
            </button>
          </div>

          {exporting && (
            <div className="progress-box">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="progress-label">Renderizando con FFmpeg... {progress}%</div>
            </div>
          )}

          {donePath && (
            <div className="alert-success">
              <CheckCircle2 size={16} /> Video exportado correctamente en:<br />
              <code>{donePath}</code>
            </div>
          )}

          {errorMsg && <div className="alert-error">{errorMsg}</div>}
        </div>

        <div className="modal-footer">
          {exporting ? (
            <button className="btn btn-danger" onClick={() => setConfirmCancel(true)}>
              Cancelar
            </button>
          ) : (
            <>
              <button
                className={`btn ${donePath ? 'btn-primary' : ''}`}
                onClick={onClose}
              >
                {donePath ? 'Listo' : 'Cerrar'}
              </button>
              {!donePath && (
                <button className="btn btn-primary" onClick={handleExport}>
                  <Upload size={15} /> Elegir destino y Exportar
                </button>
              )}
            </>
          )}
        </div>

        {confirmCancel && (
          <div className="mini-confirm-overlay">
            <div className="mini-confirm-card">
              <div className="mini-confirm-title">
                <AlertTriangle size={16} color="#f59e0b" />
                ¿Cancelar exportación?
              </div>
              <p className="mini-confirm-text">
                Se detendrá el renderizado actual y se descartará el archivo de video incompleto.
              </p>
              <div className="mini-confirm-actions">
                <button className="btn btn-sm" onClick={() => setConfirmCancel(false)}>
                  Continuar exportando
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
