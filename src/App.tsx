import { useEffect, useState } from 'react';
import { HISTORICAL_EVENTS } from './data/events';
import { audioEngine } from './engine/audioEngine';
import {
  advanceSeason,
  applyDiplomacyAction,
  assignCommander,
  assignUlusGovernor,
  buildBattleConfigFromCampaign,
  constructBuilding,
  designateHeir,
  enactYassa,
  moveArmy,
  performBribeDefectors,
  performSabotageWalls,
  performSpyInfiltrate,
  performTerrorUltimatum,
  recruitUnit,
  resolveCampaignBattleResult,
  resolveConquestDoctrine,
  resolveEventChoice,
  SEASON_LABELS,
  startNewCampaign,
  unlockKhanVirtue,
} from './engine/campaignEngine';
import {
  loadAchievements,
  loadCampaignFromSlot,
  loadSettings,
  saveCampaignToSlot,
  saveSettings,
  unlockAchievement,
} from './engine/saveSystem';
import type {
  BattleConfig,
  BattleStats,
  BuildingType,
  CampaignState,
  ConquestDoctrine,
  Difficulty,
  FactionId,
  Screen,
  TheaterId,
  UnitArchetype,
  UserSettings,
} from './types/game';
import { AchievementsModal } from './components/AchievementsModal';
import { BattleView } from './components/BattleView';
import { CampaignView } from './components/CampaignView';
import { CodexModal } from './components/CodexModal';
import { ConquestChoiceModal } from './components/ConquestChoiceModal';
import { DiplomacyModal } from './components/DiplomacyModal';
import { EpilogueModal } from './components/EpilogueModal';
import { EventChronicleModal } from './components/EventChronicleModal';
import { HistoricalBattlesMenu } from './components/HistoricalBattlesMenu';
import { KurultaiModal } from './components/KurultaiModal';
import { MainMenu } from './components/MainMenu';
import { SaveLoadModal } from './components/SaveLoadModal';
import { SecretHistoryModal } from './components/SecretHistoryModal';
import { TemujinModal } from './components/TemujinModal';
import { YassaModal } from './components/YassaModal';

