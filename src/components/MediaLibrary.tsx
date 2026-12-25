import React, { useState } from 'react';
import { Download, Film, Image as ImageIcon, Music, Plus, Trash2, Wand2 } from 'lucide-react';
import type { MediaItem, Track } from '../types/editor';

interface MediaLibraryProps {
  mediaItems: MediaItem[];
  tracks: Track[];
  onImport: () => void;
  onImportPaths: (paths: string[]) => void;
  onAddToTrack: (item: MediaItem, trackId: string, startTime?: number) => void;
  onRemoveMedia: (item: MediaItem) => void;
  onSwitchToEffects?: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MediaLibrary: React.FC<MediaLibraryProps> = ({
  mediaItems,
  tracks,
  onImport,
  onImportPaths,
  onAddToTrack,
  onRemoveMedia,
  onSwitchToEffects,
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
    tracks.filter((t) =>
      item.type === 'video' || item.type === 'image' ? t.type === 'video' : t.type === 'audio'
    );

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
      <div className="panel-tabs-header">
        <div className="panel-tabs-group">
          <button type="button" className="panel-tab active" aria-selected="true">
            Medios
          </button>
          {onSwitchToEffects && (
            <button
              type="button"
              className="panel-tab"
              onClick={onSwitchToEffects}
              title="Ir a Efectos y Transiciones"
              aria-selected="false"
            >
              <Wand2 size={13} /> Efectos
            </button>
          )}
        </div>
        <button
          className="btn btn-primary btn-sm"
          style={{ marginBottom: 5 }}
          onClick={onImport}
        >
          <Download size={14} /> Importar
        </button>
      </div>

      <div className="media-list">
        {mediaItems.length === 0 ? (
          <div className="empty-hint">
            Arrastra aquí tus videos, imágenes, GIFs o audios desde Windows, o haz clic en{' '}
            <strong>Importar</strong>.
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
                      {item.type === 'video' ? (
                        <Film size={18} />
                      ) : item.type === 'image' ? (
                        <ImageIcon size={18} />
                      ) : (
                        <Music size={18} />
                      )}
                    </span>
                  )}
                  <div className="media-info" style={{ flex: 1, minWidth: 0 }}>
                    <div className="media-name" title={item.name}>
                      {item.name}
                    </div>
                    <div className="media-meta">
                      {formatDuration(item.duration)}
                      {item.width && item.height ? ` · ${item.width}x${item.height}` : ''}
                    </div>
                  </div>
                  <button
                    className="btn btn-xs"
                    style={{
                      marginLeft: 'auto',
                      alignSelf: 'flex-start',
                      padding: '3px 5px',
                      color: '#ef4444',
                      borderColor: 'rgba(239, 68, 68, 0.35)',
                      background: 'rgba(239, 68, 68, 0.1)',
                      flexShrink: 0,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveMedia(item);
                    }}
                    title="Eliminar de Medios"
                  >
                    <Trash2 size={12} />
                  </button>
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
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
