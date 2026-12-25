export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Difficulty = 'cronista' | 'noyan' | 'baatur' | 'tengri';
export type GameMode = 'campaign' | 'sandbox';
export type Screen = 'menu' | 'campaign' | 'battle';
export type TheaterId = 'mongolia' | 'china_xia' | 'tarim' | 'khwarazm' | 'west';
export type VisibilityLevel = 'unexplored' | 'scouted' | 'visible';

export type FactionId =
  | 'borjigin'
  | 'jadaran'
  | 'kerait'
  | 'tayichiud'
  | 'tatar'
  | 'naiman'
  | 'xia'
  | 'jin'
  | 'qarakhitai'
  | 'khwarazm'
  | 'kipchak_rus';

export type Biome = 'steppe' | 'mountain' | 'desert_oasis' | 'farmland' | 'walled_metropolis';

export type BuildingType = 'yam' | 'pasture_ordo' | 'ortogh_caravan' | 'engineer_workshop' | 'jarqu_court';

export type UnitArchetype =
  | 'horse_archer'
  | 'heavy_lancer'
  | 'veteran_mangudai'
  | 'auxiliary_infantry'
  | 'siege_trebuchet'
  | 'crossbow_infantry'
  | 'heavy_knight'
  | 'war_elephant';

export type DiplomaticStatus = 'war' | 'neutral' | 'truce' | 'ally' | 'vassal' | 'defeated';

export type ConquestDoctrine = 'white_tent' | 'red_tent' | 'black_tent';

export type BattleOrder =
  | 'hold'
  | 'advance'
  | 'attack'
  | 'charge'
  | 'skirmish_carousel'
  | 'mangudai_retreat'
  | 'nerge_encircle'
  | 'resupply';

export type CharacterWing = 'meritocratic' | 'aristocratic' | 'golden_kin' | 'administrators';

export type WeatherType = 'clear' | 'dust' | 'rain' | 'snow';

export interface Resources {
  horses: number;
  silver: number;
  supplies: number;
  suu: number;        // Sky Authority / Mandate of Tengri
  engineers: number;  // Captured artisans, scribes & siege knowledge
}

export interface Faction {
  id: FactionId;
  name: string;
  shortName: string;
  leaderName: string;
  culture: 'steppe' | 'sinic' | 'tangut' | 'islamic' | 'rus';
  primaryColor: string;
  secondaryColor: string;
  tamga: string;
  description: string;
  preferredUnits: UnitArchetype[];
  aiDoctrine: 'steppe_skirmish' | 'fortress_line' | 'elephant_shock' | 'aggressive_chivalry';
}

export interface Region {
  id: string;
  name: string;
  historicalTitle: string;
  theater: TheaterId;
  x: number; // 0..1600 projected cartographic coordinate
  y: number; // 0..960 projected cartographic coordinate
  lon?: number;
  lat?: number;
  neighbors: string[];
  biome: Biome;
  horseCapacity: number;
  baseSilver: number;
  baseSupplies: number;
  fortification: number; // 0..4
  lore: string;
  isSilkRoad?: boolean;
  startingOwner1162: FactionId;
  startingOwner1185: FactionId;
  startingOwner1206: FactionId;
  startingOwner1211: FactionId;
  startingOwner1219: FactionId;
  startingGarrison: number;
}

export interface RegionState {
  owner: FactionId;
  buildings: BuildingType[];
  unrest: number;       // 0..100 (>= 85 triggers rebellion)
  devastation: number;  // 0..100
  garrisonStrength: number;
  yamActive?: boolean;
  // Intelligence & Fog of War
  spyTurns?: number;
  sabotaged?: boolean;
  everScouted?: boolean;
  lastBribeTurn?: number;
}

export interface ArmyUnitComposition {
  horse_archer: number;
  heavy_lancer: number;
  veteran_mangudai: number;
  auxiliary_infantry: number;
  siege_trebuchet: number;
  crossbow_infantry: number;
  heavy_knight: number;
  war_elephant: number;
}

export interface CampaignArmy {
  id: string;
  name: string;
  owner: FactionId;
  regionId: string;
  commanderId: string | null;
  units: ArmyUnitComposition;
  movesLeft: number;
  maxMoves: number;
  morale: number;
  veterancy: number; // 0..100
  supplied: boolean;
  supplyStretched?: boolean; // True when far outside Mongolia without Yam chain
}

