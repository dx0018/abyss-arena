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
      const meta = STAT_LABELS[k as keyof PlayerStats];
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

    const heroCards = HEROES.map((h) => {
      const startWpn = getWeaponById(h.startWeaponId);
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
            <span>初始武器：<strong>${startWpn.name}</strong></span>
          </div>
          <div class="skill-pill">
            <div class="skill-pill-head"><strong>被动 · ${h.passiveName}</strong></div>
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
              <strong>[Q/右键] ${h.ultName}</strong>
              <span class="mp-tag">💧${h.ultManaCost} MP</span>
            </div>
            ${h.ultDesc}
          </div>
        </div>
      `;
    }).join('');

    const mapCards = MAPS.map((m) => {
      const isSel = m.id === this.selectedMapId;
      const cleared = metaSave.clearedMaps.includes(m.id);
      const best = metaSave.bestWaveByMap[m.id] ?? 0;
      return `
        <div class="select-card ${isSel ? 'selected' : ''}" data-map-id="${m.id}">
          <div class="map-swatch" style="background: linear-gradient(90deg, ${m.palette.accentHex}, transparent)"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div class="card-title" style="color:${m.palette.accentHex}">${m.name}</div>
            <div style="display:flex;align-items:center;gap:6px;">
              ${cleared ? `<span class="cleared-pill">🏆 已征服</span>` : best > 0 ? `<span class="card-sub">最高第 ${best} 波</span>` : ''}
              <span class="card-sub">${m.difficultyLabel}</span>
            </div>
          </div>
          <div class="card-desc">${m.description}</div>
          <div class="hazard-box">
            <strong>${m.hazardName}</strong>：${m.hazardDesc}
          </div>
        </div>
      `;
    }).join('');

    const diffCards = DIFFICULTIES.map((d) => {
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
              <h1 class="title-main">深渊裂隙 · ABYSS ARENA</h1>
              <div class="title-sub">4 大生态交互地图 · 战术掩体与元素爆裂桶 · 实时小地图雷达 · [Shift] 闪避翻滚 · 22 把神兵与 7 大羁绊</div>
            </div>
            <div class="meta-wallet-bar">
              <button class="btn" id="btn-open-codex">🗡️ 22 武器图鉴</button>
              <div class="soul-pill" title="每局结算获得深渊魂晶，用于永久强化角色属性">
                💎 <span>${metaSave.soulShards}</span> 魂晶
              </div>
              <button class="btn btn-soul" id="btn-open-talents">✨ 魂晶天赋殿堂</button>
            </div>
          </div>

          <div>
            <div class="section-label">① 选择你的英雄 <span class="badge">4 位职业 · 被动 + [Space] 技能 + [Q] 终极大招</span></div>
            <div class="hero-grid">${heroCards}</div>
          </div>

          <div>
            <div class="section-label">② 选择征战地图 <span class="badge">4 大交互战场 · 石柱掩体挡弹幕 · 元素爆裂桶 · 秘宝晶簇 · 疾风符文阵</span></div>
            <div class="map-grid">${mapCards}</div>
          </div>

          <div>
            <div class="section-label">③ 选择试炼难度 <span class="badge">高难度额外奖励大量魂晶</span></div>
            <div class="diff-grid">${diffCards}</div>
          </div>

          <div class="menu-footer">
            <div class="controls-hint">
              <span><span class="kbd">WASD</span> 移动</span>
              <span><span class="kbd">Shift</span> 闪避翻滚</span>
              <span><span class="kbd">Space</span> 主动技</span>
              <span><span class="kbd">Q / 右键</span> 终极大招</span>
              <span><span class="kbd">Tab</span> 自动/手动瞄准</span>
              <span><span class="kbd">Esc</span> 暂停</span>
            </div>
            <button class="btn btn-primary" id="btn-start-run">⚔️ 踏入深渊（开始战斗）</button>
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
    const cards = WEAPONS.map((w) => `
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
        <div class="offer-stats">基础伤 ${w.baseDamage} · 冷却 ${w.attackCooldown}s · 射程 ${w.range}</div>
      </div>
    `).join('');

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(1120px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title">🗡️ 深渊军械库 · 全 22 把神兵图鉴</div>
              <div class="card-sub">所有武器均可在局内商店刷出，同名同阶两把可一路合成升阶至 T4 传说品质</div>
            </div>
            <button class="btn btn-primary" id="btn-close-codex" style="padding:8px 20px;font-size:14px;">返回大厅</button>
          </div>
          <div class="codex-grid">${cards}</div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-close-codex')?.addEventListener('click', () => {
      this.activeSubModal = 'none';
      this.renderMenu(metaSave);
    });
  }

  private renderTalentsModal(metaSave: MetaSaveData): void {
    const cards = META_TALENTS.map((t) => {
      const rank = getTalentRank(metaSave, t.id);
      const isMax = rank >= t.maxRank;
      const cost = getTalentUpgradeCost(t, rank);
      const canBuy = !isMax && metaSave.soulShards >= cost;
      const pips = Array.from({ length: t.maxRank })
        .map((_, idx) => `<div class="talent-pip ${idx < rank ? 'on' : ''}"></div>`)
        .join('');
      return `
        <div class="talent-card ${isMax ? 'maxed' : ''}">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
              <span style="font-size:24px;">${t.icon}</span>
              <span class="card-sub" style="color:${isMax ? 'var(--gold)' : '#d6b0ff'};font-weight:800;">Lv.${rank} / ${t.maxRank}</span>
            </div>
            <div class="card-title">${t.name}</div>
            <div class="card-desc" style="margin:4px 0 8px;">${t.desc}</div>
            <div class="talent-pips">${pips}</div>
          </div>
          <button class="btn btn-sm ${isMax ? '' : 'btn-soul'}" data-upgrade-talent="${t.id}" ${canBuy ? '' : 'disabled'}>
            ${isMax ? '✨ 已满级' : `💎 ${cost} 强化`}
          </button>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(980px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title" style="color:#e0b5ff;">✨ 魂晶天赋殿堂（永久生效）</div>
              <div class="card-sub">永久强化对所有英雄与地图生效 · 累计征战 ${metaSave.totalRuns} 局 · 累计击杀 ${metaSave.totalKills} 敌</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="soul-pill">💎 ${metaSave.soulShards} 魂晶</div>
              <button class="btn btn-primary" id="btn-close-talents" style="padding:8px 18px;font-size:14px;">返回大厅</button>
            </div>
          </div>
          <div class="talents-grid">${cards}</div>
        </div>
      </div>
    `;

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
    const hero = getHeroById(state.heroId);
    const activeSynergies = evaluateSynergies(state.weapons).filter((s) => s.activeTierIndex >= 0);

    const activeSynHtml = activeSynergies
      .map((s) => {
        const bonus = s.def.bonuses[s.activeTierIndex];
        return `
          <div class="hud-syn-pill" style="border-color:${s.def.color}" title="${s.def.name}：${bonus.label}">
            <span>${s.def.icon}</span>
            <span style="color:${s.def.color}">${s.def.name} (${s.count})</span>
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
        const def = getWeaponById(w.defId);
        const tm = TIER_META[w.tier];
        return `
          <div class="weapon-hud-slot" style="border-color:${tm.color};background:${tm.bg};box-shadow:0 0 10px ${tm.glow}" title="${def.name} (${tm.name})">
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
              <button class="btn btn-sm" id="hud-aim-btn">🎯 自动瞄准</button>
              <button class="btn btn-sm" id="hud-mute-btn">${state.muted ? '🔇' : '🔊'}</button>
              <button class="btn btn-sm" id="hud-pause-btn">⏸ 暂停</button>
            </div>
            <div class="minimap-card" title="战术雷达：绿点=自己 · 青点=祭坛 · 橙点=爆裂桶 · 黄点=哥布林/秘晶 · 红点=敌人">
              <canvas id="hud-minimap" width="148" height="98"></canvas>
              <div class="minimap-legend">
                <span><i style="background:#63f5ff"></i>祭坛</span>
                <span><i style="background:#ff8c38"></i>爆桶</span>
                <span><i style="background:#ffe047"></i>秘宝</span>
                <span><i style="background:#ff4d68"></i>敌群</span>
              </div>
            </div>
            <div id="hud-combo-container"></div>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="hud-bottom-stack">
            ${activeSynHtml ? `<div class="hud-synergy-row">${activeSynHtml}</div>` : ''}
            <div class="skill-dock">
              <button class="skill-btn-box dodge ready" id="hud-dodge-box" title="按 Shift 无敌闪避翻滚 (0 MP)">
                <div class="skill-cd-overlay" id="hud-dodge-cd" style="width:100%"></div>
                <span class="skill-main-lbl">💨 [Shift] 闪避</span>
                <span class="skill-sub-lbl" id="hud-dodge-sub">无敌翻滚 · 就绪</span>
              </button>
              <button class="skill-btn-box ready" id="hud-skill-box" title="按 Space / E 释放">
                <div class="skill-cd-overlay" id="hud-skill-cd" style="width:100%"></div>
                <span class="skill-main-lbl" id="hud-skill-text">⚡ [Space] ${hero.skillName}</span>
                <span class="skill-sub-lbl" id="hud-skill-sub">💧 ${hero.skillManaCost} MP · 就绪</span>
              </button>
              <button class="skill-btn-box ult ready" id="hud-ult-box" title="按 Q 或 鼠标右键 释放">
                <div class="skill-cd-overlay" id="hud-ult-cd" style="width:100%"></div>
                <span class="skill-main-lbl" id="hud-ult-text">🌟 [Q] ${hero.ultName}</span>
                <span class="skill-sub-lbl" id="hud-ult-sub">💧 ${hero.ultManaCost} MP · 就绪</span>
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
          ? `<span class="pending-lvl-badge">待选强化 +${snap.pendingLevelUps}</span>`
          : '';
    }

    setT(
      '#hud-wave-label',
      snap.isBossWave
        ? `👑 终极波次 · ${snap.difficultyName}`
        : `第 ${snap.wave} / ${snap.totalWaves} 波 · ${snap.difficultyName}`
    );

    const waveTimer = this.root.querySelector<HTMLElement>('#hud-wave-timer');
    if (waveTimer) {
      waveTimer.textContent = snap.isBossWave ? 'BOSS战' : `${snap.waveTimeLeft}s`;
      waveTimer.style.color = snap.isBossWave ? '#ff6978' : snap.waveTimeLeft <= 5 ? '#ffd44d' : '#f0f4fc';
    }

    const waveEventEl = this.root.querySelector<HTMLElement>('#hud-wave-event');
    if (waveEventEl) {
      const nextHtml = snap.waveEventLabel ? `<div class="wave-event-pill">${snap.waveEventLabel}</div>` : '';
      if (waveEventEl.innerHTML !== nextHtml) waveEventEl.innerHTML = nextHtml;
    }

    setT('#hud-aim-btn', snap.aimMode === 'auto' ? '🎯 自动瞄准' : '🖱️ 手动瞄准');
    setT('#hud-mute-btn', muted ? '🔇' : '🔊');

    const dodgeBox = this.root.querySelector<HTMLElement>('#hud-dodge-box');
    const dodgeCd = this.root.querySelector<HTMLElement>('#hud-dodge-cd');
    const dodgeSub = this.root.querySelector<HTMLElement>('#hud-dodge-sub');
    if (dodgeBox && dodgeCd && dodgeSub) {
      if (snap.dodgeCooldownLeft <= 0) {
        dodgeBox.classList.add('ready');
        dodgeCd.style.width = '100%';
        dodgeSub.textContent = '无敌翻滚 · 就绪';
      } else {
        dodgeBox.classList.remove('ready');
        const pct = Math.max(
          0,
          Math.min(100, (1 - snap.dodgeCooldownLeft / Math.max(0.1, snap.dodgeCooldownMax)) * 100)
        );
        dodgeCd.style.width = `${pct}%`;
        dodgeSub.textContent = `冷却 ${snap.dodgeCooldownLeft.toFixed(1)}s`;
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
        skillSub.textContent = hasMp ? `💧 ${snap.skillManaCost} MP · 就绪` : `💧 缺蓝 (${snap.skillManaCost} MP)`;
      } else {
        skillBox.classList.remove('ready', 'no-mp');
        const pct = Math.max(0, Math.min(100, (1 - snap.skillCooldownLeft / Math.max(0.1, snap.skillCooldownMax)) * 100));
        skillCd.style.width = `${pct}%`;
        skillSub.textContent = `冷却 ${snap.skillCooldownLeft.toFixed(1)}s`;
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
        ultSub.textContent = `✨ 释放中 ${snap.ultActiveLeft.toFixed(1)}s`;
      } else if (snap.ultCooldownLeft <= 0) {
        ultBox.classList.toggle('ready', hasMp);
        ultBox.classList.toggle('no-mp', !hasMp);
        ultCd.style.width = hasMp ? '100%' : '0%';
        ultSub.textContent = hasMp ? `💧 ${snap.ultManaCost} MP · 大招就绪` : `💧 缺蓝 (${snap.ultManaCost} MP)`;
      } else {
        ultBox.classList.remove('ready', 'no-mp');
        const pct = Math.max(0, Math.min(100, (1 - snap.ultCooldownLeft / Math.max(0.1, snap.ultCooldownMax)) * 100));
        ultCd.style.width = `${pct}%`;
        ultSub.textContent = `冷却 ${snap.ultCooldownLeft.toFixed(1)}s`;
      }
    }

    const comboContainer = this.root.querySelector<HTMLElement>('#hud-combo-container');
    if (comboContainer) {
      if (snap.combo >= 3) {
        const tierTxt =
          snap.combo >= 40
            ? '🔥 深渊主宰 (+15%伤 +9%速)'
            : snap.combo >= 15
            ? '⚡ 疾风连斩 (+9%移速)'
            : '⚔️ 连杀进行中';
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
    const relic = getRelicById(relicId);
    const tm = TIER_META[relic.tier];
    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:520px;text-align:center;">
          <div style="font-size:12px;color:var(--gold);letter-spacing:2.5px;">ELITE TREASURE CHEST</div>
          <h2 class="modal-title" style="margin:6px 0 14px;">🎁 精英黄金秘宝箱</h2>
          <div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px;border-radius:14px;border:2px solid ${tm.color};background:${tm.bg};box-shadow:0 0 28px ${tm.glow}">
            <img class="art-img" src="${getSpriteDataUrl(relic.spriteKey)}" style="width:68px;height:68px;" alt="${relic.name}" />
            <span class="upgrade-tier" style="color:${tm.color};border:1px solid ${tm.color}">${tm.name}遗物</span>
            <div style="font-size:21px;font-weight:900;color:${tm.color}">${relic.name}</div>
            <div class="card-desc">${relic.description}</div>
            <div class="offer-stats">${formatRelicMods(relic.statMods)}</div>
            ${relic.specialDesc ? `<div class="hazard-box">✨ 特效：${relic.specialDesc}</div>` : ''}
            <div class="gold-text" style="font-weight:800;font-size:15px;">额外战利品：+${bonusGold} 金币</div>
          </div>
          <div style="margin-top:18px;">
            <button class="btn btn-primary" id="btn-chest-ok">${remainingChests > 0 ? `收下并开启下一个宝箱 (${remainingChests})` : '收下宝藏，继续'}</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-chest-ok')?.addEventListener('click', () => this.actions.onCloseChest());
  }

  public renderLevelUp(state: RunState, cards: UpgradeCard[], rerollCost: number): void {
    this.hudMounted = false;
    const cardsHtml = cards
      .map((c, idx) => {
        const tm = TIER_META[c.tier];
        return `
          <div class="upgrade-card" data-card-idx="${idx}" style="border-color:${tm.color};background:linear-gradient(180deg, ${tm.bg}, rgba(15,18,30,0.98));box-shadow:0 0 20px ${tm.glow}">
            <div class="upgrade-icon">${c.icon}</div>
            <span class="upgrade-tier" style="color:${tm.color};border:1px solid ${tm.color}">${tm.name}强化</span>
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
              <div class="modal-title">⬆️ 升级属性强化（剩余 ${state.pendingLevelUps} 次）</div>
              <div class="card-sub">当前等级 Lv.${state.level} · 选择 1 项永久强化属性</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <span class="gold-text" style="font-weight:800;">🪙 ${state.gold}</span>
              <button class="btn btn-sm btn-gold" id="btn-reroll-upg" ${state.gold < rerollCost ? 'disabled' : ''}>🎲 刷新 (-${rerollCost}金)</button>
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
    const map = getMapById(state.mapId);
    const diff = getDifficultyById(state.difficultyId);
    const synergies = evaluateSynergies(state.weapons);
    const nextWave = state.wave + 1;
    const isNextBoss = nextWave >= state.totalWaves;
    const isNextElite = nextWave === 3 || nextWave === 5 || nextWave === 7 || nextWave === 9;

    const offersHtml = state.shopOffers
      .map((o) => {
        const tm = TIER_META[o.tier];
        const canAfford = state.gold >= o.price;

        if (o.kind === 'potion') {
          const healAmt = Math.round(eff.maxHp * 0.45);
          const fullHp = state.hp >= eff.maxHp;
          return `
            <div class="offer-card ${o.purchased ? 'sold' : ''}" style="border-color:${o.purchased ? 'var(--border)' : '#ff5470'};box-shadow:${o.purchased ? 'none' : '0 4px 18px rgba(255,70,102,0.32)'}">
              <div>
                <div class="offer-head">
                  <div class="offer-icon" style="background:rgba(255,68,96,0.18);border:1px solid #ff5470">
                    <img class="art-img" src="${getSpriteDataUrl('pickup_heart')}" alt="猩红圣药" />
                  </div>
                  <div>
                    <div class="card-title" style="color:#ff7088;font-size:14px;">猩红生命圣药</div>
                    <div class="card-sub">战地补给 · 即刻饮用</div>
                  </div>
                </div>
                <div class="card-desc" style="margin:7px 0 6px;">在残酷试炼中迅速稳住血线，防止下一波被精英秒杀。</div>
                <div class="offer-stats">立即回复 +${healAmt} 生命值 (45%)</div>
              </div>
              <div class="offer-actions">
                <button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford || fullHp ? 'disabled' : ''}>
                  ${o.purchased ? '已饮用' : fullHp ? '生命已满' : `🪙 ${o.price} 饮用`}
                </button>
              </div>
            </div>
          `;
        }

        if (o.kind === 'weapon') {
          const def = getWeaponById(o.itemId);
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
                    <div class="card-sub">${tm.name} · ${def.tags.join(' / ')}</div>
                  </div>
                </div>
                <div class="card-desc" style="margin:7px 0 6px;">${def.description}</div>
                <div class="offer-stats">伤害 ${dmg} · 间隔 ${cd}s · 秒伤 ${dps}</div>
                ${mergeMatch && !o.purchased ? `<div class="merge-hint" style="margin-top:6px;">✨ 可与同名武器合成至 T${o.tier + 1}！</div>` : ''}
              </div>
              <div class="offer-actions">
                <button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford || fullAndNoMerge ? 'disabled' : ''}>
                  ${o.purchased ? '已购入' : fullAndNoMerge ? '武器槽满' : `🪙 ${o.price} 购买`}
                </button>
                <button class="btn btn-sm" data-lock-offer="${o.uid}" ${o.purchased ? 'disabled' : ''} title="锁定保留到下一波">
                  ${o.locked ? '🔒' : '🔓'}
                </button>
              </div>
            </div>
          `;
        } else {
          const relic = getRelicById(o.itemId);
          return `
            <div class="offer-card ${o.purchased ? 'sold' : ''}" style="border-color:${o.purchased ? 'var(--border)' : relic.cursed ? '#ff4d6d' : tm.color};box-shadow:${o.purchased ? 'none' : `0 4px 18px ${tm.glow}`}">
              <div>
                <div class="offer-head">
                  <div class="offer-icon" style="background:${tm.bg};border:1px solid ${tm.color}">
                    <img class="art-img" src="${getSpriteDataUrl(relic.spriteKey)}" alt="${relic.name}" />
                  </div>
                  <div>
                    <div class="card-title" style="color:${relic.cursed ? '#ff6b86' : tm.color};font-size:14px;">${relic.name}</div>
                    <div class="card-sub">${relic.cursed ? '☠️ 禁忌诅咒遗物' : `${tm.name}遗物 · 永久被动`}</div>
                  </div>
                </div>
                <div class="card-desc" style="margin:7px 0 6px;">${relic.description}</div>
                <div class="offer-stats">${formatRelicMods(relic.statMods)}</div>
                ${relic.specialDesc ? `<div class="hazard-box" style="margin-top:6px;">✨ ${relic.specialDesc}</div>` : ''}
              </div>
              <div class="offer-actions">
                <button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford ? 'disabled' : ''}>
                  ${o.purchased ? '已购入' : `🪙 ${o.price} 购买`}
                </button>
                <button class="btn btn-sm" data-lock-offer="${o.uid}" ${o.purchased ? 'disabled' : ''} title="锁定保留到下一波">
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
        const isActive = s.activeTierIndex >= 0;
        const thresholds = s.def.bonuses.map((b) => b.threshold).join('/');
        const bonusLabel = isActive
          ? s.def.bonuses[s.activeTierIndex].label
          : `差 ${s.def.bonuses[0].threshold - s.count} 件激活`;
        return `
          <div class="synergy-chip ${isActive ? 'active' : ''}" style="border-color:${isActive ? s.def.color : 'rgba(255,255,255,0.12)'}">
            <span>${s.def.icon}</span>
            <span style="color:${isActive ? s.def.color : 'var(--text)'}">${s.def.name} (${s.count}/${thresholds})</span>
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
          return `<div class="inv-slot empty">空武器槽<br/>(${i + 1}/${MAX_WEAPONS})</div>`;
        }
        const def = getWeaponById(w.defId);
        const tm = TIER_META[w.tier];
        const partner = findMergePartner(state, w.uid);
        const sellVal = getWeaponSellValue(def, w.tier);
        return `
          <div class="inv-slot" style="border-color:${tm.color};background:linear-gradient(180deg, ${tm.bg}, rgba(12,15,24,0.95));box-shadow:0 0 12px ${tm.glow}">
            <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" alt="${def.name}" />
            <div>
              <div style="font-size:12px;font-weight:800;color:${tm.color}">${def.name}</div>
              <div style="font-size:10.5px;color:var(--muted)">T${w.tier} ${tm.name} · 伤${getWeaponTierDamage(def, w.tier)}</div>
            </div>
            <div class="inv-slot-btns">
              ${partner ? `<button class="btn btn-sm btn-gold" data-merge-wpn="${w.uid}" style="padding:3px 6px;font-size:11px;">⚡ 合成 T${w.tier + 1}</button>` : ''}
              <button class="btn btn-sm btn-danger" data-sell-wpn="${w.uid}" ${state.weapons.length <= 1 ? 'disabled' : ''} style="padding:3px 6px;font-size:11px;">出售 +${sellVal}</button>
            </div>
          </div>
        `;
      })
      .join('');

    const relicChips = Object.entries(state.relics)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const r = getRelicById(id);
        const tm = TIER_META[r.tier];
        return `
          <div class="relic-chip" style="border-color:${tm.color}" title="${r.name}：${formatRelicMods(r.statMods)} ${r.specialDesc ?? ''}">
            <img class="art-img" src="${getSpriteDataUrl(r.spriteKey)}" alt="${r.name}" />
            <span style="color:${tm.color}">${r.name}</span>
            ${qty > 1 ? `<span style="color:var(--gold)">x${qty}</span>` : ''}
          </div>
        `;
      })
      .join('');

    const statRowsHtml = (Object.keys(STAT_LABELS) as Array<keyof PlayerStats>)
      .map((k) => {
        const meta = STAT_LABELS[k];
        const val = eff[k];
        return `<div class="stat-row"><span>${meta.name}</span><span>${val}${meta.suffix}</span></div>`;
      })
      .join('');

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="shop-shell">
          <div class="shop-topbar">
            <div>
              <div class="modal-title" style="font-size:20px;">🏛️ 深渊行商 · 第 ${state.wave} 波休整 <span style="font-size:13px;color:${diff.color}">(${diff.name})</span></div>
              <div class="card-sub">
                地图：${map.name} · 当前生命：<strong style="color:#ff6e82">❤️ ${Math.ceil(state.hp)} / ${eff.maxHp}</strong>（下波开战自动恢复 35% 已损生命）
                ${isNextBoss ? ' · <strong style="color:#ff6978">👑 下一波为终极 BOSS 战！</strong>' : isNextElite ? ' · <strong style="color:#ffd44d">⚠️ 下一波有精英怪压境！</strong>' : ''}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
              <div style="font-size:18px;font-weight:900;" class="gold-text">🪙 ${state.gold} 金币</div>
              <button class="btn btn-gold" id="btn-reroll-shop" ${state.gold < state.shopRerollCost ? 'disabled' : ''}>🎲 刷新 (-${state.shopRerollCost})</button>
              <button class="btn btn-primary" id="btn-next-wave" style="padding:10px 22px;font-size:15px;">⚔️ 开始第 ${nextWave} 波</button>
            </div>
          </div>

          <div class="shop-body">
            <div class="shop-main">
              <div>
                <div class="section-label">商店货架 <span class="badge">22 把神兵与遗物随机刷新 · 可 🔒 锁定留到下波</span></div>
                <div class="offers-grid">${offersHtml}</div>
                <div class="shop-toast">${toastMsg}</div>
              </div>

              <div>
                <div class="section-label">武器羁绊套装 <span class="badge">7 大流派 · 装配同标签武器自动激活</span></div>
                <div class="synergy-strip">${synergyHtml}</div>
              </div>

              <div>
                <div class="section-label" style="justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span>已装配武器 (${state.weapons.length} / ${MAX_WEAPONS})</span>
                    <span class="badge">两把同名同阶可合成升阶</span>
                  </div>
                  ${hasAnyMergeable ? `<button class="btn btn-sm btn-gold" id="btn-auto-merge-all">⚡ 一键全部合成</button>` : ''}
                </div>
                <div class="inventory-grid">${invHtml}</div>
              </div>

              <div>
                <div class="section-label">已收集遗物</div>
                <div class="relic-strip">${relicChips || '<span class="card-sub">尚未购买遗物</span>'}</div>
              </div>
            </div>

            <div class="stats-panel">
              <div class="section-label" style="margin-bottom:4px;">角色实时属性</div>
              ${statRowsHtml}
            </div>
          </div>
        </div>
      </div>
    `;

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
        <h2 class="modal-title" style="margin-top:0;">⏸ 游戏已暂停</h2>
        <div class="card-desc" style="margin-bottom:20px;">按 Esc / P 恢复战斗 · [Shift] 闪避翻滚 · [Space] 主动技 · [Q/右键] 大招</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button class="btn btn-primary" id="btn-resume">继续战斗</button>
          <button class="btn" id="btn-pause-restart">重新开始本局</button>
          <button class="btn btn-danger" id="btn-pause-menu">返回英雄与地图大厅</button>
        </div>
      </div>
    `;
    this.root.appendChild(div);
    div.querySelector('#btn-resume')?.addEventListener('click', () => this.actions.onTogglePause());
    div.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.actions.onRestartRun());
    div.querySelector('#btn-pause-menu')?.addEventListener('click', () => this.actions.onQuitToMenu());
  }

  public renderGameOver(summary: RunSummary): void {
    this.hudMounted = false;
    const mins = Math.floor(summary.timeSeconds / 60);
    const secs = Math.floor(summary.timeSeconds % 60);
    const timeStr = `${mins}分${secs.toString().padStart(2, '0')}秒`;

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:660px;text-align:center;">
          <div style="font-size:12.5px;letter-spacing:3px;color:${summary.victory ? '#6bffab' : '#ff6b7d'}">
            ${summary.victory ? 'ABYSS CONQUERED' : 'YOU HAVE FALLEN'}
          </div>
          <h2 class="modal-title" style="font-size:30px;margin:6px 0;color:${summary.victory ? '#ffd757' : '#ff6b7d'}">
            ${summary.victory ? '🏆 深渊征服 · 完美通关！' : '💀 陨落深渊 · 挑战失败'}
          </h2>
          <div class="card-sub">${summary.heroName} · ${summary.mapName} · ${summary.difficultyName}</div>

          <div class="soul-pill" style="margin:14px auto 0;width:fit-content;">
            💎 本局获得深渊魂晶：+${summary.soulShardsEarned}
          </div>

          <div class="summary-grid">
            <div class="summary-tile"><div class="card-sub">抵达波次</div><div class="val">${summary.waveReached} / ${summary.totalWaves}</div></div>
            <div class="summary-tile"><div class="card-sub">英雄等级</div><div class="val">Lv.${summary.level}</div></div>
            <div class="summary-tile"><div class="card-sub">最高连杀</div><div class="val">${summary.maxCombo}x</div></div>
            <div class="summary-tile"><div class="card-sub">击杀敌人 / 精英</div><div class="val">${summary.kills} / ${summary.elitesKilled}</div></div>
            <div class="summary-tile"><div class="card-sub">累计输出伤害</div><div class="val">${summary.damageDealt.toLocaleString()}</div></div>
            <div class="summary-tile"><div class="card-sub">战斗时长</div><div class="val">${timeStr}</div></div>
          </div>

          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="btn-over-restart">⚔️ 再来一局</button>
            <button class="btn btn-soul" id="btn-over-talents">✨ 强化魂晶天赋</button>
            <button class="btn" id="btn-over-menu">🏛️ 切换英雄与地图</button>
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
