import {
  DEFAULT_BASE_STATS,
  DifficultyId,
  MetaSaveData,
  PlayerStats,
  RelicSpecial,
  RunState,
  ShopOffer,
  Tier,
  UpgradeCard,
  WeaponInstance
} from '../types';
import { getHeroById } from '../data/heroes';
import { getMapById } from '../data/maps';
import { getWeaponById, getWeaponPrice, getWeaponSellValue, WEAPONS } from '../data/weapons';
import { getRelicById, RELICS } from '../data/relics';
import { evaluateSynergies } from '../data/synergies';
import { rollTier } from '../data/upgrades';
import { computeTalentBonuses } from './MetaProgression';

let uidSeq = 1;
export function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

export const MAX_WEAPONS = 6;

export function createInitialRunState(
  heroId: string,
  mapId: string,
  difficultyId: DifficultyId,
  metaSave: MetaSaveData,
  muted = false
): RunState {
  const hero = getHeroById(heroId);
  const map = getMapById(mapId);
  const talentBonuses = computeTalentBonuses(metaSave);

  const baseStats: PlayerStats = { ...DEFAULT_BASE_STATS };
  for (const [k, v] of Object.entries(hero.baseStatMods)) {
    const key = k as keyof PlayerStats;
    if (typeof v === 'number') {
      baseStats[key] += v;
    }
  }
  for (const [k, v] of Object.entries(talentBonuses.statMods)) {
    const key = k as keyof PlayerStats;
    if (typeof v === 'number') {
      baseStats[key] += v;
    }
  }

  const startWeapon: WeaponInstance = {
    uid: nextUid('wpn'),
    defId: hero.startWeaponId,
    tier: 1
  };

  const startGold = 24 + talentBonuses.startGold;

  return {
    heroId: hero.id,
    mapId: map.id,
    difficultyId,
    wave: 1,
    totalWaves: map.totalWaves,
    gold: startGold,
    totalGoldEarned: startGold,
    level: 1,
    xp: 0,
    xpToNext: 24,
    pendingLevelUps: 0,
    pendingChestBonuses: 0,
    hp: baseStats.maxHp,
    mp: baseStats.maxMp,
    baseStats,
    bonusStats: {},
    weapons: [startWeapon],
    relics: {},
    kills: 0,
    elitesKilled: 0,
    damageDealt: 0,
    maxCombo: 0,
    elapsedSeconds: 0,
    aimMode: 'auto',
    muted,
    shopOffers: [],
    shopRerollCost: 6
  };
}

export function computeEffectiveStats(state: RunState): PlayerStats {
  const stats: PlayerStats = { ...state.baseStats };

  for (const [k, v] of Object.entries(state.bonusStats)) {
    const key = k as keyof PlayerStats;
    if (typeof v === 'number') stats[key] += v;
  }

  for (const [relicId, count] of Object.entries(state.relics)) {
    if (count <= 0) continue;
    const relic = getRelicById(relicId);
    for (const [k, v] of Object.entries(relic.statMods)) {
      const key = k as keyof PlayerStats;
      if (typeof v === 'number') stats[key] += v * count;
    }
  }

  const synergies = evaluateSynergies(state.weapons);
  for (const syn of synergies) {
    if (syn.activeTierIndex < 0) continue;
    const bonus = syn.def.bonuses[syn.activeTierIndex];
    for (const [k, v] of Object.entries(bonus.statMods)) {
      const key = k as keyof PlayerStats;
      if (typeof v === 'number') stats[key] += v;
    }
  }

  stats.maxHp = Math.max(35, Math.round(stats.maxHp));
  stats.hpRegen = Math.max(0, Number(stats.hpRegen.toFixed(1)));
  stats.maxMp = Math.max(50, Math.round(stats.maxMp));
  stats.mpRegen = Math.max(1.2, Number(stats.mpRegen.toFixed(1)));
  stats.moveSpeed = Math.max(135, Math.min(440, Math.round(stats.moveSpeed)));
  stats.critChance = Math.max(0, Math.min(90, Math.round(stats.critChance)));
  stats.critDamage = Math.max(125, Math.round(stats.critDamage));
  stats.dodge = Math.max(0, Math.min(60, Math.round(stats.dodge)));
  stats.lifesteal = Math.max(0, Math.min(55, Math.round(stats.lifesteal)));
  stats.cooldownReduction = Math.max(0, Math.min(55, Math.round(stats.cooldownReduction)));
  stats.attackSpeedPct = Math.max(-40, Math.min(260, Math.round(stats.attackSpeedPct)));
  stats.pickupRange = Math.max(70, Math.round(stats.pickupRange + Math.max(0, stats.luck) * 0.85));

  return stats;
}

export function hasRelicSpecial(state: RunState, special: RelicSpecial): number {
  let count = 0;
  for (const [relicId, qty] of Object.entries(state.relics)) {
    if (qty <= 0) continue;
    const relic = getRelicById(relicId);
    if (relic.special === special) count += qty;
  }
  return count;
}

