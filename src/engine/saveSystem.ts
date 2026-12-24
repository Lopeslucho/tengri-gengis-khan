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

export function loadCampaignFromSlot(slotId: string): CampaignState | null {
  const saves = readAllSaves();
  const entry = saves[slotId];
  if (!entry || !entry.state || !entry.state.regions) return null;
  // Backward compatibility safety for older save shapes
  const st = entry.state;
  return {
    ...st,
    khan: st.khan ?? { xp: 0, level: 1, skillPoints: 1, unlockedVirtues: [], marks: ['Nacido con el Coágulo de Sangre'] },
    ulus: st.ulus ?? { mongolia: 'temujin', china_xia: null, tarim: null, khwarazm: null, west: null },
    dynasticFriction: st.dynasticFriction ?? 0,
    coalitionActive: st.coalitionActive ?? false,
    coalitionMembers: st.coalitionMembers ?? [],
    onboardingStep: st.onboardingStep ?? 99,
    battleOnboardingSeen: st.battleOnboardingSeen ?? false,
    continuedAfterVictory: st.continuedAfterVictory ?? false,
  };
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
    return candidate;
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
