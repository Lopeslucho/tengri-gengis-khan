import { INITIAL_CHARACTERS } from '../data/characters';
import { FACTIONS } from '../data/factions';
import { UNIT_STATS } from '../data/units';
import type {
  BattleConfig,
  BattleModifiers,
  BattleOrder,
  BattleSquad,
  BattleState,
  CombatForecast,
  TerrainFeature,
  WallSegment,
} from '../types/game';

export const BATTLE_WORLD_W = 1120;
export const BATTLE_WORLD_H = 660;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function defaultModifiers(override?: Partial<BattleModifiers>): BattleModifiers {
  return {
    quiverBonus: 0,
    windPenaltyReduction: 0,
    fatigueRateMultiplier: 1,
    ambushShockBonus: 0,
    moraleBonus: 0,
    nergeBonus: 0,
    siegeDamageMultiplier: 1,
    siegeReloadMultiplier: 1,
    fireBombsUnlocked: false,
    sabotagedWalls: false,
    defenderMoralePenalty: 0,
    ...override,
  };
}

export function createBattleState(config: BattleConfig): BattleState {
  const mods = defaultModifiers(config.modifiers);
  const pFaction = FACTIONS[config.playerFaction];
  const eFaction = FACTIONS[config.enemyFaction];

  const makeSquad = (
    item: BattleConfig['playerForces'][number],
    side: 'player' | 'enemy',
    idx: number,
  ): BattleSquad => {
    const s = UNIT_STATS[item.archetype];
    const maxTroops = item.count ?? s.squadSize;
    const maxHp = maxTroops * s.hpPerTroop;
    const maxAmmo = s.isRanged ? s.maxAmmo + (side === 'player' && !s.isSiege ? mods.quiverBonus : 0) : 0;
    const baseMorale = clamp(
      s.moraleBase + (side === 'player' ? mods.moraleBonus : -(mods.defenderMoralePenalty ?? 0)),
      25,
      100,
    );
    const defaultX = side === 'player' ? 220 + (idx % 2) * 85 : 790 + (idx % 2) * 75;
    const defaultY = 140 + (idx % 5) * 95;
    const x = item.x ?? defaultX;
    const y = item.y ?? defaultY;
    const f = side === 'player' ? pFaction : eFaction;
    return {
      id: `${side}_${idx}_${item.archetype}`,
      name: item.name,
      side,
      factionId: f.id,
      archetype: item.archetype,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: side === 'player' ? 0 : Math.PI,
      troops: maxTroops,
      maxTroops,
      hp: maxHp,
      maxHp,
      morale: baseMorale,
      fatigue: 0,
      ammo: maxAmmo,
      maxAmmo,
      reloadTimer: 0.4 + (idx % 3) * 0.25,
      holdFire: false,
      order: side === 'player' ? (s.isRanged && !s.isSiege ? 'skirmish_carousel' : 'hold') : 'hold',
      targetX: x,
      targetY: y,
      targetSquadId: null,
      targetWallId: null,
      waypoints: [],
      isConcealed: false,
      isBaited: false,
      baitedBySquadId: null,
      baitTimer: 0,
      isEncircled: false,
      isRouting: false,
      ambushCooldown: 0,
      engagements: 0,
      kills: 0,
      arrowsFired: 0,
      color: side === 'player' ? '#2b6cb0' : f.primaryColor,
      accentColor: side === 'player' ? '#e3bf76' : f.secondaryColor,
      veterancy: item.veterancy ?? 20,
      seed: (idx + 1) * 1.618,
    };
  };

  const squads: BattleSquad[] = [
    ...config.playerForces.map((p, idx) => makeSquad(p, 'player', idx)),
    ...config.enemyForces.map((e, idx) => makeSquad(e, 'enemy', idx)),
  ];

  const walls: WallSegment[] = (config.walls ?? []).map((w) => ({
    ...w,
    breached: w.hp <= 0,
    fireCooldown: 2.5,
  }));

  const pStart = squads.filter((s) => s.side === 'player').reduce((sum, s) => sum + s.maxTroops, 0);
  const eStart = squads.filter((s) => s.side === 'enemy').reduce((sum, s) => sum + s.maxTroops, 0);

  return {
    config,
    modifiers: mods,
    worldWidth: BATTLE_WORLD_W,
    worldHeight: BATTLE_WORLD_H,
    phase: 'briefing',
    result: null,
    paused: false,
    speed: 1,
    time: 0,
    windAngle: config.windAngle,
    windStrength: config.windStrength,
    squads,
    walls,
    projectiles: [],
    particles: [],
    callouts: [],
    supplyCamp: { x: 88, y: 330, radius: 74, ammoPool: 900, maxAmmoPool: 900 },
    selectedSquadIds: squads.filter((s) => s.side === 'player').map((s) => s.id),
    hoveredSquadId: null,
    activeOrderTool: 'advance',
    commanderCooldown: 0,
    commanderActiveTimer: 0,
    stats: {
      playerStartTroops: pStart,
      enemyStartTroops: eStart,
      playerCasualties: 0,
      enemyCasualties: 0,
      arrowsFired: 0,
      bouldersFired: 0,
      parthianVolleys: 0,
      mangudaiBaits: 0,
      ambushesTriggered: 0,
      nergeEncirclements: 0,
      wallsBreached: 0,
      remountsCompleted: 0,
      elapsedSeconds: 0,
    },
  };
}

