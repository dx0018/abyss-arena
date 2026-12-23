import { TalentDef } from '../types';

export const META_TALENTS: TalentDef[] = [
  {
    id: 't_vitality',
    name: '深渊血脉',
    icon: '❤️',
    desc: '每级永久增加初始最大生命值 +12',
    maxRank: 5,
    baseCost: 20,
    costStep: 15,
    statKey: 'maxHp',
    amountPerRank: 12,
    unit: ''
  },
  {
    id: 't_mana',
    name: '秘法泉眼',
    icon: '💧',
    desc: '每级永久增加最大法力 +15，让你更频繁释放大招',
    maxRank: 5,
    baseCost: 20,
    costStep: 15,
    statKey: 'maxMp',
    amountPerRank: 15,
    unit: ''
  },
  {
    id: 't_mpregen',
    name: '星辰冥想',
    icon: '🌀',
    desc: '每级永久增加法力回复 +1.2/秒',
    maxRank: 5,
    baseCost: 25,
    costStep: 18,
    statKey: 'mpRegen',
    amountPerRank: 1.2,
    unit: '/秒'
  },
  {
    id: 't_might',
    name: '杀戮意志',
    icon: '⚔️',
    desc: '每级永久增加全伤害 +6%',
    maxRank: 5,
    baseCost: 25,
    costStep: 20,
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
    baseCost: 25,
    costStep: 20,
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
    baseCost: 22,
    costStep: 18,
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
    baseCost: 24,
    costStep: 18,
    statKey: 'critChance',
    amountPerRank: 3,
    unit: '%'
  },
  {
    id: 't_wealth',
    name: '商行传承',
    icon: '🪙',
    desc: '每级开局额外携带 +12 初始金币，首波即可武装成型',
    maxRank: 5,
    baseCost: 20,
    costStep: 16,
    startGoldPerRank: 12,
    unit: '金'
  }
];

export function getTalentUpgradeCost(def: TalentDef, currentRank: number): number {
  return def.baseCost + currentRank * def.costStep;
}
