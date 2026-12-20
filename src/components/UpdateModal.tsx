import React, { useEffect } from 'react';
import { Download, ExternalLink, Sparkles, X } from 'lucide-react';
import type { UpdateInfo } from '../types/editor';

interface UpdateModalProps {
  info: UpdateInfo;
  onDownloadDirect: () => void;
  onOpenReleases: () => void;
  onClose: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  info,
  onDownloadDirect,
  onOpenReleases,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ width: 480 }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color="#f59e0b" /> ¡Nueva versión disponible!
          </h3>
          <button className="btn btn-sm" onClick={onClose} title="Cerrar">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="export-summary">
            <div>
              <strong>Nueva versión:</strong> v{info.latestVersion} ({info.releaseName})
            </div>
            <div>
              <strong>Versión actual instalada:</strong> v{info.currentVersion}
            </div>
          </div>

          {info.releaseNotes && (
            <div
              style={{
                background: 'var(--bg-root)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                padding: '10px 12px',
                fontSize: 12,
                lineHeight: 1.5,
                maxHeight: 180,
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
                color: 'var(--text)',
              }}
            >
              {info.releaseNotes}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button className="btn btn-sm" onClick={onClose}>
            Ahorita no, joven
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-sm"
              onClick={onOpenReleases}
              title="Abrir página de Releases en GitHub"
            >
              <ExternalLink size={13} /> Ver en GitHub
            </button>
            <button className="btn btn-primary btn-sm" onClick={onDownloadDirect}>
              <Download size={13} /> Descargar ahora
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