export function getTerrainAt(terrain: TerrainFeature[], x: number, y: number): {
  inForest: boolean;
  onHill: boolean;
  inRiver: boolean;
} {
  let inForest = false;
  let onHill = false;
  let inRiver = false;
  let onFord = false;

  for (const t of terrain) {
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
      if (t.type === 'forest') inForest = true;
      if (t.type === 'hill') onHill = true;
      if (t.type === 'river') inRiver = true;
      if (t.type === 'ford') onFord = true;
    }
  }
  return { inForest, onHill, inRiver: inRiver && !onFord };
}

/**
 * Wind ballistic modifier along a firing direction angle.
 * Positive dot = tailwind (longer range, higher damage); negative = headwind.
 */
export function computeWindFactor(
  windAngle: number,
  windStrength: number,
  fireAngle: number,
  windPenaltyReduction = 0,
): { rangeMult: number; damageMult: number; alignment: number } {
  const alignment = Math.cos(fireAngle - windAngle); // -1..+1
  if (alignment >= 0) {
    return {
      rangeMult: 1 + alignment * windStrength * 0.22,
      damageMult: 1 + alignment * windStrength * 0.12,
      alignment,
    };
  }
  const penaltyScale = 1 - windPenaltyReduction;
  return {
    rangeMult: Math.max(0.75, 1 + alignment * windStrength * 0.2 * penaltyScale),
    damageMult: Math.max(0.8, 1 + alignment * windStrength * 0.15 * penaltyScale),
    alignment,
  };
}

export function computeEffectiveRange(state: BattleState, squad: BattleSquad, targetAngle: number): number {
  const s = UNIT_STATS[squad.archetype];
  if (!s.isRanged) return 0;
  const terr = getTerrainAt(state.config.terrain, squad.x, squad.y);
  const wind = computeWindFactor(
    state.windAngle,
    state.windStrength,
    targetAngle,
    squad.side === 'player' ? state.modifiers.windPenaltyReduction : 0,
  );
  const hillMult = terr.onHill ? 1.18 : 1;
  return s.range * wind.rangeMult * hillMult;
}

export function getCombatForecast(state: BattleState, attackerIds: string[], enemySquadId: string): CombatForecast | null {
  const target = state.squads.find((s) => s.id === enemySquadId && s.troops > 0);
  const attackers = state.squads.filter((s) => attackerIds.includes(s.id) && s.troops > 0);
  if (!target || attackers.length === 0) return null;
  const lead = attackers[0];
  const leadStats = UNIT_STATS[lead.archetype];
  const targetStats = UNIT_STATS[target.archetype];
  const angle = Math.atan2(target.y - lead.y, target.x - lead.x);
  const wind = computeWindFactor(state.windAngle, state.windStrength, angle, state.modifiers.windPenaltyReduction);
  const windPct = Math.round((wind.rangeMult - 1) * 100);
  const aTerr = getTerrainAt(state.config.terrain, lead.x, lead.y);
  const tTerr = getTerrainAt(state.config.terrain, target.x, target.y);

  const terrainLabels: string[] = [];
  if (aTerr.onHill) terrainLabels.push('Atacante en colina (+18% alcance / +25% carga)');
  if (aTerr.inForest) terrainLabels.push('Atacante en bosque (sigilo)');
  if (tTerr.inForest) terrainLabels.push('Defensor en bosque (-30% daño flecha)');
  if (tTerr.inRiver) terrainLabels.push('Defensor vadeando río (vulnerable)');

  const avgFatigue = Math.round(attackers.reduce((sum, s) => sum + s.fatigue, 0) / attackers.length);
  const attackerTroops = attackers.reduce((sum, s) => sum + s.troops, 0);
  const angleDiff = Math.abs(Math.atan2(Math.sin(angle - target.angle), Math.cos(angle - target.angle)));
  const isFlanking = angleDiff < 1.3; // Hitting rear/flank

  const mangudaiVuln: CombatForecast['mangudaiVulnerability'] =
    targetStats.discipline <= 45 ? 'Alta' : targetStats.discipline <= 70 ? 'Media' : 'Baja';

  let recommendedOrder = 'Carga o ataque directo';
  if (targetStats.isElephant) recommendedOrder = 'Fuego silbante / bombas para provocar pánico';
  else if (mangudaiVuln === 'Alta' && leadStats.canParthianShot) recommendedOrder = 'Retirada Mangudai hacia emboscada';
  else if (attackers.length >= 2) recommendedOrder = 'Gran Cerco Nerge (doble envolvente)';
  else if (leadStats.canParthianShot) recommendedOrder = 'Carrusel de flechas a favor del viento';

  return {
    attackerPowerLabel: `${attackerTroops} vs ${target.troops} efectivos`,
    windLabel: windPct >= 4 ? `Viento a favor (+${windPct}%)` : windPct <= -4 ? `Viento en contra (${windPct}%)` : 'Viento lateral',
    windDeltaPct: windPct,
    terrainLabels,
    fatigueNote: avgFatigue >= 65 ? `¡Fatiga alta (${avgFatigue}%)! Considera rotar al Campamento.` : `Fatiga media: ${avgFatigue}%`,
    mangudaiVulnerability: mangudaiVuln,
    recommendedOrder,
    isFlanking,
  };
}

