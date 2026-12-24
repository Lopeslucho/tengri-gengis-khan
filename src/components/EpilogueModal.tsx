import { artUrl } from '../data/art';
import { Crown, RotateCcw, Sparkles } from 'lucide-react';
import { generateEpilogueReport } from '../engine/campaignEngine';
import type { CampaignState } from '../types/game';

interface EpilogueModalProps {
  state: CampaignState;
  onOneMoreTurn: () => void;
  onReturnMenu: () => void;
}

export function EpilogueModal({ state, onOneMoreTurn, onReturnMenu }: EpilogueModalProps) {
  const report = generateEpilogueReport(state);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Epílogo Dinástico de 1227">
      <div className="modal-frame modal-wide">
        <div className="modal-hero-banner" style={{ height: 185 }}>
          <img src={artUrl('hero_temujin_banner.jpg')} alt="Legado eterno de Gengis Khan" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div className="modal-hero-scrim" />
          <div className="modal-hero-caption">
            <div>
              <div className="chronicle-source">Epílogo Dinástico · Año {state.year} · Edad del Khan: {report.khanAge} años</div>
              <h2 style={{ fontSize: 24 }}>{report.overallTitle}</h2>
            </div>
          </div>
        </div>
        <div className="modal-body">
          <p className="chronicle-text">{report.overallSummary}</p>

          <div className="chars-grid">
            {report.axes.map((ax) => (
              <div key={ax.id} className="char-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 13, color: 'var(--gold-pale)' }}>{ax.label}</strong>
                  <span className="tag tag-gold tabular">{ax.score}/100</span>
                </div>
                <div className="micro-bar" style={{ height: 7 }}>
                  <div className="micro-bar-fill fill-ammo" style={{ width: `${ax.score}%` }} />
                </div>
                <div style={{ fontSize: 12, color: '#9bc97b', fontWeight: 600 }}>{ax.verdict}</div>
                <p style={{ fontSize: 11.5, color: 'var(--ink-bone)' }}>{ax.detail}</p>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {report.marks.map((m) => (
              <span key={m} className="tag tag-gold"><Sparkles size={11} /> {m}</span>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button id="btn-epilogue-menu" className="btn btn-ghost" onClick={onReturnMenu}>
            <RotateCcw size={15} /> Volver al Menú
          </button>
          <button id="btn-epilogue-continue" className="btn btn-primary" onClick={onOneMoreTurn}>
            <Crown size={15} /> Un Turno Más — Seguir Gobernando Eurasia
          </button>
        </div>
      </div>
    </div>
  );
}
