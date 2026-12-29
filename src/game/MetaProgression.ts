import {
  BountySlot,
  CompletedQuestReward,
  DifficultyId,
  HeroDef,
  MetaSaveData,
  PlayerStats,
  RunState
} from '../types';
import { getTalentUpgradeCost, META_TALENTS } from '../data/talents';
import { ACHIEVEMENT_QUESTS, BOUNTY_POOL, getQuestById, MILESTONE_QUESTS } from '../data/quests';
import { HEROES } from '../data/heroes';

export const STARTER_HERO_IDS = ['paladin', 'archmage', 'ranger', 'assassin'];

const STORAGE_KEY_V3 = 'abyss_arena_meta_v3';
const STORAGE_KEY_V2 = 'abyss_arena_meta_v2';

const DIFF_RANK: Record<DifficultyId, number> = {
  normal: 0,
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
    bestCombo: 0,
    lifetimeElites: 0,
    lifetimePerfectWaves: 0,
    lifetimeTier4Merges: 0,
    lifetimeBarrels: 0,
    lifetimeShrines: 0,
    lifetimeSeals: 0,
    totalRuns: 0,
    totalKills: 0
  };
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
      current = save.lifetimePerfectWaves + (save.completedQuests.includes('ach_perfect_pickup') ? 1 : 0);
      break;
    case 'lifetime_shrines':
      current = save.lifetimeShrines;
      break;
    case 'lifetime_elites':
      current = save.lifetimeElites;
      break;
    case 'tier4_merge':
      current = save.lifetimeTier4Merges + (save.completedQuests.includes('ach_first_t4') ? 1 : 0);
      break;
    case 'lifetime_seals':
      current = save.lifetimeSeals;
      break;
    case 'completed_quests':
      current = save.completedQuests.length;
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
        bestCombo: typeof p.bestCombo === 'number' ? p.bestCombo : 0,
        lifetimeElites: typeof p.lifetimeElites === 'number' ? p.lifetimeElites : 0,
        lifetimePerfectWaves: typeof p.lifetimePerfectWaves === 'number' ? p.lifetimePerfectWaves : 0,
        lifetimeTier4Merges: typeof p.lifetimeTier4Merges === 'number' ? p.lifetimeTier4Merges : 0,
        lifetimeBarrels: typeof p.lifetimeBarrels === 'number' ? p.lifetimeBarrels : 0,
        lifetimeShrines: typeof p.lifetimeShrines === 'number' ? p.lifetimeShrines : 0,
        lifetimeSeals: typeof p.lifetimeSeals === 'number' ? p.lifetimeSeals : 0,
        totalRuns: typeof p.totalRuns === 'number' ? p.totalRuns : 0,
        totalKills: typeof p.totalKills === 'number' ? p.totalKills : 0
      };
      // Retroactively unlock heroes if existing save already earned them
      const retro = reconcileHeroUnlocks(save);
      if (retro.length > 0) saveMetaSave(save);
      return save;
    }

    // Smooth migration from V2: preserve run history & cleared badges, reset economy to V5 Quest Shards!
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    const fresh = defaultSave();
    if (rawV2) {
      const old = JSON.parse(rawV2) as Partial<MetaSaveData>;
      fresh.bestWaveByMap = old.bestWaveByMap && typeof old.bestWaveByMap === 'object' ? old.bestWaveByMap : {};
      fresh.clearedMaps = Array.isArray(old.clearedMaps) ? old.clearedMaps : [];
      fresh.totalRuns = typeof old.totalRuns === 'number' ? old.totalRuns : 0;
      fresh.totalKills = typeof old.totalKills === 'number' ? old.totalKills : 0;
      reconcileHeroUnlocks(fresh);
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

/**
 * V5 Quest & Bounty Driven Soul Shard Evaluation!
 * Shards are NO LONGER handed out freely in bulk every run; instead players earn them via:
 * 1) Difficulty-scaled Wave Survival Milestones (Wave 5 / 10 / 15 / 20)
 * 2) One-time Mastery Achievements (Perfect Pickup, Tier-4 Forge, Hero Clears, Combo, Endless 25)
 * 3) Rotating Repeatable Bounties (3 active slots, auto-refreshed upon completion)
 */
export function evaluateRunQuestsAndSave(
  save: MetaSaveData,
  state: RunState,
  victory: boolean
): { totalShards: number; rewards: CompletedQuestReward[]; newlyUnlockedHeroIds: string[] } {
  const rewards: CompletedQuestReward[] = [];
  const completedWaves = victory ? state.wave : Math.max(0, state.wave - 1);
  const runDiffRank = DIFF_RANK[state.difficultyId];

  save.totalRuns += 1;
  save.totalKills += state.kills;
  save.bestCombo = Math.max(save.bestCombo, state.maxCombo);
  save.lifetimeElites += state.elitesKilled;
  if (state.hadPerfectPickupWave) save.lifetimePerfectWaves += 1;
  if (state.mergedTier4) save.lifetimeTier4Merges += 1;
  save.lifetimeBarrels += state.barrelsExploded;
  save.lifetimeShrines += state.shrinesActivated;
  save.lifetimeSeals += state.sealsCompleted;
  save.bestWaveByMap[state.mapId] = Math.max(save.bestWaveByMap[state.mapId] ?? 0, state.wave);

  if (completedWaves >= 10 && !save.clearedMaps.includes(state.mapId)) {
    save.clearedMaps.push(state.mapId);
  }
  if (completedWaves >= 20 && !save.clearedMaps20.includes(state.mapId)) {
    save.clearedMaps20.push(state.mapId);
  }

  // 1. Wave Survival Milestones (clearing higher difficulty also unlocks lower difficulty milestones!)
  for (const q of MILESTONE_QUESTS) {
    if (save.completedQuests.includes(q.id)) continue;
    const reqDiff = q.difficultyId ? DIFF_RANK[q.difficultyId] : 0;
    if (runDiffRank >= reqDiff && completedWaves >= q.target) {
      save.completedQuests.push(q.id);
      rewards.push({ questId: q.id, name: q.name, shards: q.rewardShards, category: 'milestone' });
    }
  }

  // 2. One-Time Achievements
  for (const q of ACHIEVEMENT_QUESTS) {
    if (save.completedQuests.includes(q.id)) continue;
    let met = false;
    switch (q.metric) {
      case 'perfect_pickup':
        met = state.hadPerfectPickupWave;
        break;
      case 'tier4_merge':
        met = state.mergedTier4;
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
    }
    if (met) {
      save.completedQuests.push(q.id);
      rewards.push({ questId: q.id, name: q.name, shards: q.rewardShards, category: 'achievement' });
    }
  }

  // 3. Repeatable Active Bounties (progress accumulates across runs; completed slots rotate immediately!)
  const diffBountyBonus = state.difficultyId === 'hell' ? 1.35 : state.difficultyId === 'nightmare' ? 1.18 : 1.0;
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
  const totalShards = rewards.reduce((sum, r) => sum + r.shards, 0);
  save.soulShards += totalShards;
  saveMetaSave(save);
  return { totalShards, rewards, newlyUnlockedHeroIds };
}
