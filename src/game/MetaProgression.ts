import {
  BountySlot,
  CompletedQuestReward,
  ContentUnlockRule,
  DifficultyId,
  HeroDef,
  MasteryBlessingDef,
  MetaSaveData,
  PlayerStats,
  RelicDef,
  RunState,
  WeaponDef
} from '../types';
import { getTalentUpgradeCost, META_TALENTS } from '../data/talents';
import { ACHIEVEMENT_QUESTS, BOUNTY_POOL, getQuestById, MILESTONE_QUESTS } from '../data/quests';
import { HEROES } from '../data/heroes';
import { WEAPONS } from '../data/weapons';
import { RELICS } from '../data/relics';
import { computeEffectiveStats } from './RunStateManager';

export const STARTER_HERO_IDS = ['paladin', 'archmage', 'ranger', 'assassin'];

export const MASTERY_BLESSINGS: MasteryBlessingDef[] = [
  {
    id: 'blessing_expedition_starter',
    icon: '🧭',
    name: '远征老兵 · 开局赐福',
    nameEn: 'Expedition Veteran · Starter Relic',
    desc: '每局开局自动随机携带 1 件普通遗物，前期过渡更从容。',
    descEn: 'Start every run with 1 random T1 Relic automatically equipped.',
    unlockRule: {
      metric: 'expedition_clears',
      target: 1,
      label: '通关任意 1 张地图「远征 20 波」',
      labelEn: 'Clear Expedition 20 Waves on any arena'
    }
  },
  {
    id: 'blessing_free_forge',
    icon: '🔨',
    name: '深渊锻造师 · 免费首锻',
    nameEn: 'Abyssal Forgemaster · Free First Enchant',
    desc: '每局在铁匠炉进行的第 1 次随机武器附魔完全免费（0 金币）。',
    descEn: 'Your first random Blacksmith weapon enchant each run costs 0 Gold.',
    unlockRule: {
      metric: 'expedition_maps_2',
      target: 2,
      label: '在 2 张不同地图通关「远征 20 波」',
      labelEn: 'Clear Expedition 20 Waves on 2 different arenas'
    }
  },
  {
    id: 'blessing_realm_walker',
    icon: '💧',
    name: '秘境行者 · 战间厚回',
    nameEn: 'Realm Walker · Enhanced Recovery',
    desc: '波次间的已损生命与法力回复比例由 40% 永久提升至 52%。',
    descEn: 'Between-wave missing HP & MP recovery permanently rises from 40% to 52%.',
    unlockRule: {
      metric: 'cleared_maps_3',
      target: 3,
      label: '累计征服 3 张不同秘境地图（第 10 波）',
      labelEn: 'Conquer 3 different arenas (Wave 10)'
    }
  },
  {
    id: 'blessing_abyss_crown',
    icon: '👑',
    name: '炼狱加冕 · 命运之眷',
    nameEn: 'Hellfire Crown · Favor of Fate',
    desc: '全英雄开局永久获得 +10 幸运值与 +15 初始金币！',
    descEn: 'All heroes permanently start every run with +10 Luck and +15 Gold!',
    unlockRule: {
      metric: 'hell_w10',
      target: 1,
      label: '在「地狱狂潮」难度通关第 10 波',
      labelEn: 'Clear Wave 10 on Hellfire difficulty'
    }
  }
];

const STORAGE_KEY_V3 = 'abyss_arena_meta_v3';
const STORAGE_KEY_V2 = 'abyss_arena_meta_v2';

const DIFF_RANK: Record<DifficultyId, number> = {
  normal: 0,
  unarmed: 0,
  nightmare: 1,
  hell: 2
};

function pickFreshBounties(excludeIds: string[], count: number): BountySlot[] {
  const candidates = BOUNTY_POOL.filter((b) => !excludeIds.includes(b.id));
  const pool = candidates.length >= count ? [...candidates] : [...BOUNTY_POOL];
  const slots: BountySlot[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const q = pool.splice(idx, 1)[0];
    slots.push({ questId: q.id, progress: 0, target: q.target });
  }
  return slots;
}

