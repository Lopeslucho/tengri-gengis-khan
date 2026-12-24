import { AlertTriangle, Handshake, Shield, Skull, Swords, X } from 'lucide-react';
import { FACTIONS, FACTION_LIST } from '../data/factions';
import type { CampaignState, FactionId } from '../types/game';
import { TamgaIcon } from './TamgaIcon';

interface DiplomacyModalProps {
  state: CampaignState;
  onAction: (factionId: FactionId, action: 'declare_war' | 'offer_peace' | 'demand_tribute' | 'ultimatum_vassal') => void;
  onClose: () => void;
}

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  war: { label: 'En Guerra', cls: 'tag-crimson' },
  neutral: { label: 'Neutral', cls: 'tag' },
  truce: { label: 'Tregua', cls: 'tag-sky' },
  ally: { label: 'Aliado', cls: 'tag-sage' },
  vassal: { label: 'Vasallo', cls: 'tag-gold' },
  defeated: { label: 'Derrotado', cls: 'tag' },
};

export function DiplomacyModal({ state, onAction, onClose }: DiplomacyModalProps) {
  const rivals = FACTION_LIST.filter((f) => f.id !== 'borjigin');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Diplomacia Imperial">
      <div className="modal-frame modal-wide">
        <div className="modal-header">
          <div>
            <h2>Diplomacia y Emisarios Paiza</h2>
            <div className="drawer-subtitle">
              Terror Estratégico: <strong>{state.terror}/100</strong> · Autoridad Suu: <strong>{state.resources.suu}</strong>
            </div>
          </div>
          <button id="btn-close-diplomacy" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} /> Cerrar
          </button>
        </div>
        <div className="modal-body">
          {state.coalitionActive && (
            <div
              className="action-row"
              style={{ borderColor: '#e06d66', background: 'rgba(158, 42, 43, 0.22)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <AlertTriangle size={18} color="#ff9b96" />
                <div>
                  <strong style={{ color: '#ffb8b3' }}>¡Gran Coalición Defensiva Activa!</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-ivory)' }}>
                    Facciones unidas contra tu expansión: {state.coalitionMembers.map((f) => FACTIONS[f].shortName).join(', ')}.
                  </div>
                </div>
              </div>
            </div>
          )}

          {rivals.map((f) => {
            const dip = state.diplomacy[f.id];
            const st = STATUS_LABEL[dip.status] ?? STATUS_LABEL.neutral;
            const regionsCount = Object.values(state.regions).filter((r) => r.owner === f.id).length;
            return (
              <div key={f.id} className="diplo-row" style={{ opacity: dip.status === 'defeated' ? 0.55 : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 220 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 6,
                      background: f.primaryColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: `1px solid ${f.secondaryColor}`,
                    }}
                  >
                    <TamgaIcon tamga={f.tamga} color={f.secondaryColor} size={22} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ color: 'var(--gold-pale)' }}>{f.name}</strong>
                      <span className={`tag ${st.cls}`}>{st.label}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      {f.leaderName} · {regionsCount} región(es) · Opinión: {dip.opinion}
                    </div>
                  </div>
                </div>

                {dip.status !== 'defeated' && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {dip.status !== 'war' && (
                      <button
                        id={`btn-dip-war-${f.id}`}
                        className="btn btn-xs btn-crimson"
                        onClick={() => onAction(f.id, 'declare_war')}
                      >
                        <Swords size={12} /> Guerra
                      </button>
                    )}
                    {dip.status === 'war' && (
                      <button
                        id={`btn-dip-peace-${f.id}`}
                        className="btn btn-xs btn-sky"
                        onClick={() => onAction(f.id, 'offer_peace')}
                      >
                        <Handshake size={12} /> Tregua (80 plata)
                      </button>
                    )}
                    <button
                      id={`btn-dip-tribute-${f.id}`}
                      className="btn btn-xs"
                      onClick={() => onAction(f.id, 'demand_tribute')}
                    >
                      <Shield size={12} /> Exigir Tributo
                    </button>
                    <button
                      id={`btn-dip-vassal-${f.id}`}
                      className="btn btn-xs btn-primary"
                      onClick={() => onAction(f.id, 'ultimatum_vassal')}
                    >
                      <Skull size={12} /> Ultimátum Vasallo
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
