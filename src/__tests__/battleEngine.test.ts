import { describe, expect, it } from 'vitest';
import { HISTORICAL_BATTLES } from '../data/historicalBattles';
import {
  autoResolveBattle,
  computeEffectiveRange,
  computeWindFactor,
  createBattleState,
  getCombatForecast,
  issueSquadOrder,
  setSquadFormation,
  stepBattle,
  toggleHoldFire,
} from '../engine/battleEngine';

describe('Battle Engine v2.0 — 2.5D Hard Simulation', () => {
  it('freezes simulation while paused and advances smoothly when active', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    let state = createBattleState(kalka);
    state.phase = 'active';
    state.paused = true;

    expect(stepBattle(state, 0.05).time).toBe(0);
    state.paused = false;
    expect(stepBattle(state, 0.05).time).toBeGreaterThan(0);
  });

  it('shifts arrow range with wind direction and mitigates penalty via Bilig virtue', () => {
    const down = computeWindFactor(0, 0.8, 0, 0);
    const cross = computeWindFactor(0, 0.8, Math.PI / 2, 0);
    const up = computeWindFactor(0, 0.8, Math.PI, 0);
    expect(down.rangeMult).toBeGreaterThan(cross.rangeMult);
    expect(cross.rangeMult).toBeGreaterThan(up.rangeMult);
    expect(computeWindFactor(0, 0.8, Math.PI, 0.45).rangeMult).toBeGreaterThan(up.rangeMult);

    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    const st = createBattleState({ ...kalka, windAngle: 0, windStrength: 0.7 });
    const archer = st.squads.find((s) => s.side === 'player' && s.archetype === 'horse_archer')!;
    expect(computeEffectiveRange(st, archer, 0)).toBeGreaterThan(computeEffectiveRange(st, archer, Math.PI));
  });

  it('conserves arrows when holdFire is toggled on', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    let st = createBattleState(kalka);
    st.phase = 'active';
    const archer = st.squads.find((s) => s.side === 'player' && s.archetype === 'veteran_mangudai')!;
    const enemy = st.squads.find((s) => s.side === 'enemy')!;
    archer.x = 800; archer.y = 560;
    enemy.x = 1020; enemy.y = 560;

    st = toggleHoldFire(st, [archer.id]);
    const startAmmo = st.squads.find((s) => s.id === archer.id)!.ammo;
    for (let i = 0; i < 60; i++) st = stepBattle(st, 0.08);
    expect(st.squads.find((s) => s.id === archer.id)!.ammo).toBe(startAmmo);
  });

  it('triggers Mangudai bait on undisciplined enemy knights and fires Parthian shots while retreating', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    let st = createBattleState(kalka);
    st.phase = 'active';
    const mangudai = st.squads.find((s) => s.side === 'player' && s.archetype === 'veteran_mangudai')!;
    const knight = st.squads.find((s) => s.side === 'enemy' && s.archetype === 'heavy_knight')!;
    mangudai.x = 760; mangudai.y = 560; mangudai.reloadTimer = 0.05;
    knight.x = 1140; knight.y = 560;

    st = issueSquadOrder(st, [mangudai.id], 'mangudai_retreat', 240, 560);
    for (let i = 0; i < 45; i++) st = stepBattle(st, 0.06);

    expect(st.squads.find((s) => s.id === knight.id)!.isBaited).toBe(true);
    expect(st.stats.mangudaiBaits).toBeGreaterThanOrEqual(1);
    expect(st.stats.parthianVolleys).toBeGreaterThanOrEqual(1);
  });

  it('supports tactical formations (wedge/loose/shieldwall) and autoResolveBattle', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    let st = createBattleState(kalka);
    const lancer = st.squads.find((s) => s.side === 'player' && s.archetype === 'heavy_lancer')!;
    st = setSquadFormation(st, [lancer.id], 'wedge');
    expect(st.squads.find((s) => s.id === lancer.id)!.formation).toBe('wedge');

    const auto = autoResolveBattle(kalka);
    expect(['victory', 'defeat']).toContain(auto.result);
    expect(auto.stats.elapsedSeconds).toBeGreaterThan(0);
  });

  it('accumulates fatigue when sprinting and restores fatigue & arrows inside supply camp', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    let st = createBattleState(kalka);
    st.phase = 'active';
    const sq = st.squads.find((s) => s.side === 'player' && s.archetype === 'horse_archer')!;
    sq.x = 520; sq.y = 560;
    st = issueSquadOrder(st, [sq.id], 'mangudai_retreat', 1200, 560);
    for (let i = 0; i < 35; i++) st = stepBattle(st, 0.06);
    expect(st.squads.find((s) => s.id === sq.id)!.fatigue).toBeGreaterThan(5);

    const sCamp = st.squads.find((s) => s.id === sq.id)!;
    sCamp.x = st.supplyCamp.x; sCamp.y = st.supplyCamp.y;
    sCamp.fatigue = 60; sCamp.ammo = 5; sCamp.order = 'resupply';
    for (let i = 0; i < 35; i++) st = stepBattle(st, 0.08);
    expect(st.squads.find((s) => s.id === sq.id)!.fatigue).toBeLessThan(60);
    expect(st.squads.find((s) => s.id === sq.id)!.ammo).toBeGreaterThan(5);
  });

  it('detects Nerge encirclement across >= 3 quadrants and drains enemy morale', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    let st = createBattleState(kalka);
    st.phase = 'active';
    const pSquads = st.squads.filter((s) => s.side === 'player');
    const enemy = st.squads.find((s) => s.side === 'enemy')!;
    enemy.x = 920; enemy.y = 620;
    const startMorale = enemy.morale;

    pSquads[0].x = 760; pSquads[0].y = 480; pSquads[0].order = 'hold';
    pSquads[1].x = 1080; pSquads[1].y = 480; pSquads[1].order = 'hold';
    pSquads[2].x = 760; pSquads[2].y = 760; pSquads[2].order = 'hold';
    pSquads[3].x = 1080; pSquads[3].y = 760; pSquads[3].order = 'hold';

    for (let i = 0; i < 20; i++) st = stepBattle(st, 0.08);
    const eAfter = st.squads.find((s) => s.id === enemy.id)!;
    expect(eAfter.isEncircled).toBe(true);
    expect(eAfter.morale).toBeLessThan(startMorale);
    expect(st.stats.nergeEncirclements).toBeGreaterThanOrEqual(1);
  });

  it('allows siege trebuchets to breach fortress gates and exposes plazaPos', () => {
    const zhongdu = HISTORICAL_BATTLES.find((b) => b.id === 'zhongdu_1215')!;
    let st = createBattleState(zhongdu);
    expect(st.plazaPos).toBeDefined();
    st.phase = 'active';
    st.speed = 3;
    const gate = st.walls.find((w) => w.kind === 'gate')!;
    gate.hp = 60;

    const treb = st.squads.find((s) => s.side === 'player' && s.archetype === 'siege_trebuchet')!;
    treb.reloadTimer = 0.05;
    treb.targetWallId = gate.id;

    for (let i = 0; i < 90; i++) st = stepBattle(st, 0.08);
    expect(st.walls.find((w) => w.id === gate.id)!.breached).toBe(true);
    expect(st.stats.wallsBreached).toBeGreaterThanOrEqual(1);
  });

  it('produces readable combat forecasts with flanking & Mangudai vulnerability', () => {
    const kalka = HISTORICAL_BATTLES.find((b) => b.id === 'kalka_1223')!;
    const st = createBattleState(kalka);
    const p = st.squads.find((s) => s.side === 'player' && s.archetype === 'veteran_mangudai')!;
    const e = st.squads.find((s) => s.side === 'enemy' && s.archetype === 'heavy_knight')!;
    const fc = getCombatForecast(st, [p.id], e.id);
    expect(fc).not.toBeNull();
    expect(fc?.mangudaiVulnerability).toBe('Alta');
  });
});
