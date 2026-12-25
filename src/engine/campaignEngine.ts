import { artUrl } from '../data/art';
import { CHAPTERS } from '../data/chapters';
import { cloneInitialCharacters } from '../data/characters';
import { HISTORICAL_EVENTS } from '../data/events';
import { FACTIONS } from '../data/factions';
import { BUILDING_INFO, REGION_MAP, REGIONS } from '../data/regions';
import { getKhanAge, getKhanLifeStage, KHAN_VIRTUES, THEATER_META } from '../data/temujinRpg';
import {
  emptyComposition,
  estimateArmyPower,
  estimateHorseUpkeep,
  estimateTroopCount,
  totalSquads,
  UNIT_STATS,
} from '../data/units';
import { YASSA_DECREES } from '../data/yassa';
import type {
  ArmyUnitComposition,
  BattleConfig,
  BattleModifiers,
  BattleStats,
  BuildingType,
  CampaignArmy,
  CampaignState,
  ChapterConfig,
  ConquestDoctrine,
  Difficulty,
  DiplomacyState,
  EpilogueReport,
  FactionId,
  GameMode,
  RegionState,
  Season,
  SurrenderForecast,
  TheaterId,
  UnitArchetype,
  VisibilityLevel,
} from '../types/game';

export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABELS: Record<Season, string> = {
  spring: 'Primavera',
  summer: 'Verano',
  autumn: 'Otoño (Guerra)',
  winter: 'Invierno (Zud)',
};

const ALL_FACTIONS: FactionId[] = Object.keys(FACTIONS) as FactionId[];

export function hasVirtue(state: CampaignState, virtueId: string): boolean {
  return state.khan.unlockedVirtues.includes(virtueId);
}

export function grantKhanXp(state: CampaignState, amount: number): CampaignState {
  if (amount <= 0) return state;
  let xp = state.khan.xp + amount;
  let level = state.khan.level;
  let skillPoints = state.khan.skillPoints;
  let needed = level * 100;
  const chronicle = [...state.chronicle];
  while (xp >= needed) {
    xp -= needed;
    level += 1;
    skillPoints += 1;
    needed = level * 100;
    chronicle.push({
      turn: state.turn,
      year: state.year,
      season: state.season,
      title: `Sabiduría Bilig · Nivel ${level}`,
      text: `Temüjin alcanza el nivel ${level} de Bilig y obtiene 1 punto de virtud personal.`,
      type: 'khan',
    });
  }
  return {
    ...state,
    khan: { ...state.khan, xp, level, skillPoints },
    chronicle,
  };
}

export function unlockKhanVirtue(state: CampaignState, virtueId: string): { state: CampaignState; ok: boolean; message: string } {
  const virtue = KHAN_VIRTUES.find((v) => v.id === virtueId);
  if (!virtue) return { state, ok: false, message: 'Virtud inexistente.' };
  if (state.khan.unlockedVirtues.includes(virtueId)) return { state, ok: false, message: 'Ya posees esta virtud.' };
  if (virtue.requiresId && !state.khan.unlockedVirtues.includes(virtue.requiresId)) {
    return { state, ok: false, message: 'Requiere desbloquear primero el grado anterior de la rama.' };
  }
  if (state.khan.skillPoints < virtue.costPoints) {
    return { state, ok: false, message: `Necesitas ${virtue.costPoints} punto(s) de Bilig.` };
  }
  return {
    ok: true,
    message: `Virtud adquirida: ${virtue.title}.`,
    state: {
      ...state,
      khan: {
        ...state.khan,
        skillPoints: state.khan.skillPoints - virtue.costPoints,
        unlockedVirtues: [...state.khan.unlockedVirtues, virtueId],
      },
      chronicle: [
        ...state.chronicle,
        {
          turn: state.turn,
          year: state.year,
          season: state.season,
          title: `Virtud Bilig: ${virtue.title}`,
          text: `${virtue.description} (${virtue.effectSummary}).`,
          type: 'khan',
        },
      ],
    },
  };
}

export function buildBattleModifiers(state: CampaignState, regionId?: string): BattleModifiers {
  const reg = regionId ? state.regions[regionId] : undefined;
  const stage = getKhanLifeStage(state.year);
  const sabotaged = Boolean(reg?.sabotaged);
  return {
    quiverBonus: hasVirtue(state, 'bw_1') ? 4 : 0,
    windPenaltyReduction: hasVirtue(state, 'bw_2') ? 0.45 : 0,
    fatigueRateMultiplier: (hasVirtue(state, 'bw_3') ? 0.75 : 1) * (stage.id === 'fugitive' ? 0.88 : 1),
    ambushShockBonus: hasVirtue(state, 'bw_4') ? 15 : 0,
    moraleBonus:
      (state.enactedYassa.includes('decimal_system') ? 8 : 0) +
      (state.enactedYassa.includes('no_ransom_escape') ? 12 : 0) +
      (hasVirtue(state, 'tn_3') ? 12 : 0) +
      (stage.id === 'unifier' ? 6 : 0),
    nergeBonus:
      (state.enactedYassa.includes('hunt_law') ? 0.3 : 0) +
      (hasVirtue(state, 'bw_4') ? 0.2 : 0),
    siegeDamageMultiplier:
      (state.enactedYassa.includes('traction_trebuchet') ? 1.25 : 1) *
      (state.enactedYassa.includes('counterweight_huihui') ? 1.35 : 1) *
      (stage.id === 'sovereign' ? 1.15 : 1),
    siegeReloadMultiplier: state.enactedYassa.includes('sappers_corps') ? 0.68 : 1,
    fireBombsUnlocked: state.enactedYassa.includes('gunpowder_bombs'),
    sabotagedWalls: sabotaged,
    defenderMoralePenalty: sabotaged ? (hasVirtue(state, 'se_4') ? 20 : 12) : 0,
    attackMultiplier:
      (state.enactedYassa.includes('meritocracy_law') ? 1.1 : 1) *
      (state.enactedYassa.includes('keshig_charter') ? 1.12 : 1),
    siegeRangeMultiplier: state.enactedYassa.includes('counterweight_huihui') ? 1.25 : 1,
  };
}

