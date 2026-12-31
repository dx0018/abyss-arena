export type Tier = 1 | 2 | 3 | 4;

export type DifficultyId = 'normal' | 'nightmare' | 'hell' | 'unarmed';

export type RunModeId = 'standard_10' | 'expedition_20';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  badge: string;
  color: string;
  desc: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  enemySpeedMult: number;
  spawnRateMult: number;
  soulRewardMult: number;
  unarmedOnly?: boolean;
}

export type WeaponCategory = 'melee' | 'ranged' | 'magic';

export type SynergyTag =
  | 'melee'
  | 'ranged'
  | 'magic'
  | 'blade'
  | 'arcane'
  | 'shadow'
  | 'heavy'
  | 'summon';

export type WeaponBehavior =
  | 'sweep'
  | 'thrust'
  | 'spin'
  | 'lance'
  | 'scythe'
  | 'hammer'
  | 'katana'
  | 'flail'
  | 'greatsword'
  | 'claws'
  | 'shield_bash'
  | 'arrow'
  | 'burst'
  | 'poison_dagger'
  | 'shotgun'
  | 'boomerang'
  | 'shuriken'
  | 'ballista'
  | 'gatling'
  | 'acid_cannon'
  | 'sniper'
  | 'fireball'
  | 'lightning'
  | 'ice_orb'
  | 'blackhole'
  | 'soul_wand'
  | 'chakram'
  | 'dragon_breath'
  | 'necro_staff'
  | 'storm_totem'
  | 'astral_blade'
  | 'plasma_twins'
  | 'crimson_harp'
  | 'solar_scepter'
  | 'void_prism'
  | 'rift_cannon';

export type MapHazardType = 'spores' | 'lava' | 'frost' | 'void' | 'sand' | 'blood';

export type EnemyRole =
  | 'chaser'
  | 'charger'
  | 'shooter'
  | 'tank'
  | 'bomber'
  | 'healer'
  | 'splitter'
  | 'blinker'
  | 'totem_ward'
  | 'goblin_loot'
  | 'elite'
  | 'miniboss'
  | 'boss';

export type BossSkillId =
  | 'mirror_clones'
  | 'spiral_barrage'
  | 'blink_ambush'
  | 'healing_totem'
  | 'gravity_vortex'
  | 'meteor_storm';

export type AimMode = 'auto' | 'manual';

export type EnchantId =
  | 'sharp'
  | 'swift'
  | 'wide'
  | 'vampiric'
  | 'lethal'
  | 'executioner'
  | 'arcane';

export interface EnchantDef {
  id: EnchantId;
  icon: string;
  name: string;
  color: string;
  unit: string;
  valuesByTier: Record<Tier, number>;
  /** Brief label template (e.g. "伤害 +{v}%") */
  descTemplate: string;
}

export interface WeaponEnchant {
  id: EnchantId;
  tier: Tier;
}

export const ENCHANTS: Record<EnchantId, EnchantDef> = {
  sharp: {
    id: 'sharp',
    icon: '🔥',
    name: '锋锐',
    color: '#ff8a5c',
    unit: '%',
    valuesByTier: { 1: 8, 2: 15, 3: 24, 4: 36 },
    descTemplate: '武器伤害 +{v}%'
  },
  swift: {
    id: 'swift',
    icon: '⚡',
    name: '极速',
    color: '#5ce8ff',
    unit: '%',
    valuesByTier: { 1: 8, 2: 15, 3: 24, 4: 34 },
    descTemplate: '武器攻速 +{v}%'
  },
  wide: {
    id: 'wide',
    icon: '🌀',
    name: '广域',
    color: '#c77dff',
    unit: '%',
    valuesByTier: { 1: 10, 2: 18, 3: 28, 4: 40 },
    descTemplate: '射程与范围 +{v}%'
  },
  vampiric: {
    id: 'vampiric',
    icon: '🩸',
    name: '嗜血',
    color: '#ff4d79',
    unit: '%',
    valuesByTier: { 1: 2, 2: 4, 3: 7, 4: 11 },
    descTemplate: '攻击吸血 +{v}%'
  },
  lethal: {
    id: 'lethal',
    icon: '🎯',
    name: '致命',
    color: '#ffd54a',
    unit: '%',
    valuesByTier: { 1: 6, 2: 11, 3: 18, 4: 27 },
    descTemplate: '武器暴击 +{v}%'
  },
  executioner: {
    id: 'executioner',
    icon: '💀',
    name: '处决',
    color: '#ff5268',
    unit: '%',
    valuesByTier: { 1: 14, 2: 24, 3: 38, 4: 55 },
    descTemplate: '对精英/Boss与残血增伤 +{v}%'
  },
  arcane: {
    id: 'arcane',
    icon: '💧',
    name: '秘能',
    color: '#63b8ff',
    unit: ' MP',
    valuesByTier: { 1: 0.8, 2: 1.4, 3: 2.2, 4: 3.2 },
    descTemplate: '命中回蓝 +{v} MP'
  }
};

