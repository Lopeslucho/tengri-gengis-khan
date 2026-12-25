import { INITIAL_CHARACTERS } from '../data/characters';
import { FACTIONS } from '../data/factions';
import { UNIT_STATS } from '../data/units';
import type {
  BattleConfig,
  BattleFormation,
  BattleModifiers,
  BattleOrder,
  BattleSquad,
  BattleState,
  BattleStats,
  CombatForecast,
  TerrainFeature,
  WallSegment,
} from '../types/game';

export const BATTLE_WORLD_W = 2000;
export const BATTLE_WORLD_H = 1250;

// Historical battle presets were authored in 1120x660 coordinates; scale cleanly to 2000x1250!
const BASE_AUTHOR_W = 1120;
const BASE_AUTHOR_H = 660;
const SX = BATTLE_WORLD_W / BASE_AUTHOR_W;
const SY = BATTLE_WORLD_H / BASE_AUTHOR_H;
const SR = (SX + SY) / 2;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function angleDiffAbs(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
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

  // Auto-scale terrain & walls if authored on the legacy 1120x660 grid
  const needsScale = config.terrain.every((t) => t.x + t.w <= 1160) && (config.walls ?? []).every((w) => w.x + w.w <= 1160);
  const scaledTerrain: TerrainFeature[] = needsScale
    ? config.terrain.map((t) => ({
        ...t,
        x: t.x * SX,
        y: t.y * SY,
        w: t.w * SX,
        h: t.h * SY,
      }))
    : config.terrain;

  const scaledWalls: WallSegment[] = (config.walls ?? []).map((w) => ({
    ...w,
    x: needsScale ? w.x * SX : w.x,
    y: needsScale ? w.y * SY : w.y,
    w: needsScale ? w.w * SX : w.w,
    h: needsScale ? w.h * SY : w.h,
    breached: w.hp <= 0,
    fireCooldown: 2.5,
  }));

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
    const defaultX = side === 'player' ? 380 + (idx % 2) * 140 : 1400 + (idx % 2) * 140;
    const defaultY = 230 + (idx % 5) * 185;
    const x = item.x !== undefined ? (needsScale ? item.x * SX : item.x) : defaultX;
    const y = item.y !== undefined ? (needsScale ? item.y * SY : item.y) : defaultY;
    const f = side === 'player' ? pFaction : eFaction;
    const formation: BattleFormation = s.isRanged
      ? 'loose'
      : s.isMounted && !s.isRanged
        ? 'wedge'
        : s.archetype === 'auxiliary_infantry'
          ? 'shieldwall'
          : 'line';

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
      formation,
      isSpotted: side === 'player' || !config.isSiege,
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

  const scaledConfig: BattleConfig = { ...config, terrain: scaledTerrain };
  const squads: BattleSquad[] = [
    ...config.playerForces.map((p, idx) => makeSquad(p, 'player', idx)),
    ...config.enemyForces.map((e, idx) => makeSquad(e, 'enemy', idx)),
  ];

  const pStart = squads.filter((s) => s.side === 'player').reduce((sum, s) => sum + s.maxTroops, 0);
  const eStart = squads.filter((s) => s.side === 'enemy').reduce((sum, s) => sum + s.maxTroops, 0);

  return {
    config: scaledConfig,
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
    walls: scaledWalls,
    projectiles: [],
    particles: [],
    callouts: [],
    supplyCamp: { x: 150, y: BATTLE_WORLD_H / 2, radius: 118, ammoPool: 900, maxAmmoPool: 900 },
    selectedSquadIds: squads.filter((s) => s.side === 'player').map((s) => s.id),
    hoveredSquadId: null,
    activeOrderTool: 'advance',
    commanderCooldown: 0,
    commanderActiveTimer: 0,
    plazaCapture: 0,
    plazaPos: config.isSiege ? { x: 1715, y: BATTLE_WORLD_H / 2, radius: 120 } : undefined,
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

export function computeWindFactor(
  windAngle: number,
  windStrength: number,
  fireAngle: number,
  windPenaltyReduction = 0,
): { rangeMult: number; damageMult: number; alignment: number } {
  const alignment = Math.cos(fireAngle - windAngle);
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
  const eagleMult =
    squad.side === 'player' && state.commanderActiveTimer > 0 && state.activeSkillEffect === 'eagle_eye' ? 1.22 : 1;
  const siegeMult = s.isSiege && squad.side === 'player' ? (state.modifiers.siegeRangeMultiplier ?? 1) : 1;
  return s.range * SR * wind.rangeMult * hillMult * eagleMult * siegeMult;
}

export function setSquadFormation(state: BattleState, squadIds: string[], formation: BattleFormation): BattleState {
  const next = cloneShallowBattle(state);
  const labels: Record<BattleFormation, string> = {
    line: 'Línea Esteparia',
    wedge: 'Cuña de Carga (+35% choque)',
    loose: 'Orden Disperso (-35% flechas)',
    shieldwall: 'Muro Cerrado (+35% def.)',
  };
  const targets = next.squads.filter((s) => squadIds.includes(s.id) && s.side === 'player' && s.troops > 0);
  if (targets.length === 0) return next;
  targets.forEach((sq) => {
    sq.formation = formation;
  });
  addCallout(next, targets[0].x, targets[0].y - 42, labels[formation], '#f2d99d');
  return next;
}

export function getCombatForecast(state: BattleState, attackerIds: string[], enemySquadId: string): CombatForecast | null {
  const target = state.squads.find((s) => s.id === enemySquadId && s.troops > 0);
  const attackers = state.squads.filter((s) => attackerIds.includes(s.id) && s.troops > 0);
  if (!target || attackers.length === 0) return null;
  const lead = attackers[0];
  const leadStats = UNIT_STATS[lead.archetype];
  const targetStats = UNIT_STATS[target.archetype];
  const attackAngle = Math.atan2(target.y - lead.y, target.x - lead.x);
  const wind = computeWindFactor(state.windAngle, state.windStrength, attackAngle, state.modifiers.windPenaltyReduction);
  const windPct = Math.round((wind.rangeMult - 1) * 100);
  const aTerr = getTerrainAt(state.config.terrain, lead.x, lead.y);
  const tTerr = getTerrainAt(state.config.terrain, target.x, target.y);

  const terrainLabels: string[] = [];
  if (aTerr.onHill) terrainLabels.push('Atacante en colina (+18% alcance / +25% carga)');
  if (aTerr.inForest) terrainLabels.push('Atacante en bosque (emboscada)');
  if (tTerr.inForest) terrainLabels.push('Defensor en bosque (-30% flechas)');
  if (tTerr.inRiver) terrainLabels.push('Defensor vadeando río (vulnerable)');

  const diffFromTargetFront = angleDiffAbs(attackAngle + Math.PI, target.angle);
  const isFlanking = diffFromTargetFront > 1.15;
  if (diffFromTargetFront > 2.15) terrainLabels.push('¡RETAGUARDIA! (2.2× daño / -18 moral)');
  else if (isFlanking) terrainLabels.push('¡FLANQUEO! (1.55× daño / -8 moral)');

  const avgFatigue = Math.round(attackers.reduce((sum, s) => sum + s.fatigue, 0) / attackers.length);
  const attackerTroops = attackers.reduce((sum, s) => sum + s.troops, 0);
  const mangudaiVuln: CombatForecast['mangudaiVulnerability'] =
    targetStats.discipline <= 45 ? 'Alta' : targetStats.discipline <= 70 ? 'Media' : 'Baja';

  let recommendedOrder = 'Carga en Cuña o ataque';
  if (targetStats.isElephant) recommendedOrder = 'Fuego silbante / bombas para pánico';
  else if (mangudaiVuln === 'Alta' && leadStats.canParthianShot) recommendedOrder = 'Retirada Mangudai hacia emboscada';
  else if (attackers.length >= 2) recommendedOrder = 'Gran Cerco Nerge (doble envolvente)';
  else if (leadStats.canParthianShot) recommendedOrder = 'Carrusel a favor del viento';

  return {
    attackerPowerLabel: `${attackerTroops} vs ${target.troops} efectivos`,
    windLabel: windPct >= 4 ? `Viento a favor (+${windPct}%)` : windPct <= -4 ? `Viento en contra (${windPct}%)` : 'Viento lateral',
    windDeltaPct: windPct,
    terrainLabels,
    fatigueNote: avgFatigue >= 65 ? `¡Fatiga alta (${avgFatigue}%)! Rota a Remudas.` : `Fatiga media: ${avgFatigue}%`,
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
    const radius = 250;
    selected.forEach((sq, i) => {
      const sideSign = i % 2 === 0 ? -1 : 1;
      const spread = Math.floor(i / 2) * 0.48;
      const flankAngle = sideSign * (Math.PI * 0.58 + spread);
      const midX = clamp(x + Math.cos(flankAngle) * radius, 60, next.worldWidth - 60);
      const midY = clamp(y + Math.sin(flankAngle) * radius, 60, next.worldHeight - 60);
      const rearX = clamp(x + Math.cos(sideSign * Math.PI * 0.85) * (radius * 0.88), 60, next.worldWidth - 60);
      const rearY = clamp(y + Math.sin(sideSign * Math.PI * 0.85) * (radius * 0.88), 60, next.worldHeight - 60);
      sq.order = 'nerge_encircle';
      sq.waypoints = [{ x: midX, y: midY }, { x: rearX, y: rearY }];
      sq.targetX = midX;
      sq.targetY = midY;
      sq.targetSquadId = targetSquadId;
      sq.targetWallId = null;
    });
    addCallout(next, x, y - 34, '¡Maniobra Nerge!', '#63b3ed');
    return next;
  }

  selected.forEach((sq, i) => {
    const offsetY = (i - (selected.length - 1) / 2) * 86;
    sq.order = order;
    sq.waypoints = [];
    sq.targetSquadId = targetSquadId;
    sq.targetWallId = targetWallId;
    if (order === 'resupply') {
      sq.targetX = next.supplyCamp.x + (Math.random() - 0.5) * 40;
      sq.targetY = next.supplyCamp.y + offsetY * 0.45;
    } else {
      sq.targetX = clamp(x, 48, next.worldWidth - 48);
      sq.targetY = clamp(y + (order === 'advance' || order === 'hold' ? offsetY : 0), 48, next.worldHeight - 48);
    }
  });

  if (order === 'mangudai_retreat') {
    addCallout(next, selected[0].x, selected[0].y - 40, '¡Retirada Fingida Mangudai!', '#f0c96e');
  } else if (order === 'resupply') {
    addCallout(next, next.supplyCamp.x, next.supplyCamp.y - 60, 'Regreso a Remudas', '#9bc97b');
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
    targets[0].y - 42,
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
  if (anchor) addCallout(next, anchor.x, anchor.y - 54, `¡${cmd.skill.name}!`, '#f2d99d');

  if (cmd.skill.effect === 'rally_morale' || cmd.skill.effect === 'nerge_surge' || cmd.skill.effect === 'shock_fury' || cmd.skill.effect === 'eagle_eye') {
    next.activeSkillEffect = cmd.skill.effect;
  } else {
    next.activeSkillEffect = null;
  }

  for (const sq of next.squads) {
    if (sq.side === 'player' && sq.troops > 0) {
      if (cmd.skill.effect === 'rally_morale') {
        sq.morale = clamp(sq.morale + 32, 0, 100);
        sq.isRouting = false;
        sq.fatigue = Math.max(0, sq.fatigue - 22);
      } else if (cmd.skill.effect === 'nerge_surge' || cmd.skill.effect === 'shock_fury') {
        sq.morale = clamp(sq.morale + 18, 0, 100);
        sq.fatigue = Math.max(0, sq.fatigue - 18);
      } else if (cmd.skill.effect === 'eagle_eye') {
        sq.morale = clamp(sq.morale + 14, 0, 100);
      }
    } else if (sq.side === 'enemy' && sq.troops > 0) {
      if (cmd.skill.effect === 'bait_aura' && UNIT_STATS[sq.archetype].discipline <= 78) {
        sq.isBaited = true;
        sq.baitTimer = 10;
        sq.baitedBySquadId = anchor?.id ?? null;
        next.stats.mangudaiBaits++;
        addCallout(next, sq.x, sq.y - 42, '¡Cae en el señuelo!', '#e29659');
      } else if (cmd.skill.effect === 'fire_barrage') {
        sq.morale = clamp(sq.morale - 22, 0, 100);
        if (UNIT_STATS[sq.archetype].isElephant) {
          sq.isPanickedElephant = true;
          addCallout(next, sq.x, sq.y - 46, '¡Elefantes en pánico!', '#ff9985');
        }
      }
    }
  }
  return { state: next, triggered: true, skillName: cmd.skill.name };
}

function addCallout(state: BattleState, x: number, y: number, text: string, color: string): void {
  state.callouts.push({ id: `co_${Math.random().toString(36).slice(2, 8)}`, x, y, text, color, life: 2.3, maxLife: 2.3 });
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
  if (walls.length === 0) return null;
  let topWall: WallSegment | null = null;
  let botWall: WallSegment | null = null;
  for (const w of walls) {
    if (!topWall || w.y < topWall.y) topWall = w;
    if (!botWall || w.y + w.h > botWall.y + botWall.h) botWall = w;
  }
  for (const w of walls) {
    if (w.breached) continue;
    const minY = w === topWall ? 0 : w.y - 18;
    const maxY = w === botWall ? BATTLE_WORLD_H : w.y + w.h + 18;
    if (x >= w.x - 26 && x <= w.x + w.w + 26 && y >= minY && y <= maxY) return w;
  }
  return null;
}

export function stepBattle(state: BattleState, rawDt: number): BattleState {
  if (state.phase !== 'active' || state.paused) return state;
  const dt = Math.min(0.1, rawDt) * state.speed;
  const next = cloneShallowBattle(state);
  next.time += dt;
  next.stats.elapsedSeconds += dt;
  next.commanderCooldown = Math.max(0, next.commanderCooldown - dt);
  next.commanderActiveTimer = Math.max(0, next.commanderActiveTimer - dt);
  if (next.commanderActiveTimer <= 0) next.activeSkillEffect = null;
  next.windAngle += Math.sin(next.time * 0.08) * 0.015 * dt;

  // 1. Update Battlefield Line-of-Sight spotting, concealment, ambush, Nerge & routing
  for (const sq of next.squads) {
    if (sq.troops <= 0) continue;
    sq.ambushCooldown = Math.max(0, sq.ambushCooldown - dt);
    const terr = getTerrainAt(next.config.terrain, sq.x, sq.y);
    const speedMag = Math.hypot(sq.vx, sq.vy);
    sq.isConcealed = terr.inForest && speedMag < 24 && !sq.isRouting;

    if (sq.side === 'enemy') {
      const intactWallBlocking = next.walls.some((w) => !w.breached && w.x < sq.x);
      let spotted = !terr.inForest && !intactWallBlocking;
      for (const p of next.squads) {
        if (p.side !== 'player' || p.troops <= 0) continue;
        const d = dist(p.x, p.y, sq.x, sq.y);
        if (d < (terr.inForest ? 195 : intactWallBlocking ? 380 : 620)) {
          spotted = true;
          break;
        }
      }
      sq.isSpotted = spotted || sq.reloadTimer > UNIT_STATS[sq.archetype].reloadTime - 0.8;
    } else {
      sq.isSpotted = true;
    }

    if (sq.morale <= 12 && !sq.isRouting) {
      sq.isRouting = true;
      addCallout(next, sq.x, sq.y - 38, sq.side === 'enemy' ? '¡Huye en pánico!' : '¡Escuadra rota!', '#e06d66');
    } else if (sq.isRouting && sq.morale >= 35) {
      sq.isRouting = false;
    }

    // Nerge quadrant encirclement check
    if (sq.side === 'enemy') {
      const quadrants = new Set<number>();
      for (const p of next.squads) {
        if (p.side !== 'player' || p.troops <= 0) continue;
        if (dist(p.x, p.y, sq.x, sq.y) <= 360) {
          const ang = Math.atan2(p.y - sq.y, p.x - sq.x);
          quadrants.add(Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 4) % 4);
        }
      }
      const nowEncircled = quadrants.size >= 3;
      if (nowEncircled && !sq.isEncircled) {
        next.stats.nergeEncirclements++;
        addCallout(next, sq.x, sq.y - 46, '¡Atrapados en el Nerge!', '#63b3ed');
      }
      sq.isEncircled = nowEncircled;
      if (sq.isEncircled) {
        const surgeMult = next.activeSkillEffect === 'nerge_surge' && next.commanderActiveTimer > 0 ? 1.4 : 1;
        sq.morale = Math.max(0, sq.morale - (2.8 + next.modifiers.nergeBonus * 3.5) * surgeMult * dt);
      }
    }

    // Mangudai Ambush trigger from forests
    if (sq.side === 'player' && sq.isConcealed && sq.ambushCooldown <= 0) {
      for (const e of next.squads) {
        if (e.side !== 'enemy' || e.troops <= 0) continue;
        if (e.isBaited && dist(sq.x, sq.y, e.x, e.y) <= 220) {
          const shock = 26 + next.modifiers.ambushShockBonus;
          e.morale = Math.max(0, e.morale - shock);
          e.fatigue = Math.min(100, e.fatigue + 14);
          sq.isConcealed = false;
          sq.order = 'charge';
          sq.targetSquadId = e.id;
          sq.ambushCooldown = 14;
          next.stats.ambushesTriggered++;
          addCallout(next, e.x, e.y - 52, `¡Emboscada Esteparia! (-${shock} moral)`, '#e29659');
          break;
        }
      }
    }
  }

  // 2. Squad movement, fatigue, resupply & combat
  for (const sq of next.squads) {
    if (sq.troops <= 0) continue;
    const stats = UNIT_STATS[sq.archetype];
    const terr = getTerrainAt(next.config.terrain, sq.x, sq.y);

    if (sq.isRouting) {
      const fleeX = sq.side === 'player' ? 20 : next.worldWidth - 20;
      moveToward(sq, fleeX, sq.y, stats.speed * SR * 1.15, dt, next.walls);
      if (sq.x <= 56 || sq.x >= next.worldWidth - 56) {
        const lost = Math.min(sq.troops, Math.max(1, Math.round(8 * dt)));
        sq.troops -= lost;
        sq.hp = sq.troops <= 0 ? 0 : Math.min(sq.hp, (sq.troops / sq.maxTroops) * sq.maxHp);
        if (sq.side === 'enemy') next.stats.enemyCasualties += lost;
        else next.stats.playerCasualties += lost;
      }
      continue;
    }

    // Panicked War Elephant Stampede: tramples nearest own-side ally or flees east
    if (sq.isPanickedElephant && stats.isElephant) {
      sq.morale = Math.max(0, sq.morale - 8 * dt);
      const nearestAlly = next.squads
        .filter((o) => o.side === sq.side && o.id !== sq.id && o.troops > 0)
        .sort((a, b) => dist(sq.x, sq.y, a.x, a.y) - dist(sq.x, sq.y, b.x, b.y))[0];
      const tx = nearestAlly ? nearestAlly.x : next.worldWidth - 40;
      const ty = nearestAlly ? nearestAlly.y : sq.y;
      moveToward(sq, tx, ty, stats.speed * SR * 1.25, dt, next.walls);
      for (const other of next.squads) {
        if (other.id === sq.id || other.troops <= 0) continue;
        if (dist(sq.x, sq.y, other.x, other.y) <= 72) {
          const stampedeDmg = 26 * dt;
          other.hp = Math.max(0, other.hp - stampedeDmg);
          other.morale = Math.max(0, other.morale - 6 * dt);
          const prevT = other.troops;
          other.troops = other.hp <= 0 ? 0 : Math.ceil((other.hp / other.maxHp) * other.maxTroops);
          const lost = prevT - other.troops;
          if (lost > 0) {
            if (other.side === 'enemy') next.stats.enemyCasualties += lost;
            else next.stats.playerCasualties += lost;
          }
        }
      }
      continue;
    }

    // Supply Camp remounts & quiver refill
    if (sq.side === 'player' && dist(sq.x, sq.y, next.supplyCamp.x, next.supplyCamp.y) <= next.supplyCamp.radius) {
      if (sq.fatigue > 4) {
        sq.fatigue = Math.max(0, sq.fatigue - 16 * dt);
        if (sq.fatigue < 10 && sq.order === 'resupply') {
          next.stats.remountsCompleted++;
          addCallout(next, sq.x, sq.y - 38, 'Remudas frescas', '#9bc97b');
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

    if (sq.side === 'enemy') updateEnemyAi(next, sq);

    // Mangudai bait emission
    if (sq.side === 'player' && sq.order === 'mangudai_retreat' && stats.canParthianShot) {
      for (const e of next.squads) {
        if (e.side !== 'enemy' || e.troops <= 0 || e.isRouting) continue;
        const eStats = UNIT_STATS[e.archetype];
        if (eStats.isRanged || e.isBaited) continue;
        if (dist(sq.x, sq.y, e.x, e.y) < 580 && eStats.discipline <= 78) {
          e.isBaited = true;
          e.baitedBySquadId = sq.id;
          e.baitTimer = 9;
          next.stats.mangudaiBaits++;
          addCallout(next, e.x, e.y - 42, '¡Muerde el señuelo Mangudai!', '#f0c96e');
        }
      }
    }

    if (sq.baitTimer > 0) {
      sq.baitTimer = Math.max(0, sq.baitTimer - dt);
      if (sq.baitTimer === 0) sq.isBaited = false;
    }

    const fatigueSpeedMult = 1 - (sq.fatigue / 100) * 0.44;
    const terrainSpeedMult = (terr.inRiver ? 0.52 : terr.onHill ? 0.85 : 1) * (next.config.weather === 'snow' ? 0.88 : 1);
    const formSpeedMult = sq.formation === 'shieldwall' ? 0.75 : sq.formation === 'wedge' ? 1.08 : 1;
    const commanderSpeedMult =
      next.commanderActiveTimer > 0 && sq.side === 'player'
        ? (next.activeSkillEffect === 'nerge_surge' ? 1.22 : 1.12)
        : 1;
    let maxMoveSpeed = stats.speed * SR * fatigueSpeedMult * terrainSpeedMult * formSpeedMult * commanderSpeedMult;

    let goalX = sq.targetX;
    let goalY = sq.targetY;
    let sprinting = false;

    const anyBreach = next.walls.some((w) => w.breached);
    const gateOrWall =
      (sq.targetWallId ? next.walls.find((w) => w.id === sq.targetWallId && !w.breached) : null) ??
      next.walls.find((w) => !w.breached && w.kind === 'gate') ??
      next.walls.find((w) => !w.breached);

    if (sq.order === 'nerge_encircle' && sq.waypoints.length > 0) {
      const wp = sq.waypoints[0];
      if (dist(sq.x, sq.y, wp.x, wp.y) < 54) {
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
          goalX = clamp(sq.x + Math.cos(ang) * 170, 60, next.worldWidth - 60);
          goalY = clamp(sq.y + Math.sin(ang) * 170, 60, next.worldHeight - 60);
          sprinting = d < effRange * 0.35;
        } else if (d > effRange * 0.94) {
          goalX = nearestE.x;
          goalY = nearestE.y;
        } else {
          goalX = clamp(nearestE.x + Math.cos(ang + 0.35) * effRange * 0.78, 60, next.worldWidth - 60);
          goalY = clamp(nearestE.y + Math.sin(ang + 0.35) * effRange * 0.78, 60, next.worldHeight - 60);
        }
      }
    } else if (sq.order === 'mangudai_retreat') {
      sprinting = true;
      maxMoveSpeed *= 1.28;
    } else if (sq.order === 'charge') {
      sprinting = sq.fatigue < 80;
      maxMoveSpeed *= sprinting ? 1.24 : 0.95;
      const t = sq.targetSquadId ? next.squads.find((e) => e.id === sq.targetSquadId && e.troops > 0) : findNearestEnemy(next.squads, sq);
      if (sq.side === 'player' && next.config.isSiege && !anyBreach && gateOrWall && sq.x < gateOrWall.x) {
        goalX = gateOrWall.x - 10;
        goalY = gateOrWall.y + gateOrWall.h / 2;
      } else if (t) {
        goalX = t.x;
        goalY = t.y;
      }
    } else if (sq.order === 'attack') {
      const t = sq.targetSquadId ? next.squads.find((e) => e.id === sq.targetSquadId && e.troops > 0) : findNearestEnemy(next.squads, sq);
      if (sq.side === 'player' && next.config.isSiege && sq.targetWallId && gateOrWall) {
        goalX = gateOrWall.x - 10;
        goalY = gateOrWall.y + gateOrWall.h / 2;
      } else if (sq.side === 'player' && next.config.isSiege && !anyBreach && !stats.isRanged && gateOrWall && sq.x < gateOrWall.x) {
        goalX = gateOrWall.x - 10;
        goalY = gateOrWall.y + gateOrWall.h / 2;
      } else if (t) {
        goalX = t.x;
        goalY = t.y;
      }
    } else if (sq.order === 'hold') {
      goalX = sq.x;
      goalY = sq.y;
    }

    if (dist(sq.x, sq.y, goalX, goalY) > 16 && sq.order !== 'hold') {
      moveToward(sq, goalX, goalY, maxMoveSpeed, dt, next.walls);
      const fatRate = (sprinting ? 6.0 : 1.65) * (terr.onHill ? 1.35 : 1) * (terr.inRiver ? 1.5 : 1) * (sq.side === 'player' ? next.modifiers.fatigueRateMultiplier : 1);
      sq.fatigue = Math.min(100, sq.fatigue + fatRate * dt);
      if (stats.isMounted && sprinting && Math.random() < 0.25) {
        next.particles.push({
          x: sq.x - Math.cos(sq.angle) * 20 + (Math.random() - 0.5) * 30,
          y: sq.y - Math.sin(sq.angle) * 20 + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 14,
          vy: -8 - Math.random() * 10,
          life: 0.65,
          maxLife: 0.65,
          size: 4 + Math.random() * 5,
          color: 'rgba(182, 160, 120, 0.45)',
          kind: 'dust',
        });
      }
    } else {
      sq.vx = 0;
      sq.vy = 0;
      sq.fatigue = Math.max(0, sq.fatigue - 2.6 * dt);
    }

    // Melee sapping against gates/walls when siege has no breach (prevents soft-locks without trebuchets!)
    if (
      sq.side === 'player' &&
      !stats.isRanged &&
      next.config.isSiege &&
      gateOrWall &&
      (sq.order === 'attack' || sq.order === 'charge' || sq.order === 'advance')
    ) {
      const wx = gateOrWall.x + gateOrWall.w / 2;
      const wy = clamp(sq.y, gateOrWall.y, gateOrWall.y + gateOrWall.h);
      if (dist(sq.x, sq.y, wx, wy) <= 82) {
        const sapDmg =
          (sq.archetype === 'auxiliary_infantry' ? 28 : 18) *
          Math.max(0.35, sq.troops / sq.maxTroops) *
          next.modifiers.siegeDamageMultiplier *
          (sq.order === 'charge' ? 1.25 : 1) *
          dt;
        gateOrWall.hp = Math.max(0, gateOrWall.hp - sapDmg);
        sq.fatigue = Math.min(100, sq.fatigue + 4.5 * dt);
        if (Math.random() < 0.08) {
          next.particles.push({
            x: wx,
            y: wy,
            vx: (Math.random() - 0.5) * 55,
            vy: (Math.random() - 0.5) * 55,
            life: 0.5,
            maxLife: 0.5,
            size: 4,
            color: '#9c8f7d',
            kind: 'rubble',
          });
        }
        if (gateOrWall.hp <= 0) {
          gateOrWall.breached = true;
          next.stats.wallsBreached++;
          addCallout(next, wx, wy - 20, '¡PUERTA DERRIBADA!', '#ff9b70');
        }
      }
    }

    // Melee clash
    const nearestEnemy = findNearestEnemy(next.squads, sq);
    if (nearestEnemy && dist(sq.x, sq.y, nearestEnemy.x, nearestEnemy.y) < 62) {
      resolveMelee(next, sq, nearestEnemy, dt);
    }

    // Ranged & Siege firing
    if (stats.isRanged && !sq.holdFire && sq.ammo >= 1) {
      const reloadPenalty = 1 + (sq.fatigue / 100) * 0.35;
      const siegeSpeed = stats.isSiege && sq.side === 'player' ? next.modifiers.siegeReloadMultiplier : 1;
      sq.reloadTimer -= dt / (reloadPenalty * siegeSpeed);

      if (sq.reloadTimer <= 0) {
        if (stats.isSiege) {
          const wallTarget =
            (sq.targetWallId ? next.walls.find((w) => w.id === sq.targetWallId && !w.breached) : null) ??
            next.walls.find((w) => !w.breached && w.kind === 'gate') ??
            next.walls.find((w) => !w.breached);
          const siegeRange = stats.range * SR * 1.08 * (sq.side === 'player' ? (next.modifiers.siegeRangeMultiplier ?? 1) : 1);
          if (wallTarget && dist(sq.x, sq.y, wallTarget.x + wallTarget.w / 2, wallTarget.y + wallTarget.h / 2) <= siegeRange) {
            fireProjectile(next, sq, wallTarget.x + wallTarget.w / 2, wallTarget.y + wallTarget.h / 2, wallTarget.id);
            sq.reloadTimer = stats.reloadTime;
            sq.ammo = Math.max(0, sq.ammo - 1);
            continue;
          }
        }

        const isMoving = Math.hypot(sq.vx, sq.vy) > 15;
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

  // 3. Siege Imperial Plaza capture check
  if (next.config.isSiege && next.plazaPos) {
    const pp = next.plazaPos;
    const pIn = next.squads.some((s) => s.side === 'player' && s.troops > 0 && !s.isRouting && dist(s.x, s.y, pp.x, pp.y) <= pp.radius);
    const eIn = next.squads.some((s) => s.side === 'enemy' && s.troops > 0 && !s.isRouting && dist(s.x, s.y, pp.x, pp.y) <= pp.radius);
    if (pIn && !eIn) {
      next.plazaCapture = Math.min(100, next.plazaCapture + 5.2 * dt);
      if (next.plazaCapture >= 100) {
        addCallout(next, pp.x, pp.y - 30, '¡PLAZA IMPERIAL TOMADA!', '#ffe69e');
        next.phase = 'ended';
        next.result = 'victory';
      }
    } else if (eIn && !pIn) {
      next.plazaCapture = Math.max(0, next.plazaCapture - 3 * dt);
    }
  }

  // 4. Defensive towers fire
  for (const w of next.walls) {
    if (w.breached || w.kind !== 'tower') continue;
    w.fireCooldown -= dt;
    if (w.fireCooldown <= 0) {
      const target = next.squads.find((s) => s.side === 'player' && s.troops > 0 && dist(w.x, w.y, s.x, s.y) < 520);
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
          arcHeight: 62,
          damage: 32,
          moraleDamage: 2.1,
          splashRadius: 42,
        });
        w.fireCooldown = 3.2;
      }
    }
  }

  // 5. Projectiles & impacts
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

  // 6. Particles & callouts
  next.particles = next.particles
    .map((pt) => ({ ...pt, x: pt.x + pt.vx * dt, y: pt.y + pt.vy * dt, life: pt.life - dt }))
    .filter((pt) => pt.life > 0);
  next.callouts = next.callouts
    .map((c) => ({ ...c, y: c.y - 20 * dt, life: c.life - dt }))
    .filter((c) => c.life > 0);

  // 7. Victory / defeat
  if (next.phase === 'active') {
    const activePlayer = next.squads.filter((s) => s.side === 'player' && s.troops > 0 && !s.isRouting).length;
    const activeEnemy = next.squads.filter((s) => s.side === 'enemy' && s.troops > 0 && !s.isRouting).length;
    if (activeEnemy === 0) {
      next.phase = 'ended';
      next.result = 'victory';
    } else if (activePlayer === 0) {
      next.phase = 'ended';
      next.result = 'defeat';
    }
  }

  return next;
}

export function autoResolveBattle(config: BattleConfig): { result: 'victory' | 'defeat'; stats: BattleStats } {
  let st = createBattleState(config);
  st.phase = 'active';
  st.speed = 3;
  const hasSiegeArtillery = st.squads.some((s) => s.side === 'player' && UNIT_STATS[s.archetype].isSiege);

  if (config.isSiege && hasSiegeArtillery) {
    for (const sq of st.squads) {
      if (sq.side !== 'player') continue;
      if (!UNIT_STATS[sq.archetype].isSiege) {
        sq.order = 'advance';
        sq.targetX = 520;
        sq.targetY = clamp(sq.y, 180, BATTLE_WORLD_H - 180);
      }
    }
  } else {
    for (const sq of st.squads) {
      if (sq.side !== 'player') continue;
      if (UNIT_STATS[sq.archetype].isRanged && !UNIT_STATS[sq.archetype].isSiege) {
        sq.order = 'skirmish_carousel';
      } else if (!UNIT_STATS[sq.archetype].isSiege) {
        sq.order = 'charge';
      }
    }
  }

  let launchedBreachAssault = !(config.isSiege && hasSiegeArtillery);
  for (let i = 0; i < 950 && st.phase === 'active'; i++) {
    if (!launchedBreachAssault) {
      const breached = st.walls.some((w) => w.breached);
      const ammoLeft = st.squads.some((s) => s.side === 'player' && UNIT_STATS[s.archetype].isSiege && s.ammo >= 1 && s.troops > 0);
      if (breached || !ammoLeft) {
        launchedBreachAssault = true;
        st = {
          ...st,
          squads: st.squads.map((sq) => {
            if (sq.side !== 'player' || UNIT_STATS[sq.archetype].isSiege) return sq;
            return {
              ...sq,
              order: UNIT_STATS[sq.archetype].isRanged ? 'attack' : 'charge',
              targetX: st.plazaPos?.x ?? 1650,
              targetY: st.plazaPos?.y ?? BATTLE_WORLD_H / 2,
            };
          }),
        };
      }
    }
    st = stepBattle(st, 0.08);
  }
  if (st.phase === 'ended' && st.result) {
    return { result: st.result, stats: st.stats };
  }
  const pTroops = st.squads.filter((s) => s.side === 'player').reduce((sum, s) => sum + s.troops, 0);
  const eTroops = st.squads.filter((s) => s.side === 'enemy').reduce((sum, s) => sum + s.troops, 0);
  return { result: pTroops >= eTroops ? 'victory' : 'defeat', stats: st.stats };
}

function moveToward(sq: BattleSquad, tx: number, ty: number, speed: number, dt: number, walls: WallSegment[]): void {
  let goalX = tx;
  let goalY = ty;

  // Automatic breach routing when crossing a fortified wall line
  if (walls.length > 0) {
    const wallLineX = walls[0].x + walls[0].w / 2;
    const crossing =
      (sq.x < wallLineX - 24 && tx > wallLineX + 24) ||
      (sq.x > wallLineX + 24 && tx < wallLineX - 24);
    if (crossing) {
      const breaches = walls.filter((w) => w.breached);
      if (breaches.length > 0) {
        const nearest = breaches.reduce((best, b) => {
          const by = clamp(sq.y, b.y + 14, b.y + b.h - 14);
          const bestY = clamp(sq.y, best.y + 14, best.y + best.h - 14);
          return Math.abs(sq.y - by) < Math.abs(sq.y - bestY) ? b : best;
        });
        const breachY = nearest.y + nearest.h / 2;
        if (Math.abs(sq.y - breachY) > Math.max(18, nearest.h * 0.25)) {
          goalX = wallLineX + (sq.x < wallLineX ? -115 : 115);
          goalY = breachY;
        } else {
          goalX = wallLineX + (sq.x < wallLineX ? 115 : -115);
          goalY = breachY;
        }
      }
    }
  }

  const dx = goalX - sq.x;
  const dy = goalY - sq.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  const nx = dx / d;
  const ny = dy / d;
  const stepX = nx * speed * dt;
  const stepY = ny * speed * dt;
  const candX = clamp(sq.x + stepX, 40, BATTLE_WORLD_W - 40);
  const candY = clamp(sq.y + stepY, 40, BATTLE_WORLD_H - 40);

  if (!isBlockedByWall(walls, candX, candY)) {
    sq.x = candX;
    sq.y = candY;
    sq.vx = nx * speed;
    sq.vy = ny * speed;
    sq.angle = Math.atan2(ny, nx);
  } else if (!isBlockedByWall(walls, candX, sq.y) && Math.abs(stepX) > 0.2) {
    sq.x = candX;
    sq.vx = nx * speed;
    sq.vy = 0;
    sq.angle = Math.atan2(ny, nx);
  } else if (!isBlockedByWall(walls, sq.x, candY) && Math.abs(stepY) > 0.2) {
    sq.y = candY;
    sq.vx = 0;
    sq.vy = ny * speed;
    sq.angle = Math.atan2(ny, nx);
  } else {
    sq.vx = 0;
    sq.vy = 0;
  }
}

function findNearestEnemy(squads: BattleSquad[], sq: BattleSquad): BattleSquad | null {
  let bestActive: BattleSquad | null = null;
  let bestActiveD = Infinity;
  let bestRouting: BattleSquad | null = null;
  let bestRoutingD = Infinity;
  for (const other of squads) {
    if (other.side === sq.side || other.troops <= 0) continue;
    const d = dist(sq.x, sq.y, other.x, other.y);
    if (other.isConcealed && d > 165) continue;
    if (other.isRouting) {
      if (d < bestRoutingD) {
        bestRoutingD = d;
        bestRouting = other;
      }
    } else if (d < bestActiveD) {
      bestActiveD = d;
      bestActive = other;
    }
  }
  return bestActive ?? bestRouting;
}

function updateEnemyAi(state: BattleState, sq: BattleSquad): void {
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
    sq.order = d <= stats.range * SR * 1.05 ? 'hold' : 'advance';
    sq.targetX = nearest.x;
    sq.targetY = nearest.y;
  } else if (state.config.isSiege && d > 490) {
    sq.order = 'hold';
  } else if (d < 580 || !state.config.isSiege) {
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
  const defFormMult = b.formation === 'shieldwall' ? 1.35 : 1;
  const skillBoost =
    a.side === 'player' && state.commanderActiveTimer > 0 && state.activeSkillEffect === 'shock_fury' ? 1.25 : 1;
  const modAtk = a.side === 'player' ? (state.modifiers.attackMultiplier ?? 1) : 1;
  const chargeBoost =
    a.order === 'charge' && a.fatigue < 80
      ? sa.chargeBonus * 0.65 * (a.formation === 'wedge' ? 1.35 : 1) * skillBoost
      : 0;

  // Directional flanking / rear multiplier!
  const hitAngle = Math.atan2(b.y - a.y, b.x - a.x);
  const diffFront = angleDiffAbs(hitAngle + Math.PI, b.angle);
  const flankMult = diffFront > 2.15 ? 2.2 : diffFront > 1.15 ? 1.55 : 1.0;
  const flankMorale = diffFront > 2.15 ? 18 : diffFront > 1.15 ? 8 : 0;

  const baseDmg = Math.max(
    8,
    (a.troops * (sa.meleeAttack * skillBoost * modAtk + chargeBoost) -
      b.troops * sb.meleeDefense * 0.35 * defFormMult * fatDefB * baitedPenalty * nergePenalty),
  );
  const dmg = baseDmg * flankMult * dt * 0.52;

  b.hp = Math.max(0, b.hp - dmg);
  b.morale = Math.max(0, b.morale - ((dmg / Math.max(1, b.maxHp)) * 45 + flankMorale * dt * 0.45));
  a.fatigue = Math.min(100, a.fatigue + 5.0 * dt);

  const prevTroops = b.troops;
  b.troops = b.hp <= 0 ? 0 : Math.ceil((b.hp / b.maxHp) * b.maxTroops);
  const lost = prevTroops - b.troops;
  if (lost > 0) {
    a.kills += lost;
    if (b.side === 'enemy') state.stats.enemyCasualties += lost;
    else state.stats.playerCasualties += lost;
    if (flankMult > 1.5 && Math.random() < 0.08) {
      addCallout(state, b.x, b.y - 44, flankMult > 2 ? '¡Por Retaguardia!' : '¡Flanqueo!', '#ffba75');
    }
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
  const modAtk = sq.side === 'player' ? (state.modifiers.attackMultiplier ?? 1) : 1;
  const eagleBonus =
    sq.side === 'player' && state.commanderActiveTimer > 0 && state.activeSkillEffect === 'eagle_eye' ? 1.2 : 1;
  const kind = stats.isSiege
    ? (isFireBomb ? 'firebomb' : 'boulder')
    : sq.archetype === 'veteran_mangudai'
      ? 'whistling_arrow'
      : 'arrow';

  const baseDmg = stats.rangedAttack * Math.max(0.35, sq.troops / sq.maxTroops) * (stats.isSiege ? 1.55 : 2.35) * modAtk * eagleBonus;
  const duration = clamp(dist(sq.x, sq.y, targetX, targetY) / (stats.isSiege ? 280 : 480), 0.45, 2.2);

  state.projectiles.push({
    id: `pr_${Math.random().toString(36).slice(2, 8)}`,
    side: sq.side,
    kind,
    startX: sq.x,
    startY: sq.y,
    x: sq.x,
    y: sq.y,
    targetX: targetX + (Math.random() - 0.5) * 32,
    targetY: targetY + (Math.random() - 0.5) * 32,
    progress: 0,
    duration,
    arcHeight: stats.isSiege ? 185 : 74,
    damage: baseDmg * wind.damageMult * dmgMult,
    moraleDamage: kind === 'whistling_arrow' ? 6.5 : kind === 'firebomb' ? 14 : 3.2,
    splashRadius: stats.isSiege ? (isFireBomb ? 115 : 72) : 56,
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
      for (let i = 0; i < 10; i++) {
        state.particles.push({
          x: p.targetX,
          y: p.targetY,
          vx: (Math.random() - 0.5) * 85,
          vy: (Math.random() - 0.5) * 85,
          life: 0.9,
          maxLife: 0.9,
          size: 5 + Math.random() * 6,
          color: p.kind === 'firebomb' ? '#ff9b54' : '#9c8f7d',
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
    if (dist(p.targetX, p.targetY, sq.x, sq.y) > p.splashRadius + 28) continue;
    const terr = getTerrainAt(state.config.terrain, sq.x, sq.y);
    const forestCover = terr.inForest ? 0.7 : 1;
    const looseCover = sq.formation === 'loose' ? 0.65 : 1;
    const finalDmg = p.damage * forestCover * looseCover;
    sq.hp = Math.max(0, sq.hp - finalDmg);
    sq.morale = Math.max(0, sq.morale - p.moraleDamage);
    if (UNIT_STATS[sq.archetype].isElephant && (p.kind === 'whistling_arrow' || p.kind === 'firebomb') && sq.morale < 50) {
      sq.isPanickedElephant = true;
      addCallout(state, sq.x, sq.y - 42, '¡Elefantes despavoridos!', '#ff9b70');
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