export function computeYamNetwork(regions: Record<string, RegionState>): {
  yamActiveIds: Set<string>;
  largestCluster: number;
} {
  const yamOwned = REGIONS.filter(
    (r) => regions[r.id]?.owner === 'borjigin' && regions[r.id]?.buildings.includes('yam'),
  ).map((r) => r.id);

  const yamSet = new Set(yamOwned);
  const visited = new Set<string>();
  const yamActiveIds = new Set<string>();
  let largestCluster = 0;

  for (const id of yamOwned) {
    if (visited.has(id)) continue;
    const queue = [id];
    const cluster: string[] = [];
    visited.add(id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      cluster.push(curr);
      const reg = REGION_MAP[curr];
      if (!reg) continue;
      for (const n of reg.neighbors) {
        if (yamSet.has(n) && !visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }
    if (cluster.length >= 2) {
      cluster.forEach((cid) => yamActiveIds.add(cid));
    }
    largestCluster = Math.max(largestCluster, cluster.length);
  }
  return { yamActiveIds, largestCluster };
}

/**
 * 3-tier Fog of War calculation per region:
 * - 'visible': owned, adjacent to owned or player army, spyTurns > 0, or Yam scout reach (2 hops with Bilig se_1)
 * - 'scouted': previously seen (everScouted) or inside current chapter allowedTheaters
 * - 'unexplored': distant unexplored territories wrapped in parchment cartographic mist
 */
export function computeVisibility(state: CampaignState): Record<string, VisibilityLevel> {
  const chapter = CHAPTERS.find((c) => c.id === state.chapterId);
  const { yamActiveIds } = computeYamNetwork(state.regions);
  const yamExtraReach = hasVirtue(state, 'se_1');
  const visible = new Set<string>();

  for (const r of REGIONS) {
    const rs = state.regions[r.id];
    if (!rs) continue;
    if (rs.owner === 'borjigin') {
      visible.add(r.id);
      r.neighbors.forEach((n) => visible.add(n));
      if (rs.buildings.includes('yam') || yamActiveIds.has(r.id)) {
        r.neighbors.forEach((n) => {
          visible.add(n);
          if (yamExtraReach) {
            REGION_MAP[n]?.neighbors.forEach((n2) => visible.add(n2));
          }
        });
      }
    }
    if ((rs.spyTurns ?? 0) > 0) {
      visible.add(r.id);
      r.neighbors.forEach((n) => visible.add(n));
    }
  }

  for (const army of state.armies) {
    if (army.owner === 'borjigin') {
      visible.add(army.regionId);
      REGION_MAP[army.regionId]?.neighbors.forEach((n) => visible.add(n));
    }
  }

  const out: Record<string, VisibilityLevel> = {};
  for (const r of REGIONS) {
    if (visible.has(r.id)) {
      out[r.id] = 'visible';
    } else if (
      state.regions[r.id]?.everScouted ||
      state.mode === 'sandbox' ||
      (chapter && chapter.allowedTheaters.includes(r.theater))
    ) {
      out[r.id] = 'scouted';
    } else {
      out[r.id] = 'unexplored';
    }
  }
  return out;
}

export function isRegionSupplyLinked(state: CampaignState, regionId: string): boolean {
  const reg = REGION_MAP[regionId];
  if (!reg) return true;
  if (reg.theater === 'mongolia') return true;
  const rs = state.regions[regionId];
  if (rs?.owner === 'borjigin' && rs.buildings.includes('yam')) return true;
  for (const n of reg.neighbors) {
    const ns = state.regions[n];
    if (ns?.owner === 'borjigin' && ns.buildings.includes('yam')) return true;
  }
  return false;
}

export function computeUlusStats(state: CampaignState): {
  unassignedTheaters: TheaterId[];
  dynasticFrictionDelta: number;
  sonCounts: Record<string, number>;
} {
  const ownedTheaters = new Set<TheaterId>();
  for (const r of REGIONS) {
    if (state.regions[r.id]?.owner === 'borjigin') ownedTheaters.add(r.theater);
  }
  const unassignedTheaters: TheaterId[] = [];
  const sonIds = ['jochi', 'chagatai', 'ogedei', 'tolui'];
  const sonCounts: Record<string, number> = { jochi: 0, chagatai: 0, ogedei: 0, tolui: 0 };

  for (const t of ownedTheaters) {
    const gov = state.ulus[t];
    if (!gov && t !== 'mongolia') unassignedTheaters.push(t);
    if (gov && sonIds.includes(gov)) sonCounts[gov] = (sonCounts[gov] ?? 0) + 1;
  }

  const values = Object.values(sonCounts);
  const spread = Math.max(...values) - Math.min(...values);
  let dynasticFrictionDelta = spread >= 2 ? spread * 3 : spread === 1 && ownedTheaters.size >= 3 ? 1 : -2;
  if (state.designatedHeirId) dynasticFrictionDelta -= 2;
  if (state.enactedYassa.includes('kurultai_succession')) dynasticFrictionDelta -= 3;
  if (hasVirtue(state, 'bb_2') && dynasticFrictionDelta > 0) dynasticFrictionDelta = Math.round(dynasticFrictionDelta * 0.65);

  return { unassignedTheaters, dynasticFrictionDelta, sonCounts };
}

export function computeSeasonalIncome(state: CampaignState): {
  silver: number;
  horses: number;
  supplies: number;
  suu: number;
  engineers: number;
  horseUpkeep: number;
  supplyUpkeep: number;
  yamClusters: number;
  stretchedArmies: number;
} {
  const { yamActiveIds, largestCluster } = computeYamNetwork(state.regions);
  const seasonMult =
    state.season === 'spring'
      ? { horses: 1.15, supplies: 1.0 }
      : state.season === 'summer'
        ? { horses: 1.25, supplies: 1.15 }
        : state.season === 'autumn'
          ? { horses: 1.05, supplies: 1.1 }
          : { horses: 0.62, supplies: 0.72 };

  const diffMult =
    state.difficulty === 'cronista' ? 1.25 : state.difficulty === 'noyan' ? 1.0 : state.difficulty === 'baatur' ? 0.88 : 0.78;
  const stage = getKhanLifeStage(state.year);

  let silver = 35;
  let horses = 90;
  let supplies = 60;
  let suu = 4 + (stage.id === 'sovereign' ? 5 : 0) + (hasVirtue(state, 'tn_4') ? 8 : 0);
  let engineers = 0;
  let oasisOrCityCount = 0;

  for (const r of REGIONS) {
    const rs = state.regions[r.id];
    if (!rs || rs.owner !== 'borjigin') continue;

    const devPenalty = 1 - rs.devastation * 0.0055;
    const unrestPenalty = rs.unrest >= 60 ? 0.72 : rs.unrest >= 35 ? 0.88 : 1;
    const yamBonus = yamActiveIds.has(r.id) ? 1.22 : rs.buildings.includes('yam') ? 1.1 : 1;
    const ulusPenalty = r.theater !== 'mongolia' && !state.ulus[r.theater] ? 0.75 : 1;

    silver += r.baseSilver * devPenalty * unrestPenalty * yamBonus * ulusPenalty;
    horses += r.horseCapacity * 0.14 * seasonMult.horses * devPenalty;
    supplies += r.baseSupplies * 0.42 * seasonMult.supplies * devPenalty * ulusPenalty;

    if (r.biome === 'desert_oasis' || r.biome === 'walled_metropolis') oasisOrCityCount++;
    if (rs.buildings.includes('pasture_ordo')) horses += 120 * (state.season === 'winter' ? 0.75 : 1);
    if (rs.buildings.includes('ortogh_caravan')) silver += r.isSilkRoad ? 85 : 55;
    if (rs.buildings.includes('engineer_workshop')) engineers += 4;
    if (rs.buildings.includes('jarqu_court')) suu += 3;
  }

  if (state.enactedYassa.includes('yam_priority') && largestCluster >= 2) silver *= 1.22;
  if (state.enactedYassa.includes('trade_protection') && oasisOrCityCount >= 2) silver += 80;
  if (state.enactedYassa.includes('water_hearth')) supplies *= 1.1;
  if (state.enactedYassa.includes('uyghur_script')) {
    suu += 8;
    silver *= 1.15;
  }
  if (state.enactedYassa.includes('sappers_corps')) engineers += 4;
  if (state.enactedYassa.includes('census_bureau')) {
    silver *= 1.2;
    supplies *= 1.15;
  }
  if (hasVirtue(state, 'bb_3')) {
    silver *= 1.15;
    supplies *= 1.1;
  }
  if (stage.id === 'old_lion') suu *= 1.1;

  let horseUpkeep = 0;
  let supplyUpkeep = 0;
  let stretchedArmies = 0;
  for (const a of state.armies) {
    if (a.owner !== 'borjigin') continue;
    const linked = isRegionSupplyLinked(state, a.regionId);
    let stretchMult = 1;
    if (!linked) {
      stretchedArmies++;
      stretchMult = hasVirtue(state, 'se_3') ? 1.2 : 1.4;
    }
    horseUpkeep += estimateHorseUpkeep(a.units) * stretchMult;
    supplyUpkeep += Math.round(estimateTroopCount(a.units) * 0.22 * stretchMult);
  }

  return {
    silver: Math.round(silver * diffMult),
    horses: Math.round(horses * diffMult),
    supplies: Math.round(supplies * diffMult),
    suu: Math.round(suu),
    engineers: Math.round(engineers),
    horseUpkeep: Math.round(horseUpkeep),
    supplyUpkeep: Math.round(supplyUpkeep),
    yamClusters: yamActiveIds.size,
    stretchedArmies,
  };
}

export function createInitialDiplomacy(initialWars: FactionId[], initialAllies: FactionId[]): Record<FactionId, DiplomacyState> {
  const out = {} as Record<FactionId, DiplomacyState>;
  for (const f of ALL_FACTIONS) {
    if (f === 'borjigin') {
      out[f] = { status: 'ally', opinion: 100, truceTurns: 0, lastActionTurn: 0 };
    } else if (initialWars.includes(f)) {
      out[f] = { status: 'war', opinion: -65, truceTurns: 0, lastActionTurn: 0 };
    } else if (initialAllies.includes(f)) {
      out[f] = { status: 'ally', opinion: 45, truceTurns: 0, lastActionTurn: 0 };
    } else {
      out[f] = { status: 'neutral', opinion: 0, truceTurns: 0, lastActionTurn: 0 };
    }
  }
  return out;
}

function makeEnemyArmyForRegion(owner: FactionId, regionId: string, garrison: number): CampaignArmy | null {
  if (owner === 'borjigin') return null;
  const f = FACTIONS[owner];
  const units = emptyComposition();
  const squads = Math.max(2, Math.min(6, Math.round(garrison / 100)));
  for (let i = 0; i < squads; i++) {
    const pick = f.preferredUnits[i % f.preferredUnits.length];
    units[pick] = (units[pick] ?? 0) + 1;
  }
  return {
    id: `army_${owner}_${regionId}`,
    name: `Guarnición ${f.shortName}`,
    owner,
    regionId,
    commanderId: null,
    units,
    movesLeft: 1,
    maxMoves: 1,
    morale: 75,
    veterancy: 25,
    supplied: true,
  };
}

export function startNewCampaign(
  mode: GameMode,
  difficulty: Difficulty,
  chapterId = 1,
  sandboxPreset: '1185' | '1206' = '1206',
): CampaignState {
  const chapter = CHAPTERS.find((c) => c.id === chapterId) ?? CHAPTERS[0];
  const startYear = mode === 'sandbox' ? (sandboxPreset === '1185' ? 1185 : 1206) : chapter.startYear;
  const characters = cloneInitialCharacters();

  Object.values(characters).forEach((ch) => {
    if (mode === 'sandbox') {
      ch.recruited = sandboxPreset === '1206' ? ch.recruitChapter <= 3 : ch.recruitChapter <= 1;
    } else {
      ch.recruited = ch.recruitChapter <= chapter.id;
    }
  });

  const regions: Record<string, RegionState> = {};
  for (const r of REGIONS) {
    let owner: FactionId;
    if (mode === 'sandbox') {
      owner = sandboxPreset === '1185' ? r.startingOwner1185 : r.startingOwner1206;
    } else if (chapter.startingRegions.includes(r.id)) {
      owner = 'borjigin';
    } else if (chapter.id === 1) {
      owner = r.startingOwner1162 === 'borjigin' ? 'tayichiud' : r.startingOwner1162;
    } else if (chapter.id === 2) {
      owner = r.startingOwner1185 === 'borjigin' ? 'kerait' : r.startingOwner1185;
    } else if (chapter.id === 3) {
      owner = r.startingOwner1211 === 'borjigin' ? 'jin' : r.startingOwner1211;
    } else {
      owner = r.startingOwner1219 === 'borjigin' ? 'khwarazm' : r.startingOwner1219;
    }

    const buildings: BuildingType[] = [];
    if (owner === 'borjigin' && r.id === 'onon') buildings.push('pasture_ordo');
    if (owner === 'borjigin' && (r.id === 'kerulen' || r.id === 'orkhon') && (chapter.id >= 3 || sandboxPreset === '1206')) {
      buildings.push('yam');
    }

    regions[r.id] = {
      owner,
      buildings,
      unrest: owner === 'borjigin' ? 4 : 10,
      devastation: 0,
      garrisonStrength: owner === 'borjigin' ? 180 : r.startingGarrison,
      spyTurns: 0,
      sabotaged: false,
      everScouted: owner === 'borjigin',
    };
  }

  const capital = regions.onon.owner === 'borjigin' ? 'onon' : Object.keys(regions).find((id) => regions[id].owner === 'borjigin') ?? 'onon';
  const playerUnits = emptyComposition();
  if (mode === 'campaign' && chapter.id === 1) {
    playerUnits.horse_archer = 3;
    playerUnits.heavy_lancer = 1;
    playerUnits.veteran_mangudai = 1;
  } else {
    playerUnits.horse_archer = 3;
    playerUnits.heavy_lancer = 2;
    playerUnits.veteran_mangudai = 1;
    playerUnits.auxiliary_infantry = 1;
    if (chapter.id >= 3 || sandboxPreset === '1206') playerUnits.siege_trebuchet = 1;
  }

  const armies: CampaignArmy[] = [
    {
      id: 'army_khan_main',
      name: 'Orda del Eterno Cielo Azul',
      owner: 'borjigin',
      regionId: capital,
      commanderId: 'temujin',
      units: playerUnits,
      movesLeft: 2,
      maxMoves: 2,
      morale: 88,
      veterancy: chapter.id >= 3 ? 45 : 25,
      supplied: true,
      supplyStretched: false,
    },
  ];

  if (mode === 'campaign' && chapter.id >= 3) {
    const subUnits = emptyComposition();
    subUnits.horse_archer = 2;
    subUnits.veteran_mangudai = 1;
    subUnits.heavy_lancer = 1;
    armies.push({
      id: 'army_subotai_vanguard',
      name: 'Vanguardia de Subotai',
      owner: 'borjigin',
      regionId: chapter.id >= 4 ? 'balasagun' : 'dzungaria',
      commanderId: 'subotai',
      units: subUnits,
      movesLeft: 2,
      maxMoves: 2,
      morale: 90,
      veterancy: 55,
      supplied: true,
    });
  }

  for (const r of REGIONS) {
    const rs = regions[r.id];
    if (rs.owner !== 'borjigin' && r.startingGarrison >= 230) {
      const enemy = makeEnemyArmyForRegion(rs.owner, r.id, rs.garrisonStrength);
      if (enemy) armies.push(enemy);
    }
  }

  const diplomacy = createInitialDiplomacy(
    mode === 'sandbox' ? ['tayichiud', 'tatar', 'jadaran', 'jin'] : chapter.initialWars,
    mode === 'sandbox' ? [] : chapter.initialAllies,
  );
  syncDefeatedFactions(regions, diplomacy);

  const initialState: CampaignState = {
    version: 2,
    mode,
    sandboxPreset: mode === 'sandbox' ? sandboxPreset : undefined,
    difficulty,
    chapterId: mode === 'sandbox' ? 6 : chapter.id,
    turn: 1,
    year: startYear,
    season: 'spring',
    resources: {
      horses: mode === 'campaign' && chapter.id === 1 ? 1100 : 1850,
      silver: mode === 'campaign' && chapter.id === 1 ? 340 : 620,
      supplies: mode === 'campaign' && chapter.id === 1 ? 420 : 680,
      suu: mode === 'campaign' && chapter.id === 1 ? 45 : 75,
      engineers: mode === 'campaign' && chapter.id >= 3 ? 28 : 8,
    },
    terror: 32,
    designatedHeirId: null,
    khan: {
      xp: chapter.id > 1 ? (chapter.id - 1) * 90 : 0,
      level: chapter.id > 1 ? chapter.id : 1,
      skillPoints: chapter.id > 1 ? 2 : 1,
      unlockedVirtues: [],
      marks: ['Nacido con el Coágulo de Sangre'],
    },
    ulus: {
      mongolia: 'temujin',
      china_xia: null,
      tarim: null,
      khwarazm: null,
      west: null,
    },
    dynasticFriction: 0,
    coalitionActive: false,
    coalitionMembers: [],
    onboardingStep: mode === 'campaign' && chapter.id === 1 ? 0 : 99,
    battleOnboardingSeen: false,
    regions,
    armies,
    characters,
    diplomacy,
    enactedYassa: chapter.id >= 3 ? ['decimal_system', 'meritocracy_law'] : [],
    triggeredEvents: [],
    pendingEventId: null,
    pendingConquest: null,
    pendingBattle: null,
    completedChapters: [],
    battlesWon: 0,
    battlesLost: 0,
    mangudaiBaitsTotal: 0,
    nergeEncirclementsTotal: 0,
    wallsBreachedTotal: 0,
    selectedRegionId: capital,
    selectedArmyId: armies[0].id,
    chronicle: [
      {
        turn: 1,
        year: startYear,
        season: 'spring',
        title: mode === 'sandbox' ? 'Comienza la Gran Estepa' : `Capítulo ${chapter.roman}: ${chapter.title}`,
        text: mode === 'sandbox'
          ? `Inicio libre (${sandboxPreset}): el Eterno Cielo Azul observa Eurasia.`
          : chapter.briefing,
        type: 'chapter',
      },
    ],
    victoryAchieved: false,
    continuedAfterVictory: false,
    defeatReason: null,
  };

  // Mark starting visible regions as scouted
  const vis = computeVisibility(initialState);
  for (const [rid, level] of Object.entries(vis)) {
    if (level !== 'unexplored') initialState.regions[rid].everScouted = true;
  }

  return initialState;
}

export function syncDefeatedFactions(regions: Record<string, RegionState>, diplomacy: Record<FactionId, DiplomacyState>): void {
  for (const f of ALL_FACTIONS) {
    if (f === 'borjigin') continue;
    const owns = Object.values(regions).some((r) => r.owner === f);
    if (!owns) diplomacy[f].status = 'defeated';
  }
}

export function getReachableRegionIds(state: CampaignState, army: CampaignArmy): string[] {
  if (army.movesLeft <= 0) return [];
  const start = REGION_MAP[army.regionId];
  if (!start) return [];
  const { yamActiveIds } = computeYamNetwork(state.regions);
  const maxHops =
    state.season === 'autumn' && (yamActiveIds.has(army.regionId) || state.enactedYassa.includes('yam_priority')) ? 2 : 1;

  const reachable = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: army.regionId, depth: 0 }];
  const seen = new Set<string>([army.regionId]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.depth >= maxHops) continue;
    const reg = REGION_MAP[curr.id];
    if (!reg) continue;
    for (const n of reg.neighbors) {
      if (seen.has(n)) continue;
      seen.add(n);
      reachable.add(n);
      // Only traverse through owned regions for 2-hop Yam rides
      if (state.regions[n]?.owner === 'borjigin') {
        queue.push({ id: n, depth: curr.depth + 1 });
      }
    }
  }
  return Array.from(reachable);
}