export function issueSquadOrder(
  state: BattleState,
  squadIds: string[],
  order: BattleOrder,
  x: number,
  y: number,
  targetSquadId: string | null = null,
  targetWallId: string | null = null,
): BattleState {
  const next = cloneShallowBattle(state);
  const selected = next.squads.filter((s) => squadIds.includes(s.id) && s.side === 'player' && !s.isRouting && s.troops > 0);
  if (selected.length === 0) return next;

  if (order === 'nerge_encircle' && selected.length >= 2) {
    // Double-envelopment pincer waypoints around (x, y)
    const radius = 155;
    selected.forEach((sq, i) => {
      const sideSign = i % 2 === 0 ? -1 : 1;
      const spread = Math.floor(i / 2) * 0.48;
      const flankAngle = sideSign * (Math.PI * 0.58 + spread);
      const midX = clamp(x + Math.cos(flankAngle) * radius, 40, next.worldWidth - 40);
      const midY = clamp(y + Math.sin(flankAngle) * radius, 40, next.worldHeight - 40);
      const rearX = clamp(x + Math.cos(sideSign * Math.PI * 0.85) * (radius * 0.88), 40, next.worldWidth - 40);
      const rearY = clamp(y + Math.sin(sideSign * Math.PI * 0.85) * (radius * 0.88), 40, next.worldHeight - 40);
      sq.order = 'nerge_encircle';
      sq.waypoints = [{ x: midX, y: midY }, { x: rearX, y: rearY }];
      sq.targetX = midX;
      sq.targetY = midY;
      sq.targetSquadId = targetSquadId;
      sq.targetWallId = null;
    });
    addCallout(next, x, y - 24, '¡Maniobra Nerge!', '#63b3ed');
    return next;
  }

  selected.forEach((sq, i) => {
    const offsetY = (i - (selected.length - 1) / 2) * 48;
    sq.order = order;
    sq.waypoints = [];
    sq.targetSquadId = targetSquadId;
    sq.targetWallId = targetWallId;
    if (order === 'resupply') {
      sq.targetX = next.supplyCamp.x + (Math.random() - 0.5) * 24;
      sq.targetY = next.supplyCamp.y + offsetY * 0.5;
    } else {
      sq.targetX = clamp(x, 36, next.worldWidth - 36);
      sq.targetY = clamp(y + (order === 'advance' || order === 'hold' ? offsetY : 0), 36, next.worldHeight - 36);
    }
  });

  if (order === 'mangudai_retreat') {
    addCallout(next, selected[0].x, selected[0].y - 26, '¡Retirada Fingida Mangudai!', '#f0c96e');
  } else if (order === 'resupply') {
    addCallout(next, next.supplyCamp.x, next.supplyCamp.y - 40, 'Regreso a Remudas', '#9bc97b');
  }
  return next;
}

export function toggleHoldFire(state: BattleState, squadIds: string[]): BattleState {
  const next = cloneShallowBattle(state);
  const targets = next.squads.filter((s) => squadIds.includes(s.id) && s.side === 'player');
  if (targets.length === 0) return next;
  const anyFiring = targets.some((t) => !t.holdFire);
  targets.forEach((t) => {
    t.holdFire = anyFiring;
  });
  addCallout(
    next,
    targets[0].x,
    targets[0].y - 28,
    anyFiring ? 'Alto el fuego (ahorrar flechas)' : 'Fuego libre',
    anyFiring ? '#dfb872' : '#9bc97b',
  );
  return next;
}

export function activateCommanderSkill(state: BattleState): { state: BattleState; triggered: boolean; skillName?: string } {
  if (state.commanderCooldown > 0 || state.phase !== 'active') return { state, triggered: false };
  const cmd = INITIAL_CHARACTERS.find((c) => c.id === state.config.playerCommanderId) ?? INITIAL_CHARACTERS[0];
  const next = cloneShallowBattle(state);
  next.commanderCooldown = cmd.skill.cooldown;
  next.commanderActiveTimer = 14;

  const anchor = next.squads.find((s) => s.side === 'player' && s.troops > 0);
  if (anchor) addCallout(next, anchor.x, anchor.y - 38, `¡${cmd.skill.name}!`, '#f2d99d');

  for (const sq of next.squads) {
    if (sq.side === 'player' && sq.troops > 0) {
      if (cmd.skill.effect === 'rally_morale') {
        sq.morale = clamp(sq.morale + 32, 0, 100);
        sq.isRouting = false;
        sq.fatigue = Math.max(0, sq.fatigue - 20);
      } else if (cmd.skill.effect === 'nerge_surge' || cmd.skill.effect === 'shock_fury') {
        sq.morale = clamp(sq.morale + 18, 0, 100);
        sq.fatigue = Math.max(0, sq.fatigue - 16);
      } else if (cmd.skill.effect === 'eagle_eye') {
        sq.morale = clamp(sq.morale + 14, 0, 100);
      }
    } else if (sq.side === 'enemy' && sq.troops > 0) {
      if (cmd.skill.effect === 'bait_aura' && UNIT_STATS[sq.archetype].discipline <= 78) {
        sq.isBaited = true;
        sq.baitTimer = 10;
        sq.baitedBySquadId = anchor?.id ?? null;
        next.stats.mangudaiBaits++;
        addCallout(next, sq.x, sq.y - 26, '¡Cae en el señuelo!', '#e29659');
      } else if (cmd.skill.effect === 'fire_barrage') {
        sq.morale = clamp(sq.morale - 22, 0, 100);
        if (UNIT_STATS[sq.archetype].isElephant) {
          sq.isPanickedElephant = true;
          addCallout(next, sq.x, sq.y - 30, '¡Elefantes en pánico!', '#ff9985');
        }
      }
    }
  }
  return { state: next, triggered: true, skillName: cmd.skill.name };
}

