import {
  AbyssPactOption,
  DEFAULT_BASE_STATS,
  DifficultyId,
  ENCHANTS,
  EnchantId,
  MetaSaveData,
  PlayerStats,
  RelicSpecial,
  RunModeId,
  RunState,
  ShopOffer,
  Tier,
  UpgradeCard,
  WeaponEnchant,
  WeaponInstance
} from '../types';
import { getHeroById } from '../data/heroes';
import { getMapById } from '../data/maps';
import { getWeaponById, getWeaponPrice, getWeaponSellValue, WEAPONS } from '../data/weapons';
import { getRelicById, RELICS } from '../data/relics';
import { evaluateSynergies } from '../data/synergies';
import { rollTier } from '../data/upgrades';
import { computeTalentBonuses, isBlessingUnlocked, isRelicUnlocked, isWeaponUnlocked, loadMetaSave } from './MetaProgression';

let uidSeq = 1;
export function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

export const MAX_WEAPONS = 6;

export function getMaxWeapons(state: RunState): number {
  if (state.unarmedChallenge) return 0;
  const cap = getHeroById(state.heroId).maxWeapons;
  return typeof cap === 'number' ? cap : MAX_WEAPONS;
}

export function isWeaponAllowedForHero(heroId: string, weaponId: string, unarmedChallenge = false): boolean {
  if (unarmedChallenge) return false;
  const hero = getHeroById(heroId);
  if (hero.maxWeapons === 0) return false;
  if (!hero.bannedWeaponCategories || hero.bannedWeaponCategories.length === 0) return true;
  const wpn = getWeaponById(weaponId);
  return !hero.bannedWeaponCategories.includes(wpn.category);
}