export function getEnchantValue(enc: WeaponEnchant): number {
  return ENCHANTS[enc.id].valuesByTier[enc.tier];
}

export function formatEnchantDesc(enc: WeaponEnchant): string {
  const def = ENCHANTS[enc.id];
  return def.descTemplate.replace('{v}', String(def.valuesByTier[enc.tier]));
}

export interface PlayerStats {
  maxHp: number;
  hpRegen: number;
  maxMp: number;
  mpRegen: number;
  armor: number;
  damagePct: number;
  meleeDamage: number;
  rangedDamage: number;
  magicDamage: number;
  attackSpeedPct: number;
  critChance: number;
  critDamage: number;
  moveSpeed: number;
  lifesteal: number;
  rangePct: number;
  pickupRange: number;
  dodge: number;
  cooldownReduction: number;
  luck: number;
}

export type HeroTrait =
  | 'paladin_thorns'
  | 'mage_arcana'
  | 'ranger_haste'
  | 'assassin_crit'
  | 'necro_summon'
  | 'berserker_rage'
  | 'artificer_turret'
  | 'seraph_shield'
  | 'gambler_gold'
  | 'chrono_time'
  | 'blood_pact'
  | 'colossus_titan'
  | 'bull_explosive'
  | 'arcanist_spellonly'
  | 'plague_contagion'
  | 'gunslinger_stand'
  | 'mirage_clone'
  | 'shaman_totem'
  | 'handless_chi'
  | 'pacifist_song'
  | 'slime_split'
  | 'cyber_overclock'
  | 'reaper_execute'
  | 'golem_singularity';

export type HeroUnlockMetric =
  | 'total_kills'
  | 'best_combo'
  | 'lifetime_barrels'
  | 'cleared_maps'
  | 'perfect_pickup'
  | 'lifetime_shrines'
  | 'lifetime_elites'
  | 'tier4_merge'
  | 'lifetime_seals'
  | 'completed_quests'
  | 'unarmed_clear'
  | 'pacifist_trial'
  | 'slime_titan_clear'
  | 'cyber_ascension'
  | 'reaper_pact_clear'
  | 'golem_expedition';

export interface HeroUnlockRule {
  metric: HeroUnlockMetric;
  target: number;
  label: string;
  labelEn: string;
  secret?: boolean;
  hint?: string;
  hintEn?: string;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  spriteKey: string;
  accentColor: string;
  description: string;
  pros: string[];
  cons: string[];
  passiveName: string;
  passiveDesc: string;
  skillName: string;
  skillDesc: string;
  skillCooldown: number;
  skillManaCost: number;
  skillHpCostPct?: number;
  ultName: string;
  ultDesc: string;
  ultCooldown: number;
  ultManaCost: number;
  ultHpCostPct?: number;
  startWeaponId: string;
  baseStatMods: Partial<PlayerStats>;
  specialTrait: HeroTrait;
  maxWeapons?: number;
  bannedWeaponCategories?: WeaponCategory[];
  maxCdrCap?: number;
  disableHpRegen?: boolean;
  disableLifesteal?: boolean;
  disableDodge?: boolean;
  disableCrit?: boolean;
  startGoldBonus?: number;
  goldDropMult?: number;
  unlockRule?: HeroUnlockRule;
}

export type UnlockableContentMetric =
  | 'expedition_clears'
  | 'expedition_maps_2'
  | 'nightmare_w10'
  | 'hell_w10'
  | 'unarmed_w10'
  | 'hell_expedition_or_endless'
  | 'cleared_maps_3'
  | 'cleared_maps_all';

export interface ContentUnlockRule {
  metric: UnlockableContentMetric;
  target: number;
  label: string;
  labelEn: string;
}