export function moveArmy(
  state: CampaignState,
  armyId: string,
  targetRegionId: string,
): { state: CampaignState; ok: boolean; message: string; triggeredBattle?: boolean } {
  const army = state.armies.find((a) => a.id === armyId);
  if (!army || army.owner !== 'borjigin') return { state, ok: false, message: 'Ejército no válido.' };
  const reachable = getReachableRegionIds(state, army);
  if (!reachable.includes(targetRegionId)) {
    return { state, ok: false, message: 'La región está fuera del alcance estacional.' };
  }

  const targetRegionState = state.regions[targetRegionId];
  const targetRegion = REGION_MAP[targetRegionId];
  if (!targetRegionState || !targetRegion) return { state, ok: false, message: 'Región inválida.' };

  // Reveal target & neighbors immediately (scouting)
  const nextRegions = { ...state.regions };
  nextRegions[targetRegionId] = { ...nextRegions[targetRegionId], everScouted: true };
  targetRegion.neighbors.forEach((n) => {
    nextRegions[n] = { ...nextRegions[n], everScouted: true };
  });

  if (targetRegionState.owner === 'borjigin') {
    const nextArmies = state.armies.map((a) =>
      a.id === armyId ? { ...a, regionId: targetRegionId, movesLeft: Math.max(0, a.movesLeft - 1) } : a,
    );
    return {
      ok: true,
      message: `${army.name} cabalga hacia ${targetRegion.name}.`,
      state: {
        ...state,
        regions: nextRegions,
        armies: nextArmies,
        selectedRegionId: targetRegionId,
        onboardingStep: state.onboardingStep === 3 ? 4 : state.onboardingStep,
      },
    };
  }

  // Hostile or neutral entry triggers war & tactical battle
  const nextDiplomacy = { ...state.diplomacy };
  if (nextDiplomacy[targetRegionState.owner].status !== 'war') {
    nextDiplomacy[targetRegionState.owner] = {
      ...nextDiplomacy[targetRegionState.owner],
      status: 'war',
      opinion: -70,
      lastActionTurn: state.turn,
    };
  }

  const enemyArmy = state.armies.find((a) => a.regionId === targetRegionId && a.owner === targetRegionState.owner);
  const nextArmies = state.armies.map((a) =>
    a.id === armyId ? { ...a, movesLeft: Math.max(0, a.movesLeft - 1) } : a,
  );

  const isSiege = targetRegion.fortification >= 2;
  return {
    ok: true,
    triggeredBattle: true,
    message: `¡${army.name} asalta ${targetRegion.name}!`,
    state: {
      ...state,
      regions: nextRegions,
      diplomacy: nextDiplomacy,
      armies: nextArmies,
      pendingBattle: {
        id: `bat_${targetRegionId}_${state.turn}`,
        attackerArmyId: armyId,
        defenderFaction: targetRegionState.owner,
        defenderArmyId: enemyArmy?.id,
        regionId: targetRegionId,
        title: isSiege ? `Asedio de ${targetRegion.name}` : `Batalla de ${targetRegion.name}`,
        isSiege,
      },
    },
  };
}

/* ================= Intelligence, Espionage & Terror Ultimatums ================= */

export function getSpyCostMult(state: CampaignState): number {
  return hasVirtue(state, 'se_2') ? 0.7 : 1.0;
}

export function getSabotageCost(state: CampaignState): { silver: number; engineers: number } {
  const mult = getSpyCostMult(state);
  return {
    silver: Math.round(80 * mult),
    engineers: Math.max(2, Math.round(6 * mult)),
  };
}

export function performSpyInfiltrate(state: CampaignState, regionId: string): { state: CampaignState; ok: boolean; message: string } {
  const rs = state.regions[regionId];
  const r = REGION_MAP[regionId];
  if (!rs || !r || rs.owner === 'borjigin') return { state, ok: false, message: 'Selecciona una región extranjera.' };
  if ((rs.spyTurns ?? 0) >= 3) {
    return { state, ok: false, message: `Ya tienes espías activos en ${r.name} (${rs.spyTurns} est. restantes).` };
  }
  const costSilver = Math.round(55 * getSpyCostMult(state));
  if (state.resources.silver < costSilver) return { state, ok: false, message: `Requiere ${costSilver} plata.` };

  const nextRegions = { ...state.regions };
  nextRegions[regionId] = { ...rs, spyTurns: 4, everScouted: true };
  r.neighbors.forEach((n) => {
    nextRegions[n] = { ...nextRegions[n], everScouted: true };
  });

  const next = grantKhanXp({
    ...state,
    resources: { ...state.resources, silver: state.resources.silver - costSilver },
    regions: nextRegions,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Espías Ortogh en ${r.name}`,
        text: `Mercaderes encubiertos se infiltran en ${r.name}, revelando tropas y rutas durante 4 estaciones.`,
        type: 'espionage',
      },
    ],
  }, 15);
  return { ok: true, message: `Red Ortogh activa en ${r.name} por 4 estaciones.`, state: next };
}

export function performBribeDefectors(state: CampaignState, regionId: string): { state: CampaignState; ok: boolean; message: string } {
  const rs = state.regions[regionId];
  const r = REGION_MAP[regionId];
  if (!rs || !r || rs.owner === 'borjigin') return { state, ok: false, message: 'Selecciona una región rival.' };
  if (rs.lastBribeTurn !== undefined && state.turn - rs.lastBribeTurn < 3) {
    const wait = 3 - (state.turn - rs.lastBribeTurn);
    return { state, ok: false, message: `Los guardias están alerta en ${r.name}. Espera ${wait} estación(es).` };
  }
  if (rs.garrisonStrength <= 100) {
    return { state, ok: false, message: `La guarnición de ${r.name} ya está diezmada.` };
  }
  const costSilver = Math.round(95 * getSpyCostMult(state));
  const costSuu = Math.round(12 * getSpyCostMult(state));
  if (state.resources.silver < costSilver || state.resources.suu < costSuu) {
    return { state, ok: false, message: `Requiere ${costSilver} plata y ${costSuu} Suu.` };
  }

  const nextRegions = {
    ...state.regions,
    [regionId]: {
      ...rs,
      garrisonStrength: Math.max(90, Math.round(rs.garrisonStrength * 0.7)),
      unrest: Math.min(100, rs.unrest + 16),
      lastBribeTurn: state.turn,
    },
  };

  // Reduce 1 squad from enemy army in this region if > 1 squad
  let nextArmies = state.armies.map((a) => {
    if (a.owner !== rs.owner || a.regionId !== regionId) return a;
    if (totalSquads(a.units) <= 1) return a;
    const u = { ...a.units };
    const dropKey = (Object.keys(u) as UnitArchetype[]).find((k) => u[k] > 0);
    if (dropKey) u[dropKey] = u[dropKey] - 1;
    return { ...a, units: u };
  });

  // Add +1 auxiliary ONLY to a Mongol army with room (< 9 squads)
  const recipientArmy =
    nextArmies.find((a) => a.id === state.selectedArmyId && a.owner === 'borjigin' && totalSquads(a.units) < 9) ??
    nextArmies.find((a) => a.owner === 'borjigin' && totalSquads(a.units) < 9);
  let gainedAux = false;
  if (recipientArmy) {
    gainedAux = true;
    nextArmies = nextArmies.map((a) =>
      a.id === recipientArmy.id
        ? { ...a, units: { ...a.units, auxiliary_infantry: (a.units.auxiliary_infantry ?? 0) + 1 } }
        : a,
    );
  }

  const next = grantKhanXp({
    ...state,
    resources: {
      ...state.resources,
      silver: state.resources.silver - costSilver,
      suu: state.resources.suu - costSuu,
    },
    regions: nextRegions,
    armies: nextArmies,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Desertores en ${r.name}`,
        text: gainedAux
          ? `Guarnición debilitada un 30%; auxiliares desertores se unen a ${recipientArmy!.name}.`
          : `Guarnición debilitada un 30%; tus ejércitos ya están al máximo de 9 escuadrones.`,
        type: 'espionage',
      },
    ],
  }, 20);
  return {
    ok: true,
    message: gainedAux
      ? `Desertores sobornados en ${r.name}: +1 Auxiliares y -30% guarnición.`
      : `Desertores sobornados en ${r.name}: -30% guarnición (ejércitos llenos 9/9).`,
    state: next,
  };
}

