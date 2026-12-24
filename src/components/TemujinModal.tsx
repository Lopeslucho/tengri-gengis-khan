import { artUrl } from '../data/art';
import { Lock, Sparkles, X } from 'lucide-react';
import { getKhanAge, getKhanLifeStage, KHAN_BRANCHES, KHAN_VIRTUES } from '../data/temujinRpg';
import type { CampaignState } from '../types/game';

interface TemujinModalProps {
  state: CampaignState;
  onUnlockVirtue: (virtueId: string) => void;
  onClose: () => void;
}

export function TemujinModal({ state, onUnlockVirtue, onClose }: TemujinModalProps) {
  const age = getKhanAge(state.year);
  const stage = getKhanLifeStage(state.year);
  const xpNeeded = state.khan.level * 100;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Temüjin y Árbol de Virtudes Bilig">
      <div className="modal-frame modal-wide">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src={artUrl('portrait_temujin.jpg')}
              alt="Temüjin, Gengis Khan"
              className="char-portrait"
              style={{ width: 64, height: 64 }}
            />
            <div>
              <h2>Temüjin · {stage.title}</h2>
              <div className="drawer-subtitle">
                Edad: {age} años ({state.year}) · Nivel Bilig {state.khan.level} ({state.khan.xp}/{xpNeeded} XP) ·{' '}
                <strong style={{ color: 'var(--gold-bright)' }}>{state.khan.skillPoints} punto(s) disponibles</strong>
              </div>
            </div>
          </div>
          <button id="btn-close-temujin" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} /> Cerrar
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 6,
              border: '1px solid var(--border-bronze)',
              background: 'rgba(42,33,24,0.68)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 12, color: 'var(--gold-bright)', fontWeight: 700, letterSpacing: '0.07em' }}>
              ETAPA DE VIDA: {stage.subtitle.toUpperCase()}
            </div>
            <p className="region-lore">{stage.narrative}</p>
            <div style={{ fontSize: 12, color: '#9bc97b' }}>Bonificación actual: {stage.bonusSummary}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {state.khan.marks.map((mark) => (
                <span key={mark} className="tag tag-gold">
                  <Sparkles size={11} /> {mark}
                </span>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
            }}
          >
            {KHAN_BRANCHES.map((branch) => {
              const nodes = KHAN_VIRTUES.filter((v) => v.branch === branch.id);
              return (
                <div
                  key={branch.id}
                  style={{
                    border: '1px solid var(--border-hair)',
                    borderRadius: 6,
                    padding: 12,
                    background: 'rgba(20,15,11,0.72)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: 12.5 }}>{branch.title}</h4>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{branch.subtitle}</div>
                  </div>
                  {nodes.map((node) => {
                    const unlocked = state.khan.unlockedVirtues.includes(node.id);
                    const reqOk = !node.requiresId || state.khan.unlockedVirtues.includes(node.requiresId);
                    const canBuy = !unlocked && reqOk && state.khan.skillPoints >= node.costPoints;
                    return (
                      <div
                        key={node.id}
                        className={`yassa-card ${unlocked ? 'enacted' : ''}`}
                        style={{ padding: 10 }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 12, color: unlocked ? 'var(--gold-pale)' : 'var(--ink-ivory)' }}>
                              {node.tier}. {node.title}
                            </strong>
                            {!reqOk && !unlocked && <Lock size={12} color="var(--ink-muted)" />}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--gold-bright)' }}>{node.mongolTerm}</div>
                          <p style={{ fontSize: 11, color: 'var(--ink-bone)', marginTop: 3 }}>{node.description}</p>
                          <div style={{ fontSize: 11, color: '#9bc97b', marginTop: 4 }}>{node.effectSummary}</div>
                        </div>
                        {unlocked ? (
                          <span className="tag tag-gold">Adquirida</span>
                        ) : (
                          <button
                            id={`btn-virtue-${node.id}`}
                            className="btn btn-xs btn-primary"
                            disabled={!canBuy}
                            onClick={() => onUnlockVirtue(node.id)}
                          >
                            Aprender ({node.costPoints} pt)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
