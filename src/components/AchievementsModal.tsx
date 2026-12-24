import { Award, Lock, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';

interface AchievementsModalProps {
  unlockedIds: string[];
  onClose: () => void;
}

export function AchievementsModal({ unlockedIds, onClose }: AchievementsModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Logros Históricos">
      <div className="modal-frame modal-wide">
        <div className="modal-header">
          <div>
            <h2><Award size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />Logros Históricos</h2>
            <div className="drawer-subtitle">{unlockedIds.length} / {ACHIEVEMENTS.length} desbloqueados</div>
          </div>
          <button id="btn-close-achievements" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} /> Cerrar
          </button>
        </div>
        <div className="modal-body">
          <div className="ach-grid">
            {ACHIEVEMENTS.map((a) => {
              const unlocked = unlockedIds.includes(a.id);
              return (
                <div key={a.id} className={`ach-card ${unlocked ? 'unlocked' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, color: unlocked ? 'var(--gold-pale)' : 'var(--ink-muted)' }}>{a.title}</strong>
                    {unlocked ? <Award size={15} color="#e3bf76" /> : <Lock size={14} color="var(--ink-subtle)" />}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-bone)' }}>{a.description}</div>
                  <span className={`tag ${unlocked ? 'tag-gold' : ''}`} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                    {a.category}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
