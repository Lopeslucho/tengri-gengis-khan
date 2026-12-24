import { artUrl } from '../data/art';
import { useState } from 'react';
import { Swords, X } from 'lucide-react';
import { FACTION_LIST } from '../data/factions';
import { buildCustomSkirmish, HISTORICAL_BATTLES } from '../data/historicalBattles';
import type { BattleConfig, Biome, FactionId, WeatherType } from '../types/game';

interface HistoricalBattlesMenuProps {
  onSelectBattle: (config: BattleConfig) => void;
  onClose: () => void;
}

export function HistoricalBattlesMenu({ onSelectBattle, onClose }: HistoricalBattlesMenuProps) {
  const [tab, setTab] = useState<'historical' | 'skirmish'>('historical');
  const [enemy, setEnemy] = useState<FactionId>('kipchak_rus');
  const [biome, setBiome] = useState<Biome>('steppe');
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [isSiege, setIsSiege] = useState(false);
  const [scale, setScale] = useState<'small' | 'medium' | 'large'>('medium');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Batallas Históricas y Escaramuza">
      <div className="modal-frame modal-wide">
        <div className="modal-hero-banner">
          <img src={artUrl('battle_steppe_cavalry.jpg')} alt="Caballería mongola en retirada mangudai" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div className="modal-hero-scrim" />
          <div className="modal-hero-caption">
            <div>
              <h2>Batallas Históricas y Escaramuza</h2>
              <div className="drawer-subtitle">Simulación táctica pausada con viento, fatiga, tiro parto, mangudai, nerge y asedios</div>
            </div>
            <button id="btn-close-battles-menu" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} /> Cerrar
            </button>
          </div>
        </div>

        <div className="modal-tabs">
          <button id="tab-battles-hist" className={`tab-btn ${tab === 'historical' ? 'active' : ''}`} onClick={() => setTab('historical')}>
            8 Batallas Históricas
          </button>
          <button id="tab-battles-skirmish" className={`tab-btn ${tab === 'skirmish' ? 'active' : ''}`} onClick={() => setTab('skirmish')}>
            Escaramuza Personalizada
          </button>
        </div>

        <div className="modal-body">
          {tab === 'historical' ? (
            <div className="battles-grid">
              {HISTORICAL_BATTLES.map((b) => (
                <div key={b.id} className="battle-scenario-card">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="tag tag-gold">{b.year}</span>
                      <span className={`tag ${b.isSiege ? 'tag-crimson' : 'tag-sky'}`}>
                        {b.isSiege ? 'Asedio' : 'Campo Abierto'}
                      </span>
                    </div>
                    <h3 style={{ fontSize: 14.5, marginTop: 8 }}>{b.title}</h3>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{b.location}</div>
                    <p style={{ fontSize: 12, color: 'var(--ink-bone)', marginTop: 6 }}>{b.subtitle}</p>
                  </div>
                  <button
                    id={`btn-launch-battle-${b.id}`}
                    className="btn btn-sm btn-primary"
                    onClick={() => onSelectBattle(b)}
                  >
                    <Swords size={14} /> Comandar Batalla
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="stat-grid-2">
                <div className="stat-box">
                  <label className="stat-box-label" htmlFor="sel-skirmish-enemy">Enemigo</label>
                  <select id="sel-skirmish-enemy" className="search-input" value={enemy} onChange={(e) => setEnemy(e.target.value as FactionId)}>
                    {FACTION_LIST.filter((f) => f.id !== 'borjigin').map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div className="stat-box">
                  <label className="stat-box-label" htmlFor="sel-skirmish-biome">Bioma</label>
                  <select id="sel-skirmish-biome" className="search-input" value={biome} onChange={(e) => setBiome(e.target.value as Biome)}>
                    <option value="steppe">Estepa Abierta</option>
                    <option value="mountain">Paso de Montaña</option>
                    <option value="desert_oasis">Desierto y Oasis</option>
                    <option value="walled_metropolis">Ciudad Amurallada</option>
                  </select>
                </div>
                <div className="stat-box">
                  <label className="stat-box-label" htmlFor="sel-skirmish-weather">Clima</label>
                  <select id="sel-skirmish-weather" className="search-input" value={weather} onChange={(e) => setWeather(e.target.value as WeatherType)}>
                    <option value="clear">Despejado</option>
                    <option value="dust">Tormenta de Polvo</option>
                    <option value="rain">Lluvia</option>
                    <option value="snow">Nevada Esteparia</option>
                  </select>
                </div>
                <div className="stat-box">
                  <label className="stat-box-label" htmlFor="sel-skirmish-scale">Escala</label>
                  <select id="sel-skirmish-scale" className="search-input" value={scale} onChange={(e) => setScale(e.target.value as 'small' | 'medium' | 'large')}>
                    <option value="small">Pequeña (3 escuadrones)</option>
                    <option value="medium">Media (5 escuadrones)</option>
                    <option value="large">Grande (7 escuadrones)</option>
                  </select>
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input id="chk-skirmish-siege" type="checkbox" checked={isSiege} onChange={(e) => setIsSiege(e.target.checked)} />
                Incluir murallas fortificadas y trabuquetes de asedio
              </label>
              <button
                id="btn-launch-custom-skirmish"
                className="btn btn-primary"
                onClick={() => onSelectBattle(buildCustomSkirmish({ enemyFaction: enemy, biome, weather, isSiege, scale }))}
              >
                <Swords size={16} /> Iniciar Escaramuza
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