function defaultSave(): MetaSaveData {
  return {
    soulShards: 0,
    talents: {},
    bestWaveByMap: {},
    clearedMaps: [],
    clearedMaps20: [],
    completedQuests: [],
    activeBounties: pickFreshBounties([], 3),
    unlockedHeroes: [...STARTER_HERO_IDS],
    unlockedWeapons: [],
    unlockedRelics: [],
    unlockedBlessings: [],
    bestCombo: 0,
    lifetimeElites: 0,
    lifetimePerfectWaves: 0,
    lifetimeTier4Merges: 0,
    lifetimeBarrels: 0,
    lifetimeShrines: 0,
    lifetimeSeals: 0,
    totalRuns: 0,
    totalKills: 0,
    unarmedClears: 0,
    pacifistTrials: 0,
    slimeTitanClears: 0,
    cyberAscensions: 0,
    reaperPactClears: 0,
    golemExpeditions: 0,
    flawlessWaves: 0,
    hoarderRuns: 0,
    bareSurvivalClears: 0,
    hellExpeditionClears: 0,
    nightmareClears: 0,
    hellClears: 0,
    bestEndlessWave: 0
  };
}

export function getContentUnlockProgress(
  save: MetaSaveData,
  rule?: ContentUnlockRule
): { unlocked: boolean; current: number; target: number; pct: number } {
  if (!rule) return { unlocked: true, current: 1, target: 1, pct: 100 };
  const target = rule.target;
  let current = 0;
  switch (rule.metric) {
    case 'expedition_clears':
    case 'expedition_maps_2':
      current = save.clearedMaps20.length;
      break;
    case 'nightmare_w10':
      current = Math.max(
        save.nightmareClears,
        save.completedQuests.includes('ms_w10_nightmare') ? 1 : 0
      );
      break;
    case 'hell_w10':
      current = Math.max(save.hellClears, save.completedQuests.includes('ms_w10_hell') ? 1 : 0);
      break;
    case 'unarmed_w10':
      current = save.unarmedClears;
      break;
    case 'hell_expedition_or_endless':
      current =
        save.hellExpeditionClears > 0 ||
        save.bestEndlessWave >= 25 ||
        save.completedQuests.includes('ach_endless_25') ||
        save.completedQuests.includes('ach_secret_hell_expedition')
          ? 1
          : 0;
      break;
    case 'cleared_maps_3':
    case 'cleared_maps_all':
      current = save.clearedMaps.length;
      break;
  }
  const clamped = Math.min(target, current);
  return {
    unlocked: current >= target,
    current: clamped,
    target,
    pct: Math.min(100, Math.round((clamped / Math.max(1, target)) * 100))
  };
}

export function isWeaponUnlocked(save: MetaSaveData, weaponOrId: WeaponDef | string): boolean {
  const def = typeof weaponOrId === 'string' ? WEAPONS.find((w) => w.id === weaponOrId) : weaponOrId;
  if (!def || !def.unlockRule) return true;
  if (save.unlockedWeapons.includes(def.id)) return true;
  return getContentUnlockProgress(save, def.unlockRule).unlocked;
}

export function isRelicUnlocked(save: MetaSaveData, relicOrId: RelicDef | string): boolean {
  const def = typeof relicOrId === 'string' ? RELICS.find((r) => r.id === relicOrId) : relicOrId;
  if (!def || !def.unlockRule) return true;
  if (save.unlockedRelics.includes(def.id)) return true;
  return getContentUnlockProgress(save, def.unlockRule).unlocked;
}

export function isBlessingUnlocked(save: MetaSaveData, blessingId: string): boolean {
  if (save.unlockedBlessings.includes(blessingId)) return true;
  const def = MASTERY_BLESSINGS.find((b) => b.id === blessingId);
  if (!def) return false;
  return getContentUnlockProgress(save, def.unlockRule).unlocked;
}