function addCallout(state: BattleState, x: number, y: number, text: string, color: string): void {
  state.callouts.push({ id: `co_${Math.random().toString(36).slice(2, 8)}`, x, y, text, color, life: 2.2, maxLife: 2.2 });
}

function cloneShallowBattle(state: BattleState): BattleState {
  return {
    ...state,
    squads: state.squads.map((s) => ({ ...s, waypoints: [...s.waypoints] })),
    walls: state.walls.map((w) => ({ ...w })),
    projectiles: [...state.projectiles],
    particles: [...state.particles],
    callouts: [...state.callouts],
    stats: { ...state.stats },
    supplyCamp: { ...state.supplyCamp },
  };
}

function isBlockedByWall(walls: WallSegment[], x: number, y: number): WallSegment | null {
  for (const w of walls) {
    if (w.breached) continue;
    if (x >= w.x - 16 && x <= w.x + w.w + 16 && y >= w.y - 12 && y <= w.y + w.h + 12) return w;
  }
  return null;
}

/**
 * Core deterministic real-time tactical battle step (called at ~60fps or in Vitest).
 */
export function stepBattle(state: BattleState, rawDt: number): BattleState {
  if (state.phase !== 'active' || state.paused) return state;
  const dt = Math.min(0.1, rawDt) * state.speed;
  const next = cloneShallowBattle(state);
  next.time += dt;
  next.stats.elapsedSeconds += dt;
  next.commanderCooldown = Math.max(0, next.commanderCooldown - dt);
  next.commanderActiveTimer = Math.max(0, next.commanderActiveTimer - dt);

  // Subtle natural wind shift over solemn battles
  next.windAngle += Math.sin(next.time * 0.08) * 0.015 * dt;

  // 1. Update concealment, ambush triggers, encirclement (Nerge) & routing
  for (const sq of next.squads) {
    if (sq.troops <= 0) continue;
    sq.ambushCooldown = Math.max(0, sq.ambushCooldown - dt);
    const terr = getTerrainAt(next.config.terrain, sq.x, sq.y);
    const speedMag = Math.hypot(sq.vx, sq.vy);
    sq.isConcealed = terr.inForest && speedMag < 18 && !sq.isRouting;

    if (sq.morale <= 12 && !sq.isRouting) {
      sq.isRouting = true;
      addCallout(next, sq.x, sq.y - 24, sq.side === 'enemy' ? '¡Huye en pánico!' : '¡Escuadra rota!', '#e06d66');
    } else if (sq.isRouting && sq.morale >= 35) {
      sq.isRouting = false;
    }

    // Check Nerge encirclement (enemy surrounded by player squads in >= 3 quadrants)
    if (sq.side === 'enemy') {
      const quadrants = new Set<number>();
      for (const p of next.squads) {
        if (p.side !== 'player' || p.troops <= 0) continue;
        const d = dist(p.x, p.y, sq.x, sq.y);
        if (d <= 220) {
          const ang = Math.atan2(p.y - sq.y, p.x - sq.x);
          quadrants.add(Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 4) % 4);
        }
      }
      const nowEncircled = quadrants.size >= 3;
      if (nowEncircled && !sq.isEncircled) {
        next.stats.nergeEncirclements++;
        addCallout(next, sq.x, sq.y - 30, '¡Atrapados en el Nerge!', '#63b3ed');
      }
      sq.isEncircled = nowEncircled;
      if (sq.isEncircled) {
        sq.morale = Math.max(0, sq.morale - (2.8 + next.modifiers.nergeBonus * 3.5) * dt);
      }
    }

    // Check Mangudai Ambush trigger against baited enemies
    if (sq.side === 'player' && sq.isConcealed && sq.ambushCooldown <= 0) {
      for (const e of next.squads) {
        if (e.side !== 'enemy' || e.troops <= 0) continue;
        if (e.isBaited && dist(sq.x, sq.y, e.x, e.y) <= 135) {
          const shock = 26 + next.modifiers.ambushShockBonus;
          e.morale = Math.max(0, e.morale - shock);
          e.fatigue = Math.min(100, e.fatigue + 14);
          sq.isConcealed = false;
          sq.order = 'charge';
          sq.targetSquadId = e.id;
          sq.ambushCooldown = 14;
          next.stats.ambushesTriggered++;
          addCallout(next, e.x, e.y - 34, `¡Emboscada Esteparia! (-${shock} moral)`, '#e29659');
          break;
        }
      }
    }
  }

  // 2. Squad AI, movement, fatigue, resupply & firing
  for (const sq of next.squads) {
    if (sq.troops <= 0) continue;
    const stats = UNIT_STATS[sq.archetype];
    const terr = getTerrainAt(next.config.terrain, sq.x, sq.y);

    if (sq.isRouting) {
      const fleeX = sq.side === 'player' ? -60 : next.worldWidth + 60;
      moveToward(sq, fleeX, sq.y, stats.speed * 1.15, dt, next.walls);
      continue;
    }

    // Supply Camp remounts & quiver refill for player squads
    if (sq.side === 'player' && dist(sq.x, sq.y, next.supplyCamp.x, next.supplyCamp.y) <= next.supplyCamp.radius) {
      if (sq.fatigue > 4) {
        sq.fatigue = Math.max(0, sq.fatigue - 16 * dt);
        if (sq.fatigue < 10 && sq.order === 'resupply') {
          next.stats.remountsCompleted++;
          addCallout(next, sq.x, sq.y - 24, 'Remudas frescas', '#9bc97b');
        }
      }
      if (sq.ammo < sq.maxAmmo && next.supplyCamp.ammoPool > 0) {
        const refill = Math.min(sq.maxAmmo - sq.ammo, 6 * dt, next.supplyCamp.ammoPool);
        sq.ammo += refill;
        next.supplyCamp.ammoPool -= refill;
      }
      if (sq.order === 'resupply' && sq.ammo >= sq.maxAmmo - 0.5 && sq.fatigue <= 12) {
        sq.order = 'hold';
      }
    }

    // Enemy tactical AI
    if (sq.side === 'enemy') {
      updateEnemyAi(next, sq, dt);
    }

    // Mangudai bait emission (player horse archers retreating)
    if (sq.side === 'player' && sq.order === 'mangudai_retreat' && stats.canParthianShot) {
      for (const e of next.squads) {
        if (e.side !== 'enemy' || e.troops <= 0 || e.isRouting) continue;
        const eStats = UNIT_STATS[e.archetype];
        if (eStats.isRanged || e.isBaited) continue;
        const d = dist(sq.x, sq.y, e.x, e.y);
        if (d < 340 && eStats.discipline <= 78) {
          e.isBaited = true;
          e.baitedBySquadId = sq.id;
          e.baitTimer = 9;
          next.stats.mangudaiBaits++;
          addCallout(next, e.x, e.y - 28, '¡Muerde el anzuelo Mangudai!', '#f0c96e');
        }
      }
    }

    if (sq.baitTimer > 0) {
      sq.baitTimer = Math.max(0, sq.baitTimer - dt);
      if (sq.baitTimer === 0) sq.isBaited = false;
    }

    // Calculate fatigue-adjusted speed
    const fatigueSpeedMult = 1 - (sq.fatigue / 100) * 0.44;
    const terrainSpeedMult = (terr.inRiver ? 0.52 : terr.onHill ? 0.85 : 1) * (next.config.weather === 'snow' ? 0.88 : 1);
    const commanderSpeedMult = next.commanderActiveTimer > 0 && sq.side === 'player' ? 1.15 : 1;
    let maxMoveSpeed = stats.speed * fatigueSpeedMult * terrainSpeedMult * commanderSpeedMult;

    // Order execution
    let goalX = sq.targetX;
    let goalY = sq.targetY;
    let sprinting = false;

    if (sq.order === 'nerge_encircle' && sq.waypoints.length > 0) {
      const wp = sq.waypoints[0];
      if (dist(sq.x, sq.y, wp.x, wp.y) < 34) {
        sq.waypoints.shift();
        if (sq.waypoints.length === 0) {
          const nearestE = findNearestEnemy(next.squads, sq);
          if (nearestE) {
            sq.targetSquadId = nearestE.id;
            sq.order = stats.isRanged ? 'skirmish_carousel' : 'attack';
          }
        }
      } else {
        goalX = wp.x;
        goalY = wp.y;
        sprinting = true;
      }
    } else if (sq.order === 'skirmish_carousel' && stats.isRanged) {
      const nearestE = findNearestEnemy(next.squads, sq);
      if (nearestE) {
        const d = dist(sq.x, sq.y, nearestE.x, nearestE.y);
        const effRange = computeEffectiveRange(next, sq, Math.atan2(nearestE.y - sq.y, nearestE.x - sq.x));
        const ang = Math.atan2(sq.y - nearestE.y, sq.x - nearestE.x);
        if (d < effRange * 0.62) {
          goalX = clamp(sq.x + Math.cos(ang) * 100, 40, next.worldWidth - 40);
          goalY = clamp(sq.y + Math.sin(ang) * 100, 40, next.worldHeight - 40);
          sprinting = d < effRange * 0.35;
        } else if (d > effRange * 0.94) {
          goalX = nearestE.x;
          goalY = nearestE.y;
        } else {
          // Orbit slowly
          goalX = clamp(nearestE.x + Math.cos(ang + 0.35) * effRange * 0.78, 40, next.worldWidth - 40);
          goalY = clamp(nearestE.y + Math.sin(ang + 0.35) * effRange * 0.78, 40, next.worldHeight - 40);
        }
      }
    } else if (sq.order === 'mangudai_retreat') {
      sprinting = true;
      maxMoveSpeed *= 1.28;
    } else if (sq.order === 'charge') {
      sprinting = sq.fatigue < 80;
      maxMoveSpeed *= sprinting ? 1.24 : 0.95;
      const t = sq.targetSquadId ? next.squads.find((e) => e.id === sq.targetSquadId && e.troops > 0) : findNearestEnemy(next.squads, sq);
      if (t) {
        goalX = t.x;
        goalY = t.y;
      }
    } else if (sq.order === 'attack') {
      const t = sq.targetSquadId ? next.squads.find((e) => e.id === sq.targetSquadId && e.troops > 0) : findNearestEnemy(next.squads, sq);
      if (t) {
        goalX = t.x;
        goalY = t.y;
      }
    } else if (sq.order === 'hold') {
      goalX = sq.x;
      goalY = sq.y;
    }

    if (dist(sq.x, sq.y, goalX, goalY) > 10 && sq.order !== 'hold') {
      moveToward(sq, goalX, goalY, maxMoveSpeed, dt, next.walls);
      const fatRate = (sprinting ? 6.2 : 1.7) * (terr.onHill ? 1.35 : 1) * (terr.inRiver ? 1.5 : 1) * (sq.side === 'player' ? next.modifiers.fatigueRateMultiplier : 1);
      sq.fatigue = Math.min(100, sq.fatigue + fatRate * dt);
    } else {
      sq.vx = 0;
      sq.vy = 0;
      sq.fatigue = Math.max(0, sq.fatigue - 2.6 * dt);
    }

    // Combat: Melee engagement
    const nearestEnemy = findNearestEnemy(next.squads, sq);
    if (nearestEnemy && dist(sq.x, sq.y, nearestEnemy.x, nearestEnemy.y) < 38) {
      resolveMelee(next, sq, nearestEnemy, dt);
    }

    // Combat: Ranged & Siege volley firing (respecting holdFire!)
    if (stats.isRanged && !sq.holdFire && sq.ammo >= 1) {
      const reloadPenalty = 1 + (sq.fatigue / 100) * 0.35;
      const siegeSpeed = stats.isSiege && sq.side === 'player' ? next.modifiers.siegeReloadMultiplier : 1;
      sq.reloadTimer -= dt / (reloadPenalty * siegeSpeed);

      if (sq.reloadTimer <= 0) {
        if (stats.isSiege) {
          // Prioritize targeted wall or intact enemy gate/wall
          const wallTarget =
            (sq.targetWallId ? next.walls.find((w) => w.id === sq.targetWallId && !w.breached) : null) ??
            next.walls.find((w) => !w.breached && w.kind === 'gate') ??
            next.walls.find((w) => !w.breached);
          if (wallTarget && dist(sq.x, sq.y, wallTarget.x + wallTarget.w / 2, wallTarget.y + wallTarget.h / 2) <= stats.range * 1.05) {
            fireProjectile(next, sq, wallTarget.x + wallTarget.w / 2, wallTarget.y + wallTarget.h / 2, wallTarget.id);
            sq.reloadTimer = stats.reloadTime;
            sq.ammo = Math.max(0, sq.ammo - 1);
            continue;
          }
        }

        const isMoving = Math.hypot(sq.vx, sq.vy) > 10;
        const canFireNow = !isMoving || stats.canParthianShot;
        if (canFireNow && nearestEnemy) {
          const ang = Math.atan2(nearestEnemy.y - sq.y, nearestEnemy.x - sq.x);
          const effRange = computeEffectiveRange(next, sq, ang);
          if (dist(sq.x, sq.y, nearestEnemy.x, nearestEnemy.y) <= effRange) {
            fireProjectile(next, sq, nearestEnemy.x, nearestEnemy.y);
            sq.reloadTimer = stats.reloadTime;
            sq.ammo = Math.max(0, sq.ammo - 1);
            if (isMoving && stats.canParthianShot && sq.side === 'player') {
              next.stats.parthianVolleys++;
            }
          }
        }
      }
    }
  }

  // 3. Defensive siege towers fire arrows
  for (const w of next.walls) {
    if (w.breached || w.kind !== 'tower') continue;
    w.fireCooldown -= dt;
    if (w.fireCooldown <= 0) {
      const target = next.squads.find((s) => s.side === 'player' && s.troops > 0 && dist(w.x, w.y, s.x, s.y) < 300);
      if (target) {
        next.projectiles.push({
          id: `tw_${Math.random().toString(36).slice(2, 8)}`,
          side: 'enemy',
          kind: 'arrow',
          startX: w.x + w.w / 2,
          startY: w.y + w.h / 2,
          x: w.x + w.w / 2,
          y: w.y + w.h / 2,
          targetX: target.x,
          targetY: target.y,
          progress: 0,
          duration: 0.9,
          arcHeight: 38,
          damage: 34,
          moraleDamage: 2.2,
          splashRadius: 24,
        });
        w.fireCooldown = 3.2;
      }
    }
  }

  // 4. Advance projectiles & resolve hits
  const survivingProj = [];
  for (const p of next.projectiles) {
    p.progress += dt / Math.max(0.25, p.duration);
    if (p.progress < 1) {
      p.x = p.startX + (p.targetX - p.startX) * p.progress;
      p.y = p.startY + (p.targetY - p.startY) * p.progress;
      survivingProj.push(p);
      continue;
    }
    resolveProjectileImpact(next, p);
  }
  next.projectiles = survivingProj;

  // 5. Update particles & callouts
  next.particles = next.particles
    .map((pt) => ({ ...pt, x: pt.x + pt.vx * dt, y: pt.y + pt.vy * dt, life: pt.life - dt }))
    .filter((pt) => pt.life > 0);
  next.callouts = next.callouts
    .map((c) => ({ ...c, y: c.y - 14 * dt, life: c.life - dt }))
    .filter((c) => c.life > 0);

  // 6. Victory / defeat check
  const activePlayer = next.squads.filter((s) => s.side === 'player' && s.troops > 0 && !s.isRouting).length;
  const activeEnemy = next.squads.filter((s) => s.side === 'enemy' && s.troops > 0 && !s.isRouting).length;
  if (activeEnemy === 0) {
    next.phase = 'ended';
    next.result = 'victory';
  } else if (activePlayer === 0) {
    next.phase = 'ended';
    next.result = 'defeat';
  }

  return next;
}

