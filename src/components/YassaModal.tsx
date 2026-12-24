import { useState } from 'react';
import { CheckCircle2, ScrollText, X } from 'lucide-react';
import { YASSA_DECREES } from '../data/yassa';
import { hasVirtue } from '../engine/campaignEngine';
import type { CampaignState } from '../types/game';

interface YassaModalProps {
  state: CampaignState;
  onEnact: (decreeId: string) => void;
  onClose: () => void;
}

export function YassaModal({ state, onEnact, onClose }: YassaModalProps) {
  const [tab, setTab] = useState<'yassa' | 'innovation'>('yassa');
  const disc = hasVirtue(state, 'bb_1') ? 0.82 : 1;
  const list = YASSA_DECREES.filter((d) => d.category === tab);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Gran Yassa e Innovaciones">
      <div className="modal-frame modal-wide">
        <div className="modal-header">
          <div>
            <h2><ScrollText size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />El Gran Yassa e Ingeniería Imperial</h2>
            <div className="drawer-subtitle">
              Suu: <strong>{state.resources.suu}</strong> · Ingenieros: <strong>{state.resources.engineers}</strong> · Plata: <strong>{state.resources.silver}</strong>
              {disc < 1 && ' · Descuento Bilig (-18% Suu/Plata)'}
            </div>
          </div>
          <button id="btn-close-yassa" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} /> Cerrar
          </button>
        </div>

        <div className="modal-tabs">
          <button id="tab-yassa-laws" className={`tab-btn ${tab === 'yassa' ? 'active' : ''}`} onClick={() => setTab('yassa')}>
            Leyes del Gran Yassa (12)
          </button>
          <button id="tab-yassa-tech" className={`tab-btn ${tab === 'innovation' ? 'active' : ''}`} onClick={() => setTab('innovation')}>
            Innovaciones e Ingeniería (6)
          </button>
        </div>

        <div className="modal-body">
          <div className="yassa-grid">
            {list.map((d) => {
              const enacted = state.enactedYassa.includes(d.id);
              const costSuu = Math.round(d.costSuu * disc);
              const costSilver = Math.round(d.costSilver * disc);
              const canAfford =
                state.resources.suu >= costSuu &&
                state.resources.silver >= costSilver &&
                state.resources.engineers >= d.costEngineers;
              return (
                <div key={d.id} className={`yassa-card ${enacted ? 'enacted' : ''}`}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                      <strong style={{ fontSize: 13, color: 'var(--gold-pale)' }}>{d.title}</strong>
                      {enacted && <CheckCircle2 size={16} color="#9bc97b" />}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--gold-bright)', marginBottom: 4 }}>{d.mongolTerm}</div>
                    <p style={{ fontSize: 12, color: 'var(--ink-ivory)' }}>{d.description}</p>
                    <p style={{ fontSize: 11, fontStyle: 'italic', color: 'var(--ink-muted)', marginTop: 4 }}>{d.historicalNote}</p>
                    <div style={{ fontSize: 11.5, color: '#9bc97b', marginTop: 6 }}>{d.effectSummary}</div>
                  </div>
                  {enacted ? (
                    <span className="tag tag-gold">Promulgado</span>
                  ) : (
                    <button
                      id={`btn-enact-${d.id}`}
                      className="btn btn-sm btn-primary"
                      disabled={!canAfford}
                      onClick={() => onEnact(d.id)}
                    >
                      Promulgar ({costSuu} Suu · {costSilver} plata{d.costEngineers > 0 ? ` · ${d.costEngineers} ing.` : ''})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
