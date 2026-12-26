export type Tier = 1 | 2 | 3 | 4;

export type DifficultyId = 'normal' | 'nightmare' | 'hell';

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
  | 'storm_totem';

export type MapHazardType = 'spores' | 'lava' | 'frost' | 'void';

export type EnemyRole =
  | 'chaser'
  | 'charger'
  | 'shooter'
  | 'tank'
  | 'bomber'
  | 'goblin_loot'
  | 'elite'
  | 'boss';

export type AimMode = 'auto' | 'manual';

export type EnchantId = 'sharp' | 'swift' | 'wide' | 'vampiric' | 'lethal';

export interface EnchantDef {
  id: EnchantId;
  name: string;
  desc: string;
  color: string;
  damageMult?: number;
  cooldownMult?: number;
  rangeMult?: number;
  critBonus?: number;
  lifestealBonus?: number;
}

export const ENCHANTS: Record<EnchantId, EnchantDef> = {
  sharp: { id: 'sharp', name: '锋锐', desc: '伤害 +20%', color: '#ff8a5c', damageMult: 1.2 },
  swift: { id: 'swift', name: '极速', desc: '攻速 +20%', color: '#5ce8ff', cooldownMult: 0.83 },
  wide: { id: 'wide', name: '广域', desc: '范围 +25%', color: '#c77dff', rangeMult: 1.25 },
  vampiric: { id: 'vampiric', name: '嗜血', desc: '吸血 +6%', color: '#ff4d79', lifestealBonus: 6 },
  lethal: { id: 'lethal', name: '致命', desc: '暴击 +16%', color: '#ffd54a', critBonus: 16 }
};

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
  | 'seraph_shield';

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  spriteKey: string;
  accentColor: string;
  description: string;
  passiveName: string;
  passiveDesc: string;
  skillName: string;
  skillDesc: string;
  skillCooldown: number;
  skillManaCost: number;
  ultName: string;
  ultDesc: string;
  ultCooldown: number;
  ultManaCost: number;
  startWeaponId: string;
  baseStatMods: Partial<PlayerStats>;
  specialTrait: HeroTrait;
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
}

export interface WeaponInstance {
  uid: string;
  defId: string;
  tier: Tier;
  enchant?: EnchantId;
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
  | 'summon_overclock';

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
    | 'endless_wave';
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
  lifetimeBarrels: number;
  lifetimeShrines: number;
  lifetimeSeals: number;
  totalRuns: number;
  totalKills: number;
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
  bossId: string;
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
  damageBySource: Record<string, number>;
  maxCombo: number;
  timeSeconds: number;
}

export interface RunState {
  heroId: string;
  mapId: string;
  difficultyId: DifficultyId;
  runMode: RunModeId;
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
  elitesKilled: number;
  barrelsExploded: number;
  shrinesActivated: number;
  goblinsKilled: number;
  sealsCompleted: number;
  mergedTier4: boolean;
  hadPerfectPickupWave: boolean;
  damageDealt: number;
  damageBySource: Record<string, number>;
  waveDamageBySource: Record<string, number>;
  maxCombo: number;
  elapsedSeconds: number;
  aimMode: AimMode;
  muted: boolean;
  shopOffers: ShopOffer[];
  shopRerollCost: number;
}

export const DIFFICULTIES: DifficultyDef[] = [
  {
    id: 'normal',
    name: '标准试炼',
    badge: '基准赏金',
    color: '#58e894',
    desc: '经典肉鸽成长节奏，精英与 Boss 半血狂暴，波次间回复 35% 已损生命。',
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
    desc: '怪物血量+35%、伤害+25%、移速与刷怪密度提升，解锁高额噩梦阶段任务！',
    enemyHpMult: 1.35,
    enemyDmgMult: 1.25,
    enemySpeedMult: 1.1,
    spawnRateMult: 1.22,
    soulRewardMult: 1.5
  },
  {
    id: 'hell',
    name: '地狱狂潮',
    badge: '终极赏金 ↑↑',
    color: '#ff5268',
    desc: '怪物血量+75%、伤害+45%、狂暴怪海压境！完成地狱任务可赢取巨额魂晶！',
    enemyHpMult: 1.75,
    enemyDmgMult: 1.45,
    enemySpeedMult: 1.18,
    spawnRateMult: 1.4,
    soulRewardMult: 2.0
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
  maxMp: 100,
  mpRegen: 3.8,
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
