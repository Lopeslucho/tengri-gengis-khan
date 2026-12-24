import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  Eye,
  Flame,
  Hammer,
  Handshake,
  Home,
  Minus,
  Navigation,
  Plus,
  Save,
  Scroll,
  ScrollText,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wheat,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { FACTIONS } from '../data/factions';
import { BUILDING_INFO, REGION_MAP } from '../data/regions';
import { getKhanAge, getKhanLifeStage } from '../data/temujinRpg';
import { estimateTroopCount, RECRUITABLE_ARCHETYPES, totalSquads, UNIT_STATS } from '../data/units';
import {
  computeSeasonalIncome,
  computeVisibility,
  getReachableRegionIds,
  getSpyCostMult,
  getSurrenderForecast,
  isObjectiveComplete,
  SEASON_LABELS,
} from '../engine/campaignEngine';
import { hitTestRegion, MAP_H, MAP_W, renderCampaignMap, screenToWorld, type MapCamera } from '../engine/mapRenderer';
import type { BuildingType, CampaignState, UnitArchetype, UserSettings } from '../types/game';
import { CharacterAvatar } from './CharacterAvatar';

interface CampaignViewProps {
  state: CampaignState;
  settings: UserSettings;
  toasts: string[];
  onToggleAudio: () => void;
  onSelectRegion: (regionId: string | null) => void;
  onSelectArmy: (armyId: string | null) => void;
  onMoveArmy: (armyId: string, regionId: string) => void;
  onRecruit: (armyId: string, archetype: UnitArchetype) => void;
  onConstruct: (regionId: string, building: BuildingType) => void;
  onSpyInfiltrate: (regionId: string) => void;
  onBribeDefectors: (regionId: string) => void;
  onSabotageWalls: (regionId: string) => void;
  onTerrorUltimatum: (regionId: string) => void;
  onEndSeason: () => void;
  onDismissOnboarding: () => void;
  onOpenModal: (modal: 'temujin' | 'kurultai' | 'yassa' | 'diplomacy' | 'chronicle' | 'codex' | 'saves') => void;
  onReturnMenu: () => void;
}

const ONBOARDING_STEPS = [
  'Paso 1/5 — Infraestructura: Selecciona tu región Río Onon y construye una Estación Yam o Caravanserai.',
  'Paso 2/5 — Hueste: En tu ejército, recluta un escuadrón adicional de Arqueros a Caballo o Lanceros.',
  'Paso 3/5 — Leyes: Abre «Gran Yassa» en la barra inferior y promulga un decreto imperial.',
  'Paso 4/5 — Estrategia: Pulsa «Mover / Atacar» en tu ejército y marcha sobre una región iluminada.',
  'Paso 5/5 — Ciclo Estacional: Pulsa «Avanzar Estación» para recaudar plata, pasturas y vivir eventos de La Historia Secreta.',
];

