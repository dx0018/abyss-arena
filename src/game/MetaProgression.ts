import { DifficultyId, getDifficultyById, MetaSaveData, PlayerStats } from '../types';
import { getTalentUpgradeCost, META_TALENTS } from '../data/talents';

const STORAGE_KEY = 'abyss_arena_meta_v2';

function defaultSave(): MetaSaveData {
  return {
    soulShards: 30,
    talents: {},
    bestWaveByMap: {},
    clearedMaps: [],
    totalRuns: 0,
    totalKills: 0
  };
}

export function loadMetaSave(): MetaSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<MetaSaveData>;
    return {
      soulShards: typeof parsed.soulShards === 'number' ? parsed.soulShards : 30,
      talents: parsed.talents && typeof parsed.talents === 'object' ? parsed.talents : {},
      bestWaveByMap: parsed.bestWaveByMap && typeof parsed.bestWaveByMap === 'object' ? parsed.bestWaveByMap : {},
      clearedMaps: Array.isArray(parsed.clearedMaps) ? parsed.clearedMaps : [],
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0
    };
  } catch {
    return defaultSave();
  }
}

export function saveMetaSave(data: MetaSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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

export function recordRunResult(
  save: MetaSaveData,
  mapId: string,
  difficultyId: DifficultyId,
  waveReached: number,
  kills: number,
  elitesKilled: number,
  victory: boolean
): number {
  const diff = getDifficultyById(difficultyId);
  const baseEarned =
    waveReached * 10 +
    Math.floor(kills * 0.25) +
    elitesKilled * 16 +
    (victory ? 70 : 0);
  const earned = Math.round(baseEarned * diff.soulRewardMult);

  save.soulShards += earned;
  save.totalRuns += 1;
  save.totalKills += kills;
  save.bestWaveByMap[mapId] = Math.max(save.bestWaveByMap[mapId] ?? 0, waveReached);
  if (victory && !save.clearedMaps.includes(mapId)) {
    save.clearedMaps.push(mapId);
  }
  saveMetaSave(save);
  return earned;
}
