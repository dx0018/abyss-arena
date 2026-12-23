import { PlayerStats, Tier, UpgradeCard } from '../types';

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
    valuesByTier: { 1: 14, 2: 24, 3: 38, 4: 56 }
  },
  {
    statKey: 'maxMp',
    label: '法力源泉',
    desc: '大幅提升最大法力值上限，支撑高频技能与大招连发',
    icon: '💧',
    unit: '',
    valuesByTier: { 1: 18, 2: 32, 3: 50, 4: 75 }
  },
  {
    statKey: 'mpRegen',
    label: '秘法涌流',
    desc: '提高每秒自动法力回复速度',
    icon: '🌊',
    unit: '/秒',
    valuesByTier: { 1: 2.0, 2: 3.5, 3: 5.5, 4: 8.5 }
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
    desc: '提高移动速度，轻松走位躲避弹幕与红圈',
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
    desc: '缩短主动技能 [Space] 与终极大招 [Q] 的冷却时间',
    icon: '⏳',
    unit: '%',
    valuesByTier: { 1: 6, 2: 11, 3: 16, 4: 24 }
  },
  {
    statKey: 'luck',
    label: '命运眷顾',
    desc: '提高商店与升级出现高阶品质的概率与拾取半径',
    icon: '🍀',
    unit: '',
    valuesByTier: { 1: 8, 2: 14, 3: 24, 4: 36 }
  }
];

export function rollTier(wave: number, luck: number): Tier {
  const luckBonus = Math.max(0, luck) * 0.0065;
  const waveFactor = Math.min(1, (wave - 1) / 9);
  const t4Chance = Math.min(0.35, Math.max(0, (wave >= 4 ? 0.04 + waveFactor * 0.15 : 0.015) + luckBonus * 0.65));
  const t3Chance = Math.min(0.44, (wave >= 2 ? 0.14 + waveFactor * 0.22 : 0.07) + luckBonus);
  const t2Chance = Math.min(0.56, 0.36 + waveFactor * 0.15 + luckBonus * 0.8);

  const r = Math.random();
  if (r < t4Chance) return 4;
  if (r < t4Chance + t3Chance) return 3;
  if (r < t4Chance + t3Chance + t2Chance) return 2;
  return 1;
}

export function generateUpgradeCards(wave: number, luck: number, count = 3): UpgradeCard[] {
  const pool = [...BLUEPRINTS];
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
