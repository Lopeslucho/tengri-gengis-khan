import { artUrl } from '../data/art';
import { useState } from 'react';
import { Award, BookOpen, Compass, Flame, FolderOpen, Play, Swords, Volume2, VolumeX } from 'lucide-react';
import { getMostRecentSaveMeta } from '../engine/saveSystem';
import type { Difficulty, UserSettings } from '../types/game';

interface MainMenuProps {
  settings: UserSettings;
  unlockedAchievementsCount: number;
  onUpdateSettings: (next: UserSettings) => void;
  onContinue: (slotId: string) => void;
  onStartCampaign: (difficulty: Difficulty, chapterId?: number) => void;
  onStartSandbox: (difficulty: Difficulty, preset: '1185' | '1206') => void;
  onOpenBattles: () => void;
  onOpenCodex: () => void;
  onOpenAchievements: () => void;
  onOpenSaves: () => void;
}

const DIFF_INFO: Record<Difficulty, string> = {
  cronista: 'Cronista',
  noyan: 'Noyan',
  baatur: 'Ba’atur',
  tengri: 'Tengri',
};

export function MainMenu({
  settings,
  unlockedAchievementsCount,
  onUpdateSettings,
  onContinue,
  onStartCampaign,
  onStartSandbox,
  onOpenBattles,
  onOpenCodex,
  onOpenAchievements,
  onOpenSaves,
}: MainMenuProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>(settings.defaultDifficulty);
  const [showSandbox, setShowSandbox] = useState(false);
  const recentSave = getMostRecentSaveMeta();

  return (
    <main className="menu-screen">
      <img
        src={artUrl('hero_temujin_banner.jpg')}
        alt="Gengis Khan alzando el Nueve Estandarte sobre el valle del río Onon"
        className="menu-backdrop"
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
      />
      <div className="menu-scrim" />

      <div className="menu-content">
        <header className="menu-brand-header">
          <div className="menu-eyebrow">1162 · La Historia Secreta · 1227</div>
          <h1 className="menu-title">TENGRI</h1>
          <div className="menu-subtitle">La Epopeya de Gengis Khan</div>
          <blockquote className="menu-quote">
            «Si los cinco dedos de una mano son rotos, el puño ya no puede golpear; pero si permanecéis unidos, nadie os vencerá.»
            <cite>La Historia Secreta de los Mongoles · §19</cite>
          </blockquote>
        </header>

        <nav className="menu-nav" aria-label="Menú principal">
          {recentSave && (
            <button
              id="btn-menu-continue"
              className="btn menu-btn menu-btn-hero"
              onClick={() => onContinue(recentSave.slotId)}
            >
              <Play size={20} />
              <div className="menu-btn-text">
                <span className="menu-btn-title">Continuar Crónica</span>
                <span className="menu-btn-desc">
                  {recentSave.label} · {recentSave.regionsOwned} regiones · {DIFF_INFO[recentSave.difficulty]}
                </span>
              </div>
            </button>
          )}

          <button
            id="btn-menu-campaign"
            className={`btn menu-btn ${!recentSave ? 'menu-btn-hero' : ''}`}
            onClick={() => onStartCampaign(difficulty, 1)}
          >
            <Flame size={20} />
            <div className="menu-btn-text">
              <span className="menu-btn-title">Campaña: La Historia Secreta</span>
              <span className="menu-btn-desc">
                6 capítulos (1162–1227): Onon, Unificación, China Jin, Corasmia, Kalka y Yinchuan
              </span>
            </div>
          </button>

          <button id="btn-menu-sandbox" className="btn menu-btn" onClick={() => setShowSandbox(true)}>
            <Compass size={20} />
            <div className="menu-btn-text">
              <span className="menu-btn-title">Modo Sandbox: Gran Estepa</span>
              <span className="menu-btn-desc">Conquista libre de 32 regiones euroasiáticas · Inicios 1185 y 1206</span>
            </div>
          </button>

          <button id="btn-menu-battles" className="btn menu-btn" onClick={onOpenBattles}>
            <Swords size={20} />
            <div className="menu-btn-text">
              <span className="menu-btn-title">Batallas Históricas y Escaramuza</span>
              <span className="menu-btn-desc">8 batallas tácticas (Kalka, Zhongdu, Yehuling, Samarcanda…) + duelo libre</span>
            </div>
          </button>

          <div className="menu-row-compact">
            <button id="btn-menu-codex" className="btn" onClick={onOpenCodex}>
              <BookOpen size={15} /> Códice
            </button>
            <button id="btn-menu-achievements" className="btn" onClick={onOpenAchievements}>
              <Award size={15} /> Logros ({unlockedAchievementsCount})
            </button>
            <button id="btn-menu-saves" className="btn" onClick={onOpenSaves}>
              <FolderOpen size={15} /> Cargar
            </button>
          </div>
        </nav>

        <footer className="menu-settings-strip">
          <div className="difficulty-picker">
            <span className="difficulty-label">Dificultad:</span>
            {(['cronista', 'noyan', 'baatur', 'tengri'] as Difficulty[]).map((d) => (
              <button
                key={d}
                id={`btn-diff-${d}`}
                className={`diff-btn ${difficulty === d ? 'active' : ''}`}
                onClick={() => {
                  setDifficulty(d);
                  onUpdateSettings({ ...settings, defaultDifficulty: d });
                }}
              >
                {DIFF_INFO[d]}
              </button>
            ))}
          </div>

          <button
            id="btn-menu-audio"
            className="btn btn-sm btn-ghost"
            onClick={() =>
              onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled, sfxEnabled: !settings.sfxEnabled })
            }
          >
            {settings.musicEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {settings.musicEnabled ? 'Audio' : 'Silencio'}
          </button>
        </footer>
      </div>

      <aside className="menu-corner-stats">
        <div className="menu-corner-badge">
          <strong>Simulación Histórica Dura</strong>
          <div>Fatiga · Viento · Aljabas · Niebla de Guerra · Ulus</div>
        </div>
        <div className="menu-corner-badge">
          <strong>32 Regiones de Eurasia</strong>
          <div>Del río Onon hasta Samarcanda, Indo y Kalka</div>
        </div>
      </aside>

      {showSandbox && (
        <div className="menu-subview-overlay" role="dialog" aria-modal="true" aria-label="Elegir época de Sandbox">
          <div className="modal-frame modal-narrow">
            <div className="modal-header">
              <div>
                <h2>Modo Sandbox: Eurasia</h2>
                <div className="drawer-subtitle">Elige el momento histórico para iniciar tu imperio mongol</div>
              </div>
              <button id="btn-close-sandbox" className="btn btn-sm btn-ghost" onClick={() => setShowSandbox(false)}>
                Cerrar
              </button>
            </div>
            <div className="modal-body">
              <div className="sandbox-grid">
                <div className="sandbox-card">
                  <span className="tag tag-gold">1185 · Dificultad Alta</span>
                  <h3>Tribus Divididas</h3>
                  <p className="drawer-subtitle">
                    Temüjin acaba de separarse de Jamukha. Controlas apenas el Onon y Burkhan Khaldun rodeado de clanes rivales, Jin y Xia.
                  </p>
                  <button
                    id="btn-sandbox-1185"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setShowSandbox(false);
                      onStartSandbox(difficulty, '1185');
                    }}
                  >
                    Iniciar en 1185
                  </button>
                </div>
                <div className="sandbox-card">
                  <span className="tag tag-sky">1206 · Gran Kurultai</span>
                  <h3>Nacimiento del Imperio</h3>
                  <p className="drawer-subtitle">
                    Mongolia ya está unificada con Subotai, Jebe y Muqali listos. Eurasia entera, China Jin y Corasmia esperan tu estrategia.
                  </p>
                  <button
                    id="btn-sandbox-1206"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setShowSandbox(false);
                      onStartSandbox(difficulty, '1206');
                    }}
                  >
                    Iniciar en 1206
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