type ActiveModal =
  | null
  | 'temujin'
  | 'kurultai'
  | 'yassa'
  | 'diplomacy'
  | 'chronicle'
  | 'codex'
  | 'saves'
  | 'achievements'
  | 'battles';

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [campaign, setCampaign] = useState<CampaignState | null>(null);
  const [activeBattle, setActiveBattle] = useState<BattleConfig | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [achievements, setAchievements] = useState<string[]>(() => loadAchievements());
  const [toasts, setToasts] = useState<string[]>([]);

  useEffect(() => {
    audioEngine.applySettings(settings);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    audioEngine.setMode(screen);
  }, [screen]);

  const pushToast = (msg: string) => {
    setToasts((prev) => [...prev.slice(-2), msg]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((m) => m !== msg));
    }, 3600);
  };

  const grantAchievement = (id: string) => {
    const res = unlockAchievement(id);
    if (res.newlyUnlocked) {
      setAchievements(res.list);
      pushToast(`Logro desbloqueado: ${id.replaceAll('_', ' ')}`);
    }
  };

  const handleUpdateCampaign = (next: CampaignState, autosave = false) => {
    setCampaign(next);
    if (autosave) saveCampaignToSlot('autosave', next);
    // Achievement checks
    if (next.enactedYassa.length >= 4) grantAchievement('yassa_giver');
    if (next.resources.silver >= 1500) grantAchievement('silk_monopoly');
    if (next.resources.horses >= 4000) grantAchievement('horse_lord');
    if (next.terror >= 75) grantAchievement('terror_doctrine');
    if (next.terror <= 20) grantAchievement('clemency_doctrine');
    if (next.designatedHeirId) grantAchievement('heir_named');
    if (next.regions.zhongdu?.owner === 'borjigin') grantAchievement('zhongdu_fallen');
    if (next.regions.samarkand?.owner === 'borjigin') grantAchievement('samarkand_fallen');
    if (next.victoryAchieved) grantAchievement('campaign_victory');
  };

  const handleStartCampaign = (difficulty: Difficulty, chapterId = 1) => {
    audioEngine.unlock();
    audioEngine.playWarHorn();
    const st = startNewCampaign('campaign', difficulty, chapterId);
    handleUpdateCampaign(st, true);
    setScreen('campaign');
    setModal(null);
  };

  const handleStartSandbox = (difficulty: Difficulty, preset: '1185' | '1206') => {
    audioEngine.unlock();
    audioEngine.playWarHorn();
    const st = startNewCampaign('sandbox', difficulty, 6, preset);
    handleUpdateCampaign(st, true);
    setScreen('campaign');
    setModal(null);
  };

  const handleLoadSlot = (slotId: string) => {
    audioEngine.unlock();
    const loaded = loadCampaignFromSlot(slotId);
    if (!loaded) {
      pushToast('No se pudo cargar la ranura seleccionada.');
      return;
    }
    setCampaign(loaded);
    setScreen('campaign');
    setModal(null);
    pushToast('Crónica restaurada.');
  };

  const handleBattleComplete = (result: 'victory' | 'defeat', stats: BattleStats) => {
    if (result === 'victory') grantAchievement('first_blood');
    if (stats.mangudaiBaits >= 2) grantAchievement('mangudai_master');
    if (stats.nergeEncirclements >= 1) grantAchievement('nerge_master');
    if (stats.wallsBreached >= 1) grantAchievement('breach_master');
    if (stats.arrowsFired >= 250) grantAchievement('parthian_rain');
    if (result === 'victory' && activeBattle?.id === 'kalka_1223') grantAchievement('kalka_master');
    if (result === 'victory' && activeBattle?.id === 'samarkand_1220') grantAchievement('samarkand_fallen');

    if (activeBattle?.campaignContext && campaign) {
      const next = resolveCampaignBattleResult(campaign, result, stats);
      handleUpdateCampaign({ ...next, battleOnboardingSeen: true }, true);
      setActiveBattle(null);
      setScreen('campaign');
    } else {
      setActiveBattle(null);
      setScreen(campaign ? 'campaign' : 'menu');
    }
  };

  const pendingEvent = campaign?.pendingEventId
    ? HISTORICAL_EVENTS.find((e) => e.id === campaign.pendingEventId) ?? null
    : null;

  return (
    <div className="app-shell">
      {screen === 'menu' && (
        <MainMenu
          settings={settings}
          unlockedAchievementsCount={achievements.length}
          onUpdateSettings={setSettings}
          onContinue={handleLoadSlot}
          onStartCampaign={handleStartCampaign}
          onStartSandbox={handleStartSandbox}
          onOpenBattles={() => {
            audioEngine.unlock();
            setModal('battles');
          }}
          onOpenCodex={() => {
            grantAchievement('codex_reader');
            setModal('codex');
          }}
          onOpenAchievements={() => setModal('achievements')}
          onOpenSaves={() => setModal('saves')}
        />
      )}

      {screen === 'campaign' && campaign && (
        <CampaignView
          state={campaign}
          settings={settings}
          toasts={toasts}
          onToggleAudio={() => setSettings((s) => ({ ...s, musicEnabled: !s.musicEnabled, sfxEnabled: !s.sfxEnabled }))}
          onSelectRegion={(regionId) => setCampaign((c) => (c ? { ...c, selectedRegionId: regionId } : c))}
          onSelectArmy={(armyId) => setCampaign((c) => (c ? { ...c, selectedArmyId: armyId } : c))}
          onMoveArmy={(armyId, regionId) => {
            const res = moveArmy(campaign, armyId, regionId);
            pushToast(res.message);
            if (res.ok) {
              handleUpdateCampaign(res.state, false);
              if (res.triggeredBattle && res.state.pendingBattle) {
                const cfg = buildBattleConfigFromCampaign(res.state);
                if (cfg) {
                  setActiveBattle(cfg);
                  setScreen('battle');
                }
              }
            }
          }}
          onRecruit={(armyId, arch: UnitArchetype) => {
            audioEngine.playUiClick();
            const res = recruitUnit(campaign, armyId, arch);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onConstruct={(regionId, building: BuildingType) => {
            audioEngine.playYassaSeal();
            const res = constructBuilding(campaign, regionId, building);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onSpyInfiltrate={(regionId) => {
            audioEngine.playUiClick();
            const res = performSpyInfiltrate(campaign, regionId);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onBribeDefectors={(regionId) => {
            audioEngine.playUiClick();
            const res = performBribeDefectors(campaign, regionId);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onSabotageWalls={(regionId) => {
            audioEngine.playYassaSeal();
            const res = performSabotageWalls(campaign, regionId);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onTerrorUltimatum={(regionId) => {
            audioEngine.playWarHorn();
            const res = performTerrorUltimatum(campaign, regionId);
            pushToast(res.message);
            handleUpdateCampaign(res.state, res.ok);
          }}
          onEndSeason={() => {
            audioEngine.playUiClick();
            const next = advanceSeason(campaign);
            handleUpdateCampaign(next, true);
            pushToast(`Estación avanzada: ${next.year} (${SEASON_LABELS[next.season]}).`);
          }}
          onDismissOnboarding={() => setCampaign((c) => (c ? { ...c, onboardingStep: 99 } : c))}
          onOpenModal={(m) => {
            audioEngine.unlock();
            audioEngine.playUiClick();
            if (m === 'codex') grantAchievement('codex_reader');
            setModal(m);
          }}
          onReturnMenu={() => {
            saveCampaignToSlot('autosave', campaign);
            setScreen('menu');
          }}
        />
      )}

      {screen === 'battle' && activeBattle && (
        <BattleView
          config={activeBattle}
          showOnboarding={!campaign?.battleOnboardingSeen}
          onDismissOnboarding={() => setCampaign((c) => (c ? { ...c, battleOnboardingSeen: true } : c))}
          onBattleComplete={handleBattleComplete}
          onExitBattle={(phase, stats) => {
            if (activeBattle.campaignContext && campaign) {
              if (phase === 'briefing') {
                const attackerId = activeBattle.campaignContext.attackerArmyId;
                const cancelled: CampaignState = {
                  ...campaign,
                  pendingBattle: null,
                  armies: campaign.armies.map((a) =>
                    a.id === attackerId ? { ...a, movesLeft: Math.min(a.maxMoves, a.movesLeft + 1) } : a,
                  ),
                };
                handleUpdateCampaign(cancelled, false);
                pushToast('Asalto cancelado antes del combate.');
              } else if (phase === 'active') {
                const forcedStats: BattleStats = {
                  ...stats,
                  playerCasualties: Math.max(stats.playerCasualties, Math.round(stats.playerStartTroops * 0.15)),
                };
                const retreated = resolveCampaignBattleResult(campaign, 'defeat', forcedStats);
                handleUpdateCampaign({ ...retreated, battleOnboardingSeen: true }, true);
                pushToast('Retirada táctica ordenada (-8 Suu).');
              }
              setActiveBattle(null);
              setScreen('campaign');
            } else {
              setActiveBattle(null);
              setScreen(campaign ? 'campaign' : 'menu');
            }
          }}
        />
      )}

      {/* Campaign Modals */}
      {modal === 'temujin' && campaign && (
        <TemujinModal
          state={campaign}
          onUnlockVirtue={(vid) => {
            audioEngine.playYassaSeal();
            const res = unlockKhanVirtue(campaign, vid);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'kurultai' && campaign && (
        <KurultaiModal
          state={campaign}
          onAssignCommander={(armyId, charId) => {
            audioEngine.playUiClick();
            handleUpdateCampaign(assignCommander(campaign, armyId, charId));
          }}
          onAssignUlus={(theater: TheaterId, charId) => {
            audioEngine.playYassaSeal();
            handleUpdateCampaign(assignUlusGovernor(campaign, theater, charId));
          }}
          onDesignateHeir={(charId) => {
            audioEngine.playYassaSeal();
            handleUpdateCampaign(designateHeir(campaign, charId));
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'yassa' && campaign && (
        <YassaModal
          state={campaign}
          onEnact={(id) => {
            audioEngine.playYassaSeal();
            const res = enactYassa(campaign, id);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'diplomacy' && campaign && (
        <DiplomacyModal
          state={campaign}
          onAction={(fid: FactionId, act) => {
            audioEngine.playUiClick();
            const res = applyDiplomacyAction(campaign, fid, act);
            pushToast(res.message);
            if (res.ok) handleUpdateCampaign(res.state);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'chronicle' && campaign && (
        <SecretHistoryModal state={campaign} onClose={() => setModal(null)} />
      )}

      {modal === 'battles' && (
        <HistoricalBattlesMenu
          onSelectBattle={(cfg) => {
            audioEngine.unlock();
            setActiveBattle(cfg);
            setModal(null);
            setScreen('battle');
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'codex' && <CodexModal onClose={() => setModal(null)} />}

      {modal === 'achievements' && (
        <AchievementsModal unlockedIds={achievements} onClose={() => setModal(null)} />
      )}

      {modal === 'saves' && (
        <SaveLoadModal
          currentState={campaign}
          onLoad={handleLoadSlot}
          onImportState={(st) => {
            handleUpdateCampaign(st, true);
            setScreen('campaign');
          }}
          onToast={pushToast}
          onClose={() => setModal(null)}
        />
      )}

      {/* Priority narrative modals inside Campaign */}
      {screen === 'campaign' && campaign?.pendingConquest && (
        <ConquestChoiceModal
          conquest={campaign.pendingConquest}
          onChoose={(doctrine: ConquestDoctrine) => {
            audioEngine.playYassaSeal();
            handleUpdateCampaign(resolveConquestDoctrine(campaign, doctrine), true);
          }}
        />
      )}

      {screen === 'campaign' && !campaign?.pendingConquest && pendingEvent && (
        <EventChronicleModal
          event={pendingEvent}
          onChoose={(choiceId) => {
            audioEngine.playYassaSeal();
            handleUpdateCampaign(resolveEventChoice(campaign!, choiceId), true);
          }}
        />
      )}

      {screen === 'campaign' && campaign?.victoryAchieved && !campaign.continuedAfterVictory && (
        <EpilogueModal
          state={campaign}
          onOneMoreTurn={() => handleUpdateCampaign({ ...campaign, continuedAfterVictory: true }, true)}
          onReturnMenu={() => {
            saveCampaignToSlot('autosave', campaign);
            setScreen('menu');
          }}
        />
      )}
    </div>
  );
}