export function CampaignView({
  state,
  settings,
  toasts,
  onToggleAudio,
  onSelectRegion,
  onSelectArmy,
  onMoveArmy,
  onRecruit,
  onConstruct,
  onSpyInfiltrate,
  onBribeDefectors,
  onSabotageWalls,
  onTerrorUltimatum,
  onEndSeason,
  onDismissOnboarding,
  onOpenModal,
  onReturnMenu,
}: CampaignViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [cam, setCam] = useState<MapCamera>({ x: MAP_W * 0.62, y: MAP_H * 0.44, zoom: 1.08 });
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null);
  const [moveMode, setMoveMode] = useState(false);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; cx: number; cy: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    cx: 0,
    cy: 0,
    moved: false,
  });

  const income = computeSeasonalIncome(state);
  const visibility = computeVisibility(state);
  const chapter = CHAPTERS.find((c) => c.id === state.chapterId);
  const stage = getKhanLifeStage(state.year);
  const selectedRegion = state.selectedRegionId ? REGION_MAP[state.selectedRegionId] : null;
  const selectedRegionState = state.selectedRegionId ? state.regions[state.selectedRegionId] : null;
  const selectedRegionVis = state.selectedRegionId ? visibility[state.selectedRegionId] : 'visible';
  const selectedArmy = state.armies.find((a) => a.id === state.selectedArmyId) ?? null;
  const spyMult = getSpyCostMult(state);

  const playerArmiesInSelected = selectedRegion
    ? state.armies.filter((a) => a.regionId === selectedRegion.id && a.owner === 'borjigin')
    : [];

  const enemyArmiesInSelected = selectedRegion && selectedRegionVis === 'visible'
    ? state.armies.filter((a) => a.regionId === selectedRegion.id && a.owner !== 'borjigin')
    : [];

  // Keep latest values in refs for smooth RAF rendering without resetting loop
  const renderStateRef = useRef({ state, cam, hoveredRegionId, moveMode });
  renderStateRef.current = { state, cam, hoveredRegionId, moveMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    const stageEl = stageRef.current;
    if (!canvas || !stageEl) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = stageEl.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    let raf = 0;
    const loop = (t: number) => {
      const ctx = canvas.getContext('2d');
      const rect = stageEl.getBoundingClientRect();
      if (ctx) {
        const cur = renderStateRef.current;
        renderCampaignMap(ctx, rect.width, rect.height, cur.state, cur.cam, cur.hoveredRegionId, cur.moveMode, t * 0.001);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: false };
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.sx;
      const dy = e.clientY - dragRef.current.sy;
      if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
      const baseScale = Math.min(rect.width / MAP_W, rect.height / MAP_H) * cam.zoom;
      setCam((c) => ({
        ...c,
        x: Math.max(80, Math.min(MAP_W - 80, dragRef.current.cx - dx / baseScale)),
        y: Math.max(60, Math.min(MAP_H - 60, dragRef.current.cy - dy / baseScale)),
      }));
      return;
    }
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height, cam);
    setHoveredRegionId(hitTestRegion(wx, wy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height, cam);
    const hit = hitTestRegion(wx, wy);
    if (!hit) return;

    if (moveMode && selectedArmy && getReachableRegionIds(state, selectedArmy).includes(hit)) {
      onMoveArmy(selectedArmy.id, hit);
      setMoveMode(false);
      return;
    }
    setMoveMode(false);
    onSelectRegion(hit);
    const armyHere = state.armies.find((a) => a.regionId === hit && a.owner === 'borjigin');
    if (armyHere) onSelectArmy(armyHere.id);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setCam((c) => ({ ...c, zoom: Math.max(0.85, Math.min(2.6, c.zoom + (e.deltaY < 0 ? 0.14 : -0.14))) }));
  };

  const surrenderForecast =
    selectedRegion && selectedRegionState && selectedRegionState.owner !== 'borjigin'
      ? getSurrenderForecast(state, selectedRegion.id)
      : null;

  const ownedCount = Object.values(state.regions).filter((r) => r.owner === 'borjigin').length;
  const cmd = selectedArmy?.commanderId ? state.characters[selectedArmy.commanderId] : null;
  const horseDelta = income.horses - income.horseUpkeep;
  const supplyDelta = income.supplies - income.supplyUpkeep;

  return (
    <div className="campaign-screen">
      {/* Top Imperial HUD */}
      <header className="imperial-topbar">
        <div className="topbar-left">
          <div className="date-crest">
            <span className="date-year tabular">{state.year}</span>
            <span className={`date-season season-${state.season}`}>{SEASON_LABELS[state.season]}</span>
          </div>

          <div className="resources-strip">
            <div className="resource-pill" title={`Caballos (Remudas) · Ingreso +${income.horses} / Consumo -${income.horseUpkeep}`}>
              <Compass size={14} color="#e3bf76" />
              <span className="resource-val tabular">{state.resources.horses}</span>
              <span className={`resource-delta tabular ${horseDelta >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                {horseDelta >= 0 ? `+${horseDelta}` : horseDelta}
              </span>
            </div>
            <div className="resource-pill" title={`Plata del Tesoro y Ruta de la Seda · +${income.silver}/estación`}>
              <Coins size={14} color="#f2d99d" />
              <span className="resource-val tabular">{state.resources.silver}</span>
              <span className="resource-delta delta-pos tabular">+{income.silver}</span>
            </div>
            <div className="resource-pill" title={`Suministros / Forraje · +${income.supplies} / Consumo -${income.supplyUpkeep}`}>
              <Wheat size={14} color="#9bc97b" />
              <span className="resource-val tabular">{state.resources.supplies}</span>
              <span className={`resource-delta tabular ${supplyDelta >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                {supplyDelta >= 0 ? `+${supplyDelta}` : supplyDelta}
              </span>
            </div>
            <div className="resource-pill" title={`Autoridad del Eterno Cielo (Suu) · +${income.suu}/estación`}>
              <Zap size={14} color="#63b3ed" />
              <span className="resource-val tabular">{state.resources.suu}</span>
              <span className="resource-delta delta-pos tabular">+{income.suu}</span>
            </div>
            <div className="resource-pill" title={`Ingenieros y Sabios Capturados · +${income.engineers}/estación`}>
              <Wrench size={14} color="#e29659" />
              <span className="resource-val tabular">{state.resources.engineers}</span>
              {income.engineers > 0 && <span className="resource-delta delta-pos tabular">+{income.engineers}</span>}
            </div>
          </div>
        </div>

        <div className="topbar-right">
          <div className="doctrine-gauge" title={`Terror Estratégico: ${state.terror}/100 (0 = Clemencia Tienda Blanca, 100 = Terror Tienda Negra)`}>
            <div className="doctrine-labels">
              <span>Clemencia</span>
              <span>Terror {state.terror}</span>
            </div>
            <div className="doctrine-track">
              <div className="doctrine-marker" style={{ left: `${state.terror}%` }} />
            </div>
          </div>

          <button id="btn-camp-audio" className="btn btn-icon btn-ghost" onClick={onToggleAudio} title="Audio">
            {settings.musicEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button id="btn-camp-menu" className="btn btn-icon btn-ghost" onClick={onReturnMenu} title="Menú Principal">
            <Home size={15} />
          </button>
        </div>
      </header>

      {/* Main Eurasia Cartography Stage */}
      <div ref={stageRef} className="campaign-map-stage">
        <canvas
          ref={canvasRef}
          id="campaign-map-canvas"
          className="campaign-map-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
        />

        {/* Chapter Objective Banner */}
        <div className="chapter-banner">
          <div className="chapter-banner-head">
            <span className="chapter-banner-title">
              {state.mode === 'sandbox'
                ? `SANDBOX EURASIA (${ownedCount}/24 REGIONES)`
                : `CAPÍTULO ${chapter?.roman}: ${chapter?.title.toUpperCase()} (${ownedCount} reg.)`}
            </span>
            {state.coalitionActive && (
              <span className="tag tag-crimson"><AlertTriangle size={11} /> Coalición</span>
            )}
          </div>
          {state.mode === 'campaign' && chapter && (
            <div className="chapter-obj-list">
              {chapter.objectives.map((o) => {
                const done = isObjectiveComplete(state, o);
                return (
                  <span key={o.id} className={`chapter-obj-item ${done ? 'done' : ''}`}>
                    <CheckCircle2 size={12} color={done ? '#9bc97b' : '#9e8f76'} />
                    {o.label}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Interactive Onboarding "Aprendé Jugando" */}
        {state.onboardingStep < 5 && (
          <div
            style={{
              position: 'absolute',
              bottom: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 18,
              width: 'min(480px, calc(100% - 32px))',
              padding: '10px 12px',
              borderRadius: 6,
              background: 'rgba(26, 20, 14, 0.94)',
              border: '1px solid var(--gold-bright)',
              boxShadow: 'var(--shadow-panel)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--gold-bright)', letterSpacing: '0.08em' }}>
                GUÍA RÁPIDA · APRENDÉ JUGANDO
              </span>
              <button id="btn-dismiss-onboarding" className="btn btn-xs btn-ghost" onClick={onDismissOnboarding}>
                <X size={12} />
              </button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--ink-ivory)' }}>{ONBOARDING_STEPS[state.onboardingStep]}</p>
          </div>
        )}

        {/* Map Zoom Controls */}
        <div className="map-zoom-controls">
          <button id="btn-map-zoom-in" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.min(2.6, c.zoom + 0.25) }))} title="Acercar">
            <Plus size={14} />
          </button>
          <button id="btn-map-zoom-out" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.85, c.zoom - 0.25) }))} title="Alejar">
            <Minus size={14} />
          </button>
          <button id="btn-map-zoom-reset" className="btn btn-icon btn-xs" onClick={() => setCam({ x: MAP_W * 0.52, y: MAP_H * 0.5, zoom: 1.0 })} title="Ver toda Eurasia">
            <Compass size={14} />
          </button>
        </div>

        {/* Left Drawer: Selected Region & Espionage/Construction */}
        {selectedRegion && selectedRegionState && (
          <aside className="map-drawer map-drawer-left">
            <div className="drawer-header">
              <div>
                <h3 className="drawer-title">
                  {selectedRegionVis === 'unexplored' ? 'Territorio Inexplorado' : selectedRegion.name}
                </h3>
                <div className="drawer-subtitle">
                  {selectedRegionVis === 'unexplored'
                    ? 'Envía exploradores o avanza tu frontera'
                    : `${selectedRegion.historicalTitle} · ${FACTIONS[selectedRegionState.owner].shortName}`}
                </div>
              </div>
              <button id="btn-close-region-drawer" className="btn btn-xs btn-ghost" onClick={() => onSelectRegion(null)}>
                <X size={13} />
              </button>
            </div>

            {selectedRegionVis === 'unexplored' ? (
              <div className="drawer-body">
                <p className="region-lore">
                  Cubierto por la niebla cartográfica. Captura regiones vecinas, expande estaciones Yam o infiltra caravanas Ortogh para descubrir sus riquezas y guarniciones.
                </p>
              </div>
            ) : (
              <div className="drawer-body">
                <p className="region-lore">{selectedRegion.lore}</p>

                <div className="stat-grid-2">
                  <div className="stat-box">
                    <span className="stat-box-label">Plata / Estación</span>
                    <span className="stat-box-val">{selectedRegion.baseSilver}</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-box-label">Cap. Caballos</span>
                    <span className="stat-box-val">{selectedRegion.horseCapacity}</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-box-label">Murallas / Fort.</span>
                    <span className="stat-box-val">
                      Nivel {selectedRegion.fortification} {selectedRegionState.sabotaged ? '(Saboteada)' : ''}
                    </span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-box-label">Guarnición / Agit.</span>
                    <span className="stat-box-val">
                      {selectedRegionVis === 'visible' ? selectedRegionState.garrisonStrength : '?'} / {selectedRegionState.unrest}%
                    </span>
                  </div>
                </div>

                {selectedRegionState.owner === 'borjigin' ? (
                  <>
                    <div className="drawer-section">
                      <div className="drawer-section-label">Infraestructura Imperial</div>
                      {(['yam', 'pasture_ordo', 'ortogh_caravan', 'engineer_workshop', 'jarqu_court'] as BuildingType[]).map((bKey) => {
                        const info = BUILDING_INFO[bKey];
                        const built = selectedRegionState.buildings.includes(bKey);
                        const canBuild =
                          !built &&
                          state.resources.silver >= info.costSilver &&
                          state.resources.horses >= info.costHorses &&
                          state.resources.supplies >= info.costSupplies;
                        return (
                          <div key={bKey} className="action-row">
                            <div className="action-row-info">
                              <span className="action-row-name">{info.shortName}</span>
                              <span className="action-row-meta">{info.effect}</span>
                            </div>
                            {built ? (
                              <span className="tag tag-sage">Hecho</span>
                            ) : (
                              <button
                                id={`btn-build-${bKey}`}
                                className="btn btn-xs btn-primary"
                                disabled={!canBuild}
                                onClick={() => onConstruct(selectedRegion.id, bKey)}
                              >
                                <Hammer size={11} /> {info.costSilver}p
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {playerArmiesInSelected.length > 0 && (
                      <div className="drawer-section">
                        <div className="drawer-section-label">Ejército Aquí</div>
                        {playerArmiesInSelected.map((a) => (
                          <button
                            key={a.id}
                            id={`btn-focus-army-${a.id}`}
                            className="btn btn-xs btn-sky"
                            onClick={() => onSelectArmy(a.id)}
                          >
                            Seleccionar {a.name} ({totalSquads(a.units)} esc.)
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="drawer-section">
                    <div className="drawer-section-label">
                      Inteligencia Ortogh y Terror {selectedRegionState.spyTurns ? `(Espía: ${selectedRegionState.spyTurns}t)` : ''}
                    </div>

                    {enemyArmiesInSelected.length > 0 && (
                      <div className="action-row" style={{ borderColor: '#e06d66' }}>
                        <span style={{ fontSize: 11.5, color: '#ffb8b3' }}>
                          {enemyArmiesInSelected.map((ea) => `${ea.name}: ~${estimateTroopCount(ea.units)} efectivos`).join(', ')}
                        </span>
                      </div>
                    )}

                    <div className="action-row">
                      <div className="action-row-info">
                        <span className="action-row-name">Infiltrar Caravana Espía</span>
                        <span className="action-row-meta">Revela guarnición y vecinos 4 estaciones</span>
                      </div>
                      <button
                        id="btn-spy-infiltrate"
                        className="btn btn-xs btn-sky"
                        disabled={state.resources.silver < Math.round(55 * spyMult)}
                        onClick={() => onSpyInfiltrate(selectedRegion.id)}
                      >
                        <Eye size={11} /> {Math.round(55 * spyMult)}p
                      </button>
                    </div>

                    <div className="action-row">
                      <div className="action-row-info">
                        <span className="action-row-name">Sobornar Desertores</span>
                        <span className="action-row-meta">-30% guarnición · +1 Auxiliares</span>
                      </div>
                      <button
                        id="btn-spy-bribe"
                        className="btn btn-xs"
                        disabled={state.resources.silver < Math.round(95 * spyMult) || state.resources.suu < Math.round(12 * spyMult)}
                        onClick={() => onBribeDefectors(selectedRegion.id)}
                      >
                        {Math.round(95 * spyMult)}p/{Math.round(12 * spyMult)}s
                      </button>
                    </div>

                    <div className="action-row">
                      <div className="action-row-info">
                        <span className="action-row-name">Sabotear Murallas y Pozos</span>
                        <span className="action-row-meta">Debilita murallas al 65% y moral defensora</span>
                      </div>
                      <button
                        id="btn-spy-sabotage"
                        className="btn btn-xs btn-crimson"
                        disabled={Boolean(selectedRegionState.sabotaged) || state.resources.silver < Math.round(80 * spyMult)}
                        onClick={() => onSabotageWalls(selectedRegion.id)}
                      >
                        <Flame size={11} /> {selectedRegionState.sabotaged ? 'Listo' : `${Math.round(80 * spyMult)}p`}
                      </button>
                    </div>

                    {surrenderForecast && (
                      <div className="action-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 5 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="action-row-name">Ultimátum Tienda Blanca</span>
                          <span className={`tag ${surrenderForecast.canSurrender ? 'tag-sage' : 'tag-crimson'}`}>
                            {surrenderForecast.score}/{surrenderForecast.threshold}
                          </span>
                        </div>
                        <div className="action-row-meta">{surrenderForecast.reasons.join(' · ')}</div>
                        <button
                          id="btn-terror-ultimatum"
                          className="btn btn-xs btn-primary"
                          disabled={state.resources.suu < 20}
                          onClick={() => onTerrorUltimatum(selectedRegion.id)}
                        >
                          <Skull size={11} /> Exigir Rendición (20 Suu)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}

        {/* Right Drawer: Selected Mongol Army */}
        {selectedArmy && selectedArmy.owner === 'borjigin' && (
          <aside className="map-drawer map-drawer-right">
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {cmd && <CharacterAvatar character={cmd} size={42} />}
                <div>
                  <h3 className="drawer-title" style={{ fontSize: 13.5 }}>{selectedArmy.name}</h3>
                  <div className="drawer-subtitle">
                    {REGION_MAP[selectedArmy.regionId]?.name} · Mov: {selectedArmy.movesLeft}/{selectedArmy.maxMoves}
                  </div>
                </div>
              </div>
              <button id="btn-close-army-drawer" className="btn btn-xs btn-ghost" onClick={() => onSelectArmy(null)}>
                <X size={13} />
              </button>
            </div>
            <div className="drawer-body">
              {selectedArmy.supplyStretched && (
                <div className="action-row" style={{ borderColor: '#e29659' }}>
                  <span style={{ fontSize: 11, color: '#f0c96e' }}>
                    Logística extendida (+40% consumo). Construye una Estación Yam cerca.
                  </span>
                </div>
              )}

              {moveMode && (
                <div className="move-mode-banner">
                  Haz clic en una región iluminada en el mapa para marchar o asaltar (azul = aliado, rojo = batalla).
                </div>
              )}

              <button
                id="btn-army-move-mode"
                className={`btn btn-sm ${moveMode ? 'btn-crimson' : 'btn-primary'}`}
                disabled={selectedArmy.movesLeft <= 0}
                onClick={() => setMoveMode((m) => !m)}
              >
                <Navigation size={14} /> {moveMode ? 'Cancelar Marcha' : 'Mover / Atacar Región'}
              </button>

              <div className="drawer-section">
                <div className="drawer-section-label">Composición ({totalSquads(selectedArmy.units)}/9 esc.)</div>
                {(Object.keys(selectedArmy.units) as UnitArchetype[])
                  .filter((k) => selectedArmy.units[k] > 0)
                  .map((k) => (
                    <div key={k} className="action-row">
                      <span className="action-row-name">{UNIT_STATS[k].shortName}</span>
                      <span className="tag tag-gold tabular">×{selectedArmy.units[k]}</span>
                    </div>
                  ))}
              </div>

              {state.regions[selectedArmy.regionId]?.owner === 'borjigin' && (
                <div className="drawer-section">
                  <div className="drawer-section-label">Reclutar Escuadrón</div>
                  {RECRUITABLE_ARCHETYPES.map((arch) => {
                    const s = UNIT_STATS[arch];
                    const canAfford =
                      totalSquads(selectedArmy.units) < 9 &&
                      state.resources.silver >= s.costSilver * 0.85 &&
                      state.resources.horses >= s.costHorses * 0.85 &&
                      state.resources.supplies >= s.costSupplies * 0.85;
                    return (
                      <div key={arch} className="action-row">
                        <div className="action-row-info">
                          <span className="action-row-name">{s.shortName}</span>
                          <span className="action-row-meta">{s.costSilver}p · {s.costHorses}c · {s.costSupplies}s</span>
                        </div>
                        <button
                          id={`btn-recruit-${arch}`}
                          className="btn btn-xs"
                          disabled={!canAfford}
                          onClick={() => onRecruit(selectedArmy.id, arch)}
                        >
                          <Plus size={12} /> Reclutar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Toast Notifications */}
        {toasts.length > 0 && (
          <div className="campaign-toast-stack" aria-live="polite">
            {toasts.map((msg, i) => (
              <div key={`${msg}-${i}`} className="campaign-toast">{msg}</div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Imperial Council Dock */}
      <footer className="council-dock">
        <div className="dock-group">
          <button id="btn-dock-temujin" className="dock-btn" onClick={() => onOpenModal('temujin')}>
            <Sparkles size={16} color="#e3bf76" />
            <span className="dock-label">Temüjin ({getKhanAge(state.year)}a · {stage.title.split(' ')[0]})</span>
            {state.khan.skillPoints > 0 && <span className="dock-badge">{state.khan.skillPoints}</span>}
          </button>
          <button id="btn-dock-kurultai" className="dock-btn" onClick={() => onOpenModal('kurultai')}>
            <Users size={16} color="#e3bf76" />
            <span className="dock-label">Kurultai y Ulus</span>
          </button>
          <button id="btn-dock-yassa" className="dock-btn" onClick={() => onOpenModal('yassa')}>
            <ScrollText size={16} color="#63b3ed" />
            <span className="dock-label">Gran Yassa</span>
          </button>
          <button id="btn-dock-diplomacy" className="dock-btn" onClick={() => onOpenModal('diplomacy')}>
            <Handshake size={16} color="#e29659" />
            <span className="dock-label">Diplomacia</span>
            {state.coalitionActive && <span className="dock-badge">!</span>}
          </button>
          <button id="btn-dock-chronicle" className="dock-btn" onClick={() => onOpenModal('chronicle')}>
            <Scroll size={16} color="#d5c7ad" />
            <span className="dock-label">Historia Secreta</span>
          </button>
          <button id="btn-dock-codex" className="dock-btn" onClick={() => onOpenModal('codex')}>
            <BookOpen size={16} color="#d5c7ad" />
            <span className="dock-label">Códice</span>
          </button>
          <button id="btn-dock-saves" className="dock-btn" onClick={() => onOpenModal('saves')}>
            <Save size={16} color="#d5c7ad" />
            <span className="dock-label">Guardar</span>
          </button>
        </div>

        <button id="btn-end-season" className="btn btn-primary end-turn-btn" onClick={onEndSeason}>
          {state.pendingBattle ? <Swords size={16} /> : <Crown size={16} />}
          Avanzar Estación
        </button>
      </footer>
    </div>
  );
}
