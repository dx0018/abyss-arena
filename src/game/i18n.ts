import {
  DifficultyDef,
  EnemyDef,
  HeroDef,
  MapDef,
  PlayerStats,
  RelicDef,
  SynergyDef,
  TalentDef,
  Tier,
  UpgradeCard,
  WeaponDef
} from '../types';
import {
  DIFFICULTIES_EN,
  ENEMIES_EN,
  HEROES_EN,
  MAPS_EN,
  RELICS_EN,
  STAT_EN_LABELS,
  SYNERGIES_EN,
  TALENTS_EN,
  TIER_EN_NAMES,
  UPGRADES_EN,
  WEAPONS_EN
} from '../data/en';

export type Lang = 'zh' | 'en';

const LANG_KEY = 'abyss_arena_lang_v1';

let currentLang: Lang = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
})();

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title =
    lang === 'en'
      ? 'Abyss Arena — Dark Fantasy 2D Roguelike'
      : '深渊裂隙 Abyss Arena — 暗黑像素2D肉鸽';
}

export function toggleLang(): Lang {
  const next: Lang = currentLang === 'zh' ? 'en' : 'zh';
  setLang(next);
  return next;
}

export function isEn(): boolean {
  return currentLang === 'en';
}

export function t(zh: string, en: string): string {
  return currentLang === 'en' ? en : zh;
}

export function getTierName(tier: Tier, fallbackZh: string): string {
  return currentLang === 'en' ? TIER_EN_NAMES[tier] : fallbackZh;
}

export function getStatLabel(key: keyof PlayerStats, zh: { name: string; suffix: string }): { name: string; suffix: string } {
  return currentLang === 'en' ? (STAT_EN_LABELS[key] ?? zh) : zh;
}

export function locHero(h: HeroDef) {
  if (currentLang === 'en' && HEROES_EN[h.id]) {
    return { ...h, ...HEROES_EN[h.id] };
  }
  return h;
}

export function locMap(m: MapDef) {
  if (currentLang === 'en' && MAPS_EN[m.id]) {
    return { ...m, ...MAPS_EN[m.id] };
  }
  return m;
}

export function locDifficulty(d: DifficultyDef) {
  if (currentLang === 'en' && DIFFICULTIES_EN[d.id]) {
    return { ...d, ...DIFFICULTIES_EN[d.id] };
  }
  return d;
}

export function locWeapon(w: WeaponDef) {
  if (currentLang === 'en' && WEAPONS_EN[w.id]) {
    return { ...w, ...WEAPONS_EN[w.id] };
  }
  return w;
}

export function locRelic(r: RelicDef) {
  if (currentLang === 'en' && RELICS_EN[r.id]) {
    const en = RELICS_EN[r.id];
    return {
      ...r,
      name: en.name,
      description: en.description,
      specialDesc: en.specialDesc ?? r.specialDesc
    };
  }
  return r;
}

export function locSynergy(s: SynergyDef) {
  if (currentLang === 'en' && SYNERGIES_EN[s.id]) {
    const en = SYNERGIES_EN[s.id];
    return {
      ...s,
      name: en.name,
      bonuses: s.bonuses.map((b, idx) => ({
        ...b,
        label: en.bonusLabels[idx] ?? b.label
      }))
    };
  }
  return s;
}

export function locTalent(tal: TalentDef) {
  if (currentLang === 'en' && TALENTS_EN[tal.id]) {
    return { ...tal, ...TALENTS_EN[tal.id] };
  }
  return tal;
}

export function locUpgradeCard(card: UpgradeCard) {
  if (currentLang === 'en' && UPGRADES_EN[card.statKey]) {
    const en = UPGRADES_EN[card.statKey];
    return {
      ...card,
      label: en.label,
      desc: en.desc,
      unit: en.unit ?? card.unit
    };
  }
  return card;
}

export function locEnemy(e: EnemyDef) {
  if (currentLang === 'en' && ENEMIES_EN[e.id]) {
    const en = ENEMIES_EN[e.id];
    return { ...e, name: en.name, title: en.title ?? e.title };
  }
  return e;
}