export function performSabotageWalls(state: CampaignState, regionId: string): { state: CampaignState; ok: boolean; message: string } {
  const rs = state.regions[regionId];
  const r = REGION_MAP[regionId];
  if (!rs || !r || rs.owner === 'borjigin') return { state, ok: false, message: 'Selecciona una fortaleza rival.' };
  if (rs.sabotaged) return { state, ok: false, message: 'Esta región ya fue saboteada.' };
  const { silver: costSilver, engineers: costEng } = getSabotageCost(state);
  if (state.resources.silver < costSilver || state.resources.engineers < costEng) {
    return { state, ok: false, message: `Requiere ${costSilver} plata y ${costEng} ingenieros.` };
  }

  const nextRegions = {
    ...state.regions,
    [regionId]: { ...rs, sabotaged: true, everScouted: true },
  };
  const next = grantKhanXp({
    ...state,
    resources: {
      ...state.resources,
      silver: state.resources.silver - costSilver,
      engineers: state.resources.engineers - costEng,
    },
    regions: nextRegions,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Sabotaje en ${r.name}`,
        text: `Agentes envenenan pozos y debilitan los soportes de la muralla antes del asedio.`,
        type: 'espionage',
      },
    ],
  }, 25);
  return { ok: true, message: `Murallas y pozos de ${r.name} saboteados para el próximo asedio.`, state: next };
}

export function getSurrenderForecast(state: CampaignState, regionId: string): SurrenderForecast {
  const rs = state.regions[regionId];
  const r = REGION_MAP[regionId];
  if (!rs || !r || rs.owner === 'borjigin') {
    return { score: 0, threshold: 100, canSurrender: false, reasons: ['La región ya es tuya.'] };
  }
  const borderArmies = state.armies.filter(
    (a) => a.owner === 'borjigin' && r.neighbors.includes(a.regionId),
  );
  const borderPower = borderArmies.reduce((sum, a) => sum + estimateArmyPower(a.units), 0);
  const enemyPower = rs.garrisonStrength * 28 + r.fortification * 1200;
  const ratioScore = Math.min(45, Math.round((borderPower / Math.max(1, enemyPower)) * 28));
  const terrorScore = Math.round(state.terror * 0.55);
  const virtueScore = (hasVirtue(state, 'tn_1') ? 15 : 0) + (hasVirtue(state, 'tn_4') ? 25 : 0);
  const ageBonus = getKhanLifeStage(state.year).id === 'old_lion' ? 15 : 0;
  const sabotageBonus = rs.sabotaged ? 14 : 0;
  const score = ratioScore + terrorScore + virtueScore + ageBonus + sabotageBonus;
  const threshold = 72 + r.fortification * 10;

  const reasons = [
    `Terror estratégico: +${terrorScore}`,
    `Presión fronteriza: +${ratioScore}${borderArmies.length === 0 ? ' (sin ejército adyacente)' : ''}`,
    ...(virtueScore > 0 ? [`Virtudes Bilig: +${virtueScore}`] : []),
    ...(ageBonus > 0 ? [`Renombre del Viejo León: +${ageBonus}`] : []),
    ...(sabotageBonus > 0 ? [`Sabotaje interno: +${sabotageBonus}`] : []),
  ];
  return { score, threshold, canSurrender: score >= threshold, reasons };
}

export function performTerrorUltimatum(state: CampaignState, regionId: string): { state: CampaignState; ok: boolean; message: string } {
  const rs = state.regions[regionId];
  const r = REGION_MAP[regionId];
  if (!rs || !r || rs.owner === 'borjigin') return { state, ok: false, message: 'Región inválida.' };
  if (state.resources.suu < 20) return { state, ok: false, message: 'Requiere 20 Suu.' };

  const forecast = getSurrenderForecast(state, regionId);
  const prevOwner = rs.owner;
  const spent = { ...state.resources, suu: state.resources.suu - 20 };

  if (!forecast.canSurrender) {
    return {
      ok: false,
      message: `${r.name} rechaza el ultimátum (${forecast.score}/${forecast.threshold}). Necesitas más Terror o ejércitos en la frontera.`,
      state: { ...state, resources: spent },
    };
  }

  const nextRegions = {
    ...state.regions,
    [regionId]: { ...rs, owner: 'borjigin' as FactionId, unrest: 14, sabotaged: false, garrisonStrength: 180, everScouted: true },
  };
  const nextArmies = state.armies.filter((a) => !(a.owner === prevOwner && a.regionId === regionId));
  const nextDip = { ...state.diplomacy };
  syncDefeatedFactions(nextRegions, nextDip);

  const next = grantKhanXp({
    ...state,
    resources: {
      ...spent,
      silver: spent.silver + Math.round(r.baseSilver * 1.1),
      engineers: spent.engineers + (r.biome === 'walled_metropolis' ? 12 : 4),
    },
    regions: nextRegions,
    armies: nextArmies,
    diplomacy: nextDip,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Capitulación incruenta de ${r.name}`,
        text: `Aterrorizados por la sombra del Nueve Estandarte (${forecast.score}/${forecast.threshold}), los notables entregan las llaves sin combatir.`,
        type: 'conquest',
      },
    ],
  }, 55);

  return { ok: true, message: `¡${r.name} se rinde pacíficamente ante tu Ultimátum!`, state: next };
}

/* ================= Recruitment, Infrastructure, Yassa, Ulus ================= */

export function getRecruitCost(
  state: CampaignState,
  armyId: string,
  archetype: UnitArchetype,
): { silver: number; horses: number; supplies: number; engineers: number; canAfford: boolean; reason?: string } {
  const army = state.armies.find((a) => a.id === armyId);
  const stats = UNIT_STATS[archetype];
  const stage = getKhanLifeStage(state.year);
  const disc =
    (state.enactedYassa.includes('meritocracy_law') ? 0.85 : 1) *
    (archetype === 'horse_archer' && stage.id === 'fugitive' ? 0.9 : 1);
  const region = army ? state.regions[army.regionId] : undefined;
  const hasWorkshop = Boolean(region?.buildings.includes('engineer_workshop'));
  const silver = Math.round(stats.costSilver * disc);
  const horses = Math.round(stats.costHorses * disc);
  const supplies = Math.round(stats.costSupplies * disc);
  const engineers = archetype === 'siege_trebuchet' ? (hasWorkshop ? 10 : (stats.costEngineers ?? 18)) : (stats.costEngineers ?? 0);

  if (!army || army.owner !== 'borjigin') {
    return { silver, horses, supplies, engineers, canAfford: false, reason: 'Selecciona un ejército mongol.' };
  }
  if (!region || region.owner !== 'borjigin') {
    return { silver, horses, supplies, engineers, canAfford: false, reason: 'Solo puedes reclutar en regiones propias.' };
  }
  if (totalSquads(army.units) >= 9) {
    return { silver, horses, supplies, engineers, canAfford: false, reason: 'Este ejército ya alcanza el máximo táctico de 9 escuadrones.' };
  }
  if (
    state.resources.silver < silver ||
    state.resources.horses < horses ||
    state.resources.supplies < supplies ||
    state.resources.engineers < engineers
  ) {
    return { silver, horses, supplies, engineers, canAfford: false, reason: 'Recursos insuficientes para reclutar esta unidad.' };
  }
  return { silver, horses, supplies, engineers, canAfford: true };
}

export function recruitUnit(
  state: CampaignState,
  armyId: string,
  archetype: UnitArchetype,
): { state: CampaignState; ok: boolean; message: string } {
  const army = state.armies.find((a) => a.id === armyId);
  const stats = UNIT_STATS[archetype];
  const cost = getRecruitCost(state, armyId, archetype);
  if (!cost.canAfford || !army) {
    return { state, ok: false, message: cost.reason ?? 'No se puede reclutar.' };
  }

  const nextArmies = state.armies.map((a) =>
    a.id === armyId ? { ...a, units: { ...a.units, [archetype]: (a.units[archetype] ?? 0) + 1 } } : a,
  );
  return {
    ok: true,
    message: `Reclutado: ${stats.shortName} en ${army.name}.`,
    state: {
      ...state,
      resources: {
        ...state.resources,
        silver: state.resources.silver - cost.silver,
        horses: state.resources.horses - cost.horses,
        supplies: state.resources.supplies - cost.supplies,
        engineers: state.resources.engineers - cost.engineers,
      },
      armies: nextArmies,
      onboardingStep: state.onboardingStep === 1 ? 2 : state.onboardingStep,
    },
  };
}

