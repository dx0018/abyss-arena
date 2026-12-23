import {
  DIFFICULTIES,
  DifficultyId,
  getDifficultyById,
  MetaSaveData,
  PlayerStats,
  RunState,
  RunSummary,
  TIER_META,
  UpgradeCard
} from '../types';
import { HEROES, getHeroById } from '../data/heroes';
import { MAPS, getMapById } from '../data/maps';
import {
  getWeaponById,
  getWeaponSellValue,
  getWeaponTierCooldown,
  getWeaponTierDamage,
  WEAPONS
} from '../data/weapons';
import { getRelicById } from '../data/relics';
import { evaluateSynergies } from '../data/synergies';
import { getTalentUpgradeCost, META_TALENTS } from '../data/talents';
import {
  canMergeWeaponWithOffer,
  computeEffectiveStats,
  findMergePartner,
  MAX_WEAPONS
} from '../game/RunStateManager';
import { getTalentRank } from '../game/MetaProgression';
import { getSpriteDataUrl } from '../game/PixelTextures';
import {
  getLang,
  getStatLabel,
  getTierName,
  isEn,
  locDifficulty,
  locHero,
  locMap,
  locRelic,
  locSynergy,
  locTalent,
  locUpgradeCard,
  locWeapon,
  t
} from '../game/i18n';
import { HudSnapshot } from '../game/ArenaScene';

export interface UIActions {
  onStartRun: (heroId: string, mapId: string, difficultyId: DifficultyId) => void;
  onUpgradeTalent: (talentId: string) => void;
  onSelectUpgrade: (card: UpgradeCard) => void;
  onRerollUpgrades: () => void;
  onCloseChest: () => void;
  onBuyOffer: (offerUid: string) => void;
  onToggleLockOffer: (offerUid: string) => void;
  onRerollShop: () => void;
  onMergeWeapon: (weaponUid: string) => void;
  onAutoMergeAll: () => void;
  onSellWeapon: (weaponUid: string) => void;
  onStartNextWave: () => void;
  onTriggerDodge: () => void;
  onTriggerSkill: () => void;
  onTriggerUlt: () => void;
  onToggleAimMode: () => void;
  onToggleMute: () => void;
  onToggleLang: () => void;
  onTogglePause: () => void;
  onQuitToMenu: () => void;
  onRestartRun: () => void;
}

const STAT_LABELS: Record<keyof PlayerStats, { name: string; suffix: string }> = {
  maxHp: { name: '最大生命', suffix: '' },
  hpRegen: { name: '生命再生', suffix: '/秒' },
  maxMp: { name: '最大法力', suffix: '' },
  mpRegen: { name: '法力回复', suffix: '/秒' },
  armor: { name: '护甲', suffix: '' },
  damagePct: { name: '全伤害加成', suffix: '%' },
  meleeDamage: { name: '近战伤害', suffix: '' },
  rangedDamage: { name: '远程伤害', suffix: '' },
  magicDamage: { name: '法术伤害', suffix: '' },
  attackSpeedPct: { name: '攻击速度', suffix: '%' },
  critChance: { name: '暴击率', suffix: '%' },
  critDamage: { name: '暴击伤害', suffix: '%' },
  moveSpeed: { name: '移动速度', suffix: '' },
  lifesteal: { name: '攻击吸血', suffix: '%' },
  rangePct: { name: '范围加成', suffix: '%' },
  pickupRange: { name: '拾取半径', suffix: '' },
  dodge: { name: '闪避率', suffix: '%' },
  cooldownReduction: { name: '冷却缩减', suffix: '%' },
  luck: { name: '幸运值', suffix: '' }
};

function formatRelicMods(mods: Partial<PlayerStats>): string {
  return Object.entries(mods)
    .filter(([, v]) => typeof v === 'number' && v !== 0)
    .map(([k, v]) => {
      const meta = getStatLabel(k as keyof PlayerStats, STAT_LABELS[k as keyof PlayerStats]);
      const sign = (v as number) > 0 ? '+' : '';
      return `${meta.name} ${sign}${v}${meta.suffix}`;
    })
    .join(' · ');
}

export class GameUI {
  private root: HTMLElement;
  private actions: UIActions;
  private selectedHeroId = HEROES[0].id;
  private selectedMapId = MAPS[0].id;
  private selectedDifficultyId: DifficultyId = 'normal';
  private hudMounted = false;
  private lastBannerText = '';
  private activeSubModal: 'none' | 'talents' | 'codex' = 'none';

  constructor(root: HTMLElement, actions: UIActions) {
    this.root = root;
    this.actions = actions;
  }