export function getHeroUnlockProgress(
  save: MetaSaveData,
  hero: HeroDef
): { unlocked: boolean; current: number; target: number; pct: number } {
  if (!hero.unlockRule) {
    return { unlocked: true, current: 1, target: 1, pct: 100 };
  }
  const target = hero.unlockRule.target;
  let current = 0;
  switch (hero.unlockRule.metric) {
    case 'total_kills':
      current = save.totalKills;
      break;
    case 'best_combo':
      current = save.bestCombo;
      break;
    case 'lifetime_barrels':
      current = save.lifetimeBarrels;
      break;
    case 'cleared_maps':
      current = save.clearedMaps.length;
      break;
    case 'perfect_pickup':
      current = save.lifetimePerfectWaves;
      break;
    case 'lifetime_shrines':
      current = save.lifetimeShrines;
      break;
    case 'lifetime_elites':
      current = save.lifetimeElites;
      break;
    case 'tier4_merge':
      current = save.lifetimeTier4Merges;
      break;
    case 'lifetime_seals':
      current = save.lifetimeSeals;
      break;
    case 'completed_quests':
      current = save.completedQuests.length;
      break;
    case 'unarmed_clear':
      current = save.unarmedClears;
      break;
    case 'pacifist_trial':
      current = save.pacifistTrials;
      break;
    case 'slime_titan_clear':
      current = save.slimeTitanClears;
      break;
    case 'cyber_ascension':
      current = save.cyberAscensions;
      break;
    case 'reaper_pact_clear':
      current = save.reaperPactClears;
      break;
    case 'golem_expedition':
      current = Math.max(save.golemExpeditions, save.clearedMaps20.length);
      break;
  }
  const unlocked = save.unlockedHeroes.includes(hero.id) || current >= target;
  const clamped = Math.min(target, current);
  return {
    unlocked,
    current: clamped,
    target,
    pct: Math.min(100, Math.round((clamped / Math.max(1, target)) * 100))
  };
}

export function isHeroUnlocked(save: MetaSaveData, heroId: string): boolean {
  const hero = HEROES.find((h) => h.id === heroId);
  if (!hero) return true;
  return getHeroUnlockProgress(save, hero).unlocked;
}

export function reconcileHeroUnlocks(save: MetaSaveData): string[] {
  const newlyUnlocked: string[] = [];
  for (const id of STARTER_HERO_IDS) {
    if (!save.unlockedHeroes.includes(id)) save.unlockedHeroes.push(id);
  }
  for (const hero of HEROES) {
    if (save.unlockedHeroes.includes(hero.id)) continue;
    const prog = getHeroUnlockProgress(save, hero);
    if (prog.current >= prog.target) {
      save.unlockedHeroes.push(hero.id);
      newlyUnlocked.push(hero.id);
    }
  }
  return newlyUnlocked;
}

export function reconcileContentUnlocks(save: MetaSaveData): {
  newlyUnlockedWeaponIds: string[];
  newlyUnlockedRelicIds: string[];
  newlyUnlockedBlessingIds: string[];
} {
  const newlyUnlockedWeaponIds: string[] = [];
  const newlyUnlockedRelicIds: string[] = [];
  const newlyUnlockedBlessingIds: string[] = [];

  for (const w of WEAPONS) {
    if (!w.unlockRule || save.unlockedWeapons.includes(w.id)) continue;
    if (getContentUnlockProgress(save, w.unlockRule).unlocked) {
      save.unlockedWeapons.push(w.id);
      newlyUnlockedWeaponIds.push(w.id);
    }
  }

  for (const r of RELICS) {
    if (!r.unlockRule || save.unlockedRelics.includes(r.id)) continue;
    if (getContentUnlockProgress(save, r.unlockRule).unlocked) {
      save.unlockedRelics.push(r.id);
      newlyUnlockedRelicIds.push(r.id);
    }
  }

  for (const b of MASTERY_BLESSINGS) {
    if (save.unlockedBlessings.includes(b.id)) continue;
    if (getContentUnlockProgress(save, b.unlockRule).unlocked) {
      save.unlockedBlessings.push(b.id);
      newlyUnlockedBlessingIds.push(b.id);
    }
  }

  return { newlyUnlockedWeaponIds, newlyUnlockedRelicIds, newlyUnlockedBlessingIds };
}