function moveToward(sq: BattleSquad, tx: number, ty: number, speed: number, dt: number, walls: WallSegment[]): void {
  const dx = tx - sq.x;
  const dy = ty - sq.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  const nx = dx / d;
  const ny = dy / d;
  const candX = sq.x + nx * speed * dt;
  const candY = sq.y + ny * speed * dt;
  if (!isBlockedByWall(walls, candX, candY)) {
    sq.x = clamp(candX, 24, BATTLE_WORLD_W - 24);
    sq.y = clamp(candY, 24, BATTLE_WORLD_H - 24);
    sq.vx = nx * speed;
    sq.vy = ny * speed;
    sq.angle = Math.atan2(ny, nx);
  } else {
    sq.vx = 0;
    sq.vy = 0;
  }
}

function findNearestEnemy(squads: BattleSquad[], sq: BattleSquad): BattleSquad | null {
  let best: BattleSquad | null = null;
  let bestD = Infinity;
  for (const other of squads) {
    if (other.side === sq.side || other.troops <= 0) continue;
    if (other.isConcealed && dist(sq.x, sq.y, other.x, other.y) > 95) continue;
    const d = dist(sq.x, sq.y, other.x, other.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return best;
}

function updateEnemyAi(state: BattleState, sq: BattleSquad, _dt: number): void {
  if (sq.isBaited && sq.baitedBySquadId) {
    const baiter = state.squads.find((p) => p.id === sq.baitedBySquadId && p.troops > 0);
    if (baiter) {
      sq.order = 'charge';
      sq.targetSquadId = baiter.id;
      sq.targetX = baiter.x;
      sq.targetY = baiter.y;
      return;
    }
  }
  const nearest = findNearestEnemy(state.squads, sq);
  if (!nearest) return;
  const stats = UNIT_STATS[sq.archetype];
  const d = dist(sq.x, sq.y, nearest.x, nearest.y);
  if (stats.isRanged) {
    sq.order = d <= stats.range * 1.05 ? 'hold' : 'advance';
    sq.targetX = nearest.x;
    sq.targetY = nearest.y;
  } else if (state.config.isSiege && d > 280) {
    sq.order = 'hold';
  } else if (d < 330 || !state.config.isSiege) {
    sq.order = 'attack';
    sq.targetSquadId = nearest.id;
  }
}

function resolveMelee(state: BattleState, a: BattleSquad, b: BattleSquad, dt: number): void {
  const sa = UNIT_STATS[a.archetype];
  const sb = UNIT_STATS[b.archetype];
  const fatDefB = 1 - (b.fatigue / 100) * 0.25;
  const baitedPenalty = b.isBaited ? 0.65 : 1;
  const nergePenalty = b.isEncircled ? 0.75 : 1;
  const chargeBoost = a.order === 'charge' && a.fatigue < 80 ? sa.chargeBonus * 0.65 : 0;
  const dmg = Math.max(8, (a.troops * (sa.meleeAttack + chargeBoost) - b.troops * sb.meleeDefense * 0.35 * fatDefB * baitedPenalty * nergePenalty)) * dt * 0.52;

  b.hp = Math.max(0, b.hp - dmg);
  b.morale = Math.max(0, b.morale - (dmg / Math.max(1, b.maxHp)) * 45);
  a.fatigue = Math.min(100, a.fatigue + 5.2 * dt);

  const prevTroops = b.troops;
  b.troops = b.hp <= 0 ? 0 : Math.ceil((b.hp / b.maxHp) * b.maxTroops);
  const lost = prevTroops - b.troops;
  if (lost > 0) {
    a.kills += lost;
    if (b.side === 'enemy') state.stats.enemyCasualties += lost;
    else state.stats.playerCasualties += lost;
  }
}

function fireProjectile(
  state: BattleState,
  sq: BattleSquad,
  targetX: number,
  targetY: number,
  targetWallId?: string,
): void {
  const stats = UNIT_STATS[sq.archetype];
  const angle = Math.atan2(targetY - sq.y, targetX - sq.x);
  const wind = computeWindFactor(
    state.windAngle,
    state.windStrength,
    angle,
    sq.side === 'player' ? state.modifiers.windPenaltyReduction : 0,
  );
  const isFireBomb = stats.isSiege && sq.side === 'player' && state.modifiers.fireBombsUnlocked;
  const dmgMult = stats.isSiege && sq.side === 'player' ? state.modifiers.siegeDamageMultiplier : 1;
  const kind = stats.isSiege
    ? (isFireBomb ? 'firebomb' : 'boulder')
    : sq.archetype === 'veteran_mangudai'
      ? 'whistling_arrow'
      : 'arrow';

  const baseDmg = stats.rangedAttack * Math.max(0.35, sq.troops / sq.maxTroops) * (stats.isSiege ? 1.55 : 2.35);
  const duration = clamp(dist(sq.x, sq.y, targetX, targetY) / (stats.isSiege ? 165 : 290), 0.45, 2.1);

  state.projectiles.push({
    id: `pr_${Math.random().toString(36).slice(2, 8)}`,
    side: sq.side,
    kind,
    startX: sq.x,
    startY: sq.y,
    x: sq.x,
    y: sq.y,
    targetX: targetX + (Math.random() - 0.5) * 20,
    targetY: targetY + (Math.random() - 0.5) * 20,
    progress: 0,
    duration,
    arcHeight: stats.isSiege ? 115 : 46,
    damage: baseDmg * wind.damageMult * dmgMult,
    moraleDamage: kind === 'whistling_arrow' ? 6.5 : kind === 'firebomb' ? 14 : 3.2,
    splashRadius: stats.isSiege ? (isFireBomb ? 68 : 42) : 34,
    targetWallId,
  });

  sq.arrowsFired += stats.isSiege ? 1 : Math.min(sq.troops, 16);
  if (stats.isSiege) state.stats.bouldersFired += 1;
  else state.stats.arrowsFired += Math.min(sq.troops, 16);
}

function resolveProjectileImpact(state: BattleState, p: BattleState['projectiles'][number]): void {
  if (p.targetWallId) {
    const wall = state.walls.find((w) => w.id === p.targetWallId && !w.breached);
    if (wall) {
      wall.hp = Math.max(0, wall.hp - p.damage);
      for (let i = 0; i < 6; i++) {
        state.particles.push({
          x: p.targetX,
          y: p.targetY,
          vx: (Math.random() - 0.5) * 55,
          vy: (Math.random() - 0.5) * 55,
          life: 0.7,
          maxLife: 0.7,
          size: 4 + Math.random() * 4,
          color: p.kind === 'firebomb' ? '#e29659' : '#9c8f7d',
          kind: p.kind === 'firebomb' ? 'spark' : 'rubble',
        });
      }
      if (wall.hp <= 0) {
        wall.breached = true;
        state.stats.wallsBreached++;
        addCallout(state, wall.x + wall.w / 2, wall.y + wall.h / 2, '¡BRECHA ABIERTA!', '#ff9b70');
      }
      return;
    }
  }

  for (const sq of state.squads) {
    if (sq.side === p.side || sq.troops <= 0) continue;
    if (dist(p.targetX, p.targetY, sq.x, sq.y) > p.splashRadius + 16) continue;
    const terr = getTerrainAt(state.config.terrain, sq.x, sq.y);
    const forestCover = terr.inForest ? 0.7 : 1;
    const finalDmg = p.damage * forestCover;
    sq.hp = Math.max(0, sq.hp - finalDmg);
    sq.morale = Math.max(0, sq.morale - p.moraleDamage);
    if (UNIT_STATS[sq.archetype].isElephant && (p.kind === 'whistling_arrow' || p.kind === 'firebomb') && sq.morale < 50) {
      sq.isPanickedElephant = true;
      addCallout(state, sq.x, sq.y - 26, '¡Elefantes despavoridos!', '#ff9b70');
    }
    const prev = sq.troops;
    sq.troops = sq.hp <= 0 ? 0 : Math.ceil((sq.hp / sq.maxHp) * sq.maxTroops);
    const lost = prev - sq.troops;
    if (lost > 0) {
      if (sq.side === 'enemy') state.stats.enemyCasualties += lost;
      else state.stats.playerCasualties += lost;
    }
  }
}