export interface MasteryBlessingDef {
  id: string;
  icon: string;
  name: string;
  nameEn: string;
  desc: string;
  descEn: string;
  unlockRule: ContentUnlockRule;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  synergies: SynergyTag[];
  spriteKey: string;
  color: string;
  description: string;
  baseDamage: number;
  attackCooldown: number;
  range: number;
  critBonus: number;
  knockback: number;
  behavior: WeaponBehavior;
  pierce?: number;
  projectileSpeed?: number;
  aoeRadius?: number;
  chainCount?: number;
  slowPct?: number;
  poisonDps?: number;
  stunSec?: number;
  basePrice: number;
  tags: string[];
  unlockRule?: ContentUnlockRule;
}

export interface WeaponInstance {
  uid: string;
  defId: string;
  tier: Tier;
  enchant?: WeaponEnchant;
}

export type RelicSpecial =
  | 'thorns'
  | 'explosive_death'
  | 'boss_slayer'
  | 'gold_interest'
  | 'execute_low_hp'
  | 'chain_spark'
  | 'frost_nova_hit'
  | 'mana_surge'
  | 'scavenger_bag'
  | 'summon_overclock'
  | 'starfall_periodic'
  | 'kill_cdr'
  | 'fire_aura'
  | 'dodge_chi'
  | 'dodge_lightning'
  | 'free_reroll';

export interface RelicDef {
  id: string;
  name: string;
  spriteKey: string;
  tier: Tier;
  price: number;
  description: string;
  statMods: Partial<PlayerStats>;
  cursed?: boolean;
  special?: RelicSpecial;
  specialDesc?: string;
  unlockRule?: ContentUnlockRule;
}

export interface SynergyBonus {
  threshold: number;
  label: string;
  statMods: Partial<PlayerStats>;
}

export interface SynergyDef {
  id: SynergyTag;
  name: string;
  icon: string;
  color: string;
  bonuses: SynergyBonus[];
}

export interface TalentDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  maxRank: number;
  costs: number[];
  statKey?: keyof PlayerStats;
  amountPerRank?: number;
  unit?: string;
  startGoldPerRank?: number;
}

export type QuestCategory = 'milestone' | 'achievement' | 'bounty';

export interface QuestDef {
  id: string;
  category: QuestCategory;
  icon: string;
  name: string;
  desc: string;
  rewardShards: number;
  target: number;
  hidden?: boolean;
  hint?: string;
  hintEn?: string;
  unlocksHeroId?: string;
  mapId?: string;
  difficultyId?: DifficultyId;
  heroId?: string;
  metric:
    | 'wave_reached'
    | 'hero_wave10'
    | 'perfect_pickup'
    | 'tier4_merge'
    | 'barrels_exploded'
    | 'max_combo'
    | 'kills_run'
    | 'elites_run'
    | 'shrines_run'
    | 'goblins_run'
    | 'seals_run'
    | 'endless_wave'
    | 'unarmed_clear'
    | 'pacifist_trial'
    | 'slime_titan_clear'
    | 'cyber_ascension'
    | 'reaper_pact_clear'
    | 'golem_expedition'
    | 'flawless_wave'
    | 'hoarder_run'
    | 'bare_survival'
    | 'hell_expedition';
}

export interface BountySlot {
  questId: string;
  progress: number;
  target: number;
}

export interface CompletedQuestReward {
  questId: string;
  name: string;
  shards: number;
  category: QuestCategory;
}

export interface MetaSaveData {
  soulShards: number;
  talents: Record<string, number>;
  bestWaveByMap: Record<string, number>;
  clearedMaps: string[];
  clearedMaps20: string[];
  completedQuests: string[];
  activeBounties: BountySlot[];
  unlockedHeroes: string[];
  unlockedWeapons: string[];
  unlockedRelics: string[];
  unlockedBlessings: string[];
  bestCombo: number;
  lifetimeElites: number;
  lifetimePerfectWaves: number;
  lifetimeTier4Merges: number;
  lifetimeBarrels: number;
  lifetimeShrines: number;
  lifetimeSeals: number;
  totalRuns: number;
  totalKills: number;
  unarmedClears: number;
  pacifistTrials: number;
  slimeTitanClears: number;
  cyberAscensions: number;
  reaperPactClears: number;
  golemExpeditions: number;
  flawlessWaves: number;
  hoarderRuns: number;
  bareSurvivalClears: number;
  hellExpeditionClears: number;
  nightmareClears: number;
  hellClears: number;
  bestEndlessWave: number;
}

