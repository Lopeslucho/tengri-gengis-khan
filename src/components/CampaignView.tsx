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
  getRecruitCost,
  getSabotageCost,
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
  '1/5 Infraestructura: En «Región» construye una Estación Yam o Caravanserai.',
  '2/5 Hueste: En «Ejército» recluta Arqueros a Caballo o Lanceros.',
  '3/5 Leyes: Abre «Yassa» abajo y promulga un decreto imperial.',
  '4/5 Estrategia: Pulsa «Mover / Atacar» o usa Marcha Rápida hacia un vecino.',
  '5/5 Ciclo: Pulsa «Avanzar» para recaudar plata y vivir eventos históricos.',
];

function isCompactViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= 768;
}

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
  const [cam, setCam] = useState<MapCamera>(() => {
    const mobile = isCompactViewport();
    const startReg = REGION_MAP[state.selectedRegionId ?? 'onon'] ?? REGION_MAP.onon;
    if (mobile && startReg) {
      return { x: startReg.x, y: Math.max(290, startReg.y + 85), zoom: 1.95 };
    }
    return { x: MAP_W * 0.65, y: MAP_H * 0.36, zoom: 1.25 };
  });
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null);
  const [moveMode, setMoveMode] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<'none' | 'region' | 'army' | 'objectives'>('none');
  const [resTip, setResTip] = useState<string | null>(null);

  const camRef = useRef<MapCamera>(cam);
  camRef.current = cam;
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; cx: number; cy: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    cx: 0,
    cy: 0,
    moved: false,
  });
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false,
    startDist: 1,
    startZoom: 1,
  });
  const tipTimerRef = useRef<number | null>(null);

  const showResTip = (text: string) => {
    setResTip(text);
    if (tipTimerRef.current) window.clearTimeout(tipTimerRef.current);
    tipTimerRef.current = window.setTimeout(() => setResTip(null), 2600);
  };

  useEffect(() => () => {
    if (tipTimerRef.current) window.clearTimeout(tipTimerRef.current);
  }, []);

  const income = computeSeasonalIncome(state);
  const visibility = computeVisibility(state);
  const chapter = CHAPTERS.find((c) => c.id === state.chapterId);
  const stage = getKhanLifeStage(state.year);
  const selectedRegion = state.selectedRegionId ? REGION_MAP[state.selectedRegionId] : null;
  const selectedRegionState = state.selectedRegionId ? state.regions[state.selectedRegionId] : null;
  const selectedRegionVis = state.selectedRegionId ? visibility[state.selectedRegionId] : 'visible';
  const selectedArmy = state.armies.find((a) => a.id === state.selectedArmyId) ?? null;
  const spyMult = getSpyCostMult(state);
  const sabotageCost = getSabotageCost(state);
  const reachableIds = selectedArmy ? getReachableRegionIds(state, selectedArmy) : [];

  const playerArmiesInSelected = selectedRegion
    ? state.armies.filter((a) => a.regionId === selectedRegion.id && a.owner === 'borjigin')
    : [];

  const enemyArmiesInSelected = selectedRegion && selectedRegionVis === 'visible'
    ? state.armies.filter((a) => a.regionId === selectedRegion.id && a.owner !== 'borjigin')
    : [];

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
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const d = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      pinchRef.current = { active: true, startDist: d, startZoom: camRef.current.zoom };
      dragRef.current.moved = true;
      return;
    }

    pinchRef.current.active = false;
    dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, cx: camRef.current.x, cy: camRef.current.y, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    const rect = canvas.getBoundingClientRect();

    if (pointersRef.current.size === 2 && pinchRef.current.active) {
      const pts = Array.from(pointersRef.current.values());
      const d = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const nextZoom = Math.max(0.85, Math.min(3.4, pinchRef.current.startZoom * (d / pinchRef.current.startDist)));
      setCam((c) => ({ ...c, zoom: nextZoom }));
      return;
    }

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.sx;
      const dy = e.clientY - dragRef.current.sy;
      if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
      const scale = Math.min(rect.width / MAP_W, rect.height / MAP_H) * camRef.current.zoom;
      setCam((c) => ({
        ...c,
        x: Math.max(80, Math.min(MAP_W - 80, dragRef.current.cx - dx / scale)),
        y: Math.max(60, Math.min(MAP_H - 60, dragRef.current.cy - dy / scale)),
      }));
      return;
    }

    const scale = Math.min(rect.width / MAP_W, rect.height / MAP_H) * camRef.current.zoom;
    const hitRadius = Math.max(38, 28 / Math.max(0.15, scale));
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height, camRef.current);
    setHoveredRegionId(hitTestRegion(wx, wy, hitRadius));
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasPinch = pinchRef.current.active || pointersRef.current.size >= 2;
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size === 1) {
      // Smoothly re-anchor single-finger pan after lifting second finger
      const rem = Array.from(pointersRef.current.values())[0];
      pinchRef.current.active = false;
      dragRef.current = { active: true, sx: rem.x, sy: rem.y, cx: camRef.current.x, cy: camRef.current.y, moved: true };
      return;
    }

    const wasMoved = dragRef.current.moved || wasPinch;
    dragRef.current.active = false;
    pinchRef.current.active = false;
    if (wasMoved || e.type === 'pointercancel') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / MAP_W, rect.height / MAP_H) * camRef.current.zoom;
    const hitRadius = Math.max(40, 30 / Math.max(0.15, scale));
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height, camRef.current);
    const hit = hitTestRegion(wx, wy, hitRadius);
    if (!hit) {
      if (isCompactViewport()) setMobileSheet('none');
      return;
    }

    if (moveMode && selectedArmy && reachableIds.includes(hit)) {
      onMoveArmy(selectedArmy.id, hit);
      setMoveMode(false);
      if (isCompactViewport()) setMobileSheet('none');
      return;
    }
    setMoveMode(false);
    onSelectRegion(hit);
    const armyHere = state.armies.find((a) => a.regionId === hit && a.owner === 'borjigin');
    if (armyHere) onSelectArmy(armyHere.id);
    if (isCompactViewport()) setMobileSheet('region');
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setCam((c) => ({ ...c, zoom: Math.max(0.85, Math.min(3.4, c.zoom + (e.deltaY < 0 ? 0.16 : -0.16))) }));
  };

  const surrenderForecast =
    selectedRegion && selectedRegionState && selectedRegionState.owner !== 'borjigin'
      ? getSurrenderForecast(state, selectedRegion.id)
      : null;

  const ownedCount = Object.values(state.regions).filter((r) => r.owner === 'borjigin').length;
  const cmd = selectedArmy?.commanderId ? state.characters[selectedArmy.commanderId] : null;
  const horseDelta = income.horses - income.horseUpkeep;
  const supplyDelta = income.supplies - income.supplyUpkeep;
  const combinedToasts = resTip ? [...toasts, resTip] : toasts;

  return (
    <div className="campaign-screen">
      {/* Top Imperial HUD */}
      <header className="imperial-topbar">
        <div className="topbar-left">
          <div className="topbar-head-line">
            <div className="date-crest">
              <span className="date-year tabular">{state.year}</span>
              <span className={`date-season season-${state.season}`}>{SEASON_LABELS[state.season]}</span>
            </div>

            <div className="topbar-meta-row">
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
          </div>

          <div className="resources-strip">
            <button
              type="button"
              className="resource-pill"
              onClick={() => showResTip(`Caballos: +${income.horses} / consumo -${income.horseUpkeep}`)}
              title={`Caballos (Remudas) · Ingreso +${income.horses} / Consumo -${income.horseUpkeep}`}
            >
              <Compass size={13} color="#e3bf76" />
              <span className="resource-val tabular">{state.resources.horses}</span>
              <span className={`resource-delta tabular ${horseDelta >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                {horseDelta >= 0 ? `+${horseDelta}` : horseDelta}
              </span>
            </button>
            <button
              type="button"
              className="resource-pill"
              onClick={() => showResTip(`Plata imperial y Ruta de la Seda: +${income.silver}/est.`)}
              title={`Plata del Tesoro y Ruta de la Seda · +${income.silver}/estación`}
            >
              <Coins size={13} color="#f2d99d" />
              <span className="resource-val tabular">{state.resources.silver}</span>
              <span className="resource-delta delta-pos tabular">+{income.silver}</span>
            </button>
            <button
              type="button"
              className="resource-pill"
              onClick={() => showResTip(`Suministros: +${income.supplies} / consumo -${income.supplyUpkeep}`)}
              title={`Suministros / Forraje · +${income.supplies} / Consumo -${income.supplyUpkeep}`}
            >
              <Wheat size={13} color="#9bc97b" />
              <span className="resource-val tabular">{state.resources.supplies}</span>
              <span className={`resource-delta tabular ${supplyDelta >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                {supplyDelta >= 0 ? `+${supplyDelta}` : supplyDelta}
              </span>
            </button>
            <button
              type="button"
              className="resource-pill"
              onClick={() => showResTip(`Autoridad del Cielo (Suu): +${income.suu}/est.`)}
              title={`Autoridad del Eterno Cielo (Suu) · +${income.suu}/estación`}
            >
              <Zap size={13} color="#63b3ed" />
              <span className="resource-val tabular">{state.resources.suu}</span>
              <span className="resource-delta delta-pos tabular">+{income.suu}</span>
            </button>
            <button
              type="button"
              className="resource-pill"
              onClick={() => showResTip(`Ingenieros y sabios capturados: +${income.engineers}/est.`)}
              title={`Ingenieros y Sabios Capturados · +${income.engineers}/estación`}
            >
              <Wrench size={13} color="#e29659" />
              <span className="resource-val tabular">{state.resources.engineers}</span>
              {income.engineers > 0 && <span className="resource-delta delta-pos tabular">+{income.engineers}</span>}
            </button>
          </div>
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
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onWheel={handleWheel}
        />

        {/* Desktop Floating Chapter Objective Banner */}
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

        {/* Active March Mode Banner (clears mobile sheets so user sees illuminated map) */}
        {moveMode && (
          <div className="campaign-move-chip">
            <span>Toca una región iluminada para marchar o atacar</span>
            <button className="btn btn-xs btn-crimson" onClick={() => setMoveMode(false)}>Cancelar</button>
          </div>
        )}

        {/* Compact Top Onboarding "Aprendé Jugando" (never covers bottom panels) */}
        {state.onboardingStep < 5 && !moveMode && (
          <div className="campaign-onboarding-bar">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--gold-bright)', letterSpacing: '0.07em' }}>
                GUÍA · APRENDÉ JUGANDO
              </span>
              <button id="btn-dismiss-onboarding" className="btn btn-xs btn-ghost" onClick={onDismissOnboarding}>
                <X size={12} />
              </button>
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--ink-ivory)', lineHeight: 1.3 }}>{ONBOARDING_STEPS[state.onboardingStep]}</p>
          </div>
        )}

        {/* Map Zoom Controls */}
        <div className="map-zoom-controls">
          <button id="btn-map-zoom-in" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.min(3.4, c.zoom + 0.3) }))} title="Acercar">
            <Plus size={15} />
          </button>
          <button id="btn-map-zoom-out" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.85, c.zoom - 0.3) }))} title="Alejar">
            <Minus size={15} />
          </button>
          <button id="btn-map-zoom-reset" className="btn btn-icon btn-xs" onClick={() => setCam({ x: MAP_W * 0.52, y: MAP_H * 0.5, zoom: 1.0 })} title="Ver toda Eurasia">
            <Compass size={15} />
          </button>
        </div>

        {/* Left Drawer: Selected Region & Espionage/Construction */}
        {selectedRegion && selectedRegionState && (
          <aside className={`map-drawer map-drawer-left ${mobileSheet === 'region' ? 'mobile-open' : ''}`}>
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
              <button
                id="btn-close-region-drawer"
                className="btn btn-xs btn-ghost"
                onClick={() => {
                  if (isCompactViewport()) setMobileSheet('none');
                  else onSelectRegion(null);
                }}
              >
                <X size={14} />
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
                            className="btn btn-sm btn-sky"
                            onClick={() => {
                              onSelectArmy(a.id);
                              if (isCompactViewport()) setMobileSheet('army');
                            }}
                          >
                            Ver {a.name} ({totalSquads(a.units)} esc.)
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
                        disabled={(selectedRegionState.spyTurns ?? 0) >= 3 || state.resources.silver < Math.round(55 * spyMult)}
                        onClick={() => onSpyInfiltrate(selectedRegion.id)}
                      >
                        <Eye size={11} /> {(selectedRegionState.spyTurns ?? 0) >= 3 ? 'Activos' : `${Math.round(55 * spyMult)}p`}
                      </button>
                    </div>

                    <div className="action-row">
                      <div className="action-row-info">
                        <span className="action-row-name">Sobornar Desertores</span>
                        <span className="action-row-meta">-30% guarnición · +1 Auxiliares (máx. 9)</span>
                      </div>
                      <button
                        id="btn-spy-bribe"
                        className="btn btn-xs"
                        disabled={
                          selectedRegionState.garrisonStrength <= 100 ||
                          (selectedRegionState.lastBribeTurn !== undefined && state.turn - selectedRegionState.lastBribeTurn < 3) ||
                          state.resources.silver < Math.round(95 * spyMult) ||
                          state.resources.suu < Math.round(12 * spyMult)
                        }
                        onClick={() => onBribeDefectors(selectedRegion.id)}
                      >
                        {Math.round(95 * spyMult)}p/{Math.round(12 * spyMult)}s
                      </button>
                    </div>

                    <div className="action-row">
                      <div className="action-row-info">
                        <span className="action-row-name">Sabotear Murallas y Pozos</span>
                        <span className="action-row-meta">Debilita murallas y moral · {sabotageCost.engineers} ing.</span>
                      </div>
                      <button
                        id="btn-spy-sabotage"
                        className="btn btn-xs btn-crimson"
                        disabled={
                          Boolean(selectedRegionState.sabotaged) ||
                          state.resources.silver < sabotageCost.silver ||
                          state.resources.engineers < sabotageCost.engineers
                        }
                        onClick={() => onSabotageWalls(selectedRegion.id)}
                      >
                        <Flame size={11} /> {selectedRegionState.sabotaged ? 'Listo' : `${sabotageCost.silver}p/${sabotageCost.engineers}i`}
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
          <aside className={`map-drawer map-drawer-right ${mobileSheet === 'army' ? 'mobile-open' : ''}`}>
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
              <button
                id="btn-close-army-drawer"
                className="btn btn-xs btn-ghost"
                onClick={() => {
                  if (isCompactViewport()) setMobileSheet('none');
                  else onSelectArmy(null);
                }}
              >
                <X size={14} />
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

              <button
                id="btn-army-move-mode"
                className={`btn btn-sm ${moveMode ? 'btn-crimson' : 'btn-primary'}`}
                disabled={selectedArmy.movesLeft <= 0}
                onClick={() => {
                  const nextMode = !moveMode;
                  setMoveMode(nextMode);
                  if (nextMode && isCompactViewport()) setMobileSheet('none');
                }}
              >
                <Navigation size={14} /> {moveMode ? 'Cancelar Marcha' : 'Marcar Destino en Mapa'}
              </button>

              {reachableIds.length > 0 && (
                <div className="drawer-section">
                  <div className="drawer-section-label">Marcha / Asalto Rápido</div>
                  <div className="quick-march-grid">
                    {reachableIds.map((rid) => {
                      const dest = REGION_MAP[rid];
                      const destState = state.regions[rid];
                      if (!dest || !destState) return null;
                      const hostile = destState.owner !== 'borjigin';
                      return (
                        <button
                          key={rid}
                          id={`btn-quick-march-${rid}`}
                          className={`btn btn-xs ${hostile ? 'btn-crimson' : 'btn-sky'}`}
                          style={{ justifyContent: 'flex-start', overflow: 'hidden' }}
                          onClick={() => {
                            onMoveArmy(selectedArmy.id, rid);
                            setMoveMode(false);
                            if (isCompactViewport()) setMobileSheet('none');
                          }}
                        >
                          {hostile ? <Swords size={11} /> : <Navigation size={11} />}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{dest.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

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
                    const cost = getRecruitCost(state, selectedArmy.id, arch);
                    return (
                      <div key={arch} className="action-row">
                        <div className="action-row-info">
                          <span className="action-row-name">{s.shortName}</span>
                          <span className="action-row-meta">
                            {cost.silver}p · {cost.horses}c · {cost.supplies}s{cost.engineers > 0 ? ` · ${cost.engineers}i` : ''}
                          </span>
                        </div>
                        <button
                          id={`btn-recruit-${arch}`}
                          className="btn btn-xs"
                          disabled={!cost.canAfford}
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

        {/* Mobile-only Objectives & Terror Sheet */}
        <aside className={`map-drawer drawer-objectives-only ${mobileSheet === 'objectives' ? 'mobile-open' : ''}`}>
          <div className="drawer-header">
            <div>
              <h3 className="drawer-title">
                {state.mode === 'sandbox'
                  ? `Sandbox Eurasia (${ownedCount}/24)`
                  : `Cap. ${chapter?.roman}: ${chapter?.title}`}
              </h3>
              <div className="drawer-subtitle">{ownedCount} regiones bajo el Estandarte Blanco</div>
            </div>
            <button id="btn-close-obj-sheet" className="btn btn-xs btn-ghost" onClick={() => setMobileSheet('none')}>
              <X size={14} />
            </button>
          </div>
          <div className="drawer-body">
            {state.coalitionActive && (
              <div className="action-row" style={{ borderColor: '#e06d66' }}>
                <AlertTriangle size={14} color="#ff9b96" />
                <span style={{ fontSize: 12, color: '#ffb8b3' }}>¡Gran Coalición Defensiva activa!</span>
              </div>
            )}
            <div className="drawer-section">
              <div className="drawer-section-label">Doctrina Imperial</div>
              <div className="doctrine-labels" style={{ fontSize: 11 }}>
                <span>Clemencia (Blanca)</span>
                <span>Terror {state.terror}/100</span>
              </div>
              <div className="doctrine-track" style={{ height: 8 }}>
                <div className="doctrine-marker" style={{ left: `${state.terror}%`, height: 12 }} />
              </div>
            </div>
            {state.mode === 'campaign' && chapter && (
              <div className="drawer-section">
                <div className="drawer-section-label">Objetivos del Capítulo</div>
                {chapter.objectives.map((o) => {
                  const done = isObjectiveComplete(state, o);
                  return (
                    <div key={o.id} className="action-row">
                      <CheckCircle2 size={14} color={done ? '#9bc97b' : '#9e8f76'} />
                      <span style={{ fontSize: 12, flex: 1, textDecoration: done ? 'line-through' : 'none', color: done ? '#9bc97b' : 'var(--ink-ivory)' }}>
                        {o.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Toast Notifications */}
        {combinedToasts.length > 0 && (
          <div className="campaign-toast-stack" aria-live="polite">
            {combinedToasts.map((msg, i) => (
              <div key={`${msg}-${i}`} className="campaign-toast">{msg}</div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet Tab Bar */}
      <div className="mobile-sheet-tabs" role="tablist" aria-label="Paneles del mapa">
        <button
          id="btn-mob-tab-map"
          className={`mobile-sheet-tab ${mobileSheet === 'none' ? 'active' : ''}`}
          onClick={() => setMobileSheet('none')}
        >
          <Compass size={13} /> Mapa
        </button>
        <button
          id="btn-mob-tab-region"
          className={`mobile-sheet-tab ${mobileSheet === 'region' ? 'active' : ''}`}
          onClick={() => {
            if (!selectedRegion) onSelectRegion('onon');
            setMobileSheet((s) => (s === 'region' ? 'none' : 'region'));
          }}
        >
          <Hammer size={13} /> Región
        </button>
        <button
          id="btn-mob-tab-army"
          className={`mobile-sheet-tab ${mobileSheet === 'army' ? 'active' : ''}`}
          onClick={() => {
            if (!selectedArmy) {
              const first = state.armies.find((a) => a.owner === 'borjigin');
              if (first) onSelectArmy(first.id);
            }
            setMobileSheet((s) => (s === 'army' ? 'none' : 'army'));
          }}
        >
          <Swords size={13} /> Ejército
        </button>
        <button
          id="btn-mob-tab-obj"
          className={`mobile-sheet-tab ${mobileSheet === 'objectives' ? 'active' : ''}`}
          onClick={() => setMobileSheet((s) => (s === 'objectives' ? 'none' : 'objectives'))}
        >
          <CheckCircle2 size={13} /> Metas
        </button>
      </div>

      {/* Bottom Imperial Council Dock */}
      <footer className="council-dock">
        <div className="dock-group">
          <button id="btn-dock-temujin" className="dock-btn" onClick={() => onOpenModal('temujin')}>
            <Sparkles size={16} color="#e3bf76" />
            <span className="dock-label">Temüjin ({getKhanAge(state.year)}a · {stage.title.split(' ')[0]})</span>
            <span className="dock-btn-short">Khan</span>
            {state.khan.skillPoints > 0 && <span className="dock-badge">{state.khan.skillPoints}</span>}
          </button>
          <button id="btn-dock-kurultai" className="dock-btn" onClick={() => onOpenModal('kurultai')}>
            <Users size={16} color="#e3bf76" />
            <span className="dock-label">Kurultai y Ulus</span>
            <span className="dock-btn-short">Kurultai</span>
          </button>
          <button id="btn-dock-yassa" className="dock-btn" onClick={() => onOpenModal('yassa')}>
            <ScrollText size={16} color="#63b3ed" />
            <span className="dock-label">Gran Yassa</span>
            <span className="dock-btn-short">Yassa</span>
          </button>
          <button id="btn-dock-diplomacy" className="dock-btn" onClick={() => onOpenModal('diplomacy')}>
            <Handshake size={16} color="#e29659" />
            <span className="dock-label">Diplomacia</span>
            <span className="dock-btn-short">Diplom.</span>
            {state.coalitionActive && <span className="dock-badge">!</span>}
          </button>
          <button id="btn-dock-chronicle" className="dock-btn" onClick={() => onOpenModal('chronicle')}>
            <Scroll size={16} color="#d5c7ad" />
            <span className="dock-label">Historia Secreta</span>
            <span className="dock-btn-short">Crónica</span>
          </button>
          <button id="btn-dock-codex" className="dock-btn" onClick={() => onOpenModal('codex')}>
            <BookOpen size={16} color="#d5c7ad" />
            <span className="dock-label">Códice</span>
            <span className="dock-btn-short">Códice</span>
          </button>
          <button id="btn-dock-saves" className="dock-btn" onClick={() => onOpenModal('saves')}>
            <Save size={16} color="#d5c7ad" />
            <span className="dock-label">Guardar</span>
            <span className="dock-btn-short">Guardar</span>
          </button>
        </div>

        <button id="btn-end-season" className="btn btn-primary end-turn-btn" onClick={onEndSeason}>
          {state.pendingBattle ? <Swords size={16} /> : <Crown size={16} />}
          <span>Avanzar Estación</span>
        </button>
      </footer>
    </div>
  );
}