export function constructBuilding(
  state: CampaignState,
  regionId: string,
  building: BuildingType,
): { state: CampaignState; ok: boolean; message: string } {
  const rs = state.regions[regionId];
  const r = REGION_MAP[regionId];
  if (!rs || !r || rs.owner !== 'borjigin') return { state, ok: false, message: 'Solo puedes edificar en territorio propio.' };
  if (rs.buildings.includes(building)) return { state, ok: false, message: 'Esta infraestructura ya está construida.' };

  const info = BUILDING_INFO[building];
  if (
    state.resources.silver < info.costSilver ||
    state.resources.horses < info.costHorses ||
    state.resources.supplies < info.costSupplies
  ) {
    return { state, ok: false, message: 'Recursos insuficientes.' };
  }

  const nextRegions = {
    ...state.regions,
    [regionId]: { ...rs, buildings: [...rs.buildings, building] },
  };
  return {
    ok: true,
    message: `Construido ${info.name} en ${r.name}.`,
    state: {
      ...state,
      resources: {
        ...state.resources,
        silver: state.resources.silver - info.costSilver,
        horses: state.resources.horses - info.costHorses,
        supplies: state.resources.supplies - info.costSupplies,
      },
      regions: nextRegions,
      onboardingStep: state.onboardingStep === 0 ? 1 : state.onboardingStep,
    },
  };
}

export function assignCommander(state: CampaignState, armyId: string, characterId: string): CampaignState {
  const ch = state.characters[characterId];
  if (!ch || !ch.recruited || !ch.alive) return state;
  const nextArmies = state.armies.map((a) => {
    if (a.id === armyId) return { ...a, commanderId: characterId };
    if (a.commanderId === characterId) return { ...a, commanderId: null };
    return a;
  });
  return { ...state, armies: nextArmies };
}

export function assignUlusGovernor(state: CampaignState, theater: TheaterId, characterId: string | null): CampaignState {
  if (state.ulus[theater] === characterId) return state;
  if (characterId && (!state.characters[characterId]?.recruited || !state.characters[characterId]?.alive)) return state;
  const nextUlus = { ...state.ulus, [theater]: characterId };
  const label = characterId ? state.characters[characterId].name : 'Sin gobernador';
  return {
    ...state,
    ulus: nextUlus,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Reparto de Ulus: ${THEATER_META[theater].ulusName}`,
        text: `${label} es designado regente del teatro ${THEATER_META[theater].name}.`,
        type: 'diplomacy',
      },
    ],
  };
}

export function designateHeir(state: CampaignState, characterId: string): CampaignState {
  if (state.designatedHeirId === characterId) return state;
  const ch = state.characters[characterId];
  if (!ch || !ch.isHeirCandidate || !ch.alive) return state;
  const nextChars = { ...state.characters };
  for (const id of ['jochi', 'chagatai', 'ogedei', 'tolui']) {
    if (nextChars[id]) {
      nextChars[id] = {
        ...nextChars[id],
        loyalty: Math.min(100, Math.max(20, nextChars[id].loyalty + (id === characterId ? 10 : -3))),
      };
    }
  }
  const wasUnset = state.designatedHeirId === null;
  return {
    ...state,
    designatedHeirId: characterId,
    dynasticFriction: wasUnset
      ? Math.max(0, state.dynasticFriction - 12)
      : Math.min(100, state.dynasticFriction + 5),
    characters: nextChars,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: 'Sucesión del Gran Kurultai',
        text: `Temüjin señala a ${ch.name} como heredero de las flechas atadas.`,
        type: 'diplomacy',
      },
    ],
  };
}

export function enactYassa(state: CampaignState, decreeId: string): { state: CampaignState; ok: boolean; message: string } {
  const decree = YASSA_DECREES.find((d) => d.id === decreeId);
  if (!decree) return { state, ok: false, message: 'Decreto inexistente.' };
  if (state.enactedYassa.includes(decreeId)) return { state, ok: false, message: 'Ya ha sido promulgado.' };

  const discount = hasVirtue(state, 'bb_1') ? 0.82 : 1;
  const costSuu = Math.round(decree.costSuu * discount);
  const costSilver = Math.round(decree.costSilver * discount);

  if (
    state.resources.suu < costSuu ||
    state.resources.engineers < decree.costEngineers ||
    state.resources.silver < costSilver
  ) {
    return { state, ok: false, message: 'Faltan Suu, ingenieros o plata para promulgar.' };
  }

  let next: CampaignState = {
    ...state,
    resources: {
      ...state.resources,
      suu: state.resources.suu - costSuu + (decreeId === 'kurultai_succession' ? 35 : 0),
      engineers: state.resources.engineers - decree.costEngineers,
      silver: state.resources.silver - costSilver,
    },
    terror: decreeId === 'religious_tolerance' ? Math.max(0, state.terror - 5) : state.terror,
    enactedYassa: [...state.enactedYassa, decreeId],
    onboardingStep: state.onboardingStep === 2 ? 3 : state.onboardingStep,
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Decreto Yassa: ${decree.title}`,
        text: `${decree.mongolTerm} — ${decree.effectSummary}.`,
        type: 'yassa',
      },
    ],
  };
  next = grantKhanXp(next, 25);
  return { ok: true, message: `Promulgado: ${decree.title}.`, state: next };
}

export function applyDiplomacyAction(
  state: CampaignState,
  factionId: FactionId,
  action: 'declare_war' | 'offer_peace' | 'demand_tribute' | 'ultimatum_vassal',
): { state: CampaignState; ok: boolean; message: string } {
  const dip = state.diplomacy[factionId];
  const f = FACTIONS[factionId];
  if (!dip || dip.status === 'defeated') return { state, ok: false, message: 'Facción ya derrotada.' };

  if (action === 'declare_war') {
    if (dip.status === 'war') return { state, ok: false, message: `Ya estás en guerra con ${f.shortName}.` };
    return {
      ok: true,
      message: `¡Guerra declarada contra ${f.name}!`,
      state: {
        ...state,
        diplomacy: { ...state.diplomacy, [factionId]: { ...dip, status: 'war', opinion: -80, lastActionTurn: state.turn } },
        chronicle: [...state.chronicle, { turn: state.turn, year: state.year, season: state.season, text: `Declaración de guerra contra ${f.name}.`, type: 'diplomacy' }],
      },
    };
  }
  if (action === 'offer_peace') {
    if (dip.status !== 'war') return { state, ok: false, message: `No estás en guerra con ${f.shortName}.` };
    if (state.resources.silver < 80) return { state, ok: false, message: 'Requiere 80 plata para embajada de tregua.' };
    return {
      ok: true,
      message: `Tregua firmada con ${f.shortName} por 4 estaciones.`,
      state: {
        ...state,
        resources: { ...state.resources, silver: state.resources.silver - 80 },
        diplomacy: { ...state.diplomacy, [factionId]: { ...dip, status: 'truce', truceTurns: 4, opinion: Math.min(20, dip.opinion + 20), lastActionTurn: state.turn } },
      },
    };
  }
  if (action === 'demand_tribute') {
    if (dip.status === 'war') return { state, ok: false, message: `No puedes exigir tributo a ${f.shortName} en plena guerra abierta.` };
    if (dip.status === 'vassal') return { state, ok: false, message: `${f.shortName} ya rinde vasallaje.` };
    if (dip.lastActionTurn > 0 && state.turn - dip.lastActionTurn < 4) {
      const wait = 4 - (state.turn - dip.lastActionTurn);
      return { state, ok: false, message: `${f.shortName} ya pagó tributo recientemente. Espera ${wait} estación(es).` };
    }
    if (state.terror < 45 && state.resources.suu < 65) {
      return { state, ok: false, message: `${f.shortName} se niega. Requiere Terror ≥ 45 o Suu ≥ 65.` };
    }
    if (dip.opinion <= -75 && state.terror < 75) {
      return { state, ok: false, message: `${f.shortName} odia tu estandarte (necesitas Terror ≥ 75 para doblegarlos).` };
    }
    return {
      ok: true,
      message: `${f.shortName} paga tributo: +160 plata, +90 caballos.`,
      state: {
        ...state,
        resources: { ...state.resources, silver: state.resources.silver + 160, horses: state.resources.horses + 90 },
        diplomacy: {
          ...state.diplomacy,
          [factionId]: { ...dip, opinion: Math.max(-100, dip.opinion - 18), lastActionTurn: state.turn },
        },
      },
    };
  }
  // ultimatum_vassal
  const theirRegions = Object.values(state.regions).filter((r) => r.owner === factionId).length;
  if (theirRegions <= 2 && state.terror >= 50) {
    const nextRegions = { ...state.regions };
    for (const r of REGIONS) {
      if (nextRegions[r.id].owner === factionId) nextRegions[r.id] = { ...nextRegions[r.id], owner: 'borjigin', unrest: 18 };
    }
    const nextDip = { ...state.diplomacy };
    nextDip[factionId] = { ...dip, status: 'vassal', opinion: 10 };
    syncDefeatedFactions(nextRegions, nextDip);
    return {
      ok: true,
      message: `¡Aterrorizado, ${f.name} se rinde y entrega sus tierras!`,
      state: {
        ...state,
        regions: nextRegions,
        diplomacy: nextDip,
        armies: state.armies.filter((a) => a.owner !== factionId),
        chronicle: [...state.chronicle, { turn: state.turn, year: state.year, season: state.season, title: `Vasallaje de ${f.shortName}`, text: `${f.name} se somete ante tu Terror Estratégico.`, type: 'diplomacy' }],
      },
    };
  }
  return { ok: false, message: `${f.shortName} resiste (necesita ≤ 2 regiones y Terror ≥ 50).`, state };
}

/* ================= Battle Integration & Conquest Tents ================= */

