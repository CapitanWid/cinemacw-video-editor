import React from 'react';
import { Check, Plus } from 'lucide-react';
import {
  EFFECT_CATALOG,
  getEffectDefaultPatch,
  isEffectAdded,
} from '../config/effectsCatalog';
import type { VideoClip, VideoEffects } from '../types/editor';

interface EffectsPanelProps {
  selectedVideo: VideoClip | null;
  onApplyEffect: (clipId: string, patch: Partial<VideoEffects>, replace?: boolean) => void;
}

const CATEGORIES: Array<{ id: (typeof EFFECT_CATALOG)[number]['category']; title: string }> = [
  { id: 'transform', title: 'Transformación y Mosaico' },
  { id: 'color', title: 'Color y Desenfoque' },
  { id: 'chroma', title: 'Croma (Quitar fondo)' },
  { id: 'transition', title: 'Transiciones (Diapositivas)' },
  { id: 'particles', title: 'Partículas' },
];

export const EffectsPanel: React.FC<EffectsPanelProps> = ({ selectedVideo, onApplyEffect }) => {
  const curEffects = selectedVideo?.effects;

  return (
    <div className="media-list" style={{ gap: 12 }}>
      {!selectedVideo ? (
        <div className="empty-hint">
          Selecciona un clip de <strong>video o imagen</strong> en la línea de tiempo para añadirle
          efectos o transiciones.
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              padding: '6px 8px',
              background: 'var(--bg-card)',
              borderRadius: 6,
              border: '1px solid var(--border)',
              fontSize: 11,
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Clip: <strong>{selectedVideo.name}</strong>
            </span>
            <button
              className="btn btn-xs"
              disabled={!curEffects || EFFECT_CATALOG.every((e) => !isEffectAdded(curEffects, e.key))}
              onClick={() => onApplyEffect(selectedVideo.id, {}, true)}
              title="Quitar todos los efectos del clip"
            >
              Limpiar
            </button>
          </div>

          {CATEGORIES.map((cat) => {
            const items = EFFECT_CATALOG.filter((e) => e.category === cat.id);
            return (
              <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                  {cat.title}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {items.map((item) => {
                    const added = isEffectAdded(curEffects, item.key);
                    return (
                      <div
                        key={item.key}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '6px 8px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border)',
                          borderRadius: 6,
                          fontSize: 12,
                          opacity: added ? 0.65 : 1,
                        }}
                      >
                        <span>{item.label}</span>
                        <button
                          className={`btn btn-xs ${added ? '' : 'btn-primary'}`}
                          disabled={added}
                          onClick={() =>
                            onApplyEffect(selectedVideo.id, getEffectDefaultPatch(item.key))
                          }
                          title={added ? 'Ya añadido a este clip' : `Añadir ${item.label}`}
                          style={{ minWidth: 26, justifyContent: 'center' }}
                        >
                          {added ? <Check size={12} /> : <Plus size={12} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
};
