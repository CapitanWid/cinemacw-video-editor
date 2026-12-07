import React, { useState } from 'react';
import { Download, Film, Music, Plus, Sparkles } from 'lucide-react';
import type { MediaItem, Track, WhisperOptions } from '../types/editor';

interface MediaLibraryProps {
  mediaItems: MediaItem[];
  tracks: Track[];
  whisperModel: WhisperOptions['model'];
  whisperLang: WhisperOptions['language'];
  onChangeWhisperModel: (m: WhisperOptions['model']) => void;
  onChangeWhisperLang: (l: WhisperOptions['language']) => void;
  onImport: () => void;
  onImportPaths: (paths: string[]) => void;
  onAddToTrack: (item: MediaItem, trackId: string, startTime?: number) => void;
  onTranscribeWhisper: (
    item: MediaItem,
    model: WhisperOptions['model'],
    language: WhisperOptions['language']
  ) => void;
  whisperBusy: boolean;
  whisperStatus: string;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MediaLibrary: React.FC<MediaLibraryProps> = ({
  mediaItems,
  tracks,
  whisperModel,
  whisperLang,
  onChangeWhisperModel,
  onChangeWhisperLang,
  onImport,
  onImportPaths,
  onAddToTrack,
  onTranscribeWhisper,
  whisperBusy,
  whisperStatus,
}) => {
  const [dragOverFile, setDragOverFile] = useState(false);

  const handleDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const paths: string[] = [];
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const f = e.dataTransfer.files[i];
        const p = window.electronAPI.getPathForFile(f);
        if (p) paths.push(p);
      }
      if (paths.length > 0) {
        onImportPaths(paths);
      }
    }
  };

  const compatibleTracks = (item: MediaItem) =>
    tracks.filter((t) => (item.type === 'video' ? t.type === 'video' : t.type === 'audio'));

  return (
    <aside
      className={`panel media-panel ${dragOverFile ? 'drop-active' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDragOverFile(true);
        }
      }}
      onDragLeave={() => setDragOverFile(false)}
      onDrop={handleDropFiles}
    >
      <div className="panel-header">
        <h2>Medios</h2>
        <button className="btn btn-primary btn-sm" onClick={onImport}>
          <Download size={14} /> Importar
        </button>
      </div>

      <div className="whisper-config">
        <div className="whisper-config-title">
          <Sparkles size={13} /> Whisper Local
        </div>
        <div className="whisper-selects">
          <select
            value={whisperModel}
            onChange={(e) => onChangeWhisperModel(e.target.value as WhisperOptions['model'])}
            title="Modelo de Whisper"
          >
            <option value="tiny">Ligero (rápido)</option>
            <option value="base">Básico</option>
            <option value="small">Pequeño (recomendado)</option>
            <option value="medium">Mediano (preciso)</option>
          </select>
          <select
            value={whisperLang}
            onChange={(e) => onChangeWhisperLang(e.target.value as WhisperOptions['language'])}
            title="Idioma del audio"
          >
            <option value="es">Español</option>
            <option value="en">Inglés</option>
            <option value="auto">Automático</option>
          </select>
        </div>
        {whisperBusy && <div className="whisper-status">{whisperStatus || 'Transcribiendo...'}</div>}
      </div>

      <div className="media-list">
        {mediaItems.length === 0 ? (
          <div className="empty-hint">
            Arrastra aquí tus videos o audios desde Windows, o haz clic en <strong>Importar</strong>.
          </div>
        ) : (
          mediaItems.map((item) => {
            const targets = compatibleTracks(item);
            return (
              <div
                key={item.id}
                className="media-card"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-cinemacw-media', item.id);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                title="Arrastra este clip a una pista de la línea de tiempo"
              >
                <div className="media-card-top">
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt={item.name}
                      className="media-thumb"
                      draggable={false}
                    />
                  ) : (
                    <span className="media-icon-box">
                      {item.type === 'video' ? <Film size={18} /> : <Music size={18} />}
                    </span>
                  )}
                  <div className="media-info">
                    <div className="media-name" title={item.name}>
                      {item.name}
                    </div>
                    <div className="media-meta">
                      {formatDuration(item.duration)}
                      {item.width && item.height ? ` · ${item.width}x${item.height}` : ''}
                    </div>
                  </div>
                </div>
                <div className="media-actions">
                  {targets.map((t) => (
                    <button
                      key={t.id}
                      className="btn btn-xs"
                      onClick={() => onAddToTrack(item, t.id)}
                      title={`Añadir a ${t.name}`}
                    >
                      <Plus size={11} /> {t.name}
                    </button>
                  ))}
                  {(item.type === 'audio' || item.hasAudio) && (
                    <button
                      className="btn btn-xs btn-accent"
                      disabled={whisperBusy}
                      onClick={() => onTranscribeWhisper(item, whisperModel, whisperLang)}
                      title="Generar subtítulos automáticos con Whisper local"
                    >
                      <Sparkles size={11} /> Subtítulos
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