export function buildBattleConfigFromCampaign(state: CampaignState): BattleConfig | null {
  const pb = state.pendingBattle;
  if (!pb) return null;
  const region = REGION_MAP[pb.regionId];
  const rs = state.regions[pb.regionId];
  const army = state.armies.find((a) => a.id === pb.attackerArmyId);
  const defArmy = state.armies.find((a) => a.id === pb.defenderArmyId);
  if (!region || !rs || !army) return null;

  const playerForces: BattleConfig['playerForces'] = [];
  let pIdx = 0;
  (Object.keys(army.units) as UnitArchetype[]).forEach((arch) => {
    const count = army.units[arch] ?? 0;
    for (let i = 0; i < count; i++) {
      const col = Math.floor(pIdx / 4);
      const row = pIdx % 4;
      playerForces.push({
        archetype: arch,
        name: `${UNIT_STATS[arch].shortName} ${i + 1}`,
        x: 205 + col * 85,
        y: 145 + row * 115,
        veterancy: army.veterancy,
      });
      pIdx++;
    }
  });
  if (playerForces.length === 0) {
    playerForces.push({ archetype: 'horse_archer', name: 'Escolta del Khan', x: 250, y: 320 });
  }

  const enemyForces: BattleConfig['enemyForces'] = [];
  const enemyComp = defArmy?.units ?? { ...emptyComposition(), auxiliary_infantry: 2, crossbow_infantry: 1, heavy_knight: 1 };
  let eIdx = 0;
  (Object.keys(enemyComp) as UnitArchetype[]).forEach((arch) => {
    const count = enemyComp[arch] ?? 0;
    for (let i = 0; i < count; i++) {
      const col = Math.floor(eIdx / 4);
      const row = eIdx % 4;
      enemyForces.push({
        archetype: arch,
        name: `${FACTIONS[pb.defenderFaction].shortName} ${UNIT_STATS[arch].shortName}`,
        x: (pb.isSiege ? 830 : 760) + col * 80,
        y: 150 + row * 110,
      });
      eIdx++;
    }
  });

  const terrain: BattleConfig['terrain'] = pb.isSiege
    ? [{ id: 'c_hill', type: 'hill', x: 105, y: 200, w: 120, h: 240, elevation: 1, label: 'Terraplén de Asedio' }]
    : [
        { id: 'c_f1', type: 'forest', x: 150, y: 70, w: 150, h: 110, label: 'Bosque de Emboscada' },
        { id: 'c_h1', type: 'hill', x: 455, y: 255, w: 150, h: 130, elevation: 1, label: 'Colina Central' },
      ];

  const mods = buildBattleModifiers(state, pb.regionId);
  const wallHpBase = 330 + region.fortification * 70;
  const sabotageFactor = rs.sabotaged ? (hasVirtue(state, 'se_4') ? 0.5 : 0.65) : 1;
  const wallHp = Math.round(wallHpBase * sabotageFactor);

  const walls = pb.isSiege
    ? [
        { id: 'cw_n', kind: 'wall' as const, x: 675, y: 38, w: 34, h: 175, hp: wallHp, maxHp: wallHpBase },
        { id: 'ct_n', kind: 'tower' as const, x: 668, y: 213, w: 48, h: 48, hp: Math.round((wallHpBase + 80) * sabotageFactor), maxHp: wallHpBase + 80 },
        { id: 'cg', kind: 'gate' as const, x: 672, y: 261, w: 40, h: 125, hp: Math.round((wallHpBase - 60) * sabotageFactor), maxHp: wallHpBase - 60 },
        { id: 'ct_s', kind: 'tower' as const, x: 668, y: 386, w: 48, h: 48, hp: Math.round((wallHpBase + 80) * sabotageFactor), maxHp: wallHpBase + 80 },
        { id: 'cw_s', kind: 'wall' as const, x: 675, y: 434, w: 34, h: 175, hp: wallHp, maxHp: wallHpBase },
      ]
    : undefined;

  return {
    id: pb.id,
    title: pb.title,
    year: state.year,
    location: region.name,
    subtitle: `${region.historicalTitle} · ${FACTIONS[pb.defenderFaction].name}`,
    historicalBriefing: region.lore,
    tacticalTip: pb.isSiege
      ? (rs.sabotaged ? '¡Tus espías debilitaron las murallas! Abre brecha rápido con trabuquetes o asalta la puerta.' : 'Usa Trabuquetes o flanqueo prolongado para quebrar la puerta principal.')
      : 'Observa la elipse del viento, conserva flechas cuando sea adverso y usa Retirada Mangudai para cebar enemigos.',
    historicalOutcome: `La caída de ${region.name} abrirá una nueva etapa en la crónica imperial.`,
    image: pb.isSiege ? artUrl('siege_zhongdu_samarkand.jpg') : artUrl('battle_steppe_cavalry.jpg'),
    biome: region.biome,
    weather: state.season === 'winter' ? 'snow' : region.biome === 'desert_oasis' ? 'dust' : 'clear',
    windAngle: ((state.turn * 73) % 100) / 100 * Math.PI * 2 - Math.PI,
    windStrength: state.season === 'winter' ? 0.72 : 0.45,
    isSiege: pb.isSiege,
    playerFaction: 'borjigin',
    enemyFaction: pb.defenderFaction,
    playerCommanderId: army.commanderId ?? 'temujin',
    playerForces,
    enemyForces,
    terrain,
    walls,
    modifiers: mods,
    campaignContext: {
      regionId: pb.regionId,
      attackerArmyId: pb.attackerArmyId,
      defenderArmyId: pb.defenderArmyId,
    },
  };
}

function applyProportionalCasualties(units: ArmyUnitComposition, lossRatio: number): ArmyUnitComposition {
  const total = totalSquads(units);
  if (total <= 1 || lossRatio < 0.22) return units;
  const squadsToLose = Math.min(total - 1, Math.floor(lossRatio * total * 0.85));
  if (squadsToLose <= 0) return units;
  const next = { ...units };
  const dropOrder: UnitArchetype[] = [
    'auxiliary_infantry',
    'crossbow_infantry',
    'horse_archer',
    'heavy_lancer',
    'heavy_knight',
    'siege_trebuchet',
    'war_elephant',
    'veteran_mangudai',
  ];
  let left = squadsToLose;
  for (let pass = 0; pass < 9 && left > 0; pass++) {
    for (const arch of dropOrder) {
      if (left <= 0) break;
      if ((next[arch] ?? 0) > 0 && totalSquads(next) > 1) {
        next[arch] -= 1;
        left -= 1;
      }
    }
  }
  return next;
}

export function resolveCampaignBattleResult(
  state: CampaignState,
  result: 'victory' | 'defeat',
  battleStats: BattleStats,
): CampaignState {
  const pb = state.pendingBattle;
  if (!pb) return state;
  const region = REGION_MAP[pb.regionId];
  const spoilsMult = state.enactedYassa.includes('spoils_order') ? 1.25 : 1;
  const playerLossRatio = Math.min(
    0.9,
    Math.max(0, battleStats.playerCasualties / Math.max(1, battleStats.playerStartTroops)),
  );
  const enemyLossRatio = Math.min(
    0.9,
    Math.max(0, battleStats.enemyCasualties / Math.max(1, battleStats.enemyStartTroops)),
  );

  if (result === 'victory') {
    let next: CampaignState = {
      ...state,
      pendingBattle: null,
      pendingConquest: {
        regionId: pb.regionId,
        fromFaction: pb.defenderFaction,
        armyId: pb.attackerArmyId,
      },
      battlesWon: state.battlesWon + 1,
      mangudaiBaitsTotal: state.mangudaiBaitsTotal + battleStats.mangudaiBaits,
      nergeEncirclementsTotal: state.nergeEncirclementsTotal + battleStats.nergeEncirclements,
      wallsBreachedTotal: state.wallsBreachedTotal + battleStats.wallsBreached,
      resources: {
        ...state.resources,
        silver: state.resources.silver + Math.round(70 * spoilsMult),
        supplies: state.resources.supplies + Math.round(45 * spoilsMult),
        suu: state.resources.suu + 12,
      },
      armies: state.armies
        .filter((a) => a.id !== pb.defenderArmyId)
        .map((a) =>
          a.id === pb.attackerArmyId
            ? {
                ...a,
                regionId: pb.regionId,
                veterancy: Math.min(100, a.veterancy + 12),
                units: applyProportionalCasualties(a.units, playerLossRatio),
              }
            : a,
        ),
      chronicle: [
        ...state.chronicle,
        {
          turn: state.turn,
          year: state.year,
          season: state.season,
          title: `Victoria en ${region?.name ?? pb.regionId}`,
          text: `Derrotaste a ${FACTIONS[pb.defenderFaction].shortName} (${battleStats.enemyCasualties} bajas enemigas, ${battleStats.playerCasualties} propias, ${battleStats.mangudaiBaits} cebos mangudai, ${battleStats.nergeEncirclements} cercos nerge).`,
          type: 'battle',
        },
      ],
    };
    next = grantKhanXp(next, 55 + battleStats.mangudaiBaits * 10 + battleStats.nergeEncirclements * 15);
    return next;
  }

  const nextRegions = { ...state.regions };
  if (nextRegions[pb.regionId]) {
    nextRegions[pb.regionId] = {
      ...nextRegions[pb.regionId],
      garrisonStrength: Math.max(90, nextRegions[pb.regionId].garrisonStrength - Math.round(battleStats.enemyCasualties * 0.45)),
    };
  }

  return {
    ...state,
    pendingBattle: null,
    battlesLost: state.battlesLost + 1,
    resources: { ...state.resources, suu: Math.max(0, state.resources.suu - 8) },
    regions: nextRegions,
    armies: state.armies.map((a) => {
      if (a.id === pb.attackerArmyId) {
        return {
          ...a,
          morale: Math.max(40, a.morale - 22),
          units: applyProportionalCasualties(a.units, playerLossRatio),
        };
      }
      if (a.id === pb.defenderArmyId) {
        return { ...a, units: applyProportionalCasualties(a.units, enemyLossRatio) };
      }
      return a;
    }),
    chronicle: [
      ...state.chronicle,
      {
        turn: state.turn,
        year: state.year,
        season: state.season,
        title: `Retirada en ${region?.name ?? pb.regionId}`,
        text: `Tu hueste se repliega tras duro combate (${battleStats.playerCasualties} bajas propias, ${battleStats.enemyCasualties} causadas).`,
        type: 'battle',
      },
    ],
  };
}

export function resolveConquestDoctrine(state: CampaignState, doctrine: ConquestDoctrine): CampaignState {
  const pc = state.pendingConquest;
  if (!pc) return state;
  const region = REGION_MAP[pc.regionId];
  const prev = state.regions[pc.regionId];
  if (!region || !prev) return { ...state, pendingConquest: null };

  const artisanBonus = hasVirtue(state, 'tn_2') && doctrine !== 'black_tent' ? 12 : 0;

  let silverGain = 0;
  let engGain = 0;
  let terrorDelta = 0;
  let unrest = 14;
  let devastation = 0;
  let note = '';

  if (doctrine === 'white_tent') {
    silverGain = Math.round(region.baseSilver * 0.9);
    engGain = (region.biome === 'walled_metropolis' ? 10 : 4) + artisanBonus;
    terrorDelta = -10;
    unrest = 12;
    devastation = 5;
    note = `Tienda Blanca: clemencia y protección fiscal en ${region.name}.`;
  } else if (doctrine === 'red_tent') {
    silverGain = Math.round(region.baseSilver * 2.1);
    engGain = (region.biome === 'walled_metropolis' ? 24 : 10) + artisanBonus;
    terrorDelta = 8;
    unrest = 28;
    devastation = 28;
    note = `Tienda Roja: saqueo regulado y reclutamiento de artesanos en ${region.name}.`;
  } else {
    silverGain = Math.round(region.baseSilver * 3.0);
    engGain = region.biome === 'walled_metropolis' ? 12 : 6;
    terrorDelta = 20;
    unrest = 48;
    devastation = 55;
    note = `Tienda Negra: castigo ejemplar en ${region.name} para sembrar terror en Eurasia.`;
  }

  const nextRegions = {
    ...state.regions,
    [pc.regionId]: {
      ...prev,
      owner: 'borjigin' as FactionId,
      unrest,
      devastation,
      sabotaged: false,
      garrisonStrength: 180,
      everScouted: true,
    },
  };
  const nextDip = { ...state.diplomacy };
  syncDefeatedFactions(nextRegions, nextDip);

  let next: CampaignState = {
    ...state,
    pendingConquest: null,
    terror: Math.max(0, Math.min(100, state.terror + terrorDelta)),
    resources: {
      ...state.resources,
      silver: state.resources.silver + silverGain,
      engineers: state.resources.engineers + engGain,
      suu: state.resources.suu + (doctrine === 'black_tent' ? 14 : 10),
    },
    regions: nextRegions,
    diplomacy: nextDip,
    selectedRegionId: pc.regionId,
    chronicle: [
      ...state.chronicle,
      { turn: state.turn, year: state.year, season: state.season, title: `Destino de ${region.name}`, text: note, type: 'conquest' },
    ],
  };

  if (doctrine === 'white_tent' && !next.khan.marks.includes('Señor de la Tienda Blanca')) {
    next = { ...next, khan: { ...next.khan, marks: [...next.khan.marks, 'Señor de la Tienda Blanca'] } };
  }
  if (doctrine === 'black_tent' && !next.khan.marks.includes('Azote del Cielo')) {
    next = { ...next, khan: { ...next.khan, marks: [...next.khan.marks, 'Azote del Cielo'] } };
  }
  next = checkChapterCompletion(next);
  return next;
}