export interface CharacterSkill {
  id: string;
  name: string;
  description: string;
  cooldown: number; // seconds
  radius: number;
  effect: 'rally_morale' | 'bait_aura' | 'nerge_surge' | 'fire_barrage' | 'shock_fury' | 'eagle_eye';
}

export interface Character {
  id: string;
  name: string;
  title: string;
  wing: CharacterWing;
  portrait?: string;
  monogram: string;
  crestColor: string;
  command: number;
  cunning: number;
  administration: number;
  loyalty: number; // 0..100
  prestige: number;
  bio: string;
  recruited: boolean;
  alive: boolean;
  recruitChapter: number;
  trait: string;
  isHeirCandidate?: boolean;
  skill: CharacterSkill;
}

export interface KhanVirtue {
  id: string;
  branch: 'bow_wind' | 'blue_book' | 'silk_eyes' | 'tents';
  tier: 1 | 2 | 3 | 4;
  title: string;
  mongolTerm: string;
  description: string;
  effectSummary: string;
  requiresId?: string;
  costPoints: number;
}

export interface KhanLifeStage {
  id: 'fugitive' | 'unifier' | 'sovereign' | 'old_lion';
  minAge: number;
  maxAge: number;
  title: string;
  subtitle: string;
  narrative: string;
  bonusSummary: string;
}

export interface KhanRpgState {
  xp: number;
  level: number;
  skillPoints: number;
  unlockedVirtues: string[];
  marks: string[]; // Biographical epithets earned through choices & battles
}

export interface YassaDecree {
  id: string;
  title: string;
  mongolTerm: string;
  category: 'yassa' | 'innovation';
  costSuu: number;
  costEngineers: number;
  costSilver: number;
  requiresChapter?: number;
  description: string;
  historicalNote: string;
  effectSummary: string;
}

export interface EventEffect {
  resources?: Partial<Resources>;
  terrorDelta?: number;
  loyaltyAll?: number;
  characterLoyalty?: Record<string, number>;
  recruitCharacterId?: string;
  killCharacterId?: string;
  relationDeltas?: Partial<Record<FactionId, number>>;
  setDiplomacy?: Partial<Record<FactionId, DiplomaticStatus>>;
  addUnitToCapital?: Partial<ArmyUnitComposition>;
  khanXp?: number;
  addMark?: string;
  unlockAchievement?: string;
  toast?: string;
}

export interface EventChoice {
  id: string;
  label: string;
  summary: string;
  effect: EventEffect;
}

export interface HistoricalEvent {
  id: string;
  title: string;
  year: number;
  sourceRef: string;
  chapterMin: number;
  chapterMax?: number;
  image?: string;
  body: string;
  triggerCondition?: {
    ownedRegion?: string;
    warWith?: FactionId;
    defeatedFaction?: FactionId;
    minTurn?: number;
  };
  choices: EventChoice[];
}

export interface ChapterObjective {
  id: string;
  label: string;
  type: 'own_regions' | 'own_count' | 'defeat_faction' | 'build_yam' | 'enact_yassa' | 'win_battles' | 'reach_suu';
  targetRegions?: string[];
  targetCount?: number;
  targetFaction?: FactionId;
}

export interface ChapterConfig {
  id: number;
  roman: string;
  title: string;
  yearsLabel: string;
  startYear: number;
  quote: string;
  quoteSource: string;
  briefing: string;
  heroImage: string;
  allowedTheaters: TheaterId[];
  startingRegions: string[];
  objectives: ChapterObjective[];
  initialWars: FactionId[];
  initialAllies: FactionId[];
  nextChapterBonus: Partial<Resources>;
}

export interface PendingConquest {
  regionId: string;
  fromFaction: FactionId;
  armyId: string;
  battleScore?: number;
}

export interface PendingBattle {
  id: string;
  attackerArmyId: string;
  defenderFaction: FactionId;
  defenderArmyId?: string;
  regionId: string;
  title: string;
  isSiege: boolean;
}

export interface DiplomacyState {
  status: DiplomaticStatus;
  opinion: number; // -100..100
  truceTurns: number;
  lastActionTurn: number;
}

export interface ChronicleLogEntry {
  turn: number;
  year: number;
  season: Season;
  title?: string;
  text: string;
  type: 'event' | 'battle' | 'conquest' | 'yassa' | 'diplomacy' | 'chapter' | 'espionage' | 'khan' | 'rebellion';
}