export interface MapPalette {
  bgHex: number;
  tileA: string;
  tileB: string;
  tileAccent: string;
  wallColor: string;
  fogColor: string;
  particleColor: number;
  accentHex: string;
  glowHex: number;
}

export interface MapDef {
  id: string;
  name: string;
  subtitle: string;
  difficulty: 1 | 2 | 3 | 4;
  difficultyLabel: string;
  totalWaves: number;
  description: string;
  hazardName: string;
  hazardDesc: string;
  hazardType: MapHazardType;
  palette: MapPalette;
  arenaWidth: number;
  arenaHeight: number;
  enemyPool: string[];
  eliteId: string;
  miniBossIds: string[];
  bossId: string;
  bossPoolIds?: string[];
}

export interface EnemyDef {
  id: string;
  name: string;
  title?: string;
  spriteKey: string;
  role: EnemyRole;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  xpValue: number;
  goldValue: number;
  color: number;
  scale: number;
  projectileColor?: number;
  bossSkills?: BossSkillId[];
  biomeId?: string;
}

export interface UpgradeCard {
  id: string;
  statKey: keyof PlayerStats;
  label: string;
  desc: string;
  tier: Tier;
  amount: number;
  unit: string;
  icon: string;
}

export interface ShopOffer {
  uid: string;
  kind: 'weapon' | 'relic' | 'potion';
  itemId: string;
  tier: Tier;
  price: number;
  locked: boolean;
  purchased: boolean;
}

export interface WaveLootReport {
  wave: number;
  goldCollected: number;
  goldInterest: number;
  goldBankedFromBag: number;
  goldLost: number;
  xpCollected: number;
  xpLost: number;
  chestsCollected: number;
  chestsLost: number;
  pickupRatePct: number;
}

export interface AbyssPactOption {
  id: string;
  title: string;
  icon: string;
  benefitText: string;
  costText: string;
  rewardGold?: number;
  rewardEpicRelic?: boolean;
  statMods?: Partial<PlayerStats>;
  enemySpeedBoost?: number;
  enemyDmgBoost?: number;
  hpSacrificePct?: number;
}

export interface RunSummary {
  victory: boolean;
  canContinueEndless?: boolean;
  heroName: string;
  mapName: string;
  difficultyName: string;
  waveReached: number;
  totalWaves: number;
  level: number;
  kills: number;
  elitesKilled: number;
  damageDealt: number;
  goldEarned: number;
  totalGoldLost: number;
  avgPickupRatePct: number;
  soulShardsEarned: number;
  completedRewards: CompletedQuestReward[];
  newlyUnlockedHeroIds: string[];
  newlyUnlockedWeaponIds: string[];
  newlyUnlockedRelicIds: string[];
  newlyUnlockedBlessingIds: string[];
  damageBySource: Record<string, number>;
  maxCombo: number;
  timeSeconds: number;
}

export interface RunState {
  heroId: string;
  mapId: string;
  difficultyId: DifficultyId;
  runMode: RunModeId;
  unarmedChallenge: boolean;
  usedWeaponInRun: boolean;
  isEndless: boolean;
  wave: number;
  totalWaves: number;
  gold: number;
  totalGoldEarned: number;
  totalGoldLost: number;
  totalXpCollected: number;
  totalXpLost: number;
  bankedScavengerGold: number;
  lastWaveReport: WaveLootReport | null;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  pendingChestBonuses: number;
  pendingPactEvent: boolean;
  hp: number;
  shield: number;
  mp: number;
  baseStats: PlayerStats;
  bonusStats: Partial<PlayerStats>;
  pactEnemySpeedBonus: number;
  pactEnemyDmgBonus: number;
  weapons: WeaponInstance[];
  relics: Record<string, number>;
  kills: number;
  enemiesSpawned: number;
  elitesKilled: number;
  barrelsExploded: number;
  shrinesActivated: number;
  goblinsKilled: number;
  sealsCompleted: number;
  mergedTier4: boolean;
  hadPerfectPickupWave: boolean;
  perfectPickupWavesInRun: number;
  enchantsForgedInRun: number;
  pactsAcceptedInRun: number;
  peakMaxHpInRun: number;
  peakAttackSpeedInRun: number;
  peakGoldInRun: number;
  hadFlawlessWave: boolean;
  killedBossUnder15PctHp: boolean;
  damageDealt: number;
  damageBySource: Record<string, number>;
  waveDamageBySource: Record<string, number>;
  maxCombo: number;
  elapsedSeconds: number;
  aimMode: AimMode;
  muted: boolean;
  shopOffers: ShopOffer[];
  shopRerollCost: number;
  revivesUsed: number;
  shopAdClaimUsedWave: number;
  shopAdGoldUsedWave: number;
  shopAdRerollUsedWave: number;
  shopAdForgeUsedWave: number;
  freeEnchantAvailable: boolean;
  freeRerollUsedWave: number;
  waveRecoveryRatio: number;
  masteryLuckBonus: number;
}