export function resolveEventChoice(state: CampaignState, choiceId: string): CampaignState {
  const ev = HISTORICAL_EVENTS.find((e) => e.id === state.pendingEventId);
  if (!ev) return { ...state, pendingEventId: null };
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice) return { ...state, pendingEventId: null };
  const ef = choice.effect;

  const resources = { ...state.resources };
  if (ef.resources) {
    resources.horses = Math.max(0, resources.horses + (ef.resources.horses ?? 0));
    resources.silver = Math.max(0, resources.silver + (ef.resources.silver ?? 0));
    resources.supplies = Math.max(0, resources.supplies + (ef.resources.supplies ?? 0));
    resources.suu = Math.max(0, resources.suu + (ef.resources.suu ?? 0));
    resources.engineers = Math.max(0, resources.engineers + (ef.resources.engineers ?? 0));
  }

  const characters = { ...state.characters };
  if (ef.loyaltyAll) {
    Object.values(characters).forEach((c) => {
      if (c.recruited && c.alive) characters[c.id] = { ...c, loyalty: Math.min(100, Math.max(0, c.loyalty + ef.loyaltyAll!)) };
    });
  }
  if (ef.characterLoyalty) {
    for (const [cid, delta] of Object.entries(ef.characterLoyalty)) {
      if (characters[cid]) characters[cid] = { ...characters[cid], loyalty: Math.min(100, Math.max(0, characters[cid].loyalty + delta)) };
    }
  }
  if (ef.recruitCharacterId && characters[ef.recruitCharacterId]) {
    characters[ef.recruitCharacterId] = { ...characters[ef.recruitCharacterId], recruited: true, alive: true };
  }
  if (ef.killCharacterId && characters[ef.killCharacterId]) {
    characters[ef.killCharacterId] = { ...characters[ef.killCharacterId], alive: false, recruited: false };
  }

  const diplomacy = { ...state.diplomacy };
  if (ef.relationDeltas) {
    for (const [fid, delta] of Object.entries(ef.relationDeltas)) {
      const f = fid as FactionId;
      if (diplomacy[f] && delta !== undefined) {
        diplomacy[f] = { ...diplomacy[f], opinion: Math.max(-100, Math.min(100, diplomacy[f].opinion + delta)) };
      }
    }
  }
  if (ef.setDiplomacy) {
    for (const [fid, st] of Object.entries(ef.setDiplomacy)) {
      const f = fid as FactionId;
      if (diplomacy[f] && st) diplomacy[f] = { ...diplomacy[f], status: st };
    }
  }

  let armies = state.armies.map((a) => ({ ...a, units: { ...a.units } }));
  if (ef.addUnitToCapital) {
    for (const [k, v] of Object.entries(ef.addUnitToCapital)) {
      const uk = k as UnitArchetype;
      let count = Math.max(0, Math.floor(v ?? 0));
      while (count > 0) {
        const target = armies.find((a) => a.owner === 'borjigin' && totalSquads(a.units) < 9);
        if (!target) break;
        target.units[uk] = (target.units[uk] ?? 0) + 1;
        count -= 1;
      }
    }
  }

  let next: CampaignState = {
    ...state,
    pendingEventId: null,
    resources,
    terror: Math.max(0, Math.min(100, state.terror + (ef.terrorDelta ?? 0))),
    characters,
    diplomacy,
    armies,
    khan: {
      ...state.khan,
      marks: ef.addMark && !state.khan.marks.includes(ef.addMark) ? [...state.khan.marks, ef.addMark] : state.khan.marks,
    },
    chronicle: [
      ...state.chronicle,
      { turn: state.turn, year: state.year, season: state.season, title: ev.title, text: `Decisión: «${choice.label}».`, type: 'event' },
    ],
  };
  next = grantKhanXp(next, ef.khanXp ?? 25);
  return next;
}

/* ================= Chapters & End-of-Season Turn ================= */

export function isObjectiveComplete(state: CampaignState, obj: ChapterConfig['objectives'][number]): boolean {
  const owned = Object.entries(state.regions)
    .filter(([, rs]) => rs.owner === 'borjigin')
    .map(([id]) => id);
  switch (obj.type) {
    case 'own_regions':
      return (obj.targetRegions ?? []).every((id) => owned.includes(id));
    case 'own_count':
      return owned.length >= (obj.targetCount ?? 5);
    case 'defeat_faction':
      return obj.targetFaction ? state.diplomacy[obj.targetFaction]?.status === 'defeated' : false;
    case 'build_yam':
      return REGIONS.filter((r) => state.regions[r.id]?.owner === 'borjigin' && state.regions[r.id].buildings.includes('yam')).length >= (obj.targetCount ?? 2);
    case 'enact_yassa':
      return state.enactedYassa.length >= (obj.targetCount ?? 2);
    case 'win_battles':
      return state.battlesWon >= (obj.targetCount ?? 1);
    case 'reach_suu':
      return state.resources.suu >= (obj.targetCount ?? 150);
    default:
      return false;
  }
}

export function checkChapterCompletion(state: CampaignState): CampaignState {
  if (state.mode === 'sandbox') {
    const owned = Object.values(state.regions).filter((r) => r.owner === 'borjigin').length;
    if (owned >= 24 && !state.victoryAchieved) {
      return {
        ...state,
        victoryAchieved: true,
        chronicle: [
          ...state.chronicle,
          { turn: state.turn, year: state.year, season: state.season, title: 'Dominio Continental', text: 'Has sometido Eurasia entera bajo el Eterno Cielo Azul.', type: 'chapter' },
        ],
      };
    }
    return state;
  }
  const ch = CHAPTERS.find((c) => c.id === state.chapterId);
  if (!ch || state.completedChapters.includes(ch.id)) return state;
  if (!ch.objectives.every((o) => isObjectiveComplete(state, o))) return state;

  const completed = [...state.completedChapters, ch.id];
  if (ch.id >= 6) {
    return {
      ...state,
      completedChapters: completed,
      victoryAchieved: true,
      chronicle: [
        ...state.chronicle,
        { turn: state.turn, year: state.year, season: state.season, title: 'Mandato de Tengri Cumplido (1227)', text: 'Los seis capítulos de La Historia Secreta concluyen bajo tu nombre eterno.', type: 'chapter' },
      ],
    };
  }

  const nextCh = CHAPTERS.find((c) => c.id === ch.id + 1)!;
  const bonus = ch.nextChapterBonus;
  const nextChars = { ...state.characters };
  Object.values(nextChars).forEach((c) => {
    if (c.alive && c.recruitChapter <= nextCh.id) nextChars[c.id] = { ...c, recruited: true };
  });
  const nextDip = { ...state.diplomacy };
  nextCh.initialWars.forEach((f) => {
    if (nextDip[f].status !== 'defeated') nextDip[f] = { ...nextDip[f], status: 'war', opinion: -65 };
  });

  return grantKhanXp({
    ...state,
    chapterId: nextCh.id,
    year: Math.max(state.year, nextCh.startYear),
    completedChapters: completed,
    characters: nextChars,
    diplomacy: nextDip,
    resources: {
      horses: state.resources.horses + (bonus.horses ?? 0),
      silver: state.resources.silver + (bonus.silver ?? 0),
      supplies: state.resources.supplies + (bonus.supplies ?? 0),
      suu: state.resources.suu + (bonus.suu ?? 0),
      engineers: state.resources.engineers + (bonus.engineers ?? 0),
    },
    chronicle: [
      ...state.chronicle,
      { turn: state.turn, year: Math.max(state.year, nextCh.startYear), season: state.season, title: `Capítulo ${nextCh.roman}: ${nextCh.title}`, text: nextCh.briefing, type: 'chapter' },
    ],
  }, 85);
}

