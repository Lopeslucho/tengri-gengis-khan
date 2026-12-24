import { artUrl } from '../data/art';
import { useState } from 'react';
import { Crown, ShieldAlert, X } from 'lucide-react';
import { REGIONS } from '../data/regions';
import { THEATER_META } from '../data/temujinRpg';
import { computeUlusStats } from '../engine/campaignEngine';
import type { CampaignState, TheaterId } from '../types/game';
import { CharacterAvatar } from './CharacterAvatar';

interface KurultaiModalProps {
  state: CampaignState;
  onAssignCommander: (armyId: string, characterId: string) => void;
  onAssignUlus: (theater: TheaterId, characterId: string | null) => void;
  onDesignateHeir: (characterId: string) => void;
  onClose: () => void;
}

const THEATERS: TheaterId[] = ['mongolia', 'china_xia', 'tarim', 'khwarazm', 'west'];

export function KurultaiModal({
  state,
  onAssignCommander,
  onAssignUlus,
  onDesignateHeir,
  onClose,
}: KurultaiModalProps) {
  const [tab, setTab] = useState<'cortes' | 'ulus' | 'sucesion'>('cortes');
  const chars = Object.values(state.characters);
  const recruited = chars.filter((c) => c.recruited && c.alive);
  const pending = chars.filter((c) => !c.recruited && c.alive && c.id !== 'jamukha');
  const heirs = chars.filter((c) => c.isHeirCandidate && c.alive);
  const ulusStats = computeUlusStats(state);
  const playerArmies = state.armies.filter((a) => a.owner === 'borjigin');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="El Gran Kurultai">
      <div className="modal-frame modal-wide">
        <div className="modal-hero-banner">
          <img src={artUrl('kurultai_council.jpg')} alt="Consejo del Gran Kurultai dentro del ger real" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div className="modal-hero-scrim" />
          <div className="modal-hero-caption">
            <div>
              <h2>El Gran Kurultai y los Cuatro Ulus</h2>
              <div className="drawer-subtitle">
                Fricción dinástica: <strong style={{ color: state.dynasticFriction >= 50 ? '#e06d66' : 'var(--gold-pale)' }}>{state.dynasticFriction}/100</strong>
                {' · '}Heredero: {state.designatedHeirId ? state.characters[state.designatedHeirId]?.name : 'Sin designar'}
              </div>
            </div>
            <button id="btn-close-kurultai" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} /> Cerrar
            </button>
          </div>
        </div>

        <div className="modal-tabs">
          <button id="tab-kurultai-cortes" className={`tab-btn ${tab === 'cortes' ? 'active' : ''}`} onClick={() => setTab('cortes')}>
            Corte y Noyans ({recruited.length})
          </button>
          <button id="tab-kurultai-ulus" className={`tab-btn ${tab === 'ulus' ? 'active' : ''}`} onClick={() => setTab('ulus')}>
            Reparto de Ulus ({ulusStats.unassignedTheaters.length > 0 ? `${ulusStats.unassignedTheaters.length} sin regente` : 'OK'})
          </button>
          <button id="tab-kurultai-sucesion" className={`tab-btn ${tab === 'sucesion' ? 'active' : ''}`} onClick={() => setTab('sucesion')}>
            Sucesión (4 Hijos)
          </button>
        </div>

        <div className="modal-body">
          {tab === 'cortes' && (
            <>
              <div className="chars-grid">
                {recruited.map((ch) => {
                  const assignedArmy = playerArmies.find((a) => a.commanderId === ch.id);
                  return (
                    <div key={ch.id} className="char-card">
                      <div className="char-card-head">
                        <CharacterAvatar character={ch} size={58} />
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: 13.5, color: 'var(--gold-pale)' }}>{ch.name}</strong>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{ch.title}</div>
                          <span className="tag tag-gold" style={{ marginTop: 4 }}>{ch.trait}</span>
                        </div>
                      </div>
                      <div className="char-stats-row">
                        <div className="char-mini-stat"><span>MAN</span><strong>{ch.command}</strong></div>
                        <div className="char-mini-stat"><span>AST</span><strong>{ch.cunning}</strong></div>
                        <div className="char-mini-stat"><span>ADM</span><strong>{ch.administration}</strong></div>
                        <div className="char-mini-stat"><span>LEAL</span><strong style={{ color: ch.loyalty < 60 ? '#e06d66' : '#9bc97b' }}>{ch.loyalty}</strong></div>
                      </div>
                      <p style={{ fontSize: 11.5, color: 'var(--ink-bone)' }}>{ch.bio}</p>
                      <div style={{ fontSize: 11, color: 'var(--gold-bright)' }}>Habilidad táctica: {ch.skill.name}</div>
                      {playerArmies.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                          {playerArmies.map((a) => (
                            <button
                              key={a.id}
                              id={`btn-assign-${ch.id}-${a.id}`}
                              className={`btn btn-xs ${assignedArmy?.id === a.id ? 'btn-sky' : 'btn-ghost'}`}
                              onClick={() => onAssignCommander(a.id, ch.id)}
                            >
                              {assignedArmy?.id === a.id ? 'Al mando' : `Mandar ${a.name.slice(0, 12)}…`}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {pending.length > 0 && (
                <div className="drawer-section">
                  <div className="drawer-section-label">Por llegar en la crónica</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {pending.map((p) => (
                      <span key={p.id} className="tag">
                        {p.name} (Cap. {p.recruitChapter})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'ulus' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="action-row" style={{ borderColor: ulusStats.unassignedTheaters.length > 0 ? '#e06d66' : 'var(--border-bronze)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldAlert size={16} color={ulusStats.unassignedTheaters.length > 0 ? '#e06d66' : '#9bc97b'} />
                  <span style={{ fontSize: 12.5 }}>
                    Los teatros conquistados sin gobernador Ulus sufren <strong>-25% plata y +4 agitación/estación</strong>. El desequilibrio entre tus cuatro hijos aumenta la Fricción Dinástica.
                  </span>
                </div>
              </div>

              {THEATERS.map((theater) => {
                const ownedHere = REGIONS.filter((r) => r.theater === theater && state.regions[r.id]?.owner === 'borjigin').length;
                const currGovId = state.ulus[theater];
                return (
                  <div key={theater} className="diplo-row">
                    <div>
                      <strong style={{ color: 'var(--gold-pale)' }}>{THEATER_META[theater].ulusName}</strong>
                      <div className="drawer-subtitle">
                        {THEATER_META[theater].name} · {ownedHere} región(es) mongola(s)
                      </div>
                    </div>
                    <select
                      id={`select-ulus-${theater}`}
                      className="search-input"
                      style={{ width: 240 }}
                      value={currGovId ?? ''}
                      onChange={(e) => onAssignUlus(theater, e.target.value || null)}
                    >
                      <option value="">Sin gobernador (-25% imp.)</option>
                      {recruited.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.name} (Adm {ch.administration})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'sucesion' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="region-lore">
                «Si vuestras flechas permanecen atadas, nadie podrá quebrarlas.» Designar heredero entre los hijos de Börte calma la fricción dinástica y define el Epílogo de 1227.
              </p>
              <div className="chars-grid">
                {heirs.map((h) => {
                  const isHeir = state.designatedHeirId === h.id;
                  return (
                    <div key={h.id} className={`char-card ${isHeir ? 'enacted' : ''}`} style={{ borderColor: isHeir ? 'var(--gold-bright)' : undefined }}>
                      <div className="char-card-head">
                        <CharacterAvatar character={h} size={52} />
                        <div>
                          <strong style={{ color: 'var(--gold-pale)' }}>{h.name}</strong>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{h.trait} · Ulus asignados: {ulusStats.sonCounts[h.id] ?? 0}</div>
                        </div>
                      </div>
                      <p style={{ fontSize: 11.5, color: 'var(--ink-bone)' }}>{h.bio}</p>
                      <button
                        id={`btn-heir-${h.id}`}
                        className={`btn btn-sm ${isHeir ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => onDesignateHeir(h.id)}
                      >
                        <Crown size={14} /> {isHeir ? 'Heredero Oficial' : 'Designar Heredero'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