export function applyUpgradeCard(state: RunState, card: UpgradeCard): void {
  const prev = state.bonusStats[card.statKey] ?? 0;
  state.bonusStats[card.statKey] = Number((prev + card.amount).toFixed(2));
  const eff = computeEffectiveStats(state);
  if (card.statKey === 'maxHp') {
    state.hp = Math.min(eff.maxHp, state.hp + card.amount);
  }
  if (card.statKey === 'maxMp') {
    state.mp = Math.min(eff.maxMp, state.mp + card.amount);
  }
}

export function grantXp(state: RunState, amount: number): boolean {
  state.xp += amount;
  let leveled = false;
  while (state.xp >= state.xpToNext) {
    state.xp -= state.xpToNext;
    state.level += 1;
    state.pendingLevelUps += 1;
    state.xpToNext = Math.round(24 + state.level * 15 + Math.pow(state.level, 1.42) * 3.8);
    const eff = computeEffectiveStats(state);
    state.hp = Math.min(eff.maxHp, state.hp + Math.round(eff.maxHp * 0.06));
    state.mp = Math.min(eff.maxMp, state.mp + Math.round(eff.maxMp * 0.18));
    leveled = true;
  }
  return leveled;
}

export function generateShopOffers(state: RunState, preserveLocked = true): void {
  const eff = computeEffectiveStats(state);
  const kept = preserveLocked
    ? state.shopOffers.filter((o) => o.locked && !o.purchased)
    : [];

  const needed = 4 - kept.length;
  const fresh: ShopOffer[] = [];
  const usedKeys = new Set(kept.map((o) => `${o.kind}_${o.itemId}`));

  const needWeapons = state.weapons.length < 4;
  const needsHealingPotion =
    state.hp < eff.maxHp * 0.78 && !kept.some((o) => o.kind === 'potion');

  for (let i = 0; i < needed; i++) {
    // Offer a tactical Crimson Healing Potion in the last slot when player took damage!
    if (needsHealingPotion && i === needed - 1) {
      fresh.push({
        uid: nextUid('offer'),
        kind: 'potion',
        itemId: 'crimson_potion',
        tier: 2,
        price: 12 + state.wave * 2,
        locked: false,
        purchased: false
      });
      continue;
    }

    const rollWeapon = needWeapons ? i < 2 || Math.random() < 0.6 : Math.random() < 0.56;
    if (rollWeapon) {
      let chosen = WEAPONS[Math.floor(Math.random() * WEAPONS.length)];
      if (state.weapons.length > 0 && Math.random() < 0.28) {
        const owned = state.weapons[Math.floor(Math.random() * state.weapons.length)];
        chosen = getWeaponById(owned.defId);
      }
      const tier = rollTier(state.wave, eff.luck);
      const waveScale = 1 + (state.wave - 1) * 0.05;
      const price = Math.round(getWeaponPrice(chosen, tier) * waveScale);
      fresh.push({
        uid: nextUid('offer'),
        kind: 'weapon',
        itemId: chosen.id,
        tier,
        price,
        locked: false,
        purchased: false
      });
    } else {
      const targetTier = rollTier(state.wave, eff.luck);
      const tierPool = RELICS.filter((r) => r.tier <= targetTier && !usedKeys.has(`relic_${r.id}`));
      const exactTierPool = tierPool.filter((r) => r.tier === targetTier);
      const pool = exactTierPool.length > 0 ? exactTierPool : tierPool.length > 0 ? tierPool : RELICS;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      usedKeys.add(`relic_${chosen.id}`);
      const waveScale = 1 + (state.wave - 1) * 0.05;
      fresh.push({
        uid: nextUid('offer'),
        kind: 'relic',
        itemId: chosen.id,
        tier: chosen.tier,
        price: Math.round(chosen.price * waveScale),
        locked: false,
        purchased: false
      });
    }
  }

  state.shopOffers = [...kept, ...fresh];
}

export function canMergeWeaponWithOffer(state: RunState, defId: string, tier: Tier): WeaponInstance | undefined {
  if (tier >= 4) return undefined;
  return state.weapons.find((w) => w.defId === defId && w.tier === tier);
}

