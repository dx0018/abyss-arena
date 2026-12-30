import { HeroDef, PlayerStats, Tier, UpgradeCard } from '../types';
import { getHeroById } from './heroes';

interface UpgradeBlueprint {
  statKey: keyof PlayerStats;
  label: string;
  desc: string;
  icon: string;
  unit: string;
  valuesByTier: Record<Tier, number>;
}

const BLUEPRINTS: UpgradeBlueprint[] = [
  {
    statKey: 'maxHp',
    label: '泰坦体魄',
    desc: '提升最大生命值，并立刻回复等量生命',
    icon: '❤️',
    unit: '',
    valuesByTier: { 1: 14, 2: 24, 3: 38, 4: 58 }
  },
  {
    statKey: 'maxMp',
    label: '法力源泉',
    desc: '提升最大法力上限，让你在关键时刻留足大招能量',
    icon: '💧',
    unit: '',
    valuesByTier: { 1: 10, 2: 18, 3: 28, 4: 42 }
  },
  {
    statKey: 'mpRegen',
    label: '秘法涌流',
    desc: '提高每秒自动法力回复速度',
    icon: '🌊',
    unit: '/秒',
    valuesByTier: { 1: 0.6, 2: 1.1, 3: 1.8, 4: 2.8 }
  },
  {
    statKey: 'damagePct',
    label: '毁灭之力',
    desc: '提升所有武器、技能与大招造成的总伤害',
    icon: '⚔️',
    unit: '%',
    valuesByTier: { 1: 9, 2: 15, 3: 24, 4: 36 }
  },
  {
    statKey: 'attackSpeedPct',
    label: '狂乱节奏',
    desc: '加快所有武器的攻击与施法频率',
    icon: '⚡',
    unit: '%',
    valuesByTier: { 1: 10, 2: 16, 3: 26, 4: 38 }
  },
  {
    statKey: 'critChance',
    label: '致命直觉',
    desc: '提高攻击触发金色暴击与暴击回蓝的概率',
    icon: '🎯',
    unit: '%',
    valuesByTier: { 1: 5, 2: 9, 3: 15, 4: 22 }
  },
  {
    statKey: 'critDamage',
    label: '处决倍增',
    desc: '提高暴击时的伤害倍率',
    icon: '💥',
    unit: '%',
    valuesByTier: { 1: 20, 2: 34, 3: 52, 4: 78 }
  },
  {
    statKey: 'armor',
    label: '黑铁壁垒',
    desc: '提高护甲，百分比减免所受的一切伤害',
    icon: '🛡️',
    unit: '',
    valuesByTier: { 1: 2, 2: 4, 3: 7, 4: 10 }
  },
  {
    statKey: 'hpRegen',
    label: '生机复苏',
    desc: '每秒自动回复生命值',
    icon: '💚',
    unit: '/秒',
    valuesByTier: { 1: 1.2, 2: 2.2, 3: 3.6, 4: 5.5 }
  },
  {
    statKey: 'lifesteal',
    label: '嗜血本能',
    desc: '命中敌人时有概率吸取生命值',
    icon: '🩸',
    unit: '%',
    valuesByTier: { 1: 4, 2: 7, 3: 12, 4: 18 }
  },
  {
    statKey: 'moveSpeed',
    label: '疾风步伐',
    desc: '提高移动速度，轻松走位躲避弹幕并抢收掉落物',
    icon: '💨',
    unit: '',
    valuesByTier: { 1: 16, 2: 26, 3: 40, 4: 56 }
  },
  {
    statKey: 'rangePct',
    label: '广域延伸',
    desc: '扩大武器攻击距离、法术爆炸与顺劈范围',
    icon: '🌀',
    unit: '%',
    valuesByTier: { 1: 10, 2: 18, 3: 30, 4: 44 }
  },
  {
    statKey: 'pickupRange',
    label: '磁能收集',
    desc: '大幅扩大金币与经验宝石吸取半径，减少波次未拾取损失',
    icon: '🧲',
    unit: '',
    valuesByTier: { 1: 24, 2: 40, 3: 62, 4: 90 }
  },
  {
    statKey: 'meleeDamage',
    label: '近战专精',
    desc: '直接增加所有近战武器的基础伤害',
    icon: '🗡️',
    unit: '',
    valuesByTier: { 1: 4, 2: 8, 3: 13, 4: 20 }
  },
  {
    statKey: 'rangedDamage',
    label: '射击专精',
    desc: '直接增加所有远程武器的基础伤害',
    icon: '🏹',
    unit: '',
    valuesByTier: { 1: 4, 2: 8, 3: 13, 4: 20 }
  },
  {
    statKey: 'magicDamage',
    label: '秘法专精',
    desc: '直接增加所有法术武器的基础伤害',
    icon: '🔮',
    unit: '',
    valuesByTier: { 1: 4, 2: 8, 3: 13, 4: 20 }
  },
  {
    statKey: 'dodge',
    label: '幽影闪避',
    desc: '提高完全闪避敌人攻击的概率（最高 60%）',
    icon: '👻',
    unit: '%',
    valuesByTier: { 1: 5, 2: 8, 3: 13, 4: 19 }
  },
  {
    statKey: 'cooldownReduction',
    label: '秘能涌动',
    desc: '缩短主动技能 [Space]、闪避与大招 [Q] 的冷却时间（常规上限 45%，禁咒贤者 65%）',
    icon: '⏳',
    unit: '%',
    valuesByTier: { 1: 4, 2: 7, 3: 11, 4: 16 }
  },
  {
    statKey: 'luck',
    label: '命运眷顾',
    desc: '提高高阶品质出现权重、暴击掉金与拾取半径',
    icon: '🍀',
    unit: '',
    valuesByTier: { 1: 8, 2: 15, 3: 24, 4: 38 }
  }
];

