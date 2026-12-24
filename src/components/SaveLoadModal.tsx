import { useRef, useState } from 'react';
import { Download, FolderOpen, Save, Trash2, Upload, X } from 'lucide-react';
import {
  deleteSaveSlot,
  downloadSaveJson,
  listSaveSlots,
  parseImportedSaveJson,
  saveCampaignToSlot,
} from '../engine/saveSystem';
import type { CampaignState } from '../types/game';

interface SaveLoadModalProps {
  currentState: CampaignState | null;
  onLoad: (slotId: string) => void;
  onImportState: (state: CampaignState) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function SaveLoadModal({ currentState, onLoad, onImportState, onToast, onClose }: SaveLoadModalProps) {
  const [, setTick] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const slots = listSaveSlots();

  const handleSave = (slotId: string) => {
    if (!currentState) return;
    const meta = saveCampaignToSlot(slotId, currentState);
    if (meta) {
      onToast(`Guardado en ${slotId === 'autosave' ? 'Autoguardado' : slotId.toUpperCase()}.`);
      setTick((t) => t + 1);
    }
  };

  const handleDelete = (slotId: string) => {
    deleteSaveSlot(slotId);
    setTick((t) => t + 1);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedSaveJson(text);
    if (!parsed) {
      onToast('El archivo JSON no contiene una crónica válida.');
      return;
    }
    onImportState(parsed);
    onToast('Crónica importada correctamente.');
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Guardar y Cargar Crónicas">
      <div className="modal-frame modal-narrow">
        <div className="modal-header">
          <div>
            <h2>Guardar y Cargar Crónicas</h2>
            <div className="drawer-subtitle">5 ranuras manuales + autoguardado local + exportación JSON</div>
          </div>
          <button id="btn-close-saves" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} /> Cerrar
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {currentState && (
              <button id="btn-export-save-json" className="btn btn-sm" onClick={() => downloadSaveJson(currentState)}>
                <Download size={14} /> Exportar .JSON
              </button>
            )}
            <button id="btn-import-save-json" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Importar .JSON
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleFile} />
          </div>

          {slots.map(({ slotId, meta }) => (
            <div key={slotId} className="save-slot-row">
              <div>
                <strong style={{ color: 'var(--gold-pale)', fontSize: 13 }}>
                  {slotId === 'autosave' ? 'Autoguardado' : `Ranura ${slotId.split('-')[1]}`}
                </strong>
                {meta ? (
                  <div className="drawer-subtitle">
                    {meta.label} · {meta.regionsOwned} regiones · {new Date(meta.savedAt).toLocaleString('es-AR')}
                  </div>
                ) : (
                  <div className="drawer-subtitle">Vacía</div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {currentState && slotId !== 'autosave' && (
                  <button id={`btn-save-${slotId}`} className="btn btn-xs btn-primary" onClick={() => handleSave(slotId)}>
                    <Save size={12} /> Guardar
                  </button>
                )}
                {meta && (
                  <>
                    <button id={`btn-load-${slotId}`} className="btn btn-xs btn-sky" onClick={() => onLoad(slotId)}>
                      <FolderOpen size={12} /> Cargar
                    </button>
                    <button id={`btn-del-${slotId}`} className="btn btn-xs btn-ghost" onClick={() => handleDelete(slotId)} title="Eliminar">
                      <Trash2 size={12} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