export interface SurrenderForecast {
  score: number;
  threshold: number;
  canSurrender: boolean;
  reasons: string[];
}

export interface EpilogueReport {
  overallTitle: string;
  overallSummary: string;
  axes: Array<{
    id: string;
    label: string;
    score: number; // 0..100
    verdict: string;
    detail: string;
  }>;
  heirName: string;
  khanAge: number;
  marks: string[];
}

export interface CampaignState {
  version: number;
  mode: GameMode;
  sandboxPreset?: '1185' | '1206';
  difficulty: Difficulty;
  chapterId: number;
  turn: number;
  year: number;
  season: Season;
  resources: Resources;
  terror: number; // 0 (Clemency) .. 100 (Terror)
  designatedHeirId: string | null;
  khan: KhanRpgState;
  ulus: Record<TheaterId, string | null>;
  dynasticFriction: number; // 0..100
  coalitionActive: boolean;
  coalitionMembers: FactionId[];
  onboardingStep: number; // 0..5, 99 = dismissed/completed
  battleOnboardingSeen: boolean;
  regions: Record<string, RegionState>;
  armies: CampaignArmy[];
  characters: Record<string, Character>;
  diplomacy: Record<FactionId, DiplomacyState>;
  enactedYassa: string[];
  triggeredEvents: string[];
  pendingEventId: string | null;
  pendingConquest: PendingConquest | null;
  pendingBattle: PendingBattle | null;
  completedChapters: number[];
  battlesWon: number;
  battlesLost: number;
  mangudaiBaitsTotal: number;
  nergeEncirclementsTotal: number;
  wallsBreachedTotal: number;
  selectedRegionId: string | null;
  selectedArmyId: string | null;
  chronicle: ChronicleLogEntry[];
  victoryAchieved: boolean;
  continuedAfterVictory: boolean;
  defeatReason: string | null;
  savedAt?: string;
}

/* ==========================================================================
   Real-Time Tactical Battle Types (Deliberate Hard-Simulation)
   ========================================================================== */

export interface UnitStats {
  archetype: UnitArchetype;
  name: string;
  shortName: string;
  role: string;
  isMounted: boolean;
  isRanged: boolean;
  canParthianShot: boolean;
  isSiege: boolean;
  isElephant?: boolean;
  squadSize: number;
  hpPerTroop: number;
  speed: number;
  meleeAttack: number;
  meleeDefense: number;
  chargeBonus: number;
  rangedAttack: number;
  range: number;
  reloadTime: number;
  maxAmmo: number;
  moraleBase: number;
  discipline: number;
  costSilver: number;
  costHorses: number;
  costSupplies: number;
  costEngineers?: number;
  colorTag: string;
}

export interface TerrainFeature {
  id: string;
  type: 'hill' | 'forest' | 'river' | 'ford' | 'ridge';
  x: number;
  y: number;
  w: number;
  h: number;
  elevation?: number;
  label?: string;
}

export interface WallSegment {
  id: string;
  kind: 'wall' | 'gate' | 'tower';
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  breached: boolean;
  fireCooldown: number;
}

export type BattleFormation = 'line' | 'wedge' | 'loose' | 'shieldwall';

export interface BattleSquad {
  id: string;
  name: string;
  side: 'player' | 'enemy';
  factionId: FactionId;
  archetype: UnitArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  troops: number;
  maxTroops: number;
  hp: number;
  maxHp: number;
  morale: number;   // 0..100
  fatigue: number;  // 0..100 (higher = more tired)
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  holdFire: boolean;
  formation: BattleFormation;
  isSpotted: boolean;
  order: BattleOrder;
  targetX: number;
  targetY: number;
  targetSquadId: string | null;
  targetWallId: string | null;
  waypoints: Array<{ x: number; y: number }>;
  isConcealed: boolean;
  isBaited: boolean;
  baitedBySquadId: string | null;
  baitTimer: number;
  isEncircled: boolean;
  isRouting: boolean;
  isPanickedElephant?: boolean;
  ambushCooldown: number;
  engagements: number;
  kills: number;
  arrowsFired: number;
  color: string;
  accentColor: string;
  veterancy: number;
  seed: number;
}

export interface Projectile {
  id: string;
  side: 'player' | 'enemy';
  kind: 'arrow' | 'whistling_arrow' | 'fire_arrow' | 'boulder' | 'firebomb';
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  arcHeight: number;
  damage: number;
  moraleDamage: number;
  splashRadius: number;
  targetWallId?: string;
}

