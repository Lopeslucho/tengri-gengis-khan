import { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Flag,
  HelpCircle,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { INITIAL_CHARACTERS } from '../data/characters';
import { UNIT_STATS } from '../data/units';
import { audioEngine } from '../engine/audioEngine';
import {
  activateCommanderSkill,
  autoResolveBattle,
  BATTLE_WORLD_H,
  BATTLE_WORLD_W,
  createBattleState,
  getCombatForecast,
  issueSquadOrder,
  setSquadFormation,
  stepBattle,
  toggleHoldFire,
} from '../engine/battleEngine';
import {
  defaultBattleCamera,
  getMinimapRect,
  hitTestBattleSquad,
  hitTestWall,
  renderBattleScene,
  screenToBattleWorld,
  type BattleCamera,
} from '../engine/battleRenderer';
import type { BattleConfig, BattleFormation, BattleOrder, BattleState, BattleStats } from '../types/game';

interface BattleViewProps {
  config: BattleConfig;
  showOnboarding: boolean;
  onDismissOnboarding: () => void;
  onBattleComplete: (result: 'victory' | 'defeat', stats: BattleStats) => void;
  onExitBattle: (phase: BattleState['phase'], stats: BattleStats) => void;
}

const ORDER_TOOLS: Array<{ id: BattleOrder; label: string; cls?: string }> = [
  { id: 'advance', label: 'Mover' },
  { id: 'attack', label: 'Atacar' },
  { id: 'charge', label: 'Carga', cls: 'order-charge' },
  { id: 'skirmish_carousel', label: 'Carrusel' },
  { id: 'mangudai_retreat', label: 'Mangudai', cls: 'order-mangudai' },
  { id: 'nerge_encircle', label: 'Cerco Nerge', cls: 'order-nerge' },
  { id: 'hold', label: 'Mantener' },
  { id: 'resupply', label: 'Remudas' },
];

const FORMATIONS: Array<{ id: BattleFormation; label: string }> = [
  { id: 'line', label: 'Línea' },
  { id: 'wedge', label: 'Cuña' },
  { id: 'loose', label: 'Disperso' },
  { id: 'shieldwall', label: 'Muro' },
];

const WEATHER_LABELS: Record<string, string> = {
  clear: 'Despejado',
  dust: 'Tormenta de polvo',
  rain: 'Lluvia',
  snow: 'Nieve',
};

function isMobileBattle(): boolean {
  return typeof window !== 'undefined' && (window.innerWidth <= 920 || window.innerHeight <= 520);
}

export function BattleView({
  config,
  showOnboarding,
  onDismissOnboarding,
  onBattleComplete,
  onExitBattle,
}: BattleViewProps) {
  const [state, setState] = useState<BattleState>(() => createBattleState(config));
  const [cam, setCam] = useState<BattleCamera>(() => {
    if (isMobileBattle()) {
      return { x: config.isSiege ? 920 : 880, y: BATTLE_WORLD_H / 2, zoom: 1.45 };
    }
    return defaultBattleCamera();
  });
  const [showGuide, setShowGuide] = useState(false);
  const [consoleTab, setConsoleTab] = useState<'orders' | 'form'>('orders');
  const [autoMode, setAutoMode] = useState<boolean>(() => isMobileBattle());
  const [inspectedEnemyId, setInspectedEnemyId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<BattleState>(state);
  const camRef = useRef<BattleCamera>(cam);
  const autoModeRef = useRef<boolean>(autoMode);
  stateRef.current = state;
  camRef.current = cam;
  autoModeRef.current = autoMode;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; cx: number; cy: number; moved: boolean }>({
    active: false, sx: 0, sy: 0, cx: 0, cy: 0, moved: false,
  });
  const pinchRef = useRef<{ active: boolean; startDist: number; startZoom: number }>({
    active: false, startDist: 1, startZoom: 1,
  });

  const commander = INITIAL_CHARACTERS.find((c) => c.id === config.playerCommanderId) ?? INITIAL_CHARACTERS[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'active') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setState((s) => ({ ...s, paused: !s.paused }));
      } else if (e.key === 'a' || e.key === 'A') {
        setState((s) => ({
          ...s,
          selectedSquadIds: s.squads.filter((sq) => sq.side === 'player' && sq.troops > 0).map((sq) => sq.id),
        }));
      } else if (e.key === 'h' || e.key === 'H') {
        setState((s) => toggleHoldFire(s, s.selectedSquadIds));
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const playerSquads = stateRef.current.squads.filter((sq) => sq.side === 'player');
        if (playerSquads[idx] && playerSquads[idx].troops > 0) {
          setState((s) => ({ ...s, selectedSquadIds: [playerSquads[idx].id] }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

    let lastTime = performance.now();
    let uiSyncAcc = 0;
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      let cur = stateRef.current;
      if (cur.phase === 'active' && !cur.paused) {
        const next = stepBattle(cur, dt);
        if (next.stats.wallsBreached > cur.stats.wallsBreached) audioEngine.playWallBreach();
        else if (next.stats.bouldersFired > cur.stats.bouldersFired) audioEngine.playTrebuchetFire();
        else if (next.stats.arrowsFired > cur.stats.arrowsFired && Math.random() < 0.35) audioEngine.playBowShot();
        stateRef.current = next;
        cur = next;
        uiSyncAcc += dt;
        if (uiSyncAcc >= 0.14 || cur.phase === 'ended') {
          uiSyncAcc = 0;
          setState(next);
        }
      }

      const ctx = canvas.getContext('2d');
      const rect = stageEl.getBoundingClientRect();
      if (ctx) renderBattleScene(ctx, rect.width, rect.height, cur, camRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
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
      const nextZoom = Math.max(0.75, Math.min(3.0, pinchRef.current.startZoom * (d / pinchRef.current.startDist)));
      setCam((c) => ({ ...c, zoom: nextZoom }));
      return;
    }

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.sx;
      const dy = e.clientY - dragRef.current.sy;
      if (Math.hypot(dx, dy) > 7) dragRef.current.moved = true;
      const scale = Math.min(rect.width / BATTLE_WORLD_W, rect.height / BATTLE_WORLD_H) * camRef.current.zoom;
      setCam((c) => ({
        ...c,
        x: Math.max(160, Math.min(BATTLE_WORLD_W - 160, dragRef.current.cx - dx / scale)),
        y: Math.max(120, Math.min(BATTLE_WORLD_H - 120, dragRef.current.cy - dy / scale)),
      }));
      return;
    }

    const scale = Math.min(rect.width / BATTLE_WORLD_W, rect.height / BATTLE_WORLD_H) * camRef.current.zoom;
    const hitRadius = Math.max(54, 28 / Math.max(0.15, scale));
    const { wx, wy } = screenToBattleWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height, camRef.current);
    const hit = hitTestBattleSquad(stateRef.current, wx, wy, hitRadius);
    if (hit?.id !== stateRef.current.hoveredSquadId) {
      setState((s) => ({ ...s, hoveredSquadId: hit?.id ?? null }));
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasPinch = pinchRef.current.active || pointersRef.current.size >= 2;
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size === 1) {
      const rem = Array.from(pointersRef.current.values())[0];
      pinchRef.current.active = false;
      dragRef.current = { active: true, sx: rem.x, sy: rem.y, cx: camRef.current.x, cy: camRef.current.y, moved: true };
      return;
    }

    const wasMoved = dragRef.current.moved || wasPinch;
    dragRef.current.active = false;
    pinchRef.current.active = false;
    if (wasMoved || e.button === 2 || e.type === 'pointercancel') return;
    applyCanvasClick(e.clientX, e.clientY, false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setCam((c) => ({ ...c, zoom: Math.max(0.75, Math.min(3.0, c.zoom + (e.deltaY < 0 ? 0.16 : -0.16))) }));
  };

  const applyCanvasClick = (clientX: number, clientY: number, isRightClick: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas || stateRef.current.phase !== 'active') return;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;

    // 1. Check minimap tap/click first -> jump camera without issuing orders
    const mm = getMinimapRect(rect.width, rect.height);
    if (!isRightClick && sx >= mm.x && sx <= mm.x + mm.w && sy >= mm.y && sy <= mm.y + mm.h) {
      const targetX = ((sx - mm.x) / mm.w) * BATTLE_WORLD_W;
      const targetY = ((sy - mm.y) / mm.h) * BATTLE_WORLD_H;
      setCam((c) => ({
        ...c,
        x: Math.max(160, Math.min(BATTLE_WORLD_W - 160, targetX)),
        y: Math.max(120, Math.min(BATTLE_WORLD_H - 120, targetY)),
      }));
      return;
    }

    const scale = Math.min(rect.width / BATTLE_WORLD_W, rect.height / BATTLE_WORLD_H) * camRef.current.zoom;
    const hitRadius = Math.max(58, 30 / Math.max(0.15, scale));
    const { wx, wy } = screenToBattleWorld(sx, sy, rect.width, rect.height, camRef.current);
    const hitSq = hitTestBattleSquad(stateRef.current, wx, wy, hitRadius);
    const hitWallId = hitTestWall(stateRef.current, wx, wy);

    if (!isRightClick && hitSq && hitSq.side === 'player') {
      setState((s) => ({ ...s, selectedSquadIds: [hitSq.id] }));
      return;
    }

    if (hitSq && hitSq.side === 'enemy') {
      setInspectedEnemyId(hitSq.id);
    } else if (!isRightClick && !hitWallId) {
      setInspectedEnemyId(null);
    }

    const order: BattleOrder = isRightClick || autoModeRef.current
      ? hitSq?.side === 'enemy' || hitWallId
        ? 'attack'
        : 'advance'
      : stateRef.current.activeOrderTool;

    if (order === 'mangudai_retreat') audioEngine.playWhistlingArrow();
    else audioEngine.playUiClick();

    setState((s) =>
      issueSquadOrder(s, s.selectedSquadIds, order, wx, wy, hitSq?.side === 'enemy' ? hitSq.id : null, hitWallId),
    );
  };

  const handleAutoResolve = () => {
    audioEngine.playWarHorn();
    const res = autoResolveBattle(config);
    setState((s) => ({
      ...s,
      phase: 'ended',
      result: res.result,
      stats: res.stats,
    }));
  };

  const playerSquads = state.squads.filter((s) => s.side === 'player');
  const playerRemaining = playerSquads.reduce((sum, s) => sum + s.troops, 0);
  const enemyRemaining = state.squads.filter((s) => s.side === 'enemy').reduce((sum, s) => sum + s.troops, 0);
  const totalRem = Math.max(1, playerRemaining + enemyRemaining);
  const windDeg = Math.round((state.windAngle * 180) / Math.PI);

  const forecastTargetId = inspectedEnemyId ?? state.hoveredSquadId;
  const inspectedEnemy = forecastTargetId
    ? state.squads.find((s) => s.id === forecastTargetId && s.side === 'enemy' && s.isSpotted && s.troops > 0)
    : null;
  const forecast = inspectedEnemy ? getCombatForecast(state, state.selectedSquadIds, inspectedEnemy.id) : null;

  const selectedFirst = playerSquads.find((s) => state.selectedSquadIds.includes(s.id));

  const renderSpeedControls = () => (
    <>
      <button
        id="btn-battle-pause"
        className={`speed-btn ${state.paused ? 'active' : ''}`}
        onClick={() => setState((s) => ({ ...s, paused: !s.paused }))}
        title="Pausa táctica"
      >
        {state.paused ? <Play size={13} /> : <Pause size={13} />}
      </button>
      {([0.5, 1, 2, 3] as const).map((sp) => (
        <button
          key={sp}
          id={`btn-speed-${sp}`}
          className={`speed-btn ${!state.paused && state.speed === sp ? 'active' : ''}`}
          onClick={() => setState((s) => ({ ...s, paused: false, speed: sp }))}
        >
          {sp}x
        </button>
      ))}
    </>
  );

  return (
    <div className="battle-screen">
      <header className="battle-topbar">
        <div className="battle-title-block">
          <div className="battle-title">{config.title} ({config.year})</div>
          <div className="battle-sub">
            {config.location} · {WEATHER_LABELS[config.weather] ?? config.weather} · {Math.round(state.stats.elapsedSeconds)}s
            {config.isSiege && state.plazaCapture > 0 ? ` · Plaza ${Math.round(state.plazaCapture)}%` : ''}
          </div>
        </div>

        <div className="balance-bar-wrap">
          <div className="balance-counts">
            <span style={{ color: '#9bc7ec' }}>Mongoles: {playerRemaining}</span>
            <span style={{ color: '#ffb8b3' }}>Rivales: {enemyRemaining}</span>
          </div>
          <div className="balance-track">
            <div className="balance-player" style={{ width: `${(playerRemaining / totalRem) * 100}%` }} />
            <div className="balance-enemy" style={{ width: `${(enemyRemaining / totalRem) * 100}%` }} />
          </div>
        </div>

        <div className="battle-env-badges">
          <span className="tag tag-sky" title="El viento desplaza el alcance de las flechas">
            <Wind size={12} style={{ transform: `rotate(${windDeg}deg)` }} />
            {Math.round(state.windStrength * 100)}%
          </span>
          <button id="btn-battle-guide" className="btn btn-xs btn-ghost" onClick={() => setShowGuide((g) => !g)}>
            <HelpCircle size={13} /> Tácticas
          </button>
          <button
            id="btn-battle-exit"
            className="btn btn-xs btn-ghost"
            onClick={() => onExitBattle(state.phase, state.stats)}
          >
            <Flag size={13} /> {state.phase === 'active' && config.campaignContext ? 'Retirar' : 'Salir'}
          </button>
        </div>
      </header>

      <div ref={stageRef} className="battle-stage">
        <canvas
          ref={canvasRef}
          id="battle-canvas"
          className="battle-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onWheel={handleWheel}
          onContextMenu={(e) => {
            e.preventDefault();
            applyCanvasClick(e.clientX, e.clientY, true);
          }}
        />

        {/* Mobile Floating Pause/Speed Pill */}
        {state.phase === 'active' && (
          <div className="battle-time-pill-mobile" role="group" aria-label="Velocidad de batalla">
            {renderSpeedControls()}
          </div>
        )}

        {/* Battle Camera Controls */}
        <div className="map-zoom-controls">
          <button id="btn-bat-zoom-in" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.min(3.0, c.zoom + 0.25) }))} title="Acercar">
            <Plus size={14} />
          </button>
          <button id="btn-bat-zoom-out" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.75, c.zoom - 0.25) }))} title="Alejar">
            <Minus size={14} />
          </button>
          <button id="btn-bat-zoom-reset" className="btn btn-icon btn-xs" onClick={() => setCam(defaultBattleCamera())} title="Centrar campo">
            <Compass size={14} />
          </button>
        </div>

        {state.paused && state.phase === 'active' && (
          <div className="battle-paused-watermark">PAUSA TÁCTICA</div>
        )}

        {forecast && inspectedEnemy && state.phase === 'active' && (
          <div className="battle-forecast-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <strong style={{ color: 'var(--gold-pale)', fontSize: 12 }}>{inspectedEnemy.name}</strong>
              {inspectedEnemyId && (
                <button className="btn btn-xs btn-ghost" style={{ padding: '2px 5px' }} onClick={() => setInspectedEnemyId(null)}>
                  <X size={11} />
                </button>
              )}
            </div>
            <div style={{ color: 'var(--ink-muted)' }}>{forecast.attackerPowerLabel}</div>
            <div style={{ color: forecast.windDeltaPct >= 0 ? '#9bc97b' : '#e06d66' }}>{forecast.windLabel}</div>
            <div style={{ color: 'var(--ink-bone)' }}>{forecast.fatigueNote}</div>
            <div style={{ color: 'var(--gold-bright)' }}>
              Vuln. Mangudai: <strong>{forecast.mangudaiVulnerability}</strong>
            </div>
            {forecast.terrainLabels.map((tl) => (
              <div key={tl} style={{ color: '#9bc7ec' }}>• {tl}</div>
            ))}
            <div style={{ marginTop: 3, paddingTop: 4, borderTop: '1px solid var(--border-hair)', color: '#fff3d4' }}>
              Sugerencia: {forecast.recommendedOrder}
            </div>
            {inspectedEnemyId && (
              <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-xs btn-sky"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setState((s) => issueSquadOrder(s, s.selectedSquadIds, 'attack', inspectedEnemy.x, inspectedEnemy.y, inspectedEnemy.id, null));
                  }}
                >
                  Atacar
                </button>
                <button
                  className="btn btn-xs btn-crimson"
                  onClick={() => {
                    audioEngine.playWarHorn();
                    setState((s) => issueSquadOrder(s, s.selectedSquadIds, 'charge', inspectedEnemy.x, inspectedEnemy.y, inspectedEnemy.id, null));
                  }}
                >
                  Carga
                </button>
                <button
                  className="btn btn-xs btn-primary"
                  onClick={() => {
                    audioEngine.playWhistlingArrow();
                    setState((s) => issueSquadOrder(s, s.selectedSquadIds, 'mangudai_retreat', 240, inspectedEnemy.y, null, null));
                  }}
                >
                  Mangudai
                </button>
              </div>
            )}
          </div>
        )}

        {showOnboarding && state.phase === 'active' && !forecast && (
          <div className="battle-guide-pop" style={{ left: 10, right: 'auto', top: 48 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: 'var(--gold-bright)' }}>Guía Táctica 2.5D</strong>
              <button id="btn-close-battle-onboard" className="btn btn-xs btn-ghost" onClick={onDismissOnboarding}><X size={12} /></button>
            </div>
            <div>• Pellizca o usa `+ / -` para zoom; toca el minimapa para mover cámara.</div>
            <div>• Con <strong>Auto</strong> activo: toca el suelo para marchar o un enemigo para atacarlo y ver su pronóstico.</div>
            <div>• Toca dos veces una escuadra abajo para centrar la cámara en ella.</div>
          </div>
        )}

        {showGuide && (
          <div className="battle-guide-pop">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: 'var(--gold-pale)' }}>Manual Táctico</strong>
              <button className="btn btn-xs btn-ghost" onClick={() => setShowGuide(false)}><X size={12} /></button>
            </div>
            <div><strong>Espacio:</strong> Pausa · <strong>1–9:</strong> Escuadras · <strong>H:</strong> Alto el fuego.</div>
            <div><strong>Flanqueo:</strong> 1.55× daño (-8 moral) costado · 2.2× daño (-18 moral) retaguardia.</div>
            <div><strong>Formaciones:</strong> Cuña (+35% carga), Disperso (-35% flechas), Muro (+35% def.).</div>
            <div><strong>Asedio:</strong> Derriba puertas con trabuquetes o infantería y toma la Plaza Imperial.</div>
          </div>
        )}

        <div className="battle-hint-bar">
          Arrastrar: cámara · Rueda/pellizco: zoom · Clic minimapa: saltar · Espacio: Pausa · H: Alto fuego
        </div>

        {/* Pre-Battle Briefing Overlay */}
        {state.phase === 'briefing' && (
          <div className="briefing-overlay" role="dialog" aria-modal="true" aria-label="Informe de Batalla">
            <div className="briefing-card">
              <div className="briefing-hero">
                <img src={config.image} alt={config.title} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                <div className="briefing-hero-scrim" />
                <div className="briefing-hero-title">
                  <div className="chronicle-source">{config.location} · Año {config.year}</div>
                  <h2>{config.title}</h2>
                </div>
              </div>
              <div className="briefing-body">
                <p className="briefing-narrative">{config.historicalBriefing}</p>
                <div className="briefing-grid">
                  <div className="briefing-box">
                    <span className="drawer-section-label">Comandante y Habilidad</span>
                    <strong>{commander.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--ink-bone)' }}>{commander.skill.name}: {commander.skill.description}</div>
                  </div>
                  <div className="briefing-box">
                    <span className="drawer-section-label">Consejo Táctico</span>
                    <div style={{ fontSize: 12.5, color: '#9bc97b' }}>{config.tacticalTip}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    id="btn-briefing-back"
                    className="btn btn-ghost"
                    onClick={() => onExitBattle('briefing', state.stats)}
                  >
                    Volver
                  </button>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button id="btn-autoresolve-battle" className="btn btn-sky" onClick={handleAutoResolve}>
                      <Zap size={15} /> Autoresolver Rápido
                    </button>
                    <button
                      id="btn-start-battle"
                      className="btn btn-primary"
                      onClick={() => {
                        audioEngine.playWarHorn();
                        setState((s) => ({ ...s, phase: 'active' }));
                      }}
                    >
                      <Swords size={16} /> Comandar Batalla
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Post-Battle Report */}
        {state.phase === 'ended' && state.result && (
          <div className="briefing-overlay" role="dialog" aria-modal="true" aria-label="Resultado de la Batalla">
            <div className="briefing-card">
              <div className="briefing-body">
                <span className={`tag ${state.result === 'victory' ? 'tag-gold' : 'tag-crimson'}`} style={{ alignSelf: 'flex-start' }}>
                  {state.result === 'victory' ? 'VICTORIA BAJO EL CIELO AZUL' : 'RETIRADA TÁCTICA'}
                </span>
                <h2>{config.title}</h2>
                <p className="briefing-narrative">{config.historicalOutcome}</p>
                <div className="briefing-grid">
                  <div className="briefing-box">
                    <span className="drawer-section-label">Bajas</span>
                    <div>Mongoles perdidos: <strong>{state.stats.playerCasualties}</strong></div>
                    <div>Enemigos abatidos: <strong>{state.stats.enemyCasualties}</strong></div>
                  </div>
                  <div className="briefing-box">
                    <span className="drawer-section-label">Maestría Táctica</span>
                    <div>Flechas / Piedras: <strong>{state.stats.arrowsFired}</strong> / <strong>{state.stats.bouldersFired}</strong></div>
                    <div>Mangudai: <strong>{state.stats.mangudaiBaits}</strong> · Nerge: <strong>{state.stats.nergeEncirclements}</strong> · Brechas: <strong>{state.stats.wallsBreached}</strong></div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    id="btn-battle-continue"
                    className="btn btn-primary"
                    onClick={() => onBattleComplete(state.result!, state.stats)}
                  >
                    Continuar Crónica
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tactical Console Bottom */}
      <footer className="battle-console">
        <div className="console-orders-row">
          <div className="console-tab-switch">
            <button
              id="btn-console-tab-orders"
              className={`speed-btn ${consoleTab === 'orders' ? 'active' : ''}`}
              onClick={() => setConsoleTab('orders')}
            >
              Órdenes
            </button>
            <button
              id="btn-console-tab-form"
              className={`speed-btn ${consoleTab === 'form' ? 'active' : ''}`}
              onClick={() => setConsoleTab('form')}
            >
              Formac.
            </button>
          </div>

          <div className={`order-palette ${consoleTab === 'form' ? 'tab-form' : 'tab-orders'}`}>
            <button
              id="btn-order-auto"
              className={`order-btn order-action-item ${autoMode ? 'active' : ''}`}
              onClick={() => setAutoMode((a) => !a)}
              title="Tocar suelo = mover · Tocar enemigo/muralla = atacar"
            >
              Auto
            </button>
            {ORDER_TOOLS.map((tool) => (
              <button
                key={tool.id}
                id={`btn-order-${tool.id}`}
                className={`order-btn order-action-item ${tool.cls ?? ''} ${!autoMode && state.activeOrderTool === tool.id ? 'active' : ''}`}
                onClick={() => {
                  setAutoMode(false);
                  setState((s) => ({ ...s, activeOrderTool: tool.id }));
                }}
              >
                {tool.id === 'attack' && <Crosshair size={12} />}
                {tool.id === 'hold' && <Shield size={12} />}
                {tool.id === 'resupply' && <RefreshCw size={12} />}
                {tool.label}
              </button>
            ))}

            <span className="order-sep" style={{ width: 1, height: 22, background: 'var(--border-hair)', margin: '0 2px' }} />

            <div className="console-formation-group">
              {FORMATIONS.map((fm) => (
                <button
                  key={fm.id}
                  id={`btn-form-${fm.id}`}
                  className={`order-btn ${selectedFirst?.formation === fm.id ? 'active' : ''}`}
                  onClick={() => setState((s) => setSquadFormation(s, s.selectedSquadIds, fm.id))}
                  title={`Cambiar formación a ${fm.label}`}
                >
                  {fm.label}
                </button>
              ))}

              <button
                id="btn-order-holdfire"
                className="order-btn"
                onClick={() => setState((s) => toggleHoldFire(s, s.selectedSquadIds))}
                title="Conservar flechas (Tecla H)"
              >
                Alto Fuego (H)
              </button>

              <button
                id="btn-commander-skill"
                className="btn btn-xs btn-primary"
                style={{ minHeight: 34, whiteSpace: 'nowrap', flexShrink: 0 }}
                title={`${commander.skill.name}: ${commander.skill.description}`}
                disabled={state.commanderCooldown > 0 || state.phase !== 'active'}
                onClick={() => {
                  audioEngine.playWarHorn();
                  setState((s) => activateCommanderSkill(s).state);
                }}
              >
                <Sparkles size={13} />
                {state.commanderCooldown > 0 ? `${Math.ceil(state.commanderCooldown)}s` : commander.skill.name}
              </button>
            </div>
          </div>

          <div className="time-controls">
            {renderSpeedControls()}
          </div>
        </div>

        <div className="squad-cards-row">
          <button
            id="btn-select-all-squads"
            className="squad-card"
            style={{ minWidth: 64, alignItems: 'center', justifyContent: 'center' }}
            onClick={() =>
              setState((s) => ({
                ...s,
                selectedSquadIds: s.squads.filter((sq) => sq.side === 'player' && sq.troops > 0).map((sq) => sq.id),
              }))
            }
          >
            <strong style={{ fontSize: 11, color: 'var(--gold-pale)' }}>Todas</strong>
            <span className="squad-hotkey">(A)</span>
          </button>

          {playerSquads.map((sq, idx) => {
            const st = UNIT_STATS[sq.archetype];
            const selected = state.selectedSquadIds.includes(sq.id);
            const destroyed = sq.troops <= 0;
            return (
              <button
                key={sq.id}
                id={`btn-squad-${idx + 1}`}
                disabled={destroyed}
                className={`squad-card ${selected ? 'selected' : ''} ${sq.isRouting ? 'routing' : ''} ${destroyed ? 'destroyed' : ''}`}
                onClick={() => {
                  if (selected && state.selectedSquadIds.length === 1) {
                    setCam((c) => ({ ...c, x: sq.x, y: sq.y, zoom: Math.max(1.35, c.zoom) }));
                  } else {
                    setState((s) => ({ ...s, selectedSquadIds: [sq.id] }));
                  }
                }}
                onDoubleClick={() => setCam((c) => ({ ...c, x: sq.x, y: sq.y, zoom: Math.max(1.35, c.zoom) }))}
                title="1 toque: seleccionar · 2.º toque: enfocar cámara"
              >
                <div className="squad-card-top">
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{st.shortName}</span>
                  <span className="squad-hotkey">[{idx + 1}]</span>
                </div>
                <div className="squad-bar-group">
                  <div className="micro-bar"><div className="micro-bar-fill fill-hp" style={{ width: `${(sq.hp / sq.maxHp) * 100}%` }} /></div>
                  <div className="micro-bar"><div className="micro-bar-fill fill-morale" style={{ width: `${sq.morale}%` }} /></div>
                  {st.isRanged && (
                    <div className="micro-bar"><div className="micro-bar-fill fill-ammo" style={{ width: `${(sq.ammo / Math.max(1, sq.maxAmmo)) * 100}%` }} /></div>
                  )}
                </div>
                <div className="squad-meta-foot">
                  <span>{sq.troops}/{sq.maxTroops}</span>
                  <span>F:{Math.round(sq.fatigue)}%</span>
                  {st.isRanged && <span>Fl:{Math.floor(sq.ammo)}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
