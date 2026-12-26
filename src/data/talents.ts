import { TalentDef } from '../types';

const TIERED_COSTS = [35, 75, 135, 220, 340];

export const META_TALENTS: TalentDef[] = [
  {
    id: 't_vitality',
    name: '深渊血脉',
    icon: '❤️',
    desc: '每级永久增加初始最大生命值 +12',
    maxRank: 5,
    costs: TIERED_COSTS,
    statKey: 'maxHp',
    amountPerRank: 12,
    unit: ''
  },
  {
    id: 't_mana',
    name: '秘法泉眼',
    icon: '💧',
    desc: '每级永久增加最大法力 +8，拓宽技能战术空间',
    maxRank: 5,
    costs: TIERED_COSTS,
    statKey: 'maxMp',
    amountPerRank: 8,
    unit: ''
  },
  {
    id: 't_mpregen',
    name: '星辰冥想',
    icon: '🌀',
    desc: '每级永久增加法力回复 +0.45/秒',
    maxRank: 5,
    costs: [40, 85, 150, 240, 360],
    statKey: 'mpRegen',
    amountPerRank: 0.45,
    unit: '/秒'
  },
  {
    id: 't_might',
    name: '杀戮意志',
    icon: '⚔️',
    desc: '每级永久增加全伤害 +6%',
    maxRank: 5,
    costs: [45, 95, 165, 260, 390],
    statKey: 'damagePct',
    amountPerRank: 6,
    unit: '%'
  },
  {
    id: 't_haste',
    name: '迅捷本能',
    icon: '⚡',
    desc: '每级永久增加攻击速度 +6%',
    maxRank: 5,
    costs: [45, 95, 165, 260, 390],
    statKey: 'attackSpeedPct',
    amountPerRank: 6,
    unit: '%'
  },
  {
    id: 't_armor',
    name: '黑曜护体',
    icon: '🛡️',
    desc: '每级永久增加护甲 +2',
    maxRank: 5,
    costs: TIERED_COSTS,
    statKey: 'armor',
    amountPerRank: 2,
    unit: ''
  },
  {
    id: 't_crit',
    name: '致命洞察',
    icon: '🎯',
    desc: '每级永久增加暴击率 +3%',
    maxRank: 5,
    costs: [40, 85, 150, 240, 360],
    statKey: 'critChance',
    amountPerRank: 3,
    unit: '%'
  },
  {
    id: 't_magnet',
    name: '磁力感召',
    icon: '🧲',
    desc: '每级永久增加拾取范围 +16，大幅降低波次未拾取损失',
    maxRank: 5,
    costs: [30, 65, 120, 195, 300],
    statKey: 'pickupRange',
    amountPerRank: 16,
    unit: ''
  },
  {
    id: 't_luck',
    name: '命运天平',
    icon: '🍀',
    desc: '每级永久增加幸运值 +5，提高中后期史诗与传说出现概率',
    maxRank: 5,
    costs: [40, 85, 150, 240, 360],
    statKey: 'luck',
    amountPerRank: 5,
    unit: ''
  },
  {
    id: 't_wealth',
    name: '商行传承',
    icon: '🪙',
    desc: '每级开局额外携带 +10 初始金币，前期抢先成型',
    maxRank: 5,
    costs: [35, 75, 135, 220, 340],
    startGoldPerRank: 10,
    unit: '金'
  }
];

export function getTalentUpgradeCost(def: TalentDef, currentRank: number): number {
  return def.costs[Math.min(def.costs.length - 1, currentRank)] ?? 350;
}