export interface TierOdds {
  t1: number;
  t2: number;
  t3: number;
  t4: number;
  t3UnlockWave: number;
  t4UnlockWave: number;
}

/**
 * V5 Wave-Gated + Diminishing-Returns Luck Tier Probability Model (Brotato-inspired!)
 * - T2 Rare unlocks from Wave 2 (tiny 4% chance on Wave 1 with Luck)
 * - T3 Epic strictly unlocks from Wave 5 (or Wave 4 with 1.5% bonus if Luck >= 45)
 * - T4 Legendary strictly unlocks from Wave 9 (or Wave 8 with 1.5% bonus if Luck >= 50)
 */
export function getTierOdds(wave: number, luck: number): TierOdds {
  const safeLuck = Math.max(0, luck);
  // Smooth diminishing-returns luck multiplier: luck=0 -> 1.0x, luck=30 -> 1.36x, luck=65 -> 1.57x, luck=130 -> 1.77x
  const luckMult = 1 + (safeLuck / (safeLuck + 65)) * 1.15;

  const t3UnlockWave = safeLuck >= 45 ? 4 : 5;
  const t4UnlockWave = safeLuck >= 50 ? 8 : 9;

  // Base T4 Legendary chance
  let t4 = 0;
  if (wave >= 9) {
    const baseT4 = 0.035 + Math.min(12, wave - 9) * 0.017; // W9: 3.5%, W15: 13.7%, W20: 22.2%
    t4 = Math.min(0.36, baseT4 * luckMult);
  } else if (wave === 8 && safeLuck >= 50) {
    t4 = 0.015;
  }

  // Base T3 Epic chance
  let t3 = 0;
  if (wave >= 5) {
    const baseT3 = 0.08 + Math.min(14, wave - 5) * 0.022; // W5: 8%, W10: 19%, W15: 30%, W20: 38.8%
    t3 = Math.min(0.42, baseT3 * luckMult);
  } else if (wave === 4 && safeLuck >= 45) {
    t3 = 0.02;
  }

  // Base T2 Rare chance
  let t2 = 0;
  if (wave === 1) {
    t2 = Math.min(0.12, 0.04 * luckMult);
  } else {
    const baseT2 = Math.min(0.4, 0.14 + (wave - 2) * 0.048); // W2: 14%, W4: 23.6%, W8: 40%
    t2 = Math.min(0.48, baseT2 * (1 + (luckMult - 1) * 0.65));
  }

  // Ensure sum <= 1 and T1 absorbs remainder
  const highSum = t4 + t3 + t2;
  if (highSum > 0.94) {
    const scale = 0.94 / highSum;
    t4 *= scale;
    t3 *= scale;
    t2 *= scale;
  }
  const t1 = Math.max(0.06, 1 - (t4 + t3 + t2));

  return { t1, t2, t3, t4, t3UnlockWave, t4UnlockWave };
}

export function rollTier(wave: number, luck: number): Tier {
  const odds = getTierOdds(wave, luck);
  const r = Math.random();
  if (r < odds.t4) return 4;
  if (r < odds.t4 + odds.t3) return 3;
  if (r < odds.t4 + odds.t3 + odds.t2) return 2;
  return 1;
}

function isUpgradeStatUsefulForHero(statKey: keyof PlayerStats, hero?: HeroDef): boolean {
  if (!hero) return true;
  if (hero.disableHpRegen && statKey === 'hpRegen') return false;
  if (hero.disableLifesteal && statKey === 'lifesteal') return false;
  if (hero.disableDodge && statKey === 'dodge') return false;
  if (hero.disableCrit && (statKey === 'critChance' || statKey === 'critDamage')) return false;

  if (hero.maxWeapons === 0) {
    if (statKey === 'attackSpeedPct' || statKey === 'rangedDamage') return false;
    // Juggernaut scales off meleeDamage + maxHp + armor; Arcanist scales off magicDamage; Handless scales off melee/magic/maxHp/armor/moveSpeed
    if (hero.specialTrait === 'bull_explosive' && statKey === 'magicDamage') return false;
    if (hero.specialTrait === 'arcanist_spellonly' && statKey === 'meleeDamage') return false;
    return true;
  }

  const banned = hero.bannedWeaponCategories ?? [];
  if (banned.includes('melee') && statKey === 'meleeDamage' && hero.specialTrait !== 'bull_explosive') return false;
  if (banned.includes('ranged') && statKey === 'rangedDamage') return false;
  if (banned.includes('magic') && statKey === 'magicDamage' && hero.specialTrait !== 'plague_contagion') return false;
  return true;
}

export function generateUpgradeCards(
  wave: number,
  luck: number,
  count = 3,
  heroId?: string,
  unarmedChallenge = false
): UpgradeCard[] {
  const hero = heroId ? getHeroById(heroId) : undefined;
  const effectiveHero =
    hero && unarmedChallenge ? { ...hero, maxWeapons: 0 } : hero;
  const filtered = BLUEPRINTS.filter((bp) => isUpgradeStatUsefulForHero(bp.statKey, effectiveHero));
  const pool = filtered.length >= count ? [...filtered] : [...BLUEPRINTS];
  const cards: UpgradeCard[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const bp = pool.splice(idx, 1)[0];
    const tier = rollTier(wave, luck);
    cards.push({
      id: `${bp.statKey}_${tier}_${Math.random().toString(36).slice(2, 6)}`,
      statKey: bp.statKey,
      label: bp.label,
      desc: bp.desc,
      tier,
      amount: bp.valuesByTier[tier],
      unit: bp.unit,
      icon: bp.icon
    });
  }
  return cards;
}