export function buyShopOffer(
  state: RunState,
  offerUid: string
): { ok: boolean; reason?: string; merged?: boolean; healed?: number } {
  const offer = state.shopOffers.find((o) => o.uid === offerUid);
  if (!offer || offer.purchased) return { ok: false, reason: '商品已售出' };
  if (state.gold < offer.price) return { ok: false, reason: '金币不足' };

  if (offer.kind === 'potion') {
    const eff = computeEffectiveStats(state);
    if (state.hp >= eff.maxHp) return { ok: false, reason: '当前生命值已满' };
    state.gold -= offer.price;
    const heal = Math.round(eff.maxHp * 0.45);
    state.hp = Math.min(eff.maxHp, state.hp + heal);
    offer.purchased = true;
    offer.locked = false;
    return { ok: true, healed: heal };
  }

  if (offer.kind === 'weapon') {
    if (state.weapons.length >= MAX_WEAPONS) {
      const mergeTarget = canMergeWeaponWithOffer(state, offer.itemId, offer.tier);
      if (!mergeTarget) {
        return { ok: false, reason: '武器槽已满(6/6)，可出售或合成同阶武器' };
      }
      state.gold -= offer.price;
      mergeTarget.tier = (mergeTarget.tier + 1) as Tier;
      offer.purchased = true;
      offer.locked = false;
      return { ok: true, merged: true };
    }
    state.gold -= offer.price;
    state.weapons.push({
      uid: nextUid('wpn'),
      defId: offer.itemId,
      tier: offer.tier
    });
    offer.purchased = true;
    offer.locked = false;
    return { ok: true, merged: false };
  } else {
    state.gold -= offer.price;
    state.relics[offer.itemId] = (state.relics[offer.itemId] ?? 0) + 1;
    const relic = getRelicById(offer.itemId);
    const eff = computeEffectiveStats(state);
    state.hp = Math.min(eff.maxHp, Math.max(1, state.hp + (relic.statMods.maxHp ?? 0)));
    state.mp = Math.min(eff.maxMp, Math.max(0, state.mp + (relic.statMods.maxMp ?? 0)));
    offer.purchased = true;
    offer.locked = false;
    return { ok: true };
  }
}

export function findMergePartner(state: RunState, weaponUid: string): WeaponInstance | undefined {
  const src = state.weapons.find((w) => w.uid === weaponUid);
  if (!src || src.tier >= 4) return undefined;
  return state.weapons.find((w) => w.uid !== src.uid && w.defId === src.defId && w.tier === src.tier);
}

export function mergeOwnedWeapon(state: RunState, weaponUid: string): boolean {
  const src = state.weapons.find((w) => w.uid === weaponUid);
  const partner = findMergePartner(state, weaponUid);
  if (!src || !partner) return false;
  src.tier = (src.tier + 1) as Tier;
  state.weapons = state.weapons.filter((w) => w.uid !== partner.uid);
  const eff = computeEffectiveStats(state);
  state.hp = Math.min(eff.maxHp, state.hp);
  state.mp = Math.min(eff.maxMp, state.mp);
  return true;
}

export function autoMergeAllWeapons(state: RunState): number {
  let mergedCount = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (const w of state.weapons) {
      if (w.tier < 4 && findMergePartner(state, w.uid)) {
        if (mergeOwnedWeapon(state, w.uid)) {
          mergedCount += 1;
          changed = true;
          break;
        }
      }
    }
  }
  return mergedCount;
}

export function sellOwnedWeapon(state: RunState, weaponUid: string): { ok: boolean; value: number } {
  if (state.weapons.length <= 1) return { ok: false, value: 0 };
  const target = state.weapons.find((w) => w.uid === weaponUid);
  if (!target) return { ok: false, value: 0 };
  const def = getWeaponById(target.defId);
  const value = getWeaponSellValue(def, target.tier);
  state.gold += value;
  state.weapons = state.weapons.filter((w) => w.uid !== weaponUid);
  const eff = computeEffectiveStats(state);
  state.hp = Math.min(eff.maxHp, state.hp);
  state.mp = Math.min(eff.maxMp, state.mp);
  return { ok: true, value };
}

export function rerollShop(state: RunState): boolean {
  if (state.gold < state.shopRerollCost) return false;
  state.gold -= state.shopRerollCost;
  state.shopRerollCost = Math.min(45, state.shopRerollCost + 3);
  generateShopOffers(state, true);
  return true;
}

export function toggleLockOffer(state: RunState, offerUid: string): void {
  const offer = state.shopOffers.find((o) => o.uid === offerUid);
  if (!offer || offer.purchased) return;
  offer.locked = !offer.locked;
}

export function openFreeChestReward(state: RunState): { relicId: string; bonusGold: number } {
  const eff = computeEffectiveStats(state);
  const tier = Math.max(2, rollTier(state.wave + 2, eff.luck + 22)) as Tier;
  const pool = RELICS.filter((r) => r.tier === tier && !r.cursed);
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? RELICS[0];
  state.relics[chosen.id] = (state.relics[chosen.id] ?? 0) + 1;
  const newEff = computeEffectiveStats(state);
  if (chosen.statMods.maxHp && chosen.statMods.maxHp > 0) {
    state.hp = Math.min(newEff.maxHp, state.hp + chosen.statMods.maxHp);
  }
  if (chosen.statMods.maxMp && chosen.statMods.maxMp > 0) {
    state.mp = Math.min(newEff.maxMp, state.mp + chosen.statMods.maxMp);
  }
  const bonusGold = 18 + state.wave * 4;
  state.gold += bonusGold;
  state.totalGoldEarned += bonusGold;
  return { relicId: chosen.id, bonusGold };
}