export function loadMetaSave(): MetaSaveData {
  try {
    const rawV3 = localStorage.getItem(STORAGE_KEY_V3);
    if (rawV3) {
      const p = JSON.parse(rawV3) as Partial<MetaSaveData>;
      const save: MetaSaveData = {
        soulShards: typeof p.soulShards === 'number' ? p.soulShards : 0,
        talents: p.talents && typeof p.talents === 'object' ? p.talents : {},
        bestWaveByMap: p.bestWaveByMap && typeof p.bestWaveByMap === 'object' ? p.bestWaveByMap : {},
        clearedMaps: Array.isArray(p.clearedMaps) ? p.clearedMaps : [],
        clearedMaps20: Array.isArray(p.clearedMaps20) ? p.clearedMaps20 : [],
        completedQuests: Array.isArray(p.completedQuests) ? p.completedQuests : [],
        activeBounties:
          Array.isArray(p.activeBounties) && p.activeBounties.length > 0
            ? p.activeBounties
            : pickFreshBounties([], 3),
        unlockedHeroes: Array.isArray(p.unlockedHeroes) ? [...p.unlockedHeroes] : [...STARTER_HERO_IDS],
        unlockedWeapons: Array.isArray(p.unlockedWeapons) ? [...p.unlockedWeapons] : [],
        unlockedRelics: Array.isArray(p.unlockedRelics) ? [...p.unlockedRelics] : [],
        unlockedBlessings: Array.isArray(p.unlockedBlessings) ? [...p.unlockedBlessings] : [],
        bestCombo: typeof p.bestCombo === 'number' ? p.bestCombo : 0,
        lifetimeElites: typeof p.lifetimeElites === 'number' ? p.lifetimeElites : 0,
        lifetimePerfectWaves: typeof p.lifetimePerfectWaves === 'number' ? p.lifetimePerfectWaves : 0,
        lifetimeTier4Merges: typeof p.lifetimeTier4Merges === 'number' ? p.lifetimeTier4Merges : 0,
        lifetimeBarrels: typeof p.lifetimeBarrels === 'number' ? p.lifetimeBarrels : 0,
        lifetimeShrines: typeof p.lifetimeShrines === 'number' ? p.lifetimeShrines : 0,
        lifetimeSeals: typeof p.lifetimeSeals === 'number' ? p.lifetimeSeals : 0,
        totalRuns: typeof p.totalRuns === 'number' ? p.totalRuns : 0,
        totalKills: typeof p.totalKills === 'number' ? p.totalKills : 0,
        unarmedClears: typeof p.unarmedClears === 'number' ? p.unarmedClears : 0,
        pacifistTrials: typeof p.pacifistTrials === 'number' ? p.pacifistTrials : 0,
        slimeTitanClears: typeof p.slimeTitanClears === 'number' ? p.slimeTitanClears : 0,
        cyberAscensions: typeof p.cyberAscensions === 'number' ? p.cyberAscensions : 0,
        reaperPactClears: typeof p.reaperPactClears === 'number' ? p.reaperPactClears : 0,
        golemExpeditions: typeof p.golemExpeditions === 'number' ? p.golemExpeditions : 0,
        flawlessWaves: typeof p.flawlessWaves === 'number' ? p.flawlessWaves : 0,
        hoarderRuns: typeof p.hoarderRuns === 'number' ? p.hoarderRuns : 0,
        bareSurvivalClears: typeof p.bareSurvivalClears === 'number' ? p.bareSurvivalClears : 0,
        hellExpeditionClears: typeof p.hellExpeditionClears === 'number' ? p.hellExpeditionClears : 0,
        nightmareClears: typeof p.nightmareClears === 'number' ? p.nightmareClears : 0,
        hellClears: typeof p.hellClears === 'number' ? p.hellClears : 0,
        bestEndlessWave: typeof p.bestEndlessWave === 'number' ? p.bestEndlessWave : 0
      };
      const retroHeroes = reconcileHeroUnlocks(save);
      const retroContent = reconcileContentUnlocks(save);
      if (
        retroHeroes.length > 0 ||
        retroContent.newlyUnlockedWeaponIds.length > 0 ||
        retroContent.newlyUnlockedRelicIds.length > 0 ||
        retroContent.newlyUnlockedBlessingIds.length > 0
      ) {
        saveMetaSave(save);
      }
      return save;
    }

    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    const fresh = defaultSave();
    if (rawV2) {
      const old = JSON.parse(rawV2) as Partial<MetaSaveData>;
      fresh.bestWaveByMap = old.bestWaveByMap && typeof old.bestWaveByMap === 'object' ? old.bestWaveByMap : {};
      fresh.clearedMaps = Array.isArray(old.clearedMaps) ? old.clearedMaps : [];
      fresh.totalRuns = typeof old.totalRuns === 'number' ? old.totalRuns : 0;
      fresh.totalKills = typeof old.totalKills === 'number' ? old.totalKills : 0;
      reconcileHeroUnlocks(fresh);
      reconcileContentUnlocks(fresh);
    }
    saveMetaSave(fresh);
    return fresh;
  } catch {
    return defaultSave();
  }
}

