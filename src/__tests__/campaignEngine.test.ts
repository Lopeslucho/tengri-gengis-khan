import { describe, expect, it } from 'vitest';
import {
  advanceSeason,
  assignUlusGovernor,
  computeSeasonalIncome,
  computeUlusStats,
  computeVisibility,
  computeYamNetwork,
  constructBuilding,
  designateHeir,
  enactYassa,
  generateEpilogueReport,
  getSurrenderForecast,
  grantKhanXp,
  isRegionSupplyLinked,
  performBribeDefectors,
  performSabotageWalls,
  performSpyInfiltrate,
  performTerrorUltimatum,
  resolveConquestDoctrine,
  startNewCampaign,
  unlockKhanVirtue,
} from '../engine/campaignEngine';
import { exportSaveAsJson, parseImportedSaveJson } from '../engine/saveSystem';
import { getKhanLifeStage } from '../data/temujinRpg';

describe('Campaign Engine — Grand Strategy & Hard Simulation', () => {
  it('initializes Campaign Chapter I and Sandbox 1185/1206 cleanly', () => {
    const ch1 = startNewCampaign('campaign', 'noyan', 1);
    expect(ch1.year).toBe(1179);
    expect(ch1.regions.onon.owner).toBe('borjigin');
    expect(ch1.armies.some((a) => a.owner === 'borjigin')).toBe(true);

    const sb1185 = startNewCampaign('sandbox', 'baatur', 6, '1185');
    expect(sb1185.year).toBe(1185);
    expect(sb1185.regions.onon.owner).toBe('borjigin');
    expect(sb1185.regions.zhongdu.owner).toBe('jin');

    const sb1206 = startNewCampaign('sandbox', 'noyan', 6, '1206');
    expect(sb1206.year).toBe(1206);
    expect(sb1206.regions.orkhon.owner).toBe('borjigin');
    expect(sb1206.enactedYassa.length).toBeGreaterThanOrEqual(2);
  });

  it('computes 3-tier Fog of War and reveals regions via Ortogh spies', () => {
    const st = startNewCampaign('campaign', 'noyan', 1);
    const vis0 = computeVisibility(st);
    expect(vis0.onon).toBe('visible');
    expect(vis0.burkhan).toBe('visible'); // neighbor of Onon
    expect(vis0.samarkand).toBe('unexplored');

    const spyRes = performSpyInfiltrate(st, 'samarkand');
    expect(spyRes.ok).toBe(true);
    expect(spyRes.state.regions.samarkand.spyTurns).toBe(4);
    const vis1 = computeVisibility(spyRes.state);
    expect(vis1.samarkand).toBe('visible');
    expect(vis1.bukhara).toBe('visible'); // revealed neighbor
  });

  it('supports bribe defectors, wall sabotage, and terror surrender ultimatums', () => {
    let st = startNewCampaign('campaign', 'noyan', 1);
    st = { ...st, resources: { ...st.resources, silver: 1200, suu: 120, engineers: 40 }, terror: 90 };
    const beforeGarrison = st.regions.burkhan.garrisonStrength;

    const bribe = performBribeDefectors(st, 'burkhan');
    expect(bribe.ok).toBe(true);
    expect(bribe.state.regions.burkhan.garrisonStrength).toBeLessThan(beforeGarrison);

    const sab = performSabotageWalls(bribe.state, 'zhongdu');
    expect(sab.ok).toBe(true);
    expect(sab.state.regions.zhongdu.sabotaged).toBe(true);

    // High terror + strong border army makes Burkhan Khaldun surrender without battle
    const fc = getSurrenderForecast(sab.state, 'burkhan');
    expect(fc.canSurrender).toBe(true);
    const ult = performTerrorUltimatum(sab.state, 'burkhan');
    expect(ult.ok).toBe(true);
    expect(ult.state.regions.burkhan.owner).toBe('borjigin');
  });

  it('computes connected Yam network clusters and foreign supply stretch', () => {
    let st = startNewCampaign('campaign', 'noyan', 3);
    expect(isRegionSupplyLinked(st, 'onon')).toBe(true);
    expect(isRegionSupplyLinked(st, 'samarkand')).toBe(false);

    const c1 = constructBuilding(st, 'onon', 'yam');
    expect(c1.ok).toBe(true);
    const net = computeYamNetwork(c1.state.regions);
    // Chapter 3 starts with Yam in kerulen & orkhon (connected) -> adding onon expands cluster
    expect(net.largestCluster).toBeGreaterThanOrEqual(2);
    expect(net.yamActiveIds.has('kerulen')).toBe(true);
  });

  it('tracks Ulus governorship, heir designation, and dynastic friction', () => {
    let st = startNewCampaign('campaign', 'noyan', 4);
    st = assignUlusGovernor(st, 'china_xia', 'jochi');
    st = assignUlusGovernor(st, 'tarim', 'jochi');
    st = assignUlusGovernor(st, 'khwarazm', 'jochi');
    const unbalanced = computeUlusStats(st);
    expect(unbalanced.dynasticFrictionDelta).toBeGreaterThan(0);

    st = designateHeir(st, 'ogedei');
    expect(st.designatedHeirId).toBe('ogedei');
  });

  it('handles Temüjin RPG aging, Bilig XP leveling, and virtue unlocking', () => {
    expect(getKhanLifeStage(1179).id).toBe('fugitive');
    expect(getKhanLifeStage(1198).id).toBe('unifier');
    expect(getKhanLifeStage(1212).id).toBe('sovereign');
    expect(getKhanLifeStage(1225).id).toBe('old_lion');

    let st = startNewCampaign('campaign', 'noyan', 1);
    const prevLevel = st.khan.level;
    st = grantKhanXp(st, 150);
    expect(st.khan.level).toBeGreaterThan(prevLevel);

    const u1 = unlockKhanVirtue(st, 'bw_1');
    expect(u1.ok).toBe(true);
    expect(u1.state.khan.unlockedVirtues).toContain('bw_1');
    const uBlocked = unlockKhanVirtue(u1.state, 'bb_4');
    expect(uBlocked.ok).toBe(false);
  });

  it('enacts Yassa decrees, applies Three Tents doctrine, advances seasons, builds Epilogue & round-trips JSON saves', () => {
    let st = startNewCampaign('campaign', 'noyan', 1);
    st = { ...st, resources: { ...st.resources, suu: 100, silver: 500 } };
    const y = enactYassa(st, 'decimal_system');
    expect(y.ok).toBe(true);
    expect(y.state.enactedYassa).toContain('decimal_system');

    const withConq = { ...y.state, pendingConquest: { regionId: 'kerulen', fromFaction: 'jadaran' as const, armyId: 'army_khan_main' } };
    const afterBlack = resolveConquestDoctrine(withConq, 'black_tent');
    expect(afterBlack.regions.kerulen.owner).toBe('borjigin');
    expect(afterBlack.terror).toBeGreaterThan(st.terror);

    const income = computeSeasonalIncome(afterBlack);
    expect(income.silver).toBeGreaterThan(0);

    const nextSeason = advanceSeason(afterBlack);
    expect(nextSeason.turn).toBe(afterBlack.turn + 1);
    expect(nextSeason.season).toBe('summer');

    const epilogue = generateEpilogueReport(nextSeason);
    expect(epilogue.axes.length).toBe(4);
    expect(epilogue.heirName.length).toBeGreaterThan(0);

    const json = exportSaveAsJson(nextSeason);
    const restored = parseImportedSaveJson(json);
    expect(restored).not.toBeNull();
    expect(restored?.turn).toBe(nextSeason.turn);
    expect(restored?.regions.kerulen.owner).toBe('borjigin');
  });
});
