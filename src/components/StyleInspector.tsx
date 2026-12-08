import React from 'react';
import { AlignCenter, Bold, Italic, Type, Volume2, VolumeX, Wand2 } from 'lucide-react';
import type { AudioClip, SubtitleItem, TextPosition, TextStyle, VideoClip } from '../types/editor';
import { AVAILABLE_FONTS, STYLE_PRESETS } from '../utils/stylePresets';

interface StyleInspectorProps {
  selectedSubtitle: SubtitleItem | null;
  selectedVideo: VideoClip | null;
  selectedAudio: AudioClip | null;
  onUpdateSubtitle: (id: string, patch: Partial<SubtitleItem>) => void;
  onUpdateSubtitleStyle: (id: string, stylePatch: Partial<TextStyle>) => void;
  onApplyStyleToAll: (style: TextStyle) => void;
  onUpdateVideoClip: (id: string, patch: Partial<VideoClip>) => void;
  onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) => void;
}

export const StyleInspector: React.FC<StyleInspectorProps> = ({
  selectedSubtitle,
  selectedVideo,
  selectedAudio,
  onUpdateSubtitle,
  onUpdateSubtitleStyle,
  onApplyStyleToAll,
  onUpdateVideoClip,
  onUpdateAudioClip,
}) => {
  if (selectedSubtitle) {
    const st = selectedSubtitle.style;
    return (
      <aside className="panel inspector-panel">
        <div className="panel-header">
          <h2>
            <Type size={15} /> Texto y Estilo
          </h2>
        </div>

        <div className="inspector-body">
          <label className="field-label">Texto del subtítulo</label>
          <textarea
            className="text-input"
            rows={4}
            value={selectedSubtitle.text}
            onChange={(e) => onUpdateSubtitle(selectedSubtitle.id, { text: e.target.value })}
            placeholder="Ingresar texto"
          />

          <div className="row-2">
            <div>
              <label className="field-label">Inicio (s)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={Number(selectedSubtitle.startTime.toFixed(2))}
                onChange={(e) =>
                  onUpdateSubtitle(selectedSubtitle.id, {
                    startTime: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Duración (s)</label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                value={Number(selectedSubtitle.duration.toFixed(2))}
                onChange={(e) =>
                  onUpdateSubtitle(selectedSubtitle.id, {
                    duration: Math.max(0.2, Number(e.target.value) || 0.2),
                  })
                }
              />
            </div>
          </div>

          <label className="field-label">Estilos Predefinidos</label>
          <div className="presets-grid">
            {STYLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                className={`preset-card ${st.presetId === preset.id ? 'active' : ''}`}
                onClick={() => onUpdateSubtitleStyle(selectedSubtitle.id, { ...preset.style })}
                title={preset.description}
              >
                <span
                  className="preset-preview"
                  style={{
                    color: preset.style.textColor,
                    backgroundColor:
                      preset.style.backgroundOpacity > 0
                        ? preset.style.backgroundColor
                        : 'transparent',
                    WebkitTextStroke:
                      preset.style.outlineWidth > 0 && preset.style.backgroundOpacity === 0
                        ? `1px ${preset.style.outlineColor}`
                        : 'none',
                  }}
                >
                  Aa
                </span>
                <span className="preset-name">{preset.name}</span>
              </button>
            ))}
          </div>

          <label className="field-label">Tipografía y Formato</label>
          <select
            value={st.fontFamily}
            onChange={(e) =>
              onUpdateSubtitleStyle(selectedSubtitle.id, { fontFamily: e.target.value, presetId: 'custom' })
            }
          >
            {AVAILABLE_FONTS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <div>
            <label className="field-label">Tamaño de fuente: {st.fontSize}px</label>
            <div className="row-size">
              <input
                type="range"
                min={18}
                max={160}
                step={1}
                value={st.fontSize}
                onChange={(e) =>
                  onUpdateSubtitleStyle(selectedSubtitle.id, {
                    fontSize: Number(e.target.value),
                    presetId: 'custom',
                  })
                }
              />
              <input
                type="number"
                min={18}
                max={160}
                value={st.fontSize}
                onChange={(e) =>
                  onUpdateSubtitleStyle(selectedSubtitle.id, {
                    fontSize: Math.max(18, Math.min(160, Number(e.target.value) || 40)),
                    presetId: 'custom',
                  })
                }
                title="Tamaño de fuente"
              />
            </div>
          </div>

          <div className="toggle-row">
            <button
              className={`btn btn-sm ${st.bold ? 'btn-primary' : ''}`}
              onClick={() => onUpdateSubtitleStyle(selectedSubtitle.id, { bold: !st.bold, presetId: 'custom' })}
              title="Negrita"
            >
              <Bold size={14} />
            </button>
            <button
              className={`btn btn-sm ${st.italic ? 'btn-primary' : ''}`}
              onClick={() => onUpdateSubtitleStyle(selectedSubtitle.id, { italic: !st.italic, presetId: 'custom' })}
              title="Cursiva"
            >
              <Italic size={14} />
            </button>
            <button
              className={`btn btn-sm ${st.uppercase ? 'btn-primary' : ''}`}
              onClick={() =>
                onUpdateSubtitleStyle(selectedSubtitle.id, { uppercase: !st.uppercase, presetId: 'custom' })
              }
              title="Mayúsculas"
            >
              AA
            </button>
          </div>

          <div className="row-2">
            <div>
              <label className="field-label">Color Texto</label>
              <input
                type="color"
                value={st.textColor}
                onChange={(e) =>
                  onUpdateSubtitleStyle(selectedSubtitle.id, { textColor: e.target.value, presetId: 'custom' })
                }
              />
            </div>
            <div>
              <label className="field-label">Color Contorno</label>
              <input
                type="color"
                value={st.outlineColor}
                onChange={(e) =>
                  onUpdateSubtitleStyle(selectedSubtitle.id, { outlineColor: e.target.value, presetId: 'custom' })
                }
              />
            </div>
          </div>

          <div>
            <label className="field-label">Grosor de Contorno: {st.outlineWidth}px</label>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={st.outlineWidth}
              onChange={(e) =>
                onUpdateSubtitleStyle(selectedSubtitle.id, {
                  outlineWidth: Number(e.target.value),
                  presetId: 'custom',
                })
              }
            />
          </div>

          <div className="row-2">
            <div>
              <label className="field-label">Color Fondo</label>
              <input
                type="color"
                value={st.backgroundColor}
                onChange={(e) =>
                  onUpdateSubtitleStyle(selectedSubtitle.id, {
                    backgroundColor: e.target.value,
                    presetId: 'custom',
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Opacidad Fondo: {Math.round(st.backgroundOpacity * 100)}%</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={st.backgroundOpacity}
                onChange={(e) =>
                  onUpdateSubtitleStyle(selectedSubtitle.id, {
                    backgroundOpacity: Number(e.target.value),
                    presetId: 'custom',
                  })
                }
              />
            </div>
          </div>

          <div>
            <label className="field-label">
              <AlignCenter size={12} /> Posición Vertical
            </label>
            <div className="toggle-row">
              {(['top', 'center', 'bottom'] as TextPosition[]).map((pos) => (
                <button
                  key={pos}
                  className={`btn btn-sm ${st.position === pos ? 'btn-primary' : ''}`}
                  onClick={() => onUpdateSubtitleStyle(selectedSubtitle.id, { position: pos })}
                >
                  {pos === 'top' ? 'Arriba' : pos === 'center' ? 'Centro' : 'Abajo'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">Margen Vertical: {st.marginV}%</label>
            <input
              type="range"
              min={4}
              max={42}
              step={1}
              value={st.marginV}
              onChange={(e) =>
                onUpdateSubtitleStyle(selectedSubtitle.id, { marginV: Number(e.target.value) })
              }
            />
          </div>

          <button
            className="btn btn-accent full-width"
            onClick={() => onApplyStyleToAll(st)}
          >
            <Wand2 size={14} /> Aplicar estilo a TODOS los subtítulos
          </button>
        </div>
      </aside>
    );
  }

  if (selectedVideo || selectedAudio) {
    const isVideo = Boolean(selectedVideo);
    const clip = (selectedVideo || selectedAudio)!;
    const update = (patch: Partial<VideoClip> | Partial<AudioClip>) => {
      if (selectedVideo) onUpdateVideoClip(selectedVideo.id, patch);
      else if (selectedAudio) onUpdateAudioClip(selectedAudio.id, patch);
    };

    return (
      <aside className="panel inspector-panel">
        <div className="panel-header">
          <h2>{isVideo ? 'Propiedades de Video' : 'Propiedades de Audio'}</h2>
        </div>
        <div className="inspector-body">
          <div className="clip-title-box">{clip.name}</div>
          <div className="row-2">
            <div>
              <label className="field-label">Inicio (s)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={Number(clip.startTime.toFixed(2))}
                onChange={(e) => update({ startTime: Math.max(0, Number(e.target.value) || 0) })}
              />
            </div>
            <div>
              <label className="field-label">Duración (s)</label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                max={clip.maxDuration - clip.sourceStart}
                value={Number(clip.duration.toFixed(2))}
                onChange={(e) =>
                  update({
                    duration: Math.max(
                      0.2,
                      Math.min(clip.maxDuration - clip.sourceStart, Number(e.target.value) || 0.2)
                    ),
                  })
                }
              />
            </div>
          </div>

          <div>
            <label className="field-label">Volumen: {Math.round(clip.volume * 100)}%</label>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={clip.volume}
              onChange={(e) => update({ volume: Number(e.target.value) })}
            />
          </div>

          <button
            className={`btn full-width ${clip.muted ? 'btn-danger' : ''}`}
            onClick={() => update({ muted: !clip.muted })}
          >
            {clip.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            {clip.muted ? 'Silenciado (Activar audio)' : 'Silenciar clip'}
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="panel inspector-panel">
      <div className="panel-header">
        <h2>Inspector</h2>
      </div>
      <div className="empty-hint">
        Selecciona un <strong>texto/subtítulo</strong> o un <strong>clip</strong> en la línea de tiempo para editar sus propiedades y estilo en vivo.
      </div>
    </aside>
  );
};