export interface CalloutText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'smoke' | 'spark' | 'blood' | 'rubble';
}

export interface SupplyCamp {
  x: number;
  y: number;
  radius: number;
  ammoPool: number;
  maxAmmoPool: number;
}

export interface BattleModifiers {
  quiverBonus: number;
  windPenaltyReduction: number;
  fatigueRateMultiplier: number;
  ambushShockBonus: number;
  moraleBonus: number;
  nergeBonus: number;
  siegeDamageMultiplier: number;
  siegeReloadMultiplier: number;
  fireBombsUnlocked: boolean;
  sabotagedWalls?: boolean;
  defenderMoralePenalty?: number;
  attackMultiplier?: number;
  siegeRangeMultiplier?: number;
}

export interface CombatForecast {
  attackerPowerLabel: string;
  windLabel: string;
  windDeltaPct: number;
  terrainLabels: string[];
  fatigueNote: string;
  mangudaiVulnerability: 'Alta' | 'Media' | 'Baja';
  recommendedOrder: string;
  isFlanking: boolean;
}

export interface BattleConfig {
  id: string;
  title: string;
  year: number;
  location: string;
  subtitle: string;
  historicalBriefing: string;
  tacticalTip: string;
  historicalOutcome: string;
  image: string;
  biome: Biome;
  weather: WeatherType;
  windAngle: number;
  windStrength: number;
  isSiege: boolean;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  playerCommanderId: string;
  playerForces: Array<{ archetype: UnitArchetype; name: string; count?: number; x?: number; y?: number; veterancy?: number }>;
  enemyForces: Array<{ archetype: UnitArchetype; name: string; count?: number; x?: number; y?: number }>;
  terrain: TerrainFeature[];
  walls?: Omit<WallSegment, 'breached' | 'fireCooldown'>[];
  modifiers?: Partial<BattleModifiers>;
  campaignContext?: {
    regionId: string;
    attackerArmyId: string;
    defenderArmyId?: string;
  };
}

export interface BattleStats {
  playerStartTroops: number;
  enemyStartTroops: number;
  playerCasualties: number;
  enemyCasualties: number;
  arrowsFired: number;
  bouldersFired: number;
  parthianVolleys: number;
  mangudaiBaits: number;
  ambushesTriggered: number;
  nergeEncirclements: number;
  wallsBreached: number;
  remountsCompleted: number;
  elapsedSeconds: number;
}

export interface BattleState {
  config: BattleConfig;
  modifiers: BattleModifiers;
  worldWidth: number;
  worldHeight: number;
  phase: 'briefing' | 'active' | 'ended';
  result: 'victory' | 'defeat' | null;
  paused: boolean;
  speed: 0.5 | 1 | 2 | 3;
  time: number;
  windAngle: number;
  windStrength: number;
  squads: BattleSquad[];
  walls: WallSegment[];
  projectiles: Projectile[];
  particles: Particle[];
  callouts: CalloutText[];
  supplyCamp: SupplyCamp;
  selectedSquadIds: string[];
  hoveredSquadId: string | null;
  activeOrderTool: BattleOrder;
  commanderCooldown: number;
  commanderActiveTimer: number;
  activeSkillEffect?: CharacterSkill['effect'] | null;
  plazaCapture: number; // 0..100 siege imperial plaza capture progress
  plazaPos?: { x: number; y: number; radius: number };
  stats: BattleStats;
}

/* ==========================================================================
   Persistence & Achievements
   ========================================================================== */

export interface SaveSlotMeta {
  slotId: string;
  label: string;
  savedAt: string;
  mode: GameMode;
  chapterId: number;
  year: number;
  season: Season;
  regionsOwned: number;
  difficulty: Difficulty;
}

export interface SavePayload {
  meta: SaveSlotMeta;
  state: CampaignState;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: 'campana' | 'tactica' | 'imperio' | 'historia';
  icon: string;
}

export interface CodexEntry {
  id: string;
  category: 'personajes' | 'tacticas' | 'leyes' | 'batallas' | 'pueblos' | 'ruta_seda';
  title: string;
  subtitle: string;
  period?: string;
  body: string;
  source?: string;
}

export interface UserSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  volume: number;
  defaultDifficulty: Difficulty;
}