export function createInitialRunState(
  heroId: string,
  mapId: string,
  difficultyId: DifficultyId,
  runMode: RunModeId,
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

  const isZeroWeapons = difficultyId === 'unarmed' || hero.maxWeapons === 0;
  // Unarmed Difficulty grants built-in Martial Chi Aura so every hero is fun & viable without weapons!
  if (difficultyId === 'unarmed') {
    baseStats.cooldownReduction += 20;
    baseStats.mpRegen += 1.2;
  }

  // Apply Permanent Mastery Blessings earned from Expeditions & Conquests!
  const hasAbyssCrown = isBlessingUnlocked(metaSave, 'blessing_abyss_crown');
  const hasStarterRelic = isBlessingUnlocked(metaSave, 'blessing_expedition_starter');
  const hasFreeForge = isBlessingUnlocked(metaSave, 'blessing_free_forge');
  const hasRealmWalker = isBlessingUnlocked(metaSave, 'blessing_realm_walker');

  if (hasAbyssCrown) {
    baseStats.luck += 10;
  }

  const startRelics: Record<string, number> = {};
  if (hasStarterRelic) {
    const t1Pool = RELICS.filter((r) => r.tier === 1 && !r.cursed && isRelicUnlocked(metaSave, r));
    const bonusRelic = t1Pool[Math.floor(Math.random() * t1Pool.length)];
    if (bonusRelic) {
      startRelics[bonusRelic.id] = 1;
    }
  }

  const startWeapons: WeaponInstance[] = isZeroWeapons
    ? []
    : [
        {
          uid: nextUid('wpn'),
          defId: hero.startWeaponId,
          tier: 1
        }
      ];

  const startGold = 24 + talentBonuses.startGold + (hero.startGoldBonus ?? 0) + (hasAbyssCrown ? 15 : 0);
  const totalWaves = runMode === 'expedition_20' ? 20 : map.totalWaves;

  const initState: RunState = {
    heroId: hero.id,
    mapId: map.id,
    difficultyId,
    runMode,
    unarmedChallenge: isZeroWeapons,
    usedWeaponInRun: startWeapons.length > 0,
    isEndless: false,
    wave: 1,
    totalWaves,
    gold: startGold,
    totalGoldEarned: startGold,
    totalGoldLost: 0,
    totalXpCollected: 0,
    totalXpLost: 0,
    bankedScavengerGold: 0,
    lastWaveReport: null,
    level: 1,
    xp: 0,
    xpToNext: 32,
    pendingLevelUps: 0,
    pendingChestBonuses: 0,
    pendingPactEvent: false,
    hp: baseStats.maxHp,
    shield: 0,
    mp: baseStats.maxMp,
    baseStats,
    bonusStats: {},
    pactEnemySpeedBonus: 0,
    pactEnemyDmgBonus: 0,
    weapons: startWeapons,
    relics: startRelics,
    kills: 0,
    enemiesSpawned: 0,
    elitesKilled: 0,
    barrelsExploded: 0,
    shrinesActivated: 0,
    goblinsKilled: 0,
    sealsCompleted: 0,
    mergedTier4: false,
    hadPerfectPickupWave: false,
    perfectPickupWavesInRun: 0,
    enchantsForgedInRun: 0,
    pactsAcceptedInRun: 0,
    peakMaxHpInRun: baseStats.maxHp,
    peakAttackSpeedInRun: baseStats.attackSpeedPct,
    peakGoldInRun: startGold,
    hadFlawlessWave: false,
    killedBossUnder15PctHp: false,
    damageDealt: 0,
    damageBySource: {},
    waveDamageBySource: {},
    maxCombo: 0,
    elapsedSeconds: 0,
    aimMode: 'auto',
    muted,
    shopOffers: [],
    shopRerollCost: 6,
    revivesUsed: 0,
    shopAdClaimUsedWave: 0,
    shopAdGoldUsedWave: 0,
    shopAdRerollUsedWave: 0,
    shopAdForgeUsedWave: 0,
    freeEnchantAvailable: hasFreeForge,
    freeRerollUsedWave: 0,
    waveRecoveryRatio: hasRealmWalker ? 0.52 : 0.4,
    masteryLuckBonus: hasAbyssCrown ? 10 : 0
  };
  const effInit = computeEffectiveStats(initState);
  initState.hp = effInit.maxHp;
  initState.mp = effInit.maxMp;
  return initState;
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

  for (const w of state.weapons) {
    if (w.enchant && w.enchant.id === 'vampiric') {
      stats.lifesteal += ENCHANTS.vampiric.valuesByTier[w.enchant.tier];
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

  const hero = getHeroById(state.heroId);
  // Gambler passive: every 50 Gold held grants +4% Damage (up to +40%)
  if (hero.specialTrait === 'gambler_gold') {
    const goldBonus = Math.min(40, Math.floor(state.gold / 50) * 4);
    stats.damagePct += goldBonus;
  }
  // Reaper passive: every 10 kills permanently grants +1% Damage (up to +60%)
  if (hero.specialTrait === 'reaper_execute') {
    const killBonus = Math.min(60, Math.floor(state.kills / 10));
    stats.damagePct += killBonus;
  }

  stats.maxHp = Math.max(35, Math.round(stats.maxHp));
  stats.hpRegen = hero.disableHpRegen ? 0 : Math.max(0, Number(stats.hpRegen.toFixed(1)));
  stats.maxMp = Math.max(40, Math.round(stats.maxMp));
  stats.mpRegen = Math.max(0.6, Number(stats.mpRegen.toFixed(1)));
  stats.armor = Math.max(-12, Math.min(60, Math.round(stats.armor)));
  stats.damagePct = Math.max(-65, Math.round(stats.damagePct));
  stats.rangePct = Math.max(-35, Math.min(200, Math.round(stats.rangePct)));
  stats.moveSpeed = Math.max(140, Math.min(450, Math.round(stats.moveSpeed)));
  stats.critChance = hero.disableCrit ? 0 : Math.max(0, Math.min(92, Math.round(stats.critChance)));
  stats.critDamage = Math.max(125, Math.round(stats.critDamage));
  stats.dodge = hero.disableDodge ? 0 : Math.max(0, Math.min(60, Math.round(stats.dodge)));
  stats.lifesteal = hero.disableLifesteal ? 0 : Math.max(0, Math.min(55, Math.round(stats.lifesteal)));
  const cdrCap = Math.max(hero.maxCdrCap ?? 45, state.difficultyId === 'unarmed' ? 58 : 45);
  stats.cooldownReduction = Math.max(0, Math.min(cdrCap, Math.round(stats.cooldownReduction)));
  stats.attackSpeedPct = Math.max(-40, Math.min(280, Math.round(stats.attackSpeedPct)));
  stats.pickupRange = Math.max(70, Math.round(stats.pickupRange + Math.max(0, stats.luck) * 0.75));

  state.peakMaxHpInRun = Math.max(state.peakMaxHpInRun, stats.maxHp);
  state.peakAttackSpeedInRun = Math.max(state.peakAttackSpeedInRun, stats.attackSpeedPct);
  state.peakGoldInRun = Math.max(state.peakGoldInRun, state.gold);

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
    state.xpToNext = Math.round(32 + state.level * 22 + Math.pow(state.level, 1.56) * 5.2);
    const eff = computeEffectiveStats(state);
    state.hp = Math.min(eff.maxHp, state.hp + Math.round(eff.maxHp * 0.06));
    state.mp = Math.min(eff.maxMp, state.mp + Math.round(eff.maxMp * 0.1));
    leveled = true;
  }
  return leveled;
}

export function generateShopOffers(state: RunState, preserveLocked = true, metaSave?: MetaSaveData): void {
  const save = metaSave ?? loadMetaSave();
  const eff = computeEffectiveStats(state);
  const kept = preserveLocked
    ? state.shopOffers.filter((o) => o.locked && !o.purchased)
    : [];

  const needed = 4 - kept.length;
  const fresh: ShopOffer[] = [];
  const usedKeys = new Set(kept.map((o) => `${o.kind}_${o.itemId}`));

  const heroMaxWpn = getMaxWeapons(state);
  const allowedWeapons = WEAPONS.filter(
    (w) => isWeaponAllowedForHero(state.heroId, w.id, state.unarmedChallenge) && isWeaponUnlocked(save, w)
  );
  const unlockedRelics = RELICS.filter((r) => isRelicUnlocked(save, r));
  const canRollWeapons = heroMaxWpn > 0 && allowedWeapons.length > 0;
  const needWeapons = canRollWeapons && state.weapons.length < Math.min(4, heroMaxWpn);
  const needsHealingPotion =
    state.hp < eff.maxHp * 0.78 && !kept.some((o) => o.kind === 'potion');

  for (let i = 0; i < needed; i++) {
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

    const rollWeapon = canRollWeapons && (needWeapons ? i < 2 || Math.random() < 0.6 : Math.random() < 0.56);
    if (rollWeapon) {
      const freshWeapons = allowedWeapons.filter((w) => !usedKeys.has(`weapon_${w.id}`));
      const wpnPool = freshWeapons.length > 0 ? freshWeapons : allowedWeapons;
      let chosen = wpnPool[Math.floor(Math.random() * wpnPool.length)];
      if (state.weapons.length > 0 && Math.random() < 0.3) {
        const ownedCandidates = state.weapons
          .map((ow) => getWeaponById(ow.defId))
          .filter(
            (def) =>
              isWeaponAllowedForHero(state.heroId, def.id, state.unarmedChallenge) &&
              isWeaponUnlocked(save, def) &&
              !usedKeys.has(`weapon_${def.id}`)
          );
        if (ownedCandidates.length > 0) {
          chosen = ownedCandidates[Math.floor(Math.random() * ownedCandidates.length)];
        }
      }
      usedKeys.add(`weapon_${chosen.id}`);
      const tier = rollTier(state.wave, eff.luck);
      const waveScale = 1 + (state.wave - 1) * 0.075;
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
      const tierPool = unlockedRelics.filter((r) => r.tier <= targetTier && !usedKeys.has(`relic_${r.id}`));
      const exactTierPool = tierPool.filter((r) => r.tier === targetTier);
      const pool =
        exactTierPool.length > 0
          ? exactTierPool
          : tierPool.length > 0
          ? tierPool
          : unlockedRelics.filter((r) => r.tier <= Math.max(1, targetTier));
      const chosen = pool[Math.floor(Math.random() * pool.length)] ?? unlockedRelics[0] ?? RELICS[0];
      usedKeys.add(`relic_${chosen.id}`);
      const waveScale = 1 + (state.wave - 1) * 0.075;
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

export function getReviveCosts(wave: number, revivesUsed: number): { goldCost: number; shardCost: number } {
  if (revivesUsed <= 0) {
    return {
      goldCost: 28 + wave * 6,
      shardCost: 20
    };
  }
  return {
    goldCost: 58 + wave * 11,
    shardCost: 45
  };
}

export function buyShopOffer(
  state: RunState,
  offerUid: string,
  freeByAd = false
): { ok: boolean; reason?: string; merged?: boolean; healed?: number } {
  const offer = state.shopOffers.find((o) => o.uid === offerUid);
  if (!offer || offer.purchased) return { ok: false, reason: '商品已售出' };
  const effectivePrice = freeByAd ? 0 : offer.price;
  if (state.gold < effectivePrice) return { ok: false, reason: '金币不足' };

  if (offer.kind === 'potion') {
    const eff = computeEffectiveStats(state);
    if (state.hp >= eff.maxHp) return { ok: false, reason: '当前生命值已满' };
    state.gold -= effectivePrice;
    const heal = Math.round(eff.maxHp * 0.45);
    state.hp = Math.min(eff.maxHp, state.hp + heal);
    offer.purchased = true;
    offer.locked = false;
    return { ok: true, healed: heal };
  }

  if (offer.kind === 'weapon') {
    if (!isWeaponAllowedForHero(state.heroId, offer.itemId, state.unarmedChallenge)) {
      return { ok: false, reason: '该英雄或空手誓约禁止装备此类武器' };
    }
    const cap = getMaxWeapons(state);
    if (cap <= 0) {
      return { ok: false, reason: '当前模式禁止装备任何武器' };
    }
    if (state.weapons.length >= cap) {
      const mergeTarget = canMergeWeaponWithOffer(state, offer.itemId, offer.tier);
      if (!mergeTarget) {
        return { ok: false, reason: `武器槽已满(${cap}/${cap})，可出售或合成同阶武器` };
      }
      state.gold -= effectivePrice;
      mergeTarget.tier = (mergeTarget.tier + 1) as Tier;
      state.usedWeaponInRun = true;
      if (mergeTarget.tier === 4) state.mergedTier4 = true;
      offer.purchased = true;
      offer.locked = false;
      return { ok: true, merged: true };
    }
    state.gold -= effectivePrice;
    state.weapons.push({
      uid: nextUid('wpn'),
      defId: offer.itemId,
      tier: offer.tier
    });
    state.usedWeaponInRun = true;
    offer.purchased = true;
    offer.locked = false;
    return { ok: true, merged: false };
  } else {
    state.gold -= effectivePrice;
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
  if (partner.enchant && (!src.enchant || partner.enchant.tier > src.enchant.tier)) {
    src.enchant = { ...partner.enchant };
  }
  if (src.tier === 4) state.mergedTier4 = true;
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

export function getEnchantCost(tier: Tier, lockedEnchantId?: EnchantId): number {
  const base = 18 + tier * 8;
  return lockedEnchantId ? Math.round(base * 2.35) : base;
}

export function enchantOwnedWeapon(
  state: RunState,
  weaponUid: string,
  lockedEnchantId?: EnchantId,
  freeByAd = false
): { ok: boolean; enchant?: WeaponEnchant; reason?: string; usedFreeMastery?: boolean } {
  const target = state.weapons.find((w) => w.uid === weaponUid);
  if (!target) return { ok: false, reason: '找不到该武器' };
  const useMasteryFree = !freeByAd && !lockedEnchantId && state.freeEnchantAvailable;
  const cost = freeByAd || useMasteryFree ? 0 : getEnchantCost(target.tier, lockedEnchantId);
  if (state.gold < cost) return { ok: false, reason: '金币不足' };
  const eff = computeEffectiveStats(state);

  let chosenId: EnchantId;
  if (lockedEnchantId) {
    chosenId = lockedEnchantId;
  } else {
    const hero = getHeroById(state.heroId);
    const allKeys = (Object.keys(ENCHANTS) as EnchantId[]).filter((k) => {
      if (hero.disableCrit && k === 'lethal') return false;
      if (hero.disableLifesteal && k === 'vampiric') return false;
      return true;
    });
    const pool = target.enchant ? allKeys.filter((k) => k !== target.enchant!.id) : allKeys;
    chosenId = pool[Math.floor(Math.random() * pool.length)] ?? 'sharp';
  }

  // Enchant quality tier follows the exact same wave-gated + luck probability model!
  const rolledTier = rollTier(state.wave, eff.luck);
  state.gold -= cost;
  if (useMasteryFree) state.freeEnchantAvailable = false;
  target.enchant = { id: chosenId, tier: rolledTier };
  state.enchantsForgedInRun += 1;
  return { ok: true, enchant: target.enchant, usedFreeMastery: useMasteryFree };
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

export function hasFreeRelicRerollThisWave(state: RunState): boolean {
  return hasRelicSpecial(state, 'free_reroll') > 0 && state.freeRerollUsedWave !== state.wave;
}

export function rerollShop(state: RunState, freeByAd = false, metaSave?: MetaSaveData): boolean {
  if (!freeByAd) {
    if (hasFreeRelicRerollThisWave(state)) {
      state.freeRerollUsedWave = state.wave;
    } else {
      if (state.gold < state.shopRerollCost) return false;
      state.gold -= state.shopRerollCost;
      state.shopRerollCost = Math.min(55, state.shopRerollCost + 3 + Math.floor(state.wave * 0.35));
    }
  }
  generateShopOffers(state, true, metaSave);
  return true;
}

export function toggleLockOffer(state: RunState, offerUid: string): void {
  const offer = state.shopOffers.find((o) => o.uid === offerUid);
  if (!offer || offer.purchased) return;
  offer.locked = !offer.locked;
}

export function openFreeChestReward(state: RunState, metaSave?: MetaSaveData): { relicId: string; bonusGold: number } {
  const save = metaSave ?? loadMetaSave();
  const eff = computeEffectiveStats(state);
  // Chests reward wave-appropriate high tier (+2 waves boost, capped cleanly by stage!)
  const maxAllowedTier: Tier = state.wave >= 7 ? 4 : state.wave >= 4 ? 3 : 2;
  const rolled = rollTier(state.wave + 2, eff.luck + 22);
  const tier = Math.min(maxAllowedTier, Math.max(2, rolled)) as Tier;
  const pool = RELICS.filter((r) => r.tier === tier && !r.cursed && isRelicUnlocked(save, r));
  const fallbackPool = RELICS.filter((r) => !r.cursed && isRelicUnlocked(save, r));
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? fallbackPool[0] ?? RELICS[0];
  state.relics[chosen.id] = (state.relics[chosen.id] ?? 0) + 1;
  const newEff = computeEffectiveStats(state);
  if (chosen.statMods.maxHp && chosen.statMods.maxHp > 0) {
    state.hp = Math.min(newEff.maxHp, state.hp + chosen.statMods.maxHp);
  }
  if (chosen.statMods.maxMp && chosen.statMods.maxMp > 0) {
    state.mp = Math.min(newEff.maxMp, state.mp + chosen.statMods.maxMp);
  }
  const bonusGold = 14 + state.wave * 2;
  state.gold += bonusGold;
  state.totalGoldEarned += bonusGold;
  return { relicId: chosen.id, bonusGold };
}

export function generateAbyssPacts(wave: number): AbyssPactOption[] {
  const goldBonus = 50 + wave * 7;
  return [
    {
      id: 'pact_blood_might',
      title: '猩红力量契约',
      icon: '🩸',
      benefitText: '永久全伤害 +24%、暴击率 +10%',
      costText: '献祭 18% 最大生命上限',
      statMods: { damagePct: 24, critChance: 10 },
      hpSacrificePct: 0.18
    },
    {
      id: 'pact_greed_haste',
      title: '深渊黑市横财',
      icon: '👑',
      benefitText: `立刻获得 +${goldBonus} 金币与 1 件免费史诗/精良遗物`,
      costText: '本局后续敌人移速 +12%、伤害 +10%',
      rewardGold: goldBonus,
      rewardEpicRelic: true,
      enemySpeedBoost: 0.12,
      enemyDmgBoost: 0.1
    },
    {
      id: 'pact_arcane_overdrive',
      title: '虚空超频契约',
      icon: '⚡',
      benefitText: '永久攻速 +22%、幸运 +18、拾取范围 +45',
      costText: '护甲 -4，敌人伤害 +8%',
      statMods: { attackSpeedPct: 22, luck: 18, pickupRange: 45, armor: -4 },
      enemyDmgBoost: 0.08
    }
  ];
}

export function applyAbyssPact(state: RunState, pact: AbyssPactOption): string {
  state.pactsAcceptedInRun += 1;
  if (pact.rewardGold) {
    state.gold += pact.rewardGold;
    state.totalGoldEarned += pact.rewardGold;
    state.peakGoldInRun = Math.max(state.peakGoldInRun, state.gold);
  }
  if (pact.statMods) {
    for (const [k, v] of Object.entries(pact.statMods)) {
      const key = k as keyof PlayerStats;
      if (typeof v === 'number') {
        state.bonusStats[key] = Number(((state.bonusStats[key] ?? 0) + v).toFixed(2));
      }
    }
  }
  if (pact.hpSacrificePct) {
    const effBefore = computeEffectiveStats(state);
    const hpCut = Math.round(effBefore.maxHp * pact.hpSacrificePct);
    state.bonusStats.maxHp = (state.bonusStats.maxHp ?? 0) - hpCut;
  }
  if (pact.enemySpeedBoost) state.pactEnemySpeedBonus += pact.enemySpeedBoost;
  if (pact.enemyDmgBoost) state.pactEnemyDmgBonus += pact.enemyDmgBoost;

  let relicName = '';
  if (pact.rewardEpicRelic) {
    const pool = RELICS.filter((r) => (r.tier === 3 || r.tier === 2) && !r.cursed);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? RELICS[0];
    state.relics[chosen.id] = (state.relics[chosen.id] ?? 0) + 1;
    relicName = chosen.name;
  }

  const effAfter = computeEffectiveStats(state);
  state.hp = Math.min(effAfter.maxHp, Math.max(1, state.hp));
  state.mp = Math.min(effAfter.maxMp, state.mp);
  return relicName;
}
