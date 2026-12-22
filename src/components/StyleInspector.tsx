import React from 'react';
import { AlignCenter, Bold, Italic, Trash2, Type, Volume2, VolumeX, Wand2 } from 'lucide-react';
import {
  calcDurationForSpeed,
  EFFECT_CATALOG,
  type EffectKey,
  getEffectRemovePatch,
  isEffectAdded,
} from '../config/effectsCatalog';
import type {
  AreaBlurShape,
  AudioClip,
  SubtitleItem,
  TextPosition,
  TextStyle,
  TransitionType,
  VideoClip,
  VideoEffects,
  ZoomEffectMode,
} from '../types/editor';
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
    const updateEffects = (effPatch: Partial<VideoEffects>) => {
      if (!selectedVideo) return;
      onUpdateVideoClip(selectedVideo.id, {
        effects: { ...(selectedVideo.effects || {}), ...effPatch },
      });
    };
    const eff = selectedVideo?.effects || {};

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

    const updateEffects = (effPatch: Partial<VideoEffects>) => {
      if (!selectedVideo) return;
      onUpdateVideoClip(selectedVideo.id, {
        effects: { ...(selectedVideo.effects || {}), ...effPatch },
      });
    };
    const eff = selectedVideo?.effects || {};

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

          {selectedVideo && (() => {
            const addedKeys = EFFECT_CATALOG.filter((item) => isEffectAdded(eff, item.key)).map(
              (item) => item.key
            );
            const removeEffect = (key: EffectKey) => {
              if (key === 'speed') {
                onUpdateVideoClip(selectedVideo.id, {
                  duration: calcDurationForSpeed(selectedVideo, 1),
                  effects: { ...(selectedVideo.effects || {}), speed: undefined },
                });
                return;
              }
              updateEffects(getEffectRemovePatch(key));
            };

            const renderEffectCard = (key: EffectKey, title: string, body: React.ReactNode) => (
              <div
                key={key}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '8px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{title}</span>
                  <button
                    className="btn btn-xs"
                    style={{
                      padding: '2px 5px',
                      color: '#ef4444',
                      borderColor: 'rgba(239, 68, 68, 0.35)',
                      background: 'rgba(239, 68, 68, 0.1)',
                    }}
                    onClick={() => removeEffect(key)}
                    title={`Quitar ${title}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                {body}
              </div>
            );

            return (
              <div
                style={{
                  borderTop: '1px solid var(--border)',
                  paddingTop: 10,
                  marginTop: 4,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: 12 }}>Efectos añadidos ({addedKeys.length})</strong>
                  {addedKeys.length > 0 && (
                    <button
                      className="btn btn-xs"
                      onClick={() =>
                        onUpdateVideoClip(selectedVideo.id, {
                          duration:
                            selectedVideo.effects?.speed !== undefined
                              ? calcDurationForSpeed(selectedVideo, 1)
                              : selectedVideo.duration,
                          effects: undefined,
                        })
                      }
                    >
                      Quitar todos
                    </button>
                  )}
                </div>

                {addedKeys.length === 0 && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Sin efectos activos. Añádelos con <strong>+</strong> desde la pestaña{' '}
                    <strong>Efectos</strong>.
                  </div>
                )}

                {isEffectAdded(eff, 'rotation') &&
                  renderEffectCard(
                    'rotation',
                    `Rotación (${eff.rotation ?? 0}°)`,
                    <>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          className="btn btn-xs"
                          onClick={() => {
                            const cur = eff.rotation ?? 0;
                            const next = cur <= -180 ? 180 : Math.max(-180, cur - 90);
                            updateEffects({ rotation: next });
                          }}
                        >
                          -90°
                        </button>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={1}
                          value={eff.rotation ?? 0}
                          onChange={(e) => updateEffects({ rotation: Number(e.target.value) })}
                          style={{ flex: 1 }}
                        />
                        <button
                          className="btn btn-xs"
                          onClick={() => {
                            const cur = eff.rotation ?? 0;
                            const next = cur >= 180 ? -180 : Math.min(180, cur + 90);
                            updateEffects({ rotation: next });
                          }}
                        >
                          +90°
                        </button>
                      </div>
                    </>
                  )}

                {isEffectAdded(eff, 'flip') &&
                  renderEffectCard(
                    'flip',
                    'Espejo (Voltear)',
                    <div className="toggle-row">
                      <button
                        className={`btn btn-xs ${eff.flipH ? 'btn-primary' : ''}`}
                        onClick={() => updateEffects({ flipH: !eff.flipH })}
                      >
                        Espejo H
                      </button>
                      <button
                        className={`btn btn-xs ${eff.flipV ? 'btn-primary' : ''}`}
                        onClick={() => updateEffects({ flipV: !eff.flipV })}
                      >
                        Espejo V
                      </button>
                    </div>
                  )}

                {isEffectAdded(eff, 'zoom') &&
                  renderEffectCard(
                    'zoom',
                    'Zoom animado',
                    <>
                      <select
                        value={eff.zoomMode ?? 'in'}
                        onChange={(e) =>
                          updateEffects({ zoomMode: e.target.value as ZoomEffectMode })
                        }
                      >
                        <option value="in">Acercar (Zoom In)</option>
                        <option value="out">Alejar (Zoom Out)</option>
                      </select>
                      <label className="field-label">
                        Intensidad: {eff.zoomIntensity ?? 30}%
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        step={5}
                        value={eff.zoomIntensity ?? 30}
                        onChange={(e) => updateEffects({ zoomIntensity: Number(e.target.value) })}
                      />
                    </>
                  )}

                {isEffectAdded(eff, 'grid') &&
                  renderEffectCard(
                    'grid',
                    'Cuadrícula / Mosaico',
                    <select
                      value={eff.gridCount ?? 4}
                      onChange={(e) =>
                        updateEffects({
                          gridCount: Number(e.target.value) as 4 | 8 | 9 | 16,
                        })
                      }
                    >
                      <option value={4}>4 copias (2×2)</option>
                      <option value={8}>8 copias (4×2)</option>
                      <option value={9}>9 copias (3×3)</option>
                      <option value={16}>16 copias (4×4)</option>
                    </select>
                  )}

                {isEffectAdded(eff, 'magnifier') &&
                  renderEffectCard(
                    'magnifier',
                    'Lupa / Mira',
                    <>
                      <label className="field-label">
                        Zoom: {(eff.magnifierZoom ?? 2.0).toFixed(1)}×
                      </label>
                      <input
                        type="range"
                        min={1.2}
                        max={4.0}
                        step={0.1}
                        value={eff.magnifierZoom ?? 2.0}
                        onChange={(e) =>
                          updateEffects({ magnifierZoom: Number(e.target.value) })
                        }
                      />
                      <label className="field-label">
                        Tamaño (1:1): {eff.magnifierSize ?? 30}%
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        step={1}
                        value={eff.magnifierSize ?? 30}
                        onChange={(e) =>
                          updateEffects({ magnifierSize: Number(e.target.value) })
                        }
                      />
                      <div className="row-2">
                        <div>
                          <label className="field-label">
                            Pos X: {Math.round(eff.magnifierX ?? 50)}%
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={eff.magnifierX ?? 50}
                            onChange={(e) =>
                              updateEffects({ magnifierX: Number(e.target.value) })
                            }
                          />
                        </div>
                        <div>
                          <label className="field-label">
                            Pos Y: {Math.round(eff.magnifierY ?? 50)}%
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={eff.magnifierY ?? 50}
                            onChange={(e) =>
                              updateEffects({ magnifierY: Number(e.target.value) })
                            }
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                          <input
                            type="checkbox"
                            checked={eff.magnifierCrosshair ?? true}
                            onChange={(e) =>
                              updateEffects({ magnifierCrosshair: e.target.checked })
                            }
                          />
                          Mostrar retícula (Mira)
                        </label>
                        <input
                          type="color"
                          value={eff.magnifierColor || '#ef4444'}
                          onChange={(e) => updateEffects({ magnifierColor: e.target.value })}
                          title="Color de la mira / borde"
                        />
                      </div>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        También puedes arrastrar la lupa/mira directamente en el previsualizador.
                      </span>
                    </>
                  )}

                {isEffectAdded(eff, 'grayscale') &&
                  renderEffectCard(
                    'grayscale',
                    'Blanco y Negro',
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Filtro de escala de grises activo.
                    </span>
                  )}

                {isEffectAdded(eff, 'sepia') &&
                  renderEffectCard(
                    'sepia',
                    `Sepia Vintage (${eff.sepia ?? 80}%)`,
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={eff.sepia ?? 80}
                      onChange={(e) => updateEffects({ sepia: Number(e.target.value) })}
                    />
                  )}

                {isEffectAdded(eff, 'colorAdjust') &&
                  renderEffectCard(
                    'colorAdjust',
                    'Brillo / Contraste / Saturación',
                    <>
                      <label className="field-label">Brillo: {eff.brightness ?? 0}%</label>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={5}
                        value={eff.brightness ?? 0}
                        onChange={(e) => updateEffects({ brightness: Number(e.target.value) })}
                      />
                      <label className="field-label">Contraste: {eff.contrast ?? 0}%</label>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={5}
                        value={eff.contrast ?? 0}
                        onChange={(e) => updateEffects({ contrast: Number(e.target.value) })}
                      />
                      <label className="field-label">Saturación: {eff.saturation ?? 0}%</label>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={5}
                        value={eff.saturation ?? 0}
                        onChange={(e) => updateEffects({ saturation: Number(e.target.value) })}
                      />
                    </>
                  )}

                {isEffectAdded(eff, 'blur') &&
                  renderEffectCard(
                    'blur',
                    `Desenfoque (${eff.blur ?? 6} px)`,
                    <input
                      type="range"
                      min={1}
                      max={20}
                      step={1}
                      value={eff.blur ?? 6}
                      onChange={(e) => updateEffects({ blur: Number(e.target.value) })}
                    />
                  )}

                {isEffectAdded(eff, 'areaBlur') &&
                  renderEffectCard(
                    'areaBlur',
                    'Desenfoque por área',
                    (() => {
                      const shape: AreaBlurShape = eff.areaBlurShape ?? 'rect';
                      const isSymmetric =
                        shape === 'square' ||
                        shape === 'circle' ||
                        shape === 'triangle' ||
                        shape === 'diamond';
                      return (
                        <>
                          <label className="field-label">Figura</label>
                          <select
                            value={shape}
                            onChange={(e) =>
                              updateEffects({ areaBlurShape: e.target.value as AreaBlurShape })
                            }
                          >
                            <option value="rect">Rectángulo (libre)</option>
                            <option value="oval">Óvalo / Elipse (libre)</option>
                            <option value="square">Cuadrado (1:1)</option>
                            <option value="circle">Círculo (1:1)</option>
                            <option value="triangle">Triángulo (1:1)</option>
                            <option value="diamond">Rombo (1:1)</option>
                          </select>

                          <label className="field-label">
                            Intensidad: {eff.areaBlurStrength ?? 14} px
                          </label>
                          <input
                            type="range"
                            min={2}
                            max={40}
                            step={1}
                            value={eff.areaBlurStrength ?? 14}
                            onChange={(e) =>
                              updateEffects({ areaBlurStrength: Number(e.target.value) })
                            }
                          />

                          {isSymmetric ? (
                            <div>
                              <label className="field-label">
                                Tamaño (1:1): {eff.areaBlurW ?? 30}%
                              </label>
                              <input
                                type="range"
                                min={5}
                                max={100}
                                step={1}
                                value={eff.areaBlurW ?? 30}
                                onChange={(e) =>
                                  updateEffects({ areaBlurW: Number(e.target.value) })
                                }
                              />
                            </div>
                          ) : (
                            <div className="row-2">
                              <div>
                                <label className="field-label">Ancho: {eff.areaBlurW ?? 30}%</label>
                                <input
                                  type="range"
                                  min={5}
                                  max={100}
                                  step={1}
                                  value={eff.areaBlurW ?? 30}
                                  onChange={(e) =>
                                    updateEffects({ areaBlurW: Number(e.target.value) })
                                  }
                                />
                              </div>
                              <div>
                                <label className="field-label">Alto: {eff.areaBlurH ?? 25}%</label>
                                <input
                                  type="range"
                                  min={5}
                                  max={100}
                                  step={1}
                                  value={eff.areaBlurH ?? 25}
                                  onChange={(e) =>
                                    updateEffects({ areaBlurH: Number(e.target.value) })
                                  }
                                />
                              </div>
                            </div>
                          )}

                          <div className="row-2">
                            <div>
                              <label className="field-label">
                                Pos X: {Math.round(eff.areaBlurX ?? 50)}%
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={eff.areaBlurX ?? 50}
                                onChange={(e) =>
                                  updateEffects({ areaBlurX: Number(e.target.value) })
                                }
                              />
                            </div>
                            <div>
                              <label className="field-label">
                                Pos Y: {Math.round(eff.areaBlurY ?? 50)}%
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={eff.areaBlurY ?? 50}
                                onChange={(e) =>
                                  updateEffects({ areaBlurY: Number(e.target.value) })
                                }
                              />
                            </div>
                          </div>
                          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            También puedes arrastrar el área directamente en el previsualizador.
                          </span>
                        </>
                      );
                    })()
                  )}

                {isEffectAdded(eff, 'chroma') &&
                  renderEffectCard(
                    'chroma',
                    'Croma (Quitar fondo)',
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="color"
                          value={eff.chromaColor || '#00ff00'}
                          onChange={(e) => updateEffects({ chromaColor: e.target.value })}
                        />
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          Tolerancia: {Math.round((eff.chromaSimilarity ?? 0.18) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.02}
                        max={0.45}
                        step={0.01}
                        value={eff.chromaSimilarity ?? 0.18}
                        onChange={(e) =>
                          updateEffects({ chromaSimilarity: Number(e.target.value) })
                        }
                      />
                    </>
                  )}

                {isEffectAdded(eff, 'fade') &&
                  renderEffectCard(
                    'fade',
                    'Fade In / Fade Out',
                    <div className="row-2">
                      <div>
                        <label className="field-label">
                          Entrada: {(eff.fadeInSec ?? 0.6).toFixed(1)}s
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={0.1}
                          value={eff.fadeInSec ?? 0.6}
                          onChange={(e) => updateEffects({ fadeInSec: Number(e.target.value) })}
                        />
                      </div>
                      <div>
                        <label className="field-label">
                          Salida: {(eff.fadeOutSec ?? 0.6).toFixed(1)}s
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={0.1}
                          value={eff.fadeOutSec ?? 0.6}
                          onChange={(e) => updateEffects({ fadeOutSec: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                  )}

                {isEffectAdded(eff, 'transition') &&
                  renderEffectCard(
                    'transition',
                    'Transición de entrada',
                    <>
                      <select
                        value={eff.transitionIn ?? 'fade'}
                        onChange={(e) =>
                          updateEffects({ transitionIn: e.target.value as TransitionType })
                        }
                      >
                        <option value="fade">Disolvencia</option>
                        <option value="slideleft">Slide Izquierda</option>
                        <option value="slideright">Slide Derecha</option>
                        <option value="slideup">Slide Arriba</option>
                        <option value="slidedown">Slide Abajo</option>
                        <option value="wipeleft">Barrido (Wipe)</option>
                        <option value="circleopen">Apertura Circular</option>
                        <option value="spiral">Giro en Espiral</option>
                      </select>
                      <label className="field-label">
                        Duración: {(eff.transitionDuration ?? 0.8).toFixed(1)}s
                      </label>
                      <input
                        type="range"
                        min={0.3}
                        max={2}
                        step={0.1}
                        value={eff.transitionDuration ?? 0.8}
                        onChange={(e) =>
                          updateEffects({ transitionDuration: Number(e.target.value) })
                        }
                      />
                    </>
                  )}

                {isEffectAdded(eff, 'rain') &&
                  renderEffectCard(
                    'rain',
                    `Lluvia (${eff.rainIntensity ?? 65}%)`,
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={eff.rainIntensity ?? 65}
                      onChange={(e) => updateEffects({ rainIntensity: Number(e.target.value) })}
                    />
                  )}

                {isEffectAdded(eff, 'stars') &&
                  renderEffectCard(
                    'stars',
                    `Estrellas (${eff.starsIntensity ?? 70}%)`,
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={eff.starsIntensity ?? 70}
                      onChange={(e) => updateEffects({ starsIntensity: Number(e.target.value) })}
                    />
                  )}

                {isEffectAdded(eff, 'vignette') &&
                  renderEffectCard(
                    'vignette',
                    `Viñeta (${eff.vignetteIntensity ?? 55}%)`,
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={eff.vignetteIntensity ?? 55}
                      onChange={(e) => updateEffects({ vignetteIntensity: Number(e.target.value) })}
                    />
                  )}

                {isEffectAdded(eff, 'shake') &&
                  renderEffectCard(
                    'shake',
                    `Temblor / Shake (${eff.shakeIntensity ?? 35}%)`,
                    <>
                      <label className="field-label">
                        Intensidad: {eff.shakeIntensity ?? 35}%
                      </label>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        step={5}
                        value={eff.shakeIntensity ?? 35}
                        onChange={(e) => updateEffects({ shakeIntensity: Number(e.target.value) })}
                      />
                      <label className="field-label">
                        Velocidad: {eff.shakeSpeed ?? 5}
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        step={1}
                        value={eff.shakeSpeed ?? 5}
                        onChange={(e) => updateEffects({ shakeSpeed: Number(e.target.value) })}
                      />
                    </>
                  )}

                {isEffectAdded(eff, 'glitch') &&
                  renderEffectCard(
                    'glitch',
                    `Glitch / RGB Split (${eff.glitchIntensity ?? 45}%)`,
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={eff.glitchIntensity ?? 45}
                      onChange={(e) => updateEffects({ glitchIntensity: Number(e.target.value) })}
                    />
                  )}

                {isEffectAdded(eff, 'frame') &&
                  renderEffectCard(
                    'frame',
                    `Marco / Bordes (${eff.frameRadius ?? 12}%)`,
                    <>
                      <label className="field-label">
                        Redondeo esquinas: {eff.frameRadius ?? 12}%
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={50}
                        step={1}
                        value={eff.frameRadius ?? 12}
                        onChange={(e) => updateEffects({ frameRadius: Number(e.target.value) })}
                      />
                      <label className="field-label">
                        Grosor borde: {eff.frameBorderWidth ?? 4}px
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        step={1}
                        value={eff.frameBorderWidth ?? 4}
                        onChange={(e) => updateEffects({ frameBorderWidth: Number(e.target.value) })}
                      />
                      {(eff.frameBorderWidth ?? 4) > 0 && (
                        <>
                          <label className="field-label">Color del borde</label>
                          <input
                            type="color"
                            value={eff.frameBorderColor ?? '#ffffff'}
                            onChange={(e) => updateEffects({ frameBorderColor: e.target.value })}
                          />
                        </>
                      )}
                    </>
                  )}

                {isEffectAdded(eff, 'speed') &&
                  renderEffectCard(
                    'speed',
                    `Velocidad (${(eff.speed ?? 2).toFixed(1)}x)`,
                    <>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          type="number"
                          min={0.1}
                          max={400}
                          step={0.1}
                          value={eff.speed ?? 2}
                          style={{ width: 80 }}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isNaN(val)) return;
                            const clamped = Math.max(0.1, Math.min(400, val));
                            onUpdateVideoClip(selectedVideo.id, {
                              duration: calcDurationForSpeed(selectedVideo, clamped),
                              effects: { ...(selectedVideo.effects || {}), speed: clamped },
                            });
                          }}
                        />
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          0.1x – 400x
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {[0.25, 0.5, 1, 2, 4, 16, 50, 200, 400].map((sp) => (
                          <button
                            key={sp}
                            className={`btn btn-xs ${(eff.speed ?? 2) === sp ? 'btn-primary' : ''}`}
                            onClick={() =>
                              onUpdateVideoClip(selectedVideo.id, {
                                duration: calcDurationForSpeed(selectedVideo, sp),
                                effects: { ...(selectedVideo.effects || {}), speed: sp },
                              })
                            }
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                      {(eff.speed ?? 2) > 16 && (
                        <div style={{ fontSize: 11, color: '#f59e0b' }}>
                          Audio silenciado automáticamente arriba de 16x.
                        </div>
                      )}
                    </>
                  )}
              </div>
            );
          })()}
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
