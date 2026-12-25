import { Download, Scroll, X } from 'lucide-react';
import { SEASON_LABELS } from '../engine/campaignEngine';
import { exportChronicleMarkdown } from '../engine/saveSystem';
import type { CampaignState } from '../types/game';

interface SecretHistoryModalProps {
  state: CampaignState;
  onClose: () => void;
}

export function SecretHistoryModal({ state, onClose }: SecretHistoryModalProps) {
  const entries = [...state.chronicle].reverse();

  const handleExport = () => {
    const md = exportChronicleMarkdown(state);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `historia_secreta_temujin_${state.year}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Tu Propia Historia Secreta">
      <div className="modal-frame modal-wide">
        <div className="modal-header">
          <div>
            <h2><Scroll size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />Tu Propia Historia Secreta</h2>
            <div className="drawer-subtitle">
              Anales vivos de Temüjin · {entries.length} registros · Marcas: {state.khan.marks.length}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button id="btn-export-chronicle" className="btn btn-sm btn-primary" onClick={handleExport}>
              <Download size={14} /> Exportar (.md)
            </button>
            <button id="btn-close-chronicle" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} /> Cerrar
            </button>
          </div>
        </div>
        <div className="modal-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {state.khan.marks.map((m) => (
              <span key={m} className="tag tag-gold">{m}</span>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {entries.map((entry, idx) => (
              <div
                key={`${entry.turn}-${idx}`}
                className="action-row"
                style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 3, padding: '10px 12px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', justifyContent: 'space-between' }}>
                  <strong style={{ color: 'var(--gold-pale)', fontSize: 13 }}>
                    {entry.title ?? entry.type.toUpperCase()}
                  </strong>
                  <span className="tag">
                    {entry.year} · {SEASON_LABELS[entry.season]}
                  </span>
                </div>
                <p style={{ fontFamily: 'var(--font-narrative)', fontSize: 15, color: 'var(--ink-ivory)' }}>
                  {entry.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
