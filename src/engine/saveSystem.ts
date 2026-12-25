import type { CampaignState, SavePayload, SaveSlotMeta, UserSettings } from '../types/game';
import { REGION_MAP } from '../data/regions';

const SAVES_KEY = 'tengri_saves_v2';
const ACH_KEY = 'tengri_achievements_v2';
const SETTINGS_KEY = 'tengri_settings_v2';

export const MANUAL_SLOTS = ['slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5'] as const;

export const DEFAULT_SETTINGS: UserSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  volume: 0.48,
  defaultDifficulty: 'noyan',
};

function readAllSaves(): Record<string, SavePayload> {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllSaves(saves: Record<string, SavePayload>): boolean {
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(saves));
    return true;
  } catch {
    return false;
  }
}

export function buildSaveMeta(slotId: string, label: string, state: CampaignState): SaveSlotMeta {
  const regionsOwned = Object.values(state.regions).filter((r) => r.owner === 'borjigin').length;
  return {
    slotId,
    label,
    savedAt: new Date().toISOString(),
    mode: state.mode,
    chapterId: state.chapterId,
    year: state.year,
    season: state.season,
    regionsOwned,
    difficulty: state.difficulty,
  };
}

export function saveCampaignToSlot(slotId: string, state: CampaignState, customLabel?: string): SaveSlotMeta | null {
  const saves = readAllSaves();
  const label =
    customLabel ??
    (slotId === 'autosave'
      ? `Autoguardado · Cap. ${state.chapterId} (${state.year})`
      : `${state.mode === 'sandbox' ? 'Sandbox' : `Cap. ${state.chapterId}`} · ${state.year}`);
  const meta = buildSaveMeta(slotId, label, state);
  saves[slotId] = { meta, state: { ...state, savedAt: meta.savedAt } };
  return writeAllSaves(saves) ? meta : null;
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function sanitizeCampaignState(st: CampaignState): CampaignState {
  const safeRes = {
    horses: clampInt(st.resources?.horses, 0, 999999, 0),
    silver: clampInt(st.resources?.silver, 0, 999999, 0),
    supplies: clampInt(st.resources?.supplies, 0, 999999, 0),
    suu: clampInt(st.resources?.suu, 0, 999999, 0),
    engineers: clampInt(st.resources?.engineers, 0, 999999, 0),
  };

  const unitKeys = [
    'horse_archer',
    'heavy_lancer',
    'veteran_mangudai',
    'auxiliary_infantry',
    'siege_trebuchet',
    'crossbow_infantry',
    'heavy_knight',
    'war_elephant',
  ] as const;

  const safeArmies = (Array.isArray(st.armies) ? st.armies : []).map((a) => {
    const rawUnits = (a.units && typeof a.units === 'object' ? a.units : {}) as Record<string, unknown>;
    const cleanUnits = {
      horse_archer: 0,
      heavy_lancer: 0,
      veteran_mangudai: 0,
      auxiliary_infantry: 0,
      siege_trebuchet: 0,
      crossbow_infantry: 0,
      heavy_knight: 0,
      war_elephant: 0,
    };
    let remaining = 9;
    for (const k of unitKeys) {
      const cnt = clampInt(rawUnits[k], 0, 9, 0);
      const take = Math.min(remaining, cnt);
      cleanUnits[k] = take;
      remaining -= take;
    }
    return {
      ...a,
      units: cleanUnits,
      morale: clampInt(a.morale, 0, 100, 75),
      veterancy: clampInt(a.veterancy, 0, 100, 20),
      movesLeft: clampInt(a.movesLeft, 0, Math.max(1, clampInt(a.maxMoves, 1, 4, 2)), 1),
      maxMoves: clampInt(a.maxMoves, 1, 4, 2),
    };
  });

  const safeRegions: CampaignState['regions'] = {};
  for (const [id, rs] of Object.entries(st.regions ?? {})) {
    if (!REGION_MAP[id] || !rs || typeof rs !== 'object') continue;
    safeRegions[id] = {
      ...rs,
      unrest: clampInt(rs.unrest, 0, 100, 10),
      devastation: clampInt(rs.devastation, 0, 100, 0),
      garrisonStrength: clampInt(rs.garrisonStrength, 0, 2000, 180),
      spyTurns: clampInt(rs.spyTurns, 0, 10, 0),
      buildings: Array.isArray(rs.buildings) ? Array.from(new Set(rs.buildings)) : [],
    };
  }

  return {
    ...st,
    turn: clampInt(st.turn, 1, 9999, 1),
    year: clampInt(st.year, 1162, 2000, 1179),
    resources: safeRes,
    terror: clampInt(st.terror, 0, 100, 32),
    dynasticFriction: clampInt(st.dynasticFriction, 0, 100, 0),
    pendingBattle: null,
    regions: safeRegions,
    armies: safeArmies,
    khan: st.khan
      ? {
          xp: clampInt(st.khan.xp, 0, 999999, 0),
          level: clampInt(st.khan.level, 1, 99, 1),
          skillPoints: clampInt(st.khan.skillPoints, 0, 99, 0),
          unlockedVirtues: Array.isArray(st.khan.unlockedVirtues) ? Array.from(new Set(st.khan.unlockedVirtues)) : [],
          marks: Array.isArray(st.khan.marks) ? st.khan.marks : ['Nacido con el Coágulo de Sangre'],
        }
      : { xp: 0, level: 1, skillPoints: 1, unlockedVirtues: [], marks: ['Nacido con el Coágulo de Sangre'] },
    ulus: st.ulus ?? { mongolia: 'temujin', china_xia: null, tarim: null, khwarazm: null, west: null },
    coalitionActive: Boolean(st.coalitionActive),
    coalitionMembers: Array.isArray(st.coalitionMembers) ? st.coalitionMembers : [],
    onboardingStep: st.onboardingStep ?? 99,
    battleOnboardingSeen: Boolean(st.battleOnboardingSeen),
    continuedAfterVictory: Boolean(st.continuedAfterVictory),
  };
}

export function loadCampaignFromSlot(slotId: string): CampaignState | null {
  const saves = readAllSaves();
  const entry = saves[slotId];
  if (!entry || !entry.state || !entry.state.regions) return null;
  return sanitizeCampaignState(entry.state);
}

export function deleteSaveSlot(slotId: string): void {
  const saves = readAllSaves();
  delete saves[slotId];
  writeAllSaves(saves);
}

export function listSaveSlots(): Array<{ slotId: string; meta: SaveSlotMeta | null }> {
  const saves = readAllSaves();
  const ids = ['autosave', ...MANUAL_SLOTS];
  return ids.map((slotId) => ({
    slotId,
    meta: saves[slotId]?.meta ?? null,
  }));
}

export function getMostRecentSaveMeta(): SaveSlotMeta | null {
  const list = listSaveSlots()
    .map((s) => s.meta)
    .filter((m): m is SaveSlotMeta => m !== null);
  if (list.length === 0) return null;
  list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return list[0];
}

export function exportSaveAsJson(state: CampaignState): string {
  const meta = buildSaveMeta('export', `TENGRI_${state.year}_Cap${state.chapterId}`, state);
  return JSON.stringify({ meta, state }, null, 2);
}

export function downloadSaveJson(state: CampaignState): void {
  const data = exportSaveAsJson(state);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tengri_gengis_khan_${state.year}_cap${state.chapterId}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedSaveJson(rawText: string): CampaignState | null {
  try {
    const parsed = JSON.parse(rawText);
    const candidate: CampaignState | undefined = parsed?.state ?? parsed;
    if (!candidate || typeof candidate !== 'object') return null;
    if (!candidate.regions || typeof candidate.year !== 'number' || !Array.isArray(candidate.armies)) return null;
    const validRegionKeys = Object.keys(candidate.regions).filter((k) => Boolean(REGION_MAP[k]));
    if (validRegionKeys.length < 5) return null;
    if (!candidate.diplomacy || !candidate.characters || !candidate.resources) return null;
    return sanitizeCampaignState(candidate);
  } catch {
    return null;
  }
}

export function exportChronicleMarkdown(state: CampaignState): string {
  const lines: string[] = [
    `# Tu Propia Historia Secreta — Crónica de Temüjin (${state.year})`,
    ``,
    `- **Modo**: ${state.mode === 'sandbox' ? 'Sandbox Eurasia' : `Campaña Histórica (Capítulo ${state.chapterId})`}`,
    `- **Edad del Khan**: ${Math.max(17, state.year - 1162)} años`,
    `- **Regiones bajo el Estandarte**: ${Object.values(state.regions).filter((r) => r.owner === 'borjigin').length}`,
    `- **Doctrina (Terror / Clemencia)**: ${state.terror}/100`,
    `- **Batallas Ganadas / Perdidas**: ${state.battlesWon} / ${state.battlesLost}`,
    `- **Marcas Biográficas**: ${state.khan.marks.join(' · ') || 'Ninguna aún'}`,
    ``,
    `## Anales de la Crónica`,
    ``,
  ];
  for (const entry of state.chronicle) {
    lines.push(`- **${entry.year} (${entry.season})** — ${entry.title ? `**${entry.title}**: ` : ''}${entry.text}`);
  }
  return lines.join('\n');
}

export function loadAchievements(): string[] {
  try {
    const raw = localStorage.getItem(ACH_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function unlockAchievement(id: string): { list: string[]; newlyUnlocked: boolean } {
  const current = loadAchievements();
  if (current.includes(id)) return { list: current, newlyUnlocked: false };
  const next = [...current, id];
  try {
    localStorage.setItem(ACH_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return { list: next, newlyUnlocked: true };
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