export function advanceSeason(state: CampaignState): CampaignState {
  const income = computeSeasonalIncome(state);
  const seasonIdx = SEASONS.indexOf(state.season);
  const nextSeason = SEASONS[(seasonIdx + 1) % 4];
  const nextYear = nextSeason === 'spring' ? state.year + 1 : state.year;

  const netHorses = state.resources.horses + income.horses - income.horseUpkeep;
  const netSupplies = state.resources.supplies + income.supplies - income.supplyUpkeep;
  const nextResources = {
    horses: Math.max(0, netHorses),
    silver: Math.max(0, state.resources.silver + income.silver),
    supplies: Math.max(0, netSupplies),
    suu: Math.max(0, state.resources.suu + income.suu),
    engineers: Math.max(0, state.resources.engineers + income.engineers),
  };

  // Ulus governance & unrest / rebellion / spy countdown
  const ulusInfo = computeUlusStats(state);
  const nextDynasticFriction = Math.max(0, Math.min(100, state.dynasticFriction + ulusInfo.dynasticFrictionDelta));
  const unrestReduce =
    (state.enactedYassa.includes('religious_tolerance') ? 4 : 0) +
    (hasVirtue(state, 'bb_4') ? 4 : 0);

  const chronicle = [...state.chronicle];
  const nextRegions: Record<string, RegionState> = {};
  for (const r of REGIONS) {
    const prev = state.regions[r.id];
    const isOwned = prev.owner === 'borjigin';
    const hasJarqu = prev.buildings.includes('jarqu_court');
    const ulusUnrest = isOwned && r.theater !== 'mongolia' && !state.ulus[r.theater] ? 4 : 0;
    let nextUnrest = isOwned
      ? Math.max(0, Math.min(100, prev.unrest - (hasJarqu ? 12 : 2) - unrestReduce + ulusUnrest))
      : prev.unrest;
    const nextDev = Math.max(0, prev.devastation - 4);
    const nextSpy = Math.max(0, (prev.spyTurns ?? 0) - 1);

    let owner = prev.owner;
    if (isOwned && nextUnrest >= 85 && r.id !== 'onon') {
      owner = 'tayichiud';
      nextUnrest = 35;
      chronicle.push({
        turn: state.turn + 1,
        year: nextYear,
        season: nextSeason,
        title: `¡Rebelión en ${r.name}!`,
        text: `El descontento desbordó la guarnición y la ciudad se alzó contra el imperio.`,
        type: 'rebellion',
      });
    }

    nextRegions[r.id] = {
      ...prev,
      owner,
      unrest: nextUnrest,
      devastation: nextDev,
      spyTurns: nextSpy,
    };
  }

  // Anti-snowball Grand Defensive Coalition
  const ownedCount = Object.values(nextRegions).filter((r) => r.owner === 'borjigin').length;
  let coalitionActive = state.coalitionActive;
  let coalitionMembers = [...state.coalitionMembers];
  const nextDip = { ...state.diplomacy };

  if (!coalitionActive && ownedCount >= 11 && state.terror >= 60) {
    const survivingRivals = (['xia', 'jin', 'khwarazm', 'kipchak_rus', 'qarakhitai'] as FactionId[]).filter(
      (f) => nextDip[f].status !== 'defeated',
    );
    if (survivingRivals.length >= 2) {
      coalitionActive = true;
      coalitionMembers = survivingRivals;
      for (const f of survivingRivals) {
        nextDip[f] = { ...nextDip[f], status: 'war', opinion: -95 };
      }
      chronicle.push({
        turn: state.turn + 1,
        year: nextYear,
        season: nextSeason,
        title: '¡Gran Coalición Defensiva!',
        text: `Espantados por tu expansión y terror, ${survivingRivals.map((f) => FACTIONS[f].shortName).join(', ')} pactan combatirte unidos.`,
        type: 'diplomacy',
      });
    }
  }

  // Truce countdown
  for (const f of ALL_FACTIONS) {
    if (nextDip[f].status === 'truce' && nextDip[f].truceTurns > 0) {
      const rem = nextDip[f].truceTurns - 1;
      nextDip[f] = { ...nextDip[f], truceTurns: rem, status: rem === 0 ? 'neutral' : 'truce' };
    }
  }

  // Active Enemy Strategic AI: muster reinforcements & launch cross-border raids
  let aiArmies = [...state.armies];
  for (const r of REGIONS) {
    const rs = nextRegions[r.id];
    if (rs.owner === 'borjigin') continue;
    const dip = nextDip[rs.owner];
    if (!dip || dip.status !== 'war') continue;
    // Every 2 seasons reinforce garrison/army at war
    if ((state.turn + 1) % 2 === 0 && rs.garrisonStrength < 460) {
      nextRegions[r.id] = { ...rs, garrisonStrength: Math.min(480, rs.garrisonStrength + 22) };
      const existing = aiArmies.find((a) => a.owner === rs.owner && a.regionId === r.id);
      if (existing && totalSquads(existing.units) < 7 && (state.turn + 1) % 4 === 0) {
        const reinforceType = FACTIONS[rs.owner].preferredUnits[0] ?? 'auxiliary_infantry';
        aiArmies = aiArmies.map((a) =>
          a.id === existing.id ? { ...a, units: { ...a.units, [reinforceType]: (a.units[reinforceType] ?? 0) + 1 } } : a,
        );
      }
    }
  }

  let raidDefenseBattle = state.pendingBattle;
  if (!raidDefenseBattle && state.turn >= 3) {
    for (const enemyArmy of aiArmies) {
      if (enemyArmy.owner === 'borjigin') continue;
      if (nextDip[enemyArmy.owner]?.status !== 'war') continue;
      const origin = REGION_MAP[enemyArmy.regionId];
      if (!origin) continue;
      const playerNeighbors = origin.neighbors.filter((nid) => nextRegions[nid]?.owner === 'borjigin');
      if (playerNeighbors.length === 0) continue;
      // Only strike if enemy army significantly threatens an undefended border
      const targetId = playerNeighbors.find((nid) => !aiArmies.some((a) => a.owner === 'borjigin' && a.regionId === nid));
      const enemyPower = estimateArmyPower(enemyArmy.units);
      if (targetId && enemyPower >= 3200 && Math.random() < (state.difficulty === 'cronista' ? 0.08 : state.difficulty === 'noyan' ? 0.16 : 0.28)) {
        const targetReg = REGION_MAP[targetId];
        nextRegions[targetId] = {
          ...nextRegions[targetId],
          devastation: Math.min(65, nextRegions[targetId].devastation + 8),
          unrest: Math.min(100, nextRegions[targetId].unrest + 6),
        };
        nextResources.silver = Math.max(0, nextResources.silver - 28);
        chronicle.push({
          turn: state.turn + 1,
          year: nextYear,
          season: nextSeason,
          title: `Incursión de ${FACTIONS[enemyArmy.owner].shortName}`,
          text: `${enemyArmy.name} saqueó la frontera de ${targetReg.name} (-28 plata, +6 agitación). ¡Refuerza tus fronteras!`,
          type: 'battle',
        });
        break;
      }
    }
  }

  // Reset army moves and mark supply stretch
  const shortage = netHorses < 0 || netSupplies < 0;
  const nextArmies = aiArmies.map((a) => {
    if (a.owner !== 'borjigin') return a;
    const linked = isRegionSupplyLinked(state, a.regionId);
    return {
      ...a,
      movesLeft: a.maxMoves,
      supplied: !shortage && linked,
      supplyStretched: !linked,
      morale: shortage ? Math.max(40, a.morale - 8) : linked ? Math.min(100, a.morale + 5) : a.morale,
    };
  });

  // Trigger a fitting historical event if none pending
  let pendingEventId = state.pendingEventId;
  const triggered = [...state.triggeredEvents];
  if (!pendingEventId && state.mode === 'campaign') {
    const candidate = HISTORICAL_EVENTS.find((ev) => {
      if (triggered.includes(ev.id)) return false;
      if (ev.chapterMin > state.chapterId) return false;
      if (ev.chapterMax && ev.chapterMax < state.chapterId) return false;
      if (ev.triggerCondition?.minTurn && state.turn + 1 < ev.triggerCondition.minTurn) return false;
      if (ev.triggerCondition?.ownedRegion && nextRegions[ev.triggerCondition.ownedRegion]?.owner !== 'borjigin') return false;
      if (ev.triggerCondition?.defeatedFaction && nextDip[ev.triggerCondition.defeatedFaction]?.status !== 'defeated') return false;
      return true;
    });
    if (candidate) {
      pendingEventId = candidate.id;
      triggered.push(candidate.id);
    }
  }

  let next: CampaignState = {
    ...state,
    turn: state.turn + 1,
    year: nextYear,
    season: nextSeason,
    resources: nextResources,
    regions: nextRegions,
    armies: nextArmies,
    diplomacy: nextDip,
    dynasticFriction: nextDynasticFriction,
    coalitionActive,
    coalitionMembers,
    pendingEventId,
    triggeredEvents: triggered,
    chronicle,
    onboardingStep: state.onboardingStep === 4 ? 99 : state.onboardingStep,
  };

  // Mark newly visible regions as everScouted
  const vis = computeVisibility(next);
  for (const [rid, level] of Object.entries(vis)) {
    if (level !== 'unexplored') next.regions[rid] = { ...next.regions[rid], everScouted: true };
  }

  next = checkChapterCompletion(next);
  return next;
}

export function generateEpilogueReport(state: CampaignState): EpilogueReport {
  const owned = Object.values(state.regions).filter((r) => r.owner === 'borjigin').length;
  const yamCount = REGIONS.filter((r) => state.regions[r.id]?.owner === 'borjigin' && state.regions[r.id].buildings.includes('yam')).length;
  const heirName = state.designatedHeirId ? state.characters[state.designatedHeirId]?.name ?? 'Ögedei' : 'Ögedei (por consejo Kurultai)';

  const unityScore = Math.max(15, Math.min(100, Math.round(92 - state.dynasticFriction * 0.8 + (state.designatedHeirId ? 15 : -10) + (state.enactedYassa.includes('kurultai_succession') ? 12 : 0))));
  const paxScore = Math.max(10, Math.min(100, Math.round(100 - state.terror * 0.85 + (state.enactedYassa.includes('trade_protection') ? 18 : 0) + (state.enactedYassa.includes('religious_tolerance') ? 12 : 0))));
  const lawScore = Math.max(15, Math.min(100, Math.round(state.enactedYassa.length * 10 + yamCount * 9)));
  const dominionScore = Math.max(10, Math.min(100, Math.round((owned / 32) * 100)));

  const overallTitle =
    unityScore >= 75 && paxScore >= 60
      ? 'Edad de Oro de la Pax Mongolica'
      : dominionScore >= 85 && state.terror >= 65
        ? 'El Martillo Eterno del Cielo Azul'
        : unityScore < 45
          ? 'Imperio Fracturado en Cuatro Reinos'
          : 'El Gran Legado de Temüjin';

  return {
    overallTitle,
    overallSummary:
      `Al llegar el año ${state.year}, el Eterno Cielo Azul contempla un dominio de ${owned} regiones de Eurasia forjado bajo el estandarte de ${state.khan.marks.length} marcas históricas. ` +
      `Bajo la regencia de ${heirName}, tu código Yassa (${state.enactedYassa.length} decretos) y tus ${yamCount} estaciones Yam deciden el siglo por venir.`,
    heirName,
    khanAge: getKhanAge(state.year),
    marks: state.khan.marks,
    axes: [
      {
        id: 'unity',
        label: 'Unidad de los Cuatro Ulus',
        score: unityScore,
        verdict: unityScore >= 75 ? 'Armonía Duradera' : unityScore >= 50 ? 'Paz Frágil' : 'Cisma Inminente',
        detail: `Fricción dinástica final: ${state.dynasticFriction}/100. Heredero: ${heirName}.`,
      },
      {
        id: 'pax',
        label: 'Pax Mongolica vs. Desolación',
        score: paxScore,
        verdict: paxScore >= 68 ? 'Ruta de la Seda Floreciente' : paxScore >= 40 ? 'Equilibrio de Hierro' : 'Cenizas y Terror',
        detail: `Doctrina imperial final: Terror ${state.terror}/100.`,
      },
      {
        id: 'law',
        label: 'Legado de la Yassa y el Yam',
        score: lawScore,
        verdict: lawScore >= 70 ? 'Burocracia Continental' : lawScore >= 40 ? 'Imperio de Caballería' : 'Tradición Oral',
        detail: `${state.enactedYassa.length} leyes/innovaciones promulgadas y ${yamCount} estaciones Yam.`,
      },
      {
        id: 'dominion',
        label: 'Dominio Continental',
        score: dominionScore,
        verdict: dominionScore >= 85 ? 'De Mar a Mar' : dominionScore >= 55 ? 'Señor de Asia' : 'Confederación Esteparia',
        detail: `${owned} de 32 regiones euroasiáticas bajo el Estandarte Blanco.`,
      },
    ],
  };
}