export const DIFFICULTIES: DifficultyDef[] = [
  {
    id: 'normal',
    name: '标准试炼',
    badge: '基准赏金',
    color: '#58e894',
    desc: '怪物血量/攻击 100%；刷怪数量与频率全难度一致，随阶段逐级狂暴递增！',
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemySpeedMult: 1.0,
    spawnRateMult: 1.0,
    soulRewardMult: 1.0
  },
  {
    id: 'nightmare',
    name: '噩梦深渊',
    badge: '任务魂晶 ↑',
    color: '#c875ff',
    desc: '怪物血量+38%、攻击+28%（刷怪数量与速度与标准一致，随阶段激增），解锁高额噩梦任务！',
    enemyHpMult: 1.38,
    enemyDmgMult: 1.28,
    enemySpeedMult: 1.0,
    spawnRateMult: 1.0,
    soulRewardMult: 1.5
  },
  {
    id: 'hell',
    name: '地狱狂潮',
    badge: '终极赏金 ↑↑',
    color: '#ff5268',
    desc: '怪物血量+78%、攻击+55%（刷怪数量与速度全难度统一，后期阶段怪海极猛）！通关解锁限定秘宝！',
    enemyHpMult: 1.78,
    enemyDmgMult: 1.55,
    enemySpeedMult: 1.0,
    spawnRateMult: 1.0,
    soulRewardMult: 2.0
  },
  {
    id: 'unarmed',
    name: '🚫 空手试炼',
    badge: '0 武器挑战',
    color: '#ff9c47',
    desc: '全程禁止装备武器（商店纯遗物），获赐「空明气韵」冷却+20% / 回蓝+1.2/s；怪物血量-8%、攻击-5%，刷怪节奏全难度一致！',
    enemyHpMult: 0.92,
    enemyDmgMult: 0.95,
    enemySpeedMult: 1.0,
    spawnRateMult: 1.0,
    soulRewardMult: 1.65,
    unarmedOnly: true
  }
];

export function getDifficultyById(id: DifficultyId): DifficultyDef {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export const TIER_META: Record<Tier, { name: string; color: string; bg: string; glow: string; mult: number }> = {
  1: { name: '普通', color: '#d0d9e6', bg: 'rgba(130, 148, 175, 0.14)', glow: 'rgba(208, 217, 230, 0.25)', mult: 1.0 },
  2: { name: '精良', color: '#4cb8ff', bg: 'rgba(42, 134, 230, 0.18)', glow: 'rgba(76, 184, 255, 0.42)', mult: 1.46 },
  3: { name: '史诗', color: '#c875ff', bg: 'rgba(160, 72, 238, 0.2)', glow: 'rgba(200, 117, 255, 0.48)', mult: 2.12 },
  4: { name: '传说', color: '#ffca47', bg: 'rgba(240, 160, 32, 0.22)', glow: 'rgba(255, 202, 71, 0.58)', mult: 2.98 }
};

export const DEFAULT_BASE_STATS: PlayerStats = {
  maxHp: 100,
  hpRegen: 0.4,
  maxMp: 65,
  mpRegen: 1.4,
  armor: 2,
  damagePct: 0,
  meleeDamage: 0,
  rangedDamage: 0,
  magicDamage: 0,
  attackSpeedPct: 0,
  critChance: 8,
  critDamage: 155,
  moveSpeed: 235,
  lifesteal: 0,
  rangePct: 0,
  pickupRange: 104,
  dodge: 4,
  cooldownReduction: 0,
  luck: 5
};