export function saveMetaSave(data: MetaSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function getTalentRank(save: MetaSaveData, talentId: string): number {
  return save.talents[talentId] ?? 0;
}

export function upgradeTalent(save: MetaSaveData, talentId: string): boolean {
  const def = META_TALENTS.find((t) => t.id === talentId);
  if (!def) return false;
  const rank = getTalentRank(save, talentId);
  if (rank >= def.maxRank) return false;
  const cost = getTalentUpgradeCost(def, rank);
  if (save.soulShards < cost) return false;
  save.soulShards -= cost;
  save.talents[talentId] = rank + 1;
  saveMetaSave(save);
  return true;
}

export function upgradeTalentFreeByAd(save: MetaSaveData, talentId: string): boolean {
  const def = META_TALENTS.find((t) => t.id === talentId);
  if (!def) return false;
  const rank = getTalentRank(save, talentId);
  if (rank >= def.maxRank) return false;
  save.talents[talentId] = rank + 1;
  saveMetaSave(save);
  return true;
}

export function grantSoulShards(save: MetaSaveData, amount: number): void {
  if (amount <= 0) return;
  save.soulShards += Math.round(amount);
  saveMetaSave(save);
}

export function spendSoulShards(save: MetaSaveData, amount: number): boolean {
  if (amount <= 0) return true;
  if (save.soulShards < amount) return false;
  save.soulShards -= amount;
  saveMetaSave(save);
  return true;
}

export function resetAllTalents(save: MetaSaveData): number {
  let refunded = 0;
  for (const def of META_TALENTS) {
    const rank = getTalentRank(save, def.id);
    for (let r = 0; r < rank; r++) {
      refunded += getTalentUpgradeCost(def, r);
    }
  }
  if (refunded <= 0) return 0;
  save.talents = {};
  save.soulShards += refunded;
  saveMetaSave(save);
  return refunded;
}

export function computeTalentBonuses(save: MetaSaveData): {
  statMods: Partial<PlayerStats>;
  startGold: number;
} {
  const statMods: Partial<PlayerStats> = {};
  let startGold = 0;
  for (const def of META_TALENTS) {
    const rank = getTalentRank(save, def.id);
    if (rank <= 0) continue;
    if (def.statKey && def.amountPerRank) {
      statMods[def.statKey] = (statMods[def.statKey] ?? 0) + def.amountPerRank * rank;
    }
    if (def.startGoldPerRank) {
      startGold += def.startGoldPerRank * rank;
    }
  }
  return { statMods, startGold };
}

export function evaluateRunQuestsAndSave(
  save: MetaSaveData,
  state: RunState,
  victory: boolean
): {
  totalShards: number;
  rewards: CompletedQuestReward[];
  newlyUnlockedHeroIds: string[];
  newlyUnlockedWeaponIds: string[];
  newlyUnlockedRelicIds: string[];
  newlyUnlockedBlessingIds: string[];
} {
  const rewards: CompletedQuestReward[] = [];
  const completedWaves = victory ? state.wave : Math.max(0, state.wave - 1);
  const runDiffRank = DIFF_RANK[state.difficultyId];
  const effEnd = computeEffectiveStats(state);
  const peakMaxHp = Math.max(state.peakMaxHpInRun, effEnd.maxHp);
  const peakAspd = Math.max(state.peakAttackSpeedInRun, effEnd.attackSpeedPct);
  const peakGold = Math.max(state.peakGoldInRun, state.gold);

  save.totalRuns += 1;
  save.totalKills += state.kills;
  save.bestCombo = Math.max(save.bestCombo, state.maxCombo);
  save.lifetimeElites += state.elitesKilled;
  const perfectWavesDelta = Math.max(state.perfectPickupWavesInRun, state.hadPerfectPickupWave ? 1 : 0);
  save.lifetimePerfectWaves += perfectWavesDelta;
  if (state.mergedTier4) save.lifetimeTier4Merges += 1;
  save.lifetimeBarrels += state.barrelsExploded;
  save.lifetimeShrines += state.shrinesActivated;
  save.lifetimeSeals += state.sealsCompleted;
  save.bestWaveByMap[state.mapId] = Math.max(save.bestWaveByMap[state.mapId] ?? 0, state.wave);
  if (state.isEndless) {
    save.bestEndlessWave = Math.max(save.bestEndlessWave, completedWaves);
  }

  if (completedWaves >= 10 && !save.clearedMaps.includes(state.mapId)) {
    save.clearedMaps.push(state.mapId);
  }
  if (completedWaves >= 20 && !save.clearedMaps20.includes(state.mapId)) {
    save.clearedMaps20.push(state.mapId);
  }

  if (completedWaves >= 10 && (state.difficultyId === 'nightmare' || state.difficultyId === 'hell')) {
    save.nightmareClears += 1;
  }
  if (completedWaves >= 10 && state.difficultyId === 'hell') {
    save.hellClears += 1;
  }

  // Challenge & Secret Exploration Counters
  const didUnarmedClear =
    completedWaves >= 10 &&
    (state.difficultyId === 'unarmed' || (!state.usedWeaponInRun && state.weapons.length === 0));
  const killRatio = state.enemiesSpawned > 0 ? state.kills / state.enemiesSpawned : 1;
  const didPacifistTrial =
    completedWaves >= 5 && state.enemiesSpawned >= 80 && killRatio < 0.35 && state.revivesUsed === 0;
  const didSlimeTitan = completedWaves >= 10 && peakMaxHp >= 190;
  const didCyberAscension = completedWaves >= 10 && state.enchantsForgedInRun >= 3 && peakAspd >= 75;
  const didReaperPact = completedWaves >= 10 && state.pactsAcceptedInRun >= 2;
  const didGolemExpedition = completedWaves >= 20;
  const didFlawless = state.hadFlawlessWave;
  const didHoarder = peakGold >= 400;
  const didBareSurvival = state.killedBossUnder15PctHp;
  const didHellExpedition = state.difficultyId === 'hell' && completedWaves >= 20;

  if (didUnarmedClear) save.unarmedClears += 1;
  if (didPacifistTrial) save.pacifistTrials += 1;
  if (didSlimeTitan) save.slimeTitanClears += 1;
  if (didCyberAscension) save.cyberAscensions += 1;
  if (didReaperPact) save.reaperPactClears += 1;
  if (didGolemExpedition) save.golemExpeditions += 1;
  if (didFlawless) save.flawlessWaves += 1;
  if (didHoarder) save.hoarderRuns += 1;
  if (didBareSurvival) save.bareSurvivalClears += 1;
  if (didHellExpedition) save.hellExpeditionClears += 1;

  // 1. Wave Survival Milestones
  for (const q of MILESTONE_QUESTS) {
    if (save.completedQuests.includes(q.id)) continue;
    let diffOk = false;
    if (q.difficultyId === 'unarmed') {
      diffOk = state.difficultyId === 'unarmed';
    } else {
      const reqDiff = q.difficultyId ? DIFF_RANK[q.difficultyId] : 0;
      diffOk = runDiffRank >= reqDiff;
    }
    if (diffOk && completedWaves >= q.target) {
      save.completedQuests.push(q.id);
      rewards.push({ questId: q.id, name: q.name, shards: q.rewardShards, category: 'milestone' });
    }
  }

  // 2. One-Time Achievements (Public & Secret)
  for (const q of ACHIEVEMENT_QUESTS) {
    if (save.completedQuests.includes(q.id)) continue;
    let met = false;
    switch (q.metric) {
      case 'perfect_pickup':
        met = save.lifetimePerfectWaves >= q.target;
        break;
      case 'tier4_merge':
        met = save.lifetimeTier4Merges >= q.target;
        break;
      case 'max_combo':
        met = state.maxCombo >= q.target;
        break;
      case 'barrels_exploded':
        met = save.lifetimeBarrels >= q.target;
        break;
      case 'seals_run':
        met = save.lifetimeSeals >= q.target;
        break;
      case 'endless_wave':
        met = state.isEndless && completedWaves >= q.target;
        break;
      case 'hero_wave10':
        met = state.heroId === q.heroId && completedWaves >= q.target;
        break;
      case 'unarmed_clear':
        met = save.unarmedClears >= q.target;
        break;
      case 'pacifist_trial':
        met = save.pacifistTrials >= q.target;
        break;
      case 'slime_titan_clear':
        met = save.slimeTitanClears >= q.target;
        break;
      case 'cyber_ascension':
        met = save.cyberAscensions >= q.target;
        break;
      case 'reaper_pact_clear':
        met = save.reaperPactClears >= q.target;
        break;
      case 'golem_expedition':
        met = Math.max(save.golemExpeditions, save.clearedMaps20.length) >= q.target;
        break;
      case 'flawless_wave':
        met = save.flawlessWaves >= q.target;
        break;
      case 'hoarder_run':
        met = save.hoarderRuns >= q.target;
        break;
      case 'bare_survival':
        met = save.bareSurvivalClears >= q.target;
        break;
      case 'hell_expedition':
        met = save.hellExpeditionClears >= q.target;
        break;
    }
    if (met) {
      save.completedQuests.push(q.id);
      rewards.push({ questId: q.id, name: q.name, shards: q.rewardShards, category: 'achievement' });
    }
  }

  // 3. Repeatable Active Bounties
  const diffBountyBonus =
    state.difficultyId === 'hell'
      ? 1.35
      : state.difficultyId === 'unarmed'
      ? 1.25
      : state.difficultyId === 'nightmare'
      ? 1.18
      : 1.0;
  const keptBounties: BountySlot[] = [];
  const replacedIds: string[] = [];

  for (const slot of save.activeBounties) {
    const q = getQuestById(slot.questId);
    if (!q) continue;

    let delta = 0;
    if (q.metric === 'kills_run') delta = state.kills;
    else if (q.metric === 'elites_run') delta = state.elitesKilled;
    else if (q.metric === 'shrines_run') delta = state.shrinesActivated;
    else if (q.metric === 'barrels_exploded') delta = state.barrelsExploded;
    else if (q.metric === 'goblins_run') delta = state.goblinsKilled;
    else if (q.metric === 'seals_run') delta = state.sealsCompleted;

    slot.progress += delta;
    if (slot.progress >= slot.target) {
      const shards = Math.round(q.rewardShards * diffBountyBonus);
      rewards.push({ questId: q.id, name: q.name, shards, category: 'bounty' });
      replacedIds.push(q.id);
    } else {
      keptBounties.push(slot);
    }
  }

  if (keptBounties.length < 3) {
    const existingIds = [...keptBounties.map((b) => b.questId), ...replacedIds];
    const replacements = pickFreshBounties(existingIds, 3 - keptBounties.length);
    save.activeBounties = [...keptBounties, ...replacements];
  } else {
    save.activeBounties = keptBounties;
  }

  const newlyUnlockedHeroIds = reconcileHeroUnlocks(save);
  const { newlyUnlockedWeaponIds, newlyUnlockedRelicIds, newlyUnlockedBlessingIds } = reconcileContentUnlocks(save);
  const totalShards = rewards.reduce((sum, r) => sum + r.shards, 0);
  save.soulShards += totalShards;
  saveMetaSave(save);
  return {
    totalShards,
    rewards,
    newlyUnlockedHeroIds,
    newlyUnlockedWeaponIds,
    newlyUnlockedRelicIds,
    newlyUnlockedBlessingIds
  };
}
