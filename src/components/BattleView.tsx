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
  onRetreatToMenu: () => void;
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

export function BattleView({
  config,
  showOnboarding,
  onDismissOnboarding,
  onBattleComplete,
  onRetreatToMenu,
}: BattleViewProps) {
  const [state, setState] = useState<BattleState>(() => createBattleState(config));
  const [cam, setCam] = useState<BattleCamera>(() => defaultBattleCamera());
  const [showGuide, setShowGuide] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<BattleState>(state);
  const camRef = useRef<BattleCamera>(cam);
  stateRef.current = state;
  camRef.current = cam;

  const dragRef = useRef<{ active: boolean; sx: number; sy: number; cx: number; cy: number; moved: boolean }>({
    active: false, sx: 0, sy: 0, cx: 0, cy: 0, moved: false,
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
      if (Math.hypot(dx, dy) > 7) dragRef.current.moved = true;
      const baseScale = Math.min(rect.width / BATTLE_WORLD_W, rect.height / BATTLE_WORLD_H) * cam.zoom;
      setCam((c) => ({
        ...c,
        x: Math.max(200, Math.min(BATTLE_WORLD_W - 200, dragRef.current.cx - dx / baseScale)),
        y: Math.max(150, Math.min(BATTLE_WORLD_H - 150, dragRef.current.cy - dy / baseScale)),
      }));
      return;
    }
    const { wx, wy } = screenToBattleWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height, cam);
    const hit = hitTestBattleSquad(stateRef.current, wx, wy);
    if (hit?.id !== stateRef.current.hoveredSquadId) {
      setState((s) => ({ ...s, hoveredSquadId: hit?.id ?? null }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || e.button === 2) return;
    applyCanvasClick(e.clientX, e.clientY, false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setCam((c) => ({ ...c, zoom: Math.max(0.75, Math.min(2.4, c.zoom + (e.deltaY < 0 ? 0.16 : -0.16))) }));
  };

  const applyCanvasClick = (clientX: number, clientY: number, isRightClick: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas || stateRef.current.phase !== 'active') return;
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = screenToBattleWorld(clientX - rect.left, clientY - rect.top, rect.width, rect.height, cam);
    const hitSq = hitTestBattleSquad(stateRef.current, wx, wy);
    const hitWallId = hitTestWall(stateRef.current, wx, wy);

    if (!isRightClick && hitSq && hitSq.side === 'player') {
      setState((s) => ({ ...s, selectedSquadIds: [hitSq.id] }));
      return;
    }

    const order: BattleOrder = isRightClick
      ? hitSq?.side === 'enemy'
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

  const hoveredEnemy = state.hoveredSquadId
    ? state.squads.find((s) => s.id === state.hoveredSquadId && s.side === 'enemy' && s.isSpotted)
    : null;
  const forecast = hoveredEnemy ? getCombatForecast(state, state.selectedSquadIds, hoveredEnemy.id) : null;

  const selectedFirst = playerSquads.find((s) => state.selectedSquadIds.includes(s.id));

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
            Viento {Math.round(state.windStrength * 100)}%
          </span>
          <button id="btn-battle-guide" className="btn btn-xs btn-ghost" onClick={() => setShowGuide((g) => !g)}>
            <HelpCircle size={13} /> Tácticas
          </button>
          <button id="btn-battle-exit" className="btn btn-xs btn-ghost" onClick={onRetreatToMenu}>
            <Flag size={13} /> Salir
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
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          onContextMenu={(e) => {
            e.preventDefault();
            applyCanvasClick(e.clientX, e.clientY, true);
          }}
        />

        {/* Battle Camera Controls */}
        <div className="map-zoom-controls">
          <button id="btn-bat-zoom-in" className="btn btn-icon btn-xs" onClick={() => setCam((c) => ({ ...c, zoom: Math.min(2.4, c.zoom + 0.25) }))} title="Acercar">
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
          <div className="battle-paused-watermark">PAUSA TÁCTICA · ESPACIO</div>
        )}

        {forecast && hoveredEnemy && state.phase === 'active' && (
          <div
            style={{
              position: 'absolute', top: 12, left: 12, zIndex: 18, width: 290, padding: '10px 12px',
              borderRadius: 6, background: 'rgba(20, 15, 11, 0.94)', border: '1px solid var(--gold-bright)',
              boxShadow: 'var(--shadow-panel)', fontSize: 11.5, pointerEvents: 'none',
            }}
          >
            <strong style={{ color: 'var(--gold-pale)' }}>{hoveredEnemy.name}</strong>
            <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{forecast.attackerPowerLabel}</div>
            <div style={{ color: forecast.windDeltaPct >= 0 ? '#9bc97b' : '#e06d66', marginTop: 4 }}>{forecast.windLabel}</div>
            <div style={{ color: 'var(--ink-bone)', marginTop: 2 }}>{forecast.fatigueNote}</div>
            <div style={{ color: 'var(--gold-bright)', marginTop: 2 }}>
              Vuln. señuelo Mangudai: <strong>{forecast.mangudaiVulnerability}</strong>
            </div>
            {forecast.terrainLabels.map((tl) => (
              <div key={tl} style={{ color: '#9bc7ec', marginTop: 2 }}>• {tl}</div>
            ))}
            <div style={{ marginTop: 5, paddingTop: 5, borderTop: '1px solid var(--border-hair)', color: '#fff3d4' }}>
              Sugerencia: {forecast.recommendedOrder}
            </div>
          </div>
        )}

        {showOnboarding && state.phase === 'active' && !forecast && (
          <div className="battle-guide-pop" style={{ left: 12, right: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: 'var(--gold-bright)' }}>Simulación Dura 2.5D · Claves</strong>
              <button id="btn-close-battle-onboard" className="btn btn-xs btn-ghost" onClick={onDismissOnboarding}><X size={11} /></button>
            </div>
            <div>• Arrastra o usa la rueda para <strong>hacer zoom y mover la cámara</strong>.</div>
            <div>• Usa <strong>Cuña / Disperso / Muro</strong> para cambiar la formación táctica.</div>
            <div>• <strong>Flanquear o atacar por la espalda</strong> multiplica daño y rompe la moral.</div>
            <div>• En asedios, abre brecha y captura la <strong>Plaza Imperial</strong> interior.</div>
          </div>
        )}

        {showGuide && (
          <div className="battle-guide-pop">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: 'var(--gold-pale)' }}>Manual Táctico</strong>
              <button className="btn btn-xs btn-ghost" onClick={() => setShowGuide(false)}><X size={12} /></button>
            </div>
            <div><strong>Espacio:</strong> Pausa · <strong>1–9:</strong> Escuadras · <strong>Doble clic:</strong> Enfocar cámara · <strong>H:</strong> Alto el fuego.</div>
            <div><strong>Flanqueo:</strong> 1.55× daño (-8 moral) por costado · 2.2× daño (-18 moral) por retaguardia.</div>
            <div><strong>Formaciones:</strong> Cuña (+35% carga), Disperso (-35% flechas), Muro (+35% defensa cuerpo a cuerpo).</div>
            <div><strong>Asedio:</strong> Los enemigos tras la muralla no se ven hasta acercarte o disparar. Toma la Plaza Imperial para vencer.</div>
          </div>
        )}

        <div className="battle-hint-bar">
          Arrastrar: cámara · Rueda: zoom · Clic izq.: ordenar · Clic der.: ataque/marcha · Espacio: Pausa · H: Alto fuego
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
                  <button id="btn-briefing-back" className="btn btn-ghost" onClick={onRetreatToMenu}>Volver</button>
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
          <div className="order-palette">
            {ORDER_TOOLS.map((tool) => (
              <button
                key={tool.id}
                id={`btn-order-${tool.id}`}
                className={`order-btn ${tool.cls ?? ''} ${state.activeOrderTool === tool.id ? 'active' : ''}`}
                onClick={() => setState((s) => ({ ...s, activeOrderTool: tool.id }))}
              >
                {tool.id === 'attack' && <Crosshair size={12} />}
                {tool.id === 'hold' && <Shield size={12} />}
                {tool.id === 'resupply' && <RefreshCw size={12} />}
                {tool.label}
              </button>
            ))}

            <span style={{ width: 1, height: 22, background: 'var(--border-hair)', margin: '0 2px' }} />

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

          <div className="time-controls">
            <button
              id="btn-battle-pause"
              className={`speed-btn ${state.paused ? 'active' : ''}`}
              onClick={() => setState((s) => ({ ...s, paused: !s.paused }))}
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
          </div>
        </div>

        <div className="squad-cards-row">
          <button
            id="btn-select-all-squads"
            className="squad-card"
            style={{ minWidth: 70, alignItems: 'center', justifyContent: 'center' }}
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
                onClick={() => setState((s) => ({ ...s, selectedSquadIds: [sq.id] }))}
                onDoubleClick={() => setCam((c) => ({ ...c, x: sq.x, y: sq.y, zoom: Math.max(1.3, c.zoom) }))}
                title="Clic: seleccionar · Doble clic: enfocar cámara"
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
