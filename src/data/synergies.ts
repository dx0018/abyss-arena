import { SynergyDef, SynergyTag, WeaponInstance } from '../types';
import { getWeaponById } from './weapons';

export const SYNERGIES: SynergyDef[] = [
  {
    id: 'melee',
    name: '狂战近战',
    icon: '⚔️',
    color: '#f5b841',
    bonuses: [
      { threshold: 2, label: '生命+16 · 护甲+3', statMods: { maxHp: 16, armor: 3 } },
      { threshold: 4, label: '生命+36 · 护甲+7 · 每5击震荡波', statMods: { maxHp: 36, armor: 7, rangePct: 15 } },
      { threshold: 6, label: '生命+68 · 护甲+13 · 近伤+14', statMods: { maxHp: 68, armor: 13, meleeDamage: 14 } }
    ]
  },
  {
    id: 'ranged',
    name: '迅影远程',
    icon: '🏹',
    color: '#52e890',
    bonuses: [
      { threshold: 2, label: '攻速+12% · 暴击+5%', statMods: { attackSpeedPct: 12, critChance: 5 } },
      { threshold: 4, label: '攻速+25% · 暴击弹射穿甲箭', statMods: { attackSpeedPct: 25, critChance: 12, rangedDamage: 7 } },
      { threshold: 6, label: '攻速+45% · 暴击+22% · 移速+28', statMods: { attackSpeedPct: 45, critChance: 22, moveSpeed: 28 } }
    ]
  },
  {
    id: 'magic',
    name: '元素秘法',
    icon: '🔮',
    color: '#c270ff',
    bonuses: [
      { threshold: 2, label: '法力+14 · 回蓝+0.7/秒', statMods: { maxMp: 14, mpRegen: 0.7 } },
      { threshold: 4, label: '法力+30 · 放技触发3连闪电', statMods: { maxMp: 30, mpRegen: 1.5, magicDamage: 9 } },
      { threshold: 6, label: '法力+52 · 回蓝+2.8/秒 · 冷却-10%', statMods: { maxMp: 52, mpRegen: 2.8, cooldownReduction: 10 } }
    ]
  },
  {
    id: 'blade',
    name: '嗜血锋刃',
    icon: '🩸',
    color: '#ff577f',
    bonuses: [
      { threshold: 2, label: '吸血+5% · 暴伤+20%', statMods: { lifesteal: 5, critDamage: 20 } },
      { threshold: 4, label: '吸血+12% · 暴伤+48% · 暴击+8%', statMods: { lifesteal: 12, critDamage: 48, critChance: 8 } }
    ]
  },
  {
    id: 'arcane',
    name: '奥能共鸣',
    icon: '✨',
    color: '#5ed2ff',
    bonuses: [
      { threshold: 2, label: '全伤害+10% · 冷却-8%', statMods: { damagePct: 10, cooldownReduction: 8 } },
      { threshold: 4, label: '全伤害+22% · 冷却-16% · 范围+18%', statMods: { damagePct: 22, cooldownReduction: 16, rangePct: 18 } }
    ]
  },
  {
    id: 'shadow',
    name: '暗影诡道',
    icon: '🌑',
    color: '#b975ff',
    bonuses: [
      { threshold: 2, label: '闪避+8% · 暴击+7%', statMods: { dodge: 8, critChance: 7 } },
      { threshold: 4, label: '闪避+18% · 暴伤+45% · 移速+24', statMods: { dodge: 18, critDamage: 45, moveSpeed: 24 } }
    ]
  },
  {
    id: 'heavy',
    name: '重装巨兵',
    icon: '🔨',
    color: '#ff9d42',
    bonuses: [
      { threshold: 2, label: '全伤害+12% · 护甲+4', statMods: { damagePct: 12, armor: 4 } },
      { threshold: 4, label: '全伤害+28% · 生命+45 · 范围+20%', statMods: { damagePct: 28, maxHp: 45, rangePct: 20 } }
    ]
  },
  {
    id: 'summon',
    name: '召唤构造',
    icon: '⚙️',
    color: '#63f5d0',
    bonuses: [
      { threshold: 2, label: '冷却-10% · 法伤+7 · 拾取+35', statMods: { cooldownReduction: 10, magicDamage: 7, pickupRange: 35 } },
      { threshold: 4, label: '冷却-22% · 全伤害+20% · 攻速+20%', statMods: { cooldownReduction: 22, damagePct: 20, attackSpeedPct: 20 } }
    ]
  }
];

export interface ActiveSynergyInfo {
  def: SynergyDef;
  count: number;
  activeTierIndex: number;
}

export function evaluateSynergies(weapons: WeaponInstance[]): ActiveSynergyInfo[] {
  const counts: Record<SynergyTag, number> = {
    melee: 0,
    ranged: 0,
    magic: 0,
    blade: 0,
    arcane: 0,
    shadow: 0,
    heavy: 0,
    summon: 0
  };

  for (const w of weapons) {
    const def = getWeaponById(w.defId);
    for (const tag of def.synergies) {
      counts[tag] += 1;
    }
  }

  return SYNERGIES.map((def) => {
    const count = counts[def.id];
    let activeTierIndex = -1;
    def.bonuses.forEach((b, idx) => {
      if (count >= b.threshold) activeTierIndex = idx;
    });
    return { def, count, activeTierIndex };
  }).filter((s) => s.count > 0);
}