  public renderMenu(metaSave: MetaSaveData): void {
    this.hudMounted = false;

    if (this.activeSubModal === 'talents') {
      this.renderTalentsModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'codex') {
      this.renderWeaponCodexModal(metaSave);
      return;
    }

    const heroCards = HEROES.map((rawH) => {
      const h = locHero(rawH);
      const startWpn = locWeapon(getWeaponById(h.startWeaponId));
      const isSel = h.id === this.selectedHeroId;
      return `
        <div class="select-card ${isSel ? 'selected' : ''}" data-hero-id="${h.id}">
          <div class="hero-head">
            <div class="avatar-box" style="border-color: ${h.accentColor}">
              <img class="art-img" src="${getSpriteDataUrl(h.spriteKey)}" alt="${h.name}" />
            </div>
            <div>
              <div class="card-title" style="color: ${h.accentColor}">${h.name}</div>
              <div class="card-sub">${h.title}</div>
            </div>
          </div>
          <div class="weapon-mini-tag">
            <img class="art-img" src="${getSpriteDataUrl(startWpn.spriteKey)}" alt="${startWpn.name}" />
            <span>${t('初始武器：', 'Start: ')}<strong>${startWpn.name}</strong></span>
          </div>
          <div class="skill-pill">
            <div class="skill-pill-head"><strong>${t('被动', 'Passive')} · ${h.passiveName}</strong></div>
            ${h.passiveDesc}
          </div>
          <div class="skill-pill">
            <div class="skill-pill-head">
              <strong>[Space] ${h.skillName}</strong>
              <span class="mp-tag">💧${h.skillManaCost} MP</span>
            </div>
            ${h.skillDesc}
          </div>
          <div class="skill-pill ult">
            <div class="skill-pill-head">
              <strong>[Q/${t('右键', 'RMB')}] ${h.ultName}</strong>
              <span class="mp-tag">💧${h.ultManaCost} MP</span>
            </div>
            ${h.ultDesc}
          </div>
        </div>
      `;
    }).join('');

    const mapCards = MAPS.map((rawM) => {
      const m = locMap(rawM);
      const isSel = m.id === this.selectedMapId;
      const cleared = metaSave.clearedMaps.includes(m.id);
      const best = metaSave.bestWaveByMap[m.id] ?? 0;
      return `
        <div class="select-card ${isSel ? 'selected' : ''}" data-map-id="${m.id}">
          <div class="map-swatch" style="background: linear-gradient(90deg, ${m.palette.accentHex}, transparent)"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div class="card-title" style="color:${m.palette.accentHex}">${m.name}</div>
            <div style="display:flex;align-items:center;gap:6px;">
              ${cleared ? `<span class="cleared-pill">🏆 ${t('已征服', 'Cleared')}</span>` : best > 0 ? `<span class="card-sub">${t(`最高第 ${best} 波`, `Best W${best}`)}</span>` : ''}
              <span class="card-sub">${m.difficultyLabel}</span>
            </div>
          </div>
          <div class="card-desc">${m.description}</div>
          <div class="hazard-box">
            <strong>${m.hazardName}</strong>${t('：', ': ')}${m.hazardDesc}
          </div>
        </div>
      `;
    }).join('');

    const diffCards = DIFFICULTIES.map((rawD) => {
      const d = locDifficulty(rawD);
      const isSel = d.id === this.selectedDifficultyId;
      return `
        <div class="diff-card ${isSel ? 'selected' : ''}" data-diff-id="${d.id}" style="border-color:${isSel ? d.color : 'var(--border)'}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:900;font-size:13.5px;color:${d.color}">${isSel ? '✦ ' : ''}${d.name}</span>
            <span class="cleared-pill" style="color:${d.color};border-color:${d.color};background:rgba(255,255,255,0.05)">${d.badge}</span>
          </div>
          <div class="card-desc" style="font-size:11px;">${d.desc}</div>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="menu-shell">
          <div class="menu-topbar">
            <div class="title-left">
              <div class="title-kicker">DARK FANTASY ACTION ROGUELIKE · V4 EDITION</div>
              <h1 class="title-main">${t('深渊裂隙 · ABYSS ARENA', 'ABYSS ARENA')}</h1>
              <div class="title-sub">${t(
                '4 大生态交互地图 · 战术掩体与元素爆裂桶 · 实时小地图雷达 · [Shift] 闪避翻滚 · 22 把神兵与 7 大羁绊',
                '4 Interactive Biome Maps · Cover Pillars & Blast Barrels · Live Minimap Radar · [Shift] Dodge Roll · 22 Weapons & 7 Synergies'
              )}</div>
            </div>
            <div class="meta-wallet-bar">
              <button class="btn" id="btn-toggle-lang" title="Switch Language / 切换语言">🌐 ${isEn() ? '中文' : 'English'}</button>
              <button class="btn" id="btn-open-codex">🗡️ ${t('22 武器图鉴', 'Weapon Codex')}</button>
              <div class="soul-pill" title="${t('每局结算获得深渊魂晶，用于永久强化角色属性', 'Earn Soul Shards each run to permanently upgrade talents')}">
                💎 <span>${metaSave.soulShards}</span> ${t('魂晶', 'Shards')}
              </div>
              <button class="btn btn-soul" id="btn-open-talents">✨ ${t('魂晶天赋殿堂', 'Soul Talents')}</button>
            </div>
          </div>

          <div>
            <div class="section-label">${t('① 选择你的英雄', '① Choose Your Hero')} <span class="badge">${t('4 位职业 · 被动 + [Space] 技能 + [Q] 终极大招', '4 Classes · Passive + [Space] Skill + [Q] Ultimate')}</span></div>
            <div class="hero-grid">${heroCards}</div>
          </div>

          <div>
            <div class="section-label">${t('② 选择征战地图', '② Choose Your Arena')} <span class="badge">${t('4 大交互战场 · 石柱掩体挡弹幕 · 元素爆裂桶 · 秘宝晶簇 · 疾风符文阵', '4 Interactive Arenas · Cover Pillars · Blast Barrels · Crystal Geodes · Wind Runes')}</span></div>
            <div class="map-grid">${mapCards}</div>
          </div>

          <div>
            <div class="section-label">${t('③ 选择试炼难度', '③ Choose Difficulty')} <span class="badge">${t('高难度额外奖励大量魂晶', 'Higher difficulties grant bonus Soul Shards')}</span></div>
            <div class="diff-grid">${diffCards}</div>
          </div>

          <div class="menu-footer">
            <div class="controls-hint">
              <span><span class="kbd">WASD</span> ${t('移动', 'Move')}</span>
              <span><span class="kbd">Shift</span> ${t('闪避翻滚', 'Dodge')}</span>
              <span><span class="kbd">Space</span> ${t('主动技', 'Skill')}</span>
              <span><span class="kbd">Q / ${t('右键', 'RMB')}</span> ${t('终极大招', 'Ult')}</span>
              <span><span class="kbd">Tab</span> ${t('自动/手动瞄准', 'Auto/Manual Aim')}</span>
              <span><span class="kbd">Esc</span> ${t('暂停', 'Pause')}</span>
            </div>
            <button class="btn btn-primary" id="btn-start-run">⚔️ ${t('踏入深渊（开始战斗）', 'Enter the Abyss (Play)')}</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLElement>('[data-hero-id]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedHeroId = el.dataset.heroId!;
        this.renderMenu(metaSave);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-map-id]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedMapId = el.dataset.mapId!;
        this.renderMenu(metaSave);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-diff-id]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedDifficultyId = el.dataset.diffId as DifficultyId;
        this.renderMenu(metaSave);
      });
    });

    this.root.querySelector('#btn-toggle-lang')?.addEventListener('click', () => {
      this.actions.onToggleLang();
    });

    this.root.querySelector('#btn-open-talents')?.addEventListener('click', () => {
      this.activeSubModal = 'talents';
      this.renderMenu(metaSave);
    });

    this.root.querySelector('#btn-open-codex')?.addEventListener('click', () => {
      this.activeSubModal = 'codex';
      this.renderMenu(metaSave);
    });

    this.root.querySelector('#btn-start-run')?.addEventListener('click', () => {
      this.actions.onStartRun(this.selectedHeroId, this.selectedMapId, this.selectedDifficultyId);
    });
  }

  private renderWeaponCodexModal(metaSave: MetaSaveData): void {
    const cards = WEAPONS.map((rawW) => {
      const w = locWeapon(rawW);
      return `
      <div class="codex-card" style="border-color:rgba(255,255,255,0.16)">
        <div style="display:flex;align-items:center;gap:10px;">
          <div class="offer-icon" style="border:1px solid ${w.color}">
            <img class="art-img" src="${getSpriteDataUrl(w.spriteKey)}" alt="${w.name}" />
          </div>
          <div>
            <div class="card-title" style="color:${w.color}">${w.name}</div>
            <div class="card-sub">${w.tags.join(' · ')}</div>
          </div>
        </div>
        <div class="card-desc">${w.description}</div>
        <div class="offer-stats">${t(`基础伤 ${w.baseDamage} · 冷却 ${w.attackCooldown}s · 射程 ${w.range}`, `DMG ${w.baseDamage} · CD ${w.attackCooldown}s · Range ${w.range}`)}</div>
      </div>
    `;
    }).join('');

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(1120px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title">🗡️ ${t('深渊军械库 · 全 22 把神兵图鉴', 'Abyss Armory · All 22 Weapons')}</div>
              <div class="card-sub">${t('所有武器均可在局内商店刷出，同名同阶两把可一路合成升阶至 T4 传说品质', 'All weapons appear in the shop; merge two identical weapons of the same tier up to T4 Legendary')}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="btn" id="btn-codex-lang">🌐 ${isEn() ? '中文' : 'English'}</button>
              <button class="btn btn-primary" id="btn-close-codex" style="padding:8px 20px;font-size:14px;">${t('返回大厅', 'Back')}</button>
            </div>
          </div>
          <div class="codex-grid">${cards}</div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-codex-lang')?.addEventListener('click', () => this.actions.onToggleLang());
    this.root.querySelector('#btn-close-codex')?.addEventListener('click', () => {
      this.activeSubModal = 'none';
      this.renderMenu(metaSave);
    });
  }

  private renderTalentsModal(metaSave: MetaSaveData): void {
    const cards = META_TALENTS.map((rawT) => {
      const tal = locTalent(rawT);
      const rank = getTalentRank(metaSave, tal.id);
      const isMax = rank >= tal.maxRank;
      const cost = getTalentUpgradeCost(tal, rank);
      const canBuy = !isMax && metaSave.soulShards >= cost;
      const pips = Array.from({ length: tal.maxRank })
        .map((_, idx) => `<div class="talent-pip ${idx < rank ? 'on' : ''}"></div>`)
        .join('');
      return `
        <div class="talent-card ${isMax ? 'maxed' : ''}">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
              <span style="font-size:24px;">${tal.icon}</span>
              <span class="card-sub" style="color:${isMax ? 'var(--gold)' : '#d6b0ff'};font-weight:800;">Lv.${rank} / ${tal.maxRank}</span>
            </div>
            <div class="card-title">${tal.name}</div>
            <div class="card-desc" style="margin:4px 0 8px;">${tal.desc}</div>
            <div class="talent-pips">${pips}</div>
          </div>
          <button class="btn btn-sm ${isMax ? '' : 'btn-soul'}" data-upgrade-talent="${tal.id}" ${canBuy ? '' : 'disabled'}>
            ${isMax ? `✨ ${t('已满级', 'MAX')}` : `💎 ${cost} ${t('强化', 'Upgrade')}`}
          </button>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(980px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title" style="color:#e0b5ff;">✨ ${t('魂晶天赋殿堂（永久生效）', 'Soul Shard Talents (Permanent)')}</div>
              <div class="card-sub">${t(
                `永久强化对所有英雄与地图生效 · 累计征战 ${metaSave.totalRuns} 局 · 累计击杀 ${metaSave.totalKills} 敌`,
                `Applies to all heroes & maps · Runs: ${metaSave.totalRuns} · Total Kills: ${metaSave.totalKills}`
              )}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <button class="btn btn-sm" id="btn-talent-lang">🌐 ${isEn() ? '中文' : 'English'}</button>
              <div class="soul-pill">💎 ${metaSave.soulShards} ${t('魂晶', 'Shards')}</div>
              <button class="btn btn-primary" id="btn-close-talents" style="padding:8px 18px;font-size:14px;">${t('返回大厅', 'Back')}</button>
            </div>
          </div>
          <div class="talents-grid">${cards}</div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-talent-lang')?.addEventListener('click', () => this.actions.onToggleLang());
    this.root.querySelectorAll<HTMLElement>('[data-upgrade-talent]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onUpgradeTalent(el.dataset.upgradeTalent!));
    });
    this.root.querySelector('#btn-close-talents')?.addEventListener('click', () => {
      this.activeSubModal = 'none';
      this.renderMenu(metaSave);
    });
  }

  public mountCombatHud(state: RunState): void {
    this.hudMounted = true;
    this.lastBannerText = '';
    const hero = locHero(getHeroById(state.heroId));
    const activeSynergies = evaluateSynergies(state.weapons).filter((s) => s.activeTierIndex >= 0);

    const activeSynHtml = activeSynergies
      .map((s) => {
        const synDef = locSynergy(s.def);
        const bonus = synDef.bonuses[s.activeTierIndex];
        return `
          <div class="hud-syn-pill" style="border-color:${synDef.color}" title="${synDef.name}: ${bonus.label}">
            <span>${synDef.icon}</span>
            <span style="color:${synDef.color}">${synDef.name} (${s.count})</span>
          </div>
        `;
      })
      .join('');

    const weaponSlots = Array.from({ length: MAX_WEAPONS })
      .map((_, idx) => {
        const w = state.weapons[idx];
        if (!w) {
          return `<div class="weapon-hud-slot" style="opacity:0.32"></div>`;
        }
        const def = locWeapon(getWeaponById(w.defId));
        const tm = TIER_META[w.tier];
        return `
          <div class="weapon-hud-slot" style="border-color:${tm.color};background:${tm.bg};box-shadow:0 0 10px ${tm.glow}" title="${def.name} (${getTierName(w.tier, tm.name)})">
            <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" alt="${def.name}" />
            <span class="tier-dot" style="color:${tm.color}">T${w.tier}</span>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="combat-vignette"></div>
      <div class="hud-layer">
        <div class="hud-top">
          <div class="hud-bars">
            <div class="bar-row">
              <div class="bar-fill hp" id="hud-hp-fill" style="width:100%"></div>
              <div class="bar-text"><span>❤️ HP</span><span id="hud-hp-text">-- / --</span></div>
            </div>
            <div class="bar-row">
              <div class="bar-fill mp" id="hud-mp-fill" style="width:100%"></div>
              <div class="bar-text"><span>💧 MP</span><span id="hud-mp-text">-- / --</span></div>
            </div>
            <div class="bar-row compact">
              <div class="bar-fill xp" id="hud-xp-fill" style="width:0%"></div>
              <div class="bar-text"><span id="hud-lvl-text">Lv.1</span><span id="hud-xp-text">0 / 24</span></div>
            </div>
            <div class="hud-meta-row">
              <span class="gold-text">🪙 <span id="hud-gold">0</span></span>
              <span>💀 <span id="hud-kills">0</span></span>
              <span id="hud-pending-lvl"></span>
            </div>
          </div>

          <div class="hud-center">
            <div class="wave-box">
              <div class="wave-label" id="hud-wave-label">第 1 / 10 波</div>
              <div class="wave-timer" id="hud-wave-timer">25s</div>
              <div id="hud-wave-event"></div>
            </div>
            <div id="hud-boss-container" style="width:100%;display:flex;justify-content:center;"></div>
            <div id="hud-banner-container"></div>
          </div>

          <div class="hud-right-col">
            <div class="hud-actions">
              <button class="btn btn-sm" id="hud-aim-btn">🎯 ${t('自动瞄准', 'Auto Aim')}</button>
              <button class="btn btn-sm" id="hud-lang-btn" title="Switch Language / 切换语言">🌐 ${isEn() ? '中' : 'EN'}</button>
              <button class="btn btn-sm" id="hud-mute-btn">${state.muted ? '🔇' : '🔊'}</button>
              <button class="btn btn-sm" id="hud-pause-btn">⏸ ${t('暂停', 'Pause')}</button>
            </div>
            <div class="minimap-card" title="${t('战术雷达：绿点=自己 · 青点=祭坛 · 橙点=爆裂桶 · 黄点=哥布林/秘晶 · 红点=敌人', 'Tactical Radar: Green=You · Cyan=Shrine · Orange=Barrel · Yellow=Loot · Red=Enemies')}">
              <canvas id="hud-minimap" width="148" height="98"></canvas>
              <div class="minimap-legend">
                <span><i style="background:#63f5ff"></i>${t('祭坛', 'Shrine')}</span>
                <span><i style="background:#ff8c38"></i>${t('爆桶', 'Barrel')}</span>
                <span><i style="background:#ffe047"></i>${t('秘宝', 'Loot')}</span>
                <span><i style="background:#ff4d68"></i>${t('敌群', 'Foes')}</span>
              </div>
            </div>
            <div id="hud-combo-container"></div>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="hud-bottom-stack">
            ${activeSynHtml ? `<div class="hud-synergy-row">${activeSynHtml}</div>` : ''}
            <div class="skill-dock">
              <button class="skill-btn-box dodge ready" id="hud-dodge-box" title="${t('按 Shift 无敌闪避翻滚 (0 MP)', 'Press Shift to Dodge Roll (0 MP)')}">
                <div class="skill-cd-overlay" id="hud-dodge-cd" style="width:100%"></div>
                <span class="skill-main-lbl">💨 [Shift] ${t('闪避', 'Dodge')}</span>
                <span class="skill-sub-lbl" id="hud-dodge-sub">${t('无敌翻滚 · 就绪', 'I-Frames · Ready')}</span>
              </button>
              <button class="skill-btn-box ready" id="hud-skill-box" title="${t('按 Space / E 释放', 'Press Space / E to cast')}">
                <div class="skill-cd-overlay" id="hud-skill-cd" style="width:100%"></div>
                <span class="skill-main-lbl" id="hud-skill-text">⚡ [Space] ${hero.skillName}</span>
                <span class="skill-sub-lbl" id="hud-skill-sub">💧 ${hero.skillManaCost} MP · ${t('就绪', 'Ready')}</span>
              </button>
              <button class="skill-btn-box ult ready" id="hud-ult-box" title="${t('按 Q 或 鼠标右键 释放', 'Press Q or Right-Click to cast')}">
                <div class="skill-cd-overlay" id="hud-ult-cd" style="width:100%"></div>
                <span class="skill-main-lbl" id="hud-ult-text">🌟 [Q] ${hero.ultName}</span>
                <span class="skill-sub-lbl" id="hud-ult-sub">💧 ${hero.ultManaCost} MP · ${t('就绪', 'Ready')}</span>
              </button>
              <div class="weapon-hud-strip">${weaponSlots}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector<HTMLButtonElement>('#hud-aim-btn')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onToggleAimMode();
    });
    this.root.querySelector<HTMLButtonElement>('#hud-lang-btn')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onToggleLang();
    });
    this.root.querySelector<HTMLButtonElement>('#hud-mute-btn')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onToggleMute();
    });
    this.root.querySelector<HTMLButtonElement>('#hud-pause-btn')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onTogglePause();
    });
    this.root.querySelector<HTMLButtonElement>('#hud-dodge-box')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onTriggerDodge();
    });
    this.root.querySelector<HTMLButtonElement>('#hud-skill-box')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onTriggerSkill();
    });
    this.root.querySelector<HTMLButtonElement>('#hud-ult-box')?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.actions.onTriggerUlt();
    });
  }

  public updateCombatHud(snap: HudSnapshot, muted: boolean): void {
    if (!this.hudMounted) return;

    const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
    const mpPct = Math.max(0, Math.min(100, (snap.mp / Math.max(1, snap.maxMp)) * 100));
    const xpPct = Math.max(0, Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100));

    const setW = (id: string, pct: number) => {
      const el = this.root.querySelector<HTMLElement>(id);
      if (el) el.style.width = `${pct}%`;
    };
    const setT = (id: string, txt: string) => {
      const el = this.root.querySelector<HTMLElement>(id);
      if (el) el.textContent = txt;
    };

    setW('#hud-hp-fill', hpPct);
    setT('#hud-hp-text', `${snap.hp} / ${snap.maxHp}`);
    setW('#hud-mp-fill', mpPct);
    setT('#hud-mp-text', `${snap.mp} / ${snap.maxMp} (+${snap.mpRegen}/s)`);
    setW('#hud-xp-fill', xpPct);
    setT('#hud-lvl-text', `Lv.${snap.level}`);
    setT('#hud-xp-text', `${snap.xp} / ${snap.xpToNext}`);
    setT('#hud-gold', `${snap.gold}`);
    setT('#hud-kills', `${snap.kills}`);

    const pendingEl = this.root.querySelector<HTMLElement>('#hud-pending-lvl');
    if (pendingEl) {
      pendingEl.innerHTML =
        snap.pendingLevelUps > 0
          ? `<span class="pending-lvl-badge">${t(`待选强化 +${snap.pendingLevelUps}`, `Upgrades +${snap.pendingLevelUps}`)}</span>`
          : '';
    }

    setT(
      '#hud-wave-label',
      snap.isBossWave
        ? `👑 ${t('终极波次', 'BOSS WAVE')} · ${snap.difficultyName}`
        : `${t(`第 ${snap.wave} / ${snap.totalWaves} 波`, `Wave ${snap.wave} / ${snap.totalWaves}`)} · ${snap.difficultyName}`
    );

    const waveTimer = this.root.querySelector<HTMLElement>('#hud-wave-timer');
    if (waveTimer) {
      waveTimer.textContent = snap.isBossWave ? t('BOSS战', 'BOSS') : `${snap.waveTimeLeft}s`;
      waveTimer.style.color = snap.isBossWave ? '#ff6978' : snap.waveTimeLeft <= 5 ? '#ffd44d' : '#f0f4fc';
    }

    const waveEventEl = this.root.querySelector<HTMLElement>('#hud-wave-event');
    if (waveEventEl) {
      const nextHtml = snap.waveEventLabel ? `<div class="wave-event-pill">${snap.waveEventLabel}</div>` : '';
      if (waveEventEl.innerHTML !== nextHtml) waveEventEl.innerHTML = nextHtml;
    }

    setT('#hud-aim-btn', snap.aimMode === 'auto' ? `🎯 ${t('自动瞄准', 'Auto Aim')}` : `🖱️ ${t('手动瞄准', 'Manual Aim')}`);
    setT('#hud-mute-btn', muted ? '🔇' : '🔊');

    const dodgeBox = this.root.querySelector<HTMLElement>('#hud-dodge-box');
    const dodgeCd = this.root.querySelector<HTMLElement>('#hud-dodge-cd');
    const dodgeSub = this.root.querySelector<HTMLElement>('#hud-dodge-sub');
    if (dodgeBox && dodgeCd && dodgeSub) {
      if (snap.dodgeCooldownLeft <= 0) {
        dodgeBox.classList.add('ready');
        dodgeCd.style.width = '100%';
        dodgeSub.textContent = t('无敌翻滚 · 就绪', 'I-Frames · Ready');
      } else {
        dodgeBox.classList.remove('ready');
        const pct = Math.max(
          0,
          Math.min(100, (1 - snap.dodgeCooldownLeft / Math.max(0.1, snap.dodgeCooldownMax)) * 100)
        );
        dodgeCd.style.width = `${pct}%`;
        dodgeSub.textContent = `${t('冷却', 'CD')} ${snap.dodgeCooldownLeft.toFixed(1)}s`;
      }
    }

    const skillBox = this.root.querySelector<HTMLElement>('#hud-skill-box');
    const skillCd = this.root.querySelector<HTMLElement>('#hud-skill-cd');
    const skillSub = this.root.querySelector<HTMLElement>('#hud-skill-sub');
    if (skillBox && skillCd && skillSub) {
      const hasMp = snap.mp >= snap.skillManaCost;
      if (snap.skillCooldownLeft <= 0) {
        skillBox.classList.toggle('ready', hasMp);
        skillBox.classList.toggle('no-mp', !hasMp);
        skillCd.style.width = hasMp ? '100%' : '0%';
        skillSub.textContent = hasMp
          ? `💧 ${snap.skillManaCost} MP · ${t('就绪', 'Ready')}`
          : `💧 ${t('缺蓝', 'Low MP')} (${snap.skillManaCost} MP)`;
      } else {
        skillBox.classList.remove('ready', 'no-mp');
        const pct = Math.max(0, Math.min(100, (1 - snap.skillCooldownLeft / Math.max(0.1, snap.skillCooldownMax)) * 100));
        skillCd.style.width = `${pct}%`;
        skillSub.textContent = `${t('冷却', 'CD')} ${snap.skillCooldownLeft.toFixed(1)}s`;
      }
    }

    const ultBox = this.root.querySelector<HTMLElement>('#hud-ult-box');
    const ultCd = this.root.querySelector<HTMLElement>('#hud-ult-cd');
    const ultSub = this.root.querySelector<HTMLElement>('#hud-ult-sub');
    if (ultBox && ultCd && ultSub) {
      const hasMp = snap.mp >= snap.ultManaCost;
      if (snap.ultActiveLeft > 0) {
        ultBox.classList.add('ready');
        ultBox.classList.remove('no-mp');
        ultCd.style.width = '100%';
        ultSub.textContent = `✨ ${t('释放中', 'Active')} ${snap.ultActiveLeft.toFixed(1)}s`;
      } else if (snap.ultCooldownLeft <= 0) {
        ultBox.classList.toggle('ready', hasMp);
        ultBox.classList.toggle('no-mp', !hasMp);
        ultCd.style.width = hasMp ? '100%' : '0%';
        ultSub.textContent = hasMp
          ? `💧 ${snap.ultManaCost} MP · ${t('大招就绪', 'Ult Ready')}`
          : `💧 ${t('缺蓝', 'Low MP')} (${snap.ultManaCost} MP)`;
      } else {
        ultBox.classList.remove('ready', 'no-mp');
        const pct = Math.max(0, Math.min(100, (1 - snap.ultCooldownLeft / Math.max(0.1, snap.ultCooldownMax)) * 100));
        ultCd.style.width = `${pct}%`;
        ultSub.textContent = `${t('冷却', 'CD')} ${snap.ultCooldownLeft.toFixed(1)}s`;
      }
    }

    const comboContainer = this.root.querySelector<HTMLElement>('#hud-combo-container');
    if (comboContainer) {
      if (snap.combo >= 3) {
        const tierTxt =
          snap.combo >= 40
            ? t('🔥 深渊主宰 (+15%伤 +9%速)', '🔥 Overlord (+15% DMG +9% Spd)')
            : snap.combo >= 15
            ? t('⚡ 疾风连斩 (+9%移速)', '⚡ Gale Streak (+9% Spd)')
            : t('⚔️ 连杀进行中', '⚔️ Combo Active');
        comboContainer.innerHTML = `
          <div class="combo-box">
            <div class="combo-num">${snap.combo} COMBO</div>
            <div class="combo-tag">${tierTxt}</div>
            <div class="combo-bar"><div class="combo-bar-fill" style="width:${snap.comboTimerPct}%"></div></div>
          </div>
        `;
      } else {
        comboContainer.innerHTML = '';
      }
    }

    const bossContainer = this.root.querySelector<HTMLElement>('#hud-boss-container');
    if (bossContainer) {
      if (snap.bossBar) {
        const pct = Math.max(0, Math.min(100, (snap.bossBar.hp / Math.max(1, snap.bossBar.maxHp)) * 100));
        bossContainer.innerHTML = `
          <div class="boss-bar-wrap">
            <div class="boss-bar-title">
              <span>${snap.bossBar.isBoss ? '👑 ' : '⚠️ '}${snap.bossBar.name} · ${snap.bossBar.title}</span>
              <span>${snap.bossBar.hp} / ${snap.bossBar.maxHp}</span>
            </div>
            <div class="boss-bar-track"><div class="boss-bar-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      } else {
        bossContainer.innerHTML = '';
      }
    }

    const bannerContainer = this.root.querySelector<HTMLElement>('#hud-banner-container');
    if (bannerContainer) {
      const nextBanner = snap.banner ?? '';
      if (nextBanner !== this.lastBannerText) {
        this.lastBannerText = nextBanner;
        bannerContainer.innerHTML = nextBanner ? `<div class="banner-toast">${nextBanner}</div>` : '';
      }
    }

    this.drawTacticalMinimap(snap);
  }

  private drawTacticalMinimap(snap: HudSnapshot): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('#hud-minimap');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const sx = cw / Math.max(1, snap.radar.arenaW);
    const sy = ch / Math.max(1, snap.radar.arenaH);

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = 'rgba(8, 11, 20, 0.92)';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle courtyard cross lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cw / 2, 4);
    ctx.lineTo(cw / 2, ch - 4);
    ctx.moveTo(4, ch / 2);
    ctx.lineTo(cw - 4, ch / 2);
    ctx.stroke();

    // Camera viewport box around player
    const vw = Math.min(cw, window.innerWidth * sx);
    const vh = Math.min(ch, window.innerHeight * sy);
    const vx = Math.max(1, Math.min(cw - vw - 1, snap.radar.px * sx - vw / 2));
    const vy = Math.max(1, Math.min(ch - vh - 1, snap.radar.py * sy - vh / 2));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.strokeRect(vx, vy, vw, vh);

    for (const b of snap.radar.blips) {
      const bx = b.x * sx;
      const by = b.y * sy;
      if (b.kind === 'pillar') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      } else if (b.kind === 'wind') {
        ctx.strokeStyle = '#63f2ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'barrel') {
        ctx.fillStyle = '#ff8c38';
        ctx.beginPath();
        ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'crystal' || b.kind === 'chest') {
        ctx.fillStyle = '#ffe047';
        ctx.fillRect(bx - 2.3, by - 2.3, 4.6, 4.6);
      } else if (b.kind === 'shrine') {
        ctx.fillStyle = '#63f5ff';
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'goblin') {
        ctx.fillStyle = '#ffe047';
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'boss' || b.kind === 'elite') {
        ctx.fillStyle = '#ff3860';
        ctx.beginPath();
        ctx.arc(bx, by, b.kind === 'boss' ? 4.5 : 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(239, 68, 89, 0.85)';
        ctx.fillRect(bx - 1.3, by - 1.3, 2.6, 2.6);
      }
    }

    // Player position beacon
    const px = snap.radar.px * sx;
    const py = snap.radar.py * sy;
    ctx.fillStyle = '#5effa1';
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  public renderChestReward(relicId: string, bonusGold: number, remainingChests: number): void {
    this.hudMounted = false;
    const relic = locRelic(getRelicById(relicId));
    const tm = TIER_META[relic.tier];
    const tName = getTierName(relic.tier, tm.name);
    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:520px;text-align:center;">
          <div style="font-size:12px;color:var(--gold);letter-spacing:2.5px;">ELITE TREASURE CHEST</div>
          <h2 class="modal-title" style="margin:6px 0 14px;">🎁 ${t('精英黄金秘宝箱', 'Elite Golden Chest')}</h2>
          <div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px;border-radius:14px;border:2px solid ${tm.color};background:${tm.bg};box-shadow:0 0 28px ${tm.glow}">
            <img class="art-img" src="${getSpriteDataUrl(relic.spriteKey)}" style="width:68px;height:68px;" alt="${relic.name}" />
            <span class="upgrade-tier" style="color:${tm.color};border:1px solid ${tm.color}">${tName}${t('遗物', ' Relic')}</span>
            <div style="font-size:21px;font-weight:900;color:${tm.color}">${relic.name}</div>
            <div class="card-desc">${relic.description}</div>
            <div class="offer-stats">${formatRelicMods(relic.statMods)}</div>
            ${relic.specialDesc ? `<div class="hazard-box">✨ ${t('特效：', 'Effect: ')}${relic.specialDesc}</div>` : ''}
            <div class="gold-text" style="font-weight:800;font-size:15px;">${t(`额外战利品：+${bonusGold} 金币`, `Bonus Loot: +${bonusGold} Gold`)}</div>
          </div>
          <div style="margin-top:18px;">
            <button class="btn btn-primary" id="btn-chest-ok">${remainingChests > 0 ? t(`收下并开启下一个宝箱 (${remainingChests})`, `Claim & Open Next (${remainingChests})`) : t('收下宝藏，继续', 'Claim & Continue')}</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-chest-ok')?.addEventListener('click', () => this.actions.onCloseChest());
  }

  public renderLevelUp(state: RunState, cards: UpgradeCard[], rerollCost: number): void {
    this.hudMounted = false;
    const cardsHtml = cards
      .map((rawC, idx) => {
        const c = locUpgradeCard(rawC);
        const tm = TIER_META[c.tier];
        const tName = getTierName(c.tier, tm.name);
        return `
          <div class="upgrade-card" data-card-idx="${idx}" style="border-color:${tm.color};background:linear-gradient(180deg, ${tm.bg}, rgba(15,18,30,0.98));box-shadow:0 0 20px ${tm.glow}">
            <div class="upgrade-icon">${c.icon}</div>
            <span class="upgrade-tier" style="color:${tm.color};border:1px solid ${tm.color}">${tName}${t('强化', '')}</span>
            <div style="font-size:17px;font-weight:900;">${c.label}</div>
            <div class="upgrade-value" style="color:${tm.color}">+${c.amount}${c.unit}</div>
            <div class="card-desc">${c.desc}</div>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box">
          <div class="modal-header">
            <div>
              <div class="modal-title">⬆️ ${t(`升级属性强化（剩余 ${state.pendingLevelUps} 次）`, `Level Up! Choose an Upgrade (${state.pendingLevelUps} left)`)}</div>
              <div class="card-sub">${t(`当前等级 Lv.${state.level} · 选择 1 项永久强化属性`, `Level ${state.level} · Pick 1 permanent stat boost`)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <span class="gold-text" style="font-weight:800;">🪙 ${state.gold}</span>
              <button class="btn btn-sm btn-gold" id="btn-reroll-upg" ${state.gold < rerollCost ? 'disabled' : ''}>🎲 ${t('刷新', 'Reroll')} (-${rerollCost})</button>
            </div>
          </div>
          <div class="upgrade-grid">${cardsHtml}</div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLElement>('[data-card-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.cardIdx);
        this.actions.onSelectUpgrade(cards[idx]);
      });
    });

    this.root.querySelector('#btn-reroll-upg')?.addEventListener('click', () => {
      this.actions.onRerollUpgrades();
    });
  }

  public renderShop(state: RunState, toastMsg = ''): void {
    this.hudMounted = false;
    const eff = computeEffectiveStats(state);
    const map = locMap(getMapById(state.mapId));
    const diff = locDifficulty(getDifficultyById(state.difficultyId));
    const synergies = evaluateSynergies(state.weapons);
    const nextWave = state.wave + 1;
    const isNextBoss = nextWave >= state.totalWaves;
    const isNextElite = nextWave === 3 || nextWave === 5 || nextWave === 7 || nextWave === 9;

    const offersHtml = state.shopOffers
      .map((o) => {
        const tm = TIER_META[o.tier];
        const tName = getTierName(o.tier, tm.name);
        const canAfford = state.gold >= o.price;

        if (o.kind === 'potion') {
          const healAmt = Math.round(eff.maxHp * 0.45);
          const fullHp = state.hp >= eff.maxHp;
          return `
            <div class="offer-card ${o.purchased ? 'sold' : ''}" style="border-color:${o.purchased ? 'var(--border)' : '#ff5470'};box-shadow:${o.purchased ? 'none' : '0 4px 18px rgba(255,70,102,0.32)'}">
              <div>
                <div class="offer-head">
                  <div class="offer-icon" style="background:rgba(255,68,96,0.18);border:1px solid #ff5470">
                    <img class="art-img" src="${getSpriteDataUrl('pickup_heart')}" alt="Potion" />
                  </div>
                  <div>
                    <div class="card-title" style="color:#ff7088;font-size:14px;">${t('猩红生命圣药', 'Crimson Potion')}</div>
                    <div class="card-sub">${t('战地补给 · 即刻饮用', 'Field Supply · Instant')}</div>
                  </div>
                </div>
                <div class="card-desc" style="margin:7px 0 6px;">${t('在残酷试炼中迅速稳住血线，防止下一波被精英秒杀。', 'Restore your HP before the next intense wave hits.')}</div>
                <div class="offer-stats">${t(`立即回复 +${healAmt} 生命值 (45%)`, `Heals +${healAmt} HP (45%)`)}</div>
              </div>
              <div class="offer-actions">
                <button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford || fullHp ? 'disabled' : ''}>
                  ${o.purchased ? t('已饮用', 'Used') : fullHp ? t('生命已满', 'Full HP') : `🪙 ${o.price} ${t('饮用', 'Drink')}`}
                </button>
              </div>
            </div>
          `;
        }

        if (o.kind === 'weapon') {
          const def = locWeapon(getWeaponById(o.itemId));
          const dmg = getWeaponTierDamage(def, o.tier);
          const cd = getWeaponTierCooldown(def, o.tier);
          const dps = (dmg / Math.max(0.1, cd)).toFixed(1);
          const mergeMatch = canMergeWeaponWithOffer(state, o.itemId, o.tier);
          const fullAndNoMerge = state.weapons.length >= MAX_WEAPONS && !mergeMatch;

          return `
            <div class="offer-card ${o.purchased ? 'sold' : ''}" style="border-color:${o.purchased ? 'var(--border)' : tm.color};box-shadow:${o.purchased ? 'none' : `0 4px 18px ${tm.glow}`}">
              <div>
                <div class="offer-head">
                  <div class="offer-icon" style="background:${tm.bg};border:1px solid ${tm.color}">
                    <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" alt="${def.name}" />
                  </div>
                  <div>
                    <div class="card-title" style="color:${tm.color};font-size:14px;">${def.name}</div>
                    <div class="card-sub">${tName} · ${def.tags.join(' / ')}</div>
                  </div>
                </div>
                <div class="card-desc" style="margin:7px 0 6px;">${def.description}</div>
                <div class="offer-stats">${t(`伤害 ${dmg} · 间隔 ${cd}s · 秒伤 ${dps}`, `DMG ${dmg} · CD ${cd}s · DPS ${dps}`)}</div>
                ${mergeMatch && !o.purchased ? `<div class="merge-hint" style="margin-top:6px;">✨ ${t(`可与同名武器合成至 T${o.tier + 1}！`, `Auto-merges into T${o.tier + 1}!`)}</div>` : ''}
              </div>
              <div class="offer-actions">
                <button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford || fullAndNoMerge ? 'disabled' : ''}>
                  ${o.purchased ? t('已购入', 'Sold') : fullAndNoMerge ? t('武器槽满', 'Slots Full') : `🪙 ${o.price} ${t('购买', 'Buy')}`}
                </button>
                <button class="btn btn-sm" data-lock-offer="${o.uid}" ${o.purchased ? 'disabled' : ''} title="${t('锁定保留到下一波', 'Lock for next wave')}">
                  ${o.locked ? '🔒' : '🔓'}
                </button>
              </div>
            </div>
          `;
        } else {
          const relic = locRelic(getRelicById(o.itemId));
          return `
            <div class="offer-card ${o.purchased ? 'sold' : ''}" style="border-color:${o.purchased ? 'var(--border)' : relic.cursed ? '#ff4d6d' : tm.color};box-shadow:${o.purchased ? 'none' : `0 4px 18px ${tm.glow}`}">
              <div>
                <div class="offer-head">
                  <div class="offer-icon" style="background:${tm.bg};border:1px solid ${tm.color}">
                    <img class="art-img" src="${getSpriteDataUrl(relic.spriteKey)}" alt="${relic.name}" />
                  </div>
                  <div>
                    <div class="card-title" style="color:${relic.cursed ? '#ff6b86' : tm.color};font-size:14px;">${relic.name}</div>
                    <div class="card-sub">${relic.cursed ? `☠️ ${t('禁忌诅咒遗物', 'Cursed Relic')}` : `${tName}${t('遗物 · 永久被动', ' Relic · Passive')}`}</div>
                  </div>
                </div>
                <div class="card-desc" style="margin:7px 0 6px;">${relic.description}</div>
                <div class="offer-stats">${formatRelicMods(relic.statMods)}</div>
                ${relic.specialDesc ? `<div class="hazard-box" style="margin-top:6px;">✨ ${relic.specialDesc}</div>` : ''}
              </div>
              <div class="offer-actions">
                <button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford ? 'disabled' : ''}>
                  ${o.purchased ? t('已购入', 'Sold') : `🪙 ${o.price} ${t('购买', 'Buy')}`}
                </button>
                <button class="btn btn-sm" data-lock-offer="${o.uid}" ${o.purchased ? 'disabled' : ''} title="${t('锁定保留到下一波', 'Lock for next wave')}">
                  ${o.locked ? '🔒' : '🔓'}
                </button>
              </div>
            </div>
          `;
        }
      })
      .join('');

    const synergyHtml = synergies
      .map((s) => {
        const synDef = locSynergy(s.def);
        const isActive = s.activeTierIndex >= 0;
        const thresholds = synDef.bonuses.map((b) => b.threshold).join('/');
        const bonusLabel = isActive
          ? synDef.bonuses[s.activeTierIndex].label
          : t(`差 ${synDef.bonuses[0].threshold - s.count} 件激活`, `Need ${synDef.bonuses[0].threshold - s.count} more`);
        return `
          <div class="synergy-chip ${isActive ? 'active' : ''}" style="border-color:${isActive ? synDef.color : 'rgba(255,255,255,0.12)'}">
            <span>${synDef.icon}</span>
            <span style="color:${isActive ? synDef.color : 'var(--text)'}">${synDef.name} (${s.count}/${thresholds})</span>
            <span style="font-size:11px;opacity:0.88;">${bonusLabel}</span>
          </div>
        `;
      })
      .join('');

    const hasAnyMergeable = state.weapons.some((w) => w.tier < 4 && Boolean(findMergePartner(state, w.uid)));

    const invHtml = Array.from({ length: MAX_WEAPONS })
      .map((_, i) => {
        const w = state.weapons[i];
        if (!w) {
          return `<div class="inv-slot empty">${t('空武器槽', 'Empty')}<br/>(${i + 1}/${MAX_WEAPONS})</div>`;
        }
        const def = locWeapon(getWeaponById(w.defId));
        const tm = TIER_META[w.tier];
        const tName = getTierName(w.tier, tm.name);
        const partner = findMergePartner(state, w.uid);
        const sellVal = getWeaponSellValue(def, w.tier);
        return `
          <div class="inv-slot" style="border-color:${tm.color};background:linear-gradient(180deg, ${tm.bg}, rgba(12,15,24,0.95));box-shadow:0 0 12px ${tm.glow}">
            <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" alt="${def.name}" />
            <div>
              <div style="font-size:12px;font-weight:800;color:${tm.color}">${def.name}</div>
              <div style="font-size:10.5px;color:var(--muted)">T${w.tier} ${tName} · ${t('伤', 'DMG ')}${getWeaponTierDamage(def, w.tier)}</div>
            </div>
            <div class="inv-slot-btns">
              ${partner ? `<button class="btn btn-sm btn-gold" data-merge-wpn="${w.uid}" style="padding:3px 6px;font-size:11px;">⚡ ${t(`合成 T${w.tier + 1}`, `Merge T${w.tier + 1}`)}</button>` : ''}
              <button class="btn btn-sm btn-danger" data-sell-wpn="${w.uid}" ${state.weapons.length <= 1 ? 'disabled' : ''} style="padding:3px 6px;font-size:11px;">${t('出售', 'Sell')} +${sellVal}</button>
            </div>
          </div>
        `;
      })
      .join('');

    const relicChips = Object.entries(state.relics)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const r = locRelic(getRelicById(id));
        const tm = TIER_META[r.tier];
        return `
          <div class="relic-chip" style="border-color:${tm.color}" title="${r.name}: ${formatRelicMods(r.statMods)} ${r.specialDesc ?? ''}">
            <img class="art-img" src="${getSpriteDataUrl(r.spriteKey)}" alt="${r.name}" />
            <span style="color:${tm.color}">${r.name}</span>
            ${qty > 1 ? `<span style="color:var(--gold)">x${qty}</span>` : ''}
          </div>
        `;
      })
      .join('');

    const statRowsHtml = (Object.keys(STAT_LABELS) as Array<keyof PlayerStats>)
      .map((k) => {
        const meta = getStatLabel(k, STAT_LABELS[k]);
        const val = eff[k];
        return `<div class="stat-row"><span>${meta.name}</span><span>${val}${meta.suffix}</span></div>`;
      })
      .join('');

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="shop-shell">
          <div class="shop-topbar">
            <div>
              <div class="modal-title" style="font-size:20px;">🏛️ ${t(`深渊行商 · 第 ${state.wave} 波休整`, `Abyss Merchant · Wave ${state.wave} Shop`)} <span style="font-size:13px;color:${diff.color}">(${diff.name})</span></div>
              <div class="card-sub">
                ${t('地图：', 'Map: ')}${map.name} · HP: <strong style="color:#ff6e82">❤️ ${Math.ceil(state.hp)} / ${eff.maxHp}</strong> (${t('下波开战自动恢复 35% 已损生命', 'heals 35% missing HP next wave')})
                ${isNextBoss ? ` · <strong style="color:#ff6978">👑 ${t('下一波为终极 BOSS 战！', 'BOSS Wave next!')}</strong>` : isNextElite ? ` · <strong style="color:#ffd44d">⚠️ ${t('下一波有精英怪压境！', 'Elite incoming next wave!')}</strong>` : ''}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <button class="btn btn-sm" id="btn-shop-lang">🌐 ${isEn() ? '中文' : 'EN'}</button>
              <div style="font-size:18px;font-weight:900;" class="gold-text">🪙 ${state.gold} ${t('金币', 'Gold')}</div>
              <button class="btn btn-gold" id="btn-reroll-shop" ${state.gold < state.shopRerollCost ? 'disabled' : ''}>🎲 ${t('刷新', 'Reroll')} (-${state.shopRerollCost})</button>
              <button class="btn btn-primary" id="btn-next-wave" style="padding:10px 22px;font-size:15px;">⚔️ ${t(`开始第 ${nextWave} 波`, `Start Wave ${nextWave}`)}</button>
            </div>
          </div>

          <div class="shop-body">
            <div class="shop-main">
              <div>
                <div class="section-label">${t('商店货架', 'Shop Offers')} <span class="badge">${t('22 把神兵与遗物随机刷新 · 可 🔒 锁定留到下波', '22 Weapons & Relics · 🔒 Lock to keep for next wave')}</span></div>
                <div class="offers-grid">${offersHtml}</div>
                <div class="shop-toast">${toastMsg}</div>
              </div>

              <div>
                <div class="section-label">${t('武器羁绊套装', 'Weapon Synergies')} <span class="badge">${t('7 大流派 · 装配同标签武器自动激活', '7 Synergies · Auto-activated by matching weapon tags')}</span></div>
                <div class="synergy-strip">${synergyHtml}</div>
              </div>

              <div>
                <div class="section-label" style="justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span>${t(`已装配武器 (${state.weapons.length} / ${MAX_WEAPONS})`, `Equipped Weapons (${state.weapons.length} / ${MAX_WEAPONS})`)}</span>
                    <span class="badge">${t('两把同名同阶可合成升阶', 'Merge 2 identical weapons to upgrade tier')}</span>
                  </div>
                  ${hasAnyMergeable ? `<button class="btn btn-sm btn-gold" id="btn-auto-merge-all">⚡ ${t('一键全部合成', 'Merge All')}</button>` : ''}
                </div>
                <div class="inventory-grid">${invHtml}</div>
              </div>

              <div>
                <div class="section-label">${t('已收集遗物', 'Relics')}</div>
                <div class="relic-strip">${relicChips || `<span class="card-sub">${t('尚未购买遗物', 'No relics yet')}</span>`}</div>
              </div>
            </div>

            <div class="stats-panel">
              <div class="section-label" style="margin-bottom:4px;">${t('角色实时属性', 'Live Stats')}</div>
              ${statRowsHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-shop-lang')?.addEventListener('click', () => this.actions.onToggleLang());

    this.root.querySelectorAll<HTMLElement>('[data-buy-offer]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onBuyOffer(el.dataset.buyOffer!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-lock-offer]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onToggleLockOffer(el.dataset.lockOffer!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-merge-wpn]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onMergeWeapon(el.dataset.mergeWpn!));
    });
    this.root.querySelector('#btn-auto-merge-all')?.addEventListener('click', () => this.actions.onAutoMergeAll());
    this.root.querySelectorAll<HTMLElement>('[data-sell-wpn]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onSellWeapon(el.dataset.sellWpn!));
    });
    this.root.querySelector('#btn-reroll-shop')?.addEventListener('click', () => this.actions.onRerollShop());
    this.root.querySelector('#btn-next-wave')?.addEventListener('click', () => this.actions.onStartNextWave());
  }

  public renderPauseOverlay(show: boolean): void {
    const existing = this.root.querySelector('#pause-modal');
    if (!show) {
      existing?.remove();
      return;
    }
    if (existing) return;

    const div = document.createElement('div');
    div.id = 'pause-modal';
    div.className = 'screen-overlay transparent-dim';
    div.style.zIndex = '40';
    div.innerHTML = `
      <div class="modal-box" style="max-width:410px;text-align:center;">
        <h2 class="modal-title" style="margin-top:0;">⏸ ${t('游戏已暂停', 'Paused')}</h2>
        <div class="card-desc" style="margin-bottom:20px;">${t('按 Esc / P 恢复战斗 · [Shift] 闪避翻滚 · [Space] 主动技 · [Q/右键] 大招', 'Esc / P to resume · [Shift] Dodge · [Space] Skill · [Q/RMB] Ult')}</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button class="btn btn-primary" id="btn-resume">${t('继续战斗', 'Resume')}</button>
          <button class="btn" id="btn-pause-lang">🌐 ${isEn() ? '切换为中文 (Switch to Chinese)' : 'Switch to English (切换英文)'}</button>
          <button class="btn" id="btn-pause-restart">${t('重新开始本局', 'Restart Run')}</button>
          <button class="btn btn-danger" id="btn-pause-menu">${t('返回英雄与地图大厅', 'Return to Lobby')}</button>
        </div>
      </div>
    `;
    this.root.appendChild(div);
    div.querySelector('#btn-resume')?.addEventListener('click', () => this.actions.onTogglePause());
    div.querySelector('#btn-pause-lang')?.addEventListener('click', () => {
      this.actions.onToggleLang();
      this.renderPauseOverlay(false);
      this.renderPauseOverlay(true);
    });
    div.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.actions.onRestartRun());
    div.querySelector('#btn-pause-menu')?.addEventListener('click', () => this.actions.onQuitToMenu());
  }

  public renderGameOver(summary: RunSummary): void {
    this.hudMounted = false;
    const mins = Math.floor(summary.timeSeconds / 60);
    const secs = Math.floor(summary.timeSeconds % 60);
    const timeStr = isEn()
      ? `${mins}m ${secs.toString().padStart(2, '0')}s`
      : `${mins}分${secs.toString().padStart(2, '0')}秒`;

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:660px;text-align:center;">
          <div style="font-size:12.5px;letter-spacing:3px;color:${summary.victory ? '#6bffab' : '#ff6b7d'}">
            ${summary.victory ? 'ABYSS CONQUERED' : 'YOU HAVE FALLEN'}
          </div>
          <h2 class="modal-title" style="font-size:30px;margin:6px 0;color:${summary.victory ? '#ffd757' : '#ff6b7d'}">
            ${summary.victory ? `🏆 ${t('深渊征服 · 完美通关！', 'Victory! Abyss Conquered!')}` : `💀 ${t('陨落深渊 · 挑战失败', 'Defeated in the Abyss')}`}
          </h2>
          <div class="card-sub">${summary.heroName} · ${summary.mapName} · ${summary.difficultyName}</div>

          <div class="soul-pill" style="margin:14px auto 0;width:fit-content;">
            💎 ${t(`本局获得深渊魂晶：+${summary.soulShardsEarned}`, `Soul Shards Earned: +${summary.soulShardsEarned}`)}
          </div>

          <div class="summary-grid">
            <div class="summary-tile"><div class="card-sub">${t('抵达波次', 'Wave Reached')}</div><div class="val">${summary.waveReached} / ${summary.totalWaves}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('英雄等级', 'Hero Level')}</div><div class="val">Lv.${summary.level}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('最高连杀', 'Max Combo')}</div><div class="val">${summary.maxCombo}x</div></div>
            <div class="summary-tile"><div class="card-sub">${t('击杀敌人 / 精英', 'Kills / Elites')}</div><div class="val">${summary.kills} / ${summary.elitesKilled}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('累计输出伤害', 'Damage Dealt')}</div><div class="val">${summary.damageDealt.toLocaleString()}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('战斗时长', 'Time Survived')}</div><div class="val">${timeStr}</div></div>
          </div>

          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="btn-over-restart">⚔️ ${t('再来一局', 'Play Again')}</button>
            <button class="btn btn-soul" id="btn-over-talents">✨ ${t('强化魂晶天赋', 'Soul Talents')}</button>
            <button class="btn" id="btn-over-menu">🏛️ ${t('切换英雄与地图', 'Lobby')}</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-over-restart')?.addEventListener('click', () => this.actions.onRestartRun());
    this.root.querySelector('#btn-over-menu')?.addEventListener('click', () => this.actions.onQuitToMenu());
    this.root.querySelector('#btn-over-talents')?.addEventListener('click', () => {
      this.activeSubModal = 'talents';
      this.actions.onQuitToMenu();
    });
  }
}
