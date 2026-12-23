export type Tier = 1 | 2 | 3 | 4;

export type DifficultyId = 'normal' | 'nightmare' | 'hell';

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

export type SynergyTag = 'melee' | 'ranged' | 'magic' | 'blade' | 'arcane' | 'shadow' | 'heavy';

export type WeaponBehavior =
  | 'sweep'
  | 'thrust'
  | 'spin'
  | 'lance'
  | 'scythe'
  | 'hammer'
  | 'katana'
  | 'flail'
  | 'arrow'
  | 'burst'
  | 'poison_dagger'
  | 'shotgun'
  | 'boomerang'
  | 'shuriken'
  | 'ballista'
  | 'fireball'
  | 'lightning'
  | 'ice_orb'
  | 'blackhole'
  | 'soul_wand'
  | 'chakram'
  | 'dragon_breath';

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
  specialTrait: 'paladin_thorns' | 'mage_arcana' | 'ranger_haste' | 'assassin_crit';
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
}

export type RelicSpecial =
  | 'thorns'
  | 'explosive_death'
  | 'boss_slayer'
  | 'gold_interest'
  | 'execute_low_hp'
  | 'chain_spark'
  | 'frost_nova_hit'
  | 'mana_surge';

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
  baseCost: number;
  costStep: number;
  statKey?: keyof PlayerStats;
  amountPerRank?: number;
  unit?: string;
  startGoldPerRank?: number;
}

export interface MetaSaveData {
  soulShards: number;
  talents: Record<string, number>;
  bestWaveByMap: Record<string, number>;
  clearedMaps: string[];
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

export interface RunSummary {
  victory: boolean;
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
  soulShardsEarned: number;
  maxCombo: number;
  timeSeconds: number;
}

export interface RunState {
  heroId: string;
  mapId: string;
  difficultyId: DifficultyId;
  wave: number;
  totalWaves: number;
  gold: number;
  totalGoldEarned: number;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  pendingChestBonuses: number;
  hp: number;
  mp: number;
  baseStats: PlayerStats;
  bonusStats: Partial<PlayerStats>;
  weapons: WeaponInstance[];
  relics: Record<string, number>;
  kills: number;
  elitesKilled: number;
  damageDealt: number;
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
    badge: '均衡挑战',
    color: '#58e894',
    desc: '怪潮节奏紧凑、精英与 Boss 半血狂暴，波次间回复 35% 已损生命。',
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemySpeedMult: 1.0,
    spawnRateMult: 1.0,
    soulRewardMult: 1.0
  },
  {
    id: 'nightmare',
    name: '噩梦深渊',
    badge: '魂晶 +45%',
    color: '#c875ff',
    desc: '怪物血量+35%、伤害+25%、移速与刷怪密度全面提升，考验走位与羁绊构筑！',
    enemyHpMult: 1.35,
    enemyDmgMult: 1.25,
    enemySpeedMult: 1.1,
    spawnRateMult: 1.22,
    soulRewardMult: 1.45
  },
  {
    id: 'hell',
    name: '地狱狂潮',
    badge: '魂晶 +90%',
    color: '#ff5268',
    desc: '怪物血量+75%、伤害+45%、狂暴怪海压境！唯有神装合成与极限走位方能生还。',
    enemyHpMult: 1.75,
    enemyDmgMult: 1.45,
    enemySpeedMult: 1.18,
    spawnRateMult: 1.4,
    soulRewardMult: 1.9
  }
];

export function getDifficultyById(id: DifficultyId): DifficultyDef {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export const TIER_META: Record<Tier, { name: string; color: string; bg: string; glow: string; mult: number }> = {
  1: { name: '普通', color: '#d0d9e6', bg: 'rgba(130, 148, 175, 0.14)', glow: 'rgba(208, 217, 230, 0.25)', mult: 1.0 },
  2: { name: '精良', color: '#4cb8ff', bg: 'rgba(42, 134, 230, 0.18)', glow: 'rgba(76, 184, 255, 0.42)', mult: 1.46 },
  3: { name: '史诗', color: '#c875ff', bg: 'rgba(160, 72, 238, 0.2)', glow: 'rgba(200, 117, 255, 0.48)', mult: 2.1 },
  4: { name: '传说', color: '#ffca47', bg: 'rgba(240, 160, 32, 0.22)', glow: 'rgba(255, 202, 71, 0.58)', mult: 2.95 }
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
  moveSpeed: 228,
  lifesteal: 0,
  rangePct: 0,
  pickupRange: 108,
  dodge: 4,
  cooldownReduction: 0,
  luck: 5
};
