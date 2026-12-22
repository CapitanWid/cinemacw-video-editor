import React, { useEffect } from 'react';
import { Palette, X } from 'lucide-react';

interface CanvasGuideModalProps {
  enabled: boolean;
  color: string;
  width: number;
  onChangeEnabled: (enabled: boolean) => void;
  onChangeColor: (color: string) => void;
  onChangeWidth: (width: number) => void;
  onClose: () => void;
}

export const CanvasGuideModal: React.FC<CanvasGuideModalProps> = ({
  enabled,
  color,
  width,
  onChangeEnabled,
  onChangeColor,
  onChangeWidth,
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
      <div className="modal-card" style={{ width: 380 }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={16} /> Guía del lienzo
          </h3>
          <button className="btn btn-sm" onClick={onClose} title="Cerrar">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => onChangeEnabled(e.target.checked)}
            />
            Mostrar borde alrededor del lienzo (16:9 / 9:16)
          </label>

          <div>
            <label className="field-label">Color del borde</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="color"
                value={color}
                onChange={(e) => onChangeColor(e.target.value)}
                style={{ width: 48, height: 34, cursor: 'pointer' }}
              />
              <code style={{ fontSize: 12, color: 'var(--text-muted)' }}>{color}</code>
            </div>
          </div>

          <div>
            <label className="field-label">Grosor del borde: {width} px</label>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={width}
              onChange={(e) => onChangeWidth(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-primary btn-sm" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
