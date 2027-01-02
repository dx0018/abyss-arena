import {
  AbyssPactOption,
  BossSkillId,
  DIFFICULTIES,
  DifficultyId,
  ENCHANTS,
  EnchantId,
  getDifficultyById,
  HeroDef,
  MetaSaveData,
  PlayerStats,
  RelicDef,
  RunModeId,
  RunState,
  RunSummary,
  TIER_META,
  UpgradeCard,
  WaveLootReport
} from '../types';
import { HEROES, getHeroById } from '../data/heroes';
import { MAPS, getMapById } from '../data/maps';
import { ENEMIES } from '../data/enemies';
import {
  getWeaponById,
  getWeaponSellValue,
  getWeaponTierCooldown,
  getWeaponTierDamage,
  WEAPONS
} from '../data/weapons';
import { getRelicById, RELICS } from '../data/relics';
import { evaluateSynergies } from '../data/synergies';
import { getTalentUpgradeCost, META_TALENTS } from '../data/talents';
import { getTierOdds } from '../data/upgrades';
import { ACHIEVEMENT_QUESTS, getQuestById, MILESTONE_QUESTS } from '../data/quests';
import {
  canMergeWeaponWithOffer,
  computeEffectiveStats,
  findMergePartner,
  getEnchantCost,
  getMaxWeapons,
  getReviveCosts,
  hasFreeRelicRerollThisWave
} from '../game/RunStateManager';
import {
  getContentUnlockProgress,
  getHeroUnlockProgress,
  getTalentRank,
  isBlessingUnlocked,
  isRelicUnlocked,
  isWeaponUnlocked,
  MASTERY_BLESSINGS
} from '../game/MetaProgression';
import { getSpriteDataUrl } from '../game/PixelTextures';
import { sound } from '../game/SoundEngine';
import { getSettings, GraphicsQuality, JoystickMode, updateSettings } from '../game/SettingsManager';
import { adManager } from '../game/AdManager';
import { isAdsEnabled, MONETIZATION_RULES } from '../game/AdConfig';
import {
  getStatLabel,
  getTierName,
  isEn,
  locDifficulty,
  locEnchant,
  locEnchantInstance,
  locEnemy,
  locHero,
  locMap,
  locPact,
  locQuest,
  locRelic,
  locSynergy,
  locTalent,
  locUpgradeCard,
  locWeapon,
  t
} from '../game/i18n';
import { HudSnapshot } from '../game/ArenaScene';

export interface UIActions {
  onEnterLobby: () => void;
  onGoHome: () => void;
  onStartRun: (heroId: string, mapId: string, difficultyId: DifficultyId, runMode: RunModeId) => void;
  onUpgradeTalent: (talentId: string) => void;
  onAdUpgradeTalent: (talentId: string) => void;
  onAdGrantTalentShards: () => void;
  onResetTalents: () => void;
  onReviveWithGold: () => void;
  onReviveWithShards: () => void;
  onReviveWithAd: () => void;
  onGiveUpRevive: () => void;
  onDismissWaveReport: () => void;
  onSelectPact: (pact: AbyssPactOption) => void;
  onSkipPact: () => void;
  onSelectUpgrade: (card: UpgradeCard) => void;
  onRerollUpgrades: () => void;
  onCloseChest: () => void;
  onBuyOffer: (offerUid: string) => void;
  onAdClaimOffer: (offerUid: string) => void;
  onAdShopGold: () => void;
  onToggleLockOffer: (offerUid: string) => void;
  onRerollShop: () => void;
  onAdRerollShop: () => void;
  onMergeWeapon: (weaponUid: string) => void;
  onAutoMergeAll: () => void;
  onEnchantWeapon: (weaponUid: string, lockedEnchantId?: EnchantId) => void;
  onAdEnchantWeapon: (weaponUid: string) => void;
  onSellWeapon: (weaponUid: string) => void;
  onStartNextWave: () => void;
  onContinueEndless: () => void;
  onVirtualMove: (vx: number, vy: number) => void;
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

function renderTierOddsBar(wave: number, luck: number): string {
  const odds = getTierOdds(wave, luck);
  const p1 = Math.round(odds.t1 * 100);
  const p2 = Math.round(odds.t2 * 100);
  const p3 = Math.round(odds.t3 * 100);
  const p4 = Math.round(odds.t4 * 100);

  return `
    <div class="tier-odds-bar" title="${t('品质概率随当前波次阶段与幸运值动态解锁（低波次绝不刷传说）', 'Tier odds scale with current wave stage & Luck (Legendaries are locked in early waves)')}">
      <span class="odds-label">🎲 ${t(`第${wave}波品质概率`, `W${wave} Odds`)} <span class="odds-luck">🍀${luck}</span></span>
      <span class="odds-pill" style="color:${TIER_META[1].color}">${getTierName(1, '普通')} <strong>${p1}%</strong></span>
      <span class="odds-pill" style="color:${TIER_META[2].color}">${getTierName(2, '精良')} <strong>${p2}%</strong></span>
      <span class="odds-pill ${p3 === 0 ? 'locked' : ''}" style="color:${TIER_META[3].color}">
        ${getTierName(3, '史诗')} <strong>${p3 > 0 ? `${p3}%` : `🔒W${odds.t3UnlockWave}`}</strong>
      </span>
      <span class="odds-pill ${p4 === 0 ? 'locked' : ''}" style="color:${TIER_META[4].color}">
        ${getTierName(4, '传说')} <strong>${p4 > 0 ? `${p4}%` : `🔒W${odds.t4UnlockWave}`}</strong>
      </span>
    </div>
  `;
}

function resolveDamageSourceLabel(key: string): { name: string; color: string } {
  const w = WEAPONS.find((wpn) => wpn.id === key);
  if (w) {
    const lw = locWeapon(w);
    return { name: lw.name, color: lw.color };
  }
  if (key === 'skill') return { name: t('⚡ 英雄技能 / 大招', '⚡ Hero Skills & Ult'), color: '#d68cff' };
  if (key === 'relic') return { name: t('✨ 遗物特效 / 荆棘反伤', '✨ Relics & Thorns'), color: '#ffca47' };
  if (key === 'barrel') return { name: t('💥 地图爆裂桶 / 元素爆破', '💥 Arena Blast Barrels'), color: '#ff8c38' };
  if (key === 'shrine') return { name: t('⛩️ 祭坛神雷', '⛩️ Shrine Smite'), color: '#63f5ff' };
  if (key === 'poison') return { name: t('☠️ 剧毒 / 流血持续伤', '☠️ Poison & Bleed DoT'), color: '#7df5a8' };
  return { name: t('⚔️ 其他伤害', '⚔️ Other Damage'), color: '#a8b8d4' };
}

function renderDamageBreakdownHtml(damageBySource: Record<string, number>, title: string): string {
  const entries = Object.entries(damageBySource)
    .filter(([, dmg]) => dmg > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (entries.length === 0) {
    return `<div class="dps-box"><div class="section-label" style="margin-bottom:4px;">${title}</div><div class="card-sub">${t('暂无输出记录', 'No damage recorded yet')}</div></div>`;
  }

  const total = entries.reduce((s, [, d]) => s + d, 0) || 1;
  const maxVal = entries[0][1] || 1;
  const rows = entries
    .map(([key, dmg]) => {
      const meta = resolveDamageSourceLabel(key);
      const pct = Math.round((dmg / total) * 100);
      const barW = Math.max(4, Math.round((dmg / maxVal) * 100));
      return `
        <div class="dps-row">
          <div class="dps-row-head">
            <span style="color:${meta.color}">${meta.name}</span>
            <span>${Math.round(dmg).toLocaleString()} <small>(${pct}%)</small></span>
          </div>
          <div class="dps-bar-track">
            <div class="dps-bar-fill" style="width:${barW}%;background:${meta.color}"></div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="dps-box">
      <div class="section-label" style="margin-bottom:6px;">${title}</div>
      <div class="dps-list">${rows}</div>
    </div>
  `;
}

export class GameUI {
  private root: HTMLElement;
  private actions: UIActions;
  private selectedHeroId = HEROES[0].id;
  private selectedMapId = MAPS[0].id;
  private selectedDifficultyId: DifficultyId = 'normal';
  private selectedRunMode: RunModeId = 'standard_10';
  private hudMounted = false;
  private lastBannerText = '';
  private activeSubModal: 'none' | 'talents' | 'codex' | 'quests' | 'settings' = 'none';
  private modalReturnTo: 'home' | 'menu' = 'home';
  private activeQuestTab: 'bounties' | 'milestones' | 'achievements' | 'secrets' = 'bounties';
  private activeCodexTab: 'weapons' | 'relics' | 'bosses' | 'monsters' = 'weapons';
  private activeForgeWeaponUid: string | null = null;
  private selectedLockEnchantId: EnchantId | null = null;
  private talentsToastMsg = '';
  private shopSidebarTab: 'stats' | 'relics' = 'stats';
  private mobileLobbyTab: 'hero' | 'battle' = 'hero';
  private mobileShopTab: 'goods' | 'gear' = 'goods';
  private showAllStats = false;
  private showShopHeroDetails = false;
  private keyboardHiddenJoystick = false;
  private joyCleanupFn: (() => void) | null = null;
  private hudDom: {
    hpFill: HTMLElement | null;
    hpTrail: HTMLElement | null;
    shieldFill: HTMLElement | null;
    hpText: HTMLElement | null;
    mpFill: HTMLElement | null;
    mpText: HTMLElement | null;
    xpFill: HTMLElement | null;
    lvlText: HTMLElement | null;
    xpText: HTMLElement | null;
    gold: HTMLElement | null;
    kills: HTMLElement | null;
    lowHp: HTMLElement | null;
    pendingLvl: HTMLElement | null;
    waveLabel: HTMLElement | null;
    waveBox: HTMLElement | null;
    waveTimer: HTMLElement | null;
    groundLoot: HTMLElement | null;
    waveEvent: HTMLElement | null;
    aimBtn: HTMLElement | null;
    muteBtn: HTMLElement | null;
    dodgeBox: HTMLElement | null;
    dodgeCd: HTMLElement | null;
    dodgeSub: HTMLElement | null;
    skillBox: HTMLElement | null;
    skillCd: HTMLElement | null;
    skillSub: HTMLElement | null;
    ultBox: HTMLElement | null;
    ultCd: HTMLElement | null;
    ultSub: HTMLElement | null;
    comboContainer: HTMLElement | null;
    bossContainer: HTMLElement | null;
    bannerContainer: HTMLElement | null;
    fpsPill: HTMLElement | null;
    irisEl: HTMLElement | null;
    minimapCanvas: HTMLCanvasElement | null;
    minimapCtx: CanvasRenderingContext2D | null;
  } | null = null;
  private lastPendingHtml = '';
  private lastGroundLootHtml = '';
  private lastWaveEventHtml = '';
  private lastComboTier = '';
  private lastBossKey = '';

  public setTalentsToast(msg: string): void {
    this.talentsToastMsg = msg;
  }

  constructor(root: HTMLElement, actions: UIActions) {
    this.root = root;
    this.actions = actions;
  }

  private renderBackFromSubModal(metaSave: MetaSaveData): void {
    this.activeSubModal = 'none';
    if (this.modalReturnTo === 'home') {
      this.renderHome(metaSave);
    } else {
      this.renderMenu(metaSave);
    }
  }

  public renderHome(metaSave: MetaSaveData): void {
    this.hudMounted = false;
    this.cleanupJoystickListeners();
    this.modalReturnTo = 'home';

    if (this.activeSubModal === 'talents') {
      this.renderTalentsModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'codex') {
      this.renderWeaponCodexModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'quests') {
      this.renderQuestsModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'settings') {
      this.renderSettingsModal(() => this.renderBackFromSubModal(metaSave));
      return;
    }

    const settings = getSettings();
    const completedCount = metaSave.completedQuests.length;
    const totalStaticQuests = MILESTONE_QUESTS.length + ACHIEVEMENT_QUESTS.length;
    const clearedMapsCount = metaSave.clearedMaps.length;
    const baseUrl = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
    const floorBg = `${baseUrl}sprites/ground_void_sanctum.jpg`;

    this.root.innerHTML = `
      <div class="screen-overlay home-screen v7-home" style="background-image: radial-gradient(ellipse at 50% 44%, rgba(235, 168, 52, 0.16), transparent 54%), radial-gradient(ellipse at 50% 50%, rgba(10, 8, 16, 0.45), rgba(5, 4, 9, 0.96) 78%), url('${floorBg}');">
        <div class="home-embers" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span><span></span>
        </div>

        <div class="home-topbar">
          <div class="v7-brand-mark">ABYSS ARENA</div>
          <div class="v7-top-controls">
            <button class="v7-icon-btn" id="btn-home-mute" title="${t('开关声音', 'Toggle Audio')}">${settings.muted ? '🔇' : '🔊'}</button>
            <button class="v7-icon-btn v7-lang-btn" id="btn-home-lang">${isEn() ? '中文' : 'EN'}</button>
          </div>
        </div>

        <div class="home-stage v7-home-stage">
          <div class="home-showcase left">
            <div class="home-floor-glow gold"></div>
            <img class="home-hero-art sub" src="${getSpriteDataUrl('hero_seraph')}" alt="Seraph" />
            <img class="home-hero-art main" src="${getSpriteDataUrl('hero_paladin')}" alt="Paladin" />
          </div>

          <div class="v7-home-center">
            <div class="v7-ornament-row">
              <span class="v7-ornament-line"></span>
              <span class="v7-kicker">DARK FANTASY ROGUELIKE</span>
              <span class="v7-ornament-line"></span>
            </div>

            <h1 class="v7-title">${t('深渊裂隙', 'ABYSS ARENA')}</h1>
            <div class="v7-subtitle">${t('暗黑 2.5D 肉鸽动作冒险', '2.5D Action Roguelike Survivor')}</div>

            <div class="v7-home-meta">
              <span>💎 <strong>${metaSave.soulShards}</strong> ${t('魂晶', 'Shards')}</span>
              <span class="v7-dot">·</span>
              <span>🏆 <strong>${clearedMapsCount}/${MAPS.length}</strong> ${t('征服', 'Cleared')}</span>
              <span class="v7-dot">·</span>
              <span>📜 <strong>${completedCount}/${totalStaticQuests}</strong> ${t('任务', 'Quests')}</span>
            </div>

            <button class="btn btn-primary v7-play-cta" id="btn-home-play">
              <span>⚔️</span>
              <span>${t('开始冒险', 'PLAY NOW')}</span>
            </button>

            <div class="v7-home-nav">
              <button class="v7-nav-item" id="btn-home-talents">
                <span class="v7-nav-ico">✨</span>
                <span>${t('天赋', 'Talents')}</span>
              </button>
              <button class="v7-nav-item" id="btn-home-quests">
                <span class="v7-nav-ico">📜</span>
                <span>${t('任务', 'Quests')}</span>
              </button>
              <button class="v7-nav-item" id="btn-home-codex">
                <span class="v7-nav-ico">🗡️</span>
                <span>${t('图鉴', 'Codex')}</span>
              </button>
              <button class="v7-nav-item" id="btn-home-settings">
                <span class="v7-nav-ico">⚙️</span>
                <span>${t('设置', 'Settings')}</span>
              </button>
            </div>
          </div>

          <div class="home-showcase right">
            <div class="home-floor-glow crimson"></div>
            <img class="home-hero-art sub" src="${getSpriteDataUrl('hero_assassin')}" alt="Assassin" />
            <img class="home-hero-art main boss" src="${getSpriteDataUrl('boss_balrog')}" alt="Balrog" />
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-home-play')?.addEventListener('click', () => {
      sound.buy();
      this.actions.onEnterLobby();
    });
    this.root.querySelector('#btn-home-quests')?.addEventListener('click', () => {
      this.activeSubModal = 'quests';
      this.renderHome(metaSave);
    });
    this.root.querySelector('#btn-home-talents')?.addEventListener('click', () => {
      this.activeSubModal = 'talents';
      this.renderHome(metaSave);
    });
    this.root.querySelector('#btn-home-codex')?.addEventListener('click', () => {
      this.activeSubModal = 'codex';
      this.renderHome(metaSave);
    });
    this.root.querySelector('#btn-home-settings')?.addEventListener('click', () => {
      this.activeSubModal = 'settings';
      this.renderHome(metaSave);
    });
    this.root.querySelector('#btn-home-lang')?.addEventListener('click', () => this.actions.onToggleLang());
    this.root.querySelector('#btn-home-mute')?.addEventListener('click', () => this.actions.onToggleMute());
  }

  public renderSettingsModal(onClose: () => void, isOverlay = false): void {
    const s = getSettings();
    const adStat = adManager.getStatus();
    const wrap = isOverlay ? document.createElement('div') : null;
    const html = `
      <div class="screen-overlay ${isOverlay ? 'transparent-dim' : ''}" id="settings-modal-overlay" style="${isOverlay ? 'z-index:50;' : ''}">
        <div class="modal-box" style="max-width:620px;border-color:var(--border-gold);padding-top:0;">
          <div class="modal-header" style="position:sticky;top:0;z-index:4;padding:18px 0 12px;margin-bottom:12px;background:rgba(17,20,33,0.97);border-bottom:1px solid rgba(255,213,74,0.16);">
            <div>
              <div class="modal-title">⚙️ ${t('游戏设置', 'Game Settings')}</div>
              <div class="card-sub">${t('所有设置自动保存 · 随时可在首页、备战厅或暂停菜单调整', 'Auto-saved · Change anytime from Home, Lobby, or Pause')}</div>
            </div>
            <button class="btn btn-primary" id="btn-close-settings" style="padding:7px 18px;font-size:13.5px;flex-shrink:0;">${t('完成返回', 'Done')}</button>
          </div>

          <div class="settings-sections">
            <div class="settings-card">
              <div class="settings-section-title">🔊 ${t('音频与音量', 'Audio & Volume')}</div>
              <div class="setting-row">
                <span>${t('总音量', 'Master Volume')}</span>
                <div class="slider-wrap">
                  <input type="range" id="set-master-vol" min="0" max="100" value="${s.masterVolume}" />
                  <strong id="set-master-val">${s.masterVolume}%</strong>
                </div>
              </div>
              <div class="setting-row">
                <span>${t('战斗音效音量', 'SFX Volume')}</span>
                <div class="slider-wrap">
                  <input type="range" id="set-sfx-vol" min="0" max="100" value="${s.sfxVolume}" />
                  <strong id="set-sfx-val">${s.sfxVolume}%</strong>
                </div>
              </div>
              <div class="setting-row">
                <span>${t('全局静音 / 试听', 'Mute / Sound Test')}</span>
                <div style="display:flex;gap:8px;">
                  <button class="btn btn-sm ${s.muted ? 'btn-danger' : 'btn-gold'}" id="set-toggle-mute">${s.muted ? `🔇 ${t('已静音', 'Muted')}` : `🔊 ${t('已开启', 'On')}`}</button>
                  <button class="btn btn-sm" id="set-test-sfx">🎵 ${t('测试音效', 'Test SFX')}</button>
                </div>
              </div>
            </div>

            <div class="settings-card">
              <div class="settings-section-title">🕹️ ${t('虚拟摇杆与操控', 'Virtual Joystick & Controls')}</div>
              <div class="setting-row col-mobile">
                <div>
                  <div>${t('虚拟摇杆模式', 'Virtual Joystick Mode')}</div>
                  <div class="card-sub" style="font-size:10.5px;">${t('浮动：仅触碰左半屏时出现；固定：左下角常驻不偏移', 'Floating: appears only on touch; Fixed: anchored bottom-left')}</div>
                </div>
                <div class="seg-group">
                  <button class="btn btn-sm ${s.joystickMode === 'floating' ? 'btn-gold' : ''}" data-joy-mode="floating">✨ ${t('浮动(触屏)', 'Floating')}</button>
                  <button class="btn btn-sm ${s.joystickMode === 'fixed' ? 'btn-gold' : ''}" data-joy-mode="fixed">📍 ${t('固定', 'Fixed')}</button>
                  <button class="btn btn-sm ${s.joystickMode === 'off' ? 'btn-danger' : ''}" data-joy-mode="off">🚫 ${t('关闭', 'Off')}</button>
                </div>
              </div>
              <div class="setting-row">
                <div>
                  <div>${t('检测到 WASD / 方向键自动隐藏摇杆', 'Auto-Hide Joystick on WASD / Arrows')}</div>
                  <div class="card-sub" style="font-size:10.5px;">${t('电脑键鼠游玩时自动隐藏屏幕摇杆，触屏时立即恢复', 'Hides joystick on keyboard movement; reappears on touch')}</div>
                </div>
                <button class="btn btn-sm ${s.autoHideJoyOnKeyboard ? 'btn-gold' : ''}" id="set-toggle-kb-hide">${s.autoHideJoyOnKeyboard ? `✅ ${t('开启', 'ON')}` : `⬜ ${t('关闭', 'OFF')}`}</button>
              </div>
            </div>

            <div class="settings-card">
              <div class="settings-section-title">✨ ${t('像素光影与 60 帧画质优化', 'Pixel Lighting & 60 FPS Graphics')}</div>
              <div class="setting-row col-mobile">
                <div>
                  <div>${t('画质与性能档位', 'Graphics Quality Preset')}</div>
                  <div class="card-sub" style="font-size:10.5px;">${t('智能模式会在 APK/低配设备上自动微调光影分辨率，确保顺滑 60 帧', 'Auto adjusts lighting & foliage resolution dynamically to lock 60 FPS on mobile & PC')}</div>
                </div>
                <div class="seg-group">
                  <button class="btn btn-sm ${s.graphicsQuality === 'auto' ? 'btn-gold' : ''}" data-gfx-mode="auto">⚡ ${t('智能60帧', 'Auto')}</button>
                  <button class="btn btn-sm ${s.graphicsQuality === 'high' ? 'btn-gold' : ''}" data-gfx-mode="high">${t('高', 'High')}</button>
                  <button class="btn btn-sm ${s.graphicsQuality === 'medium' ? 'btn-gold' : ''}" data-gfx-mode="medium">${t('中', 'Med')}</button>
                  <button class="btn btn-sm ${s.graphicsQuality === 'low' ? 'btn-gold' : ''}" data-gfx-mode="low">${t('省电', 'Low')}</button>
                </div>
              </div>
              <div class="setting-row">
                <div>
                  <div>🕯️ ${t('像素动态光影与投射阴影', 'Pixel Dynamic Lighting & Shadows')}</div>
                  <div class="card-sub" style="font-size:10.5px;">${t('阶梯抖动像素光照、火盆摇曳、技能闪光与2.5D方向阴影', 'Bayer-dithered pixel light pools, flickering braziers, spell flashes & 2.5D cast shadows')}</div>
                </div>
                <button class="btn btn-sm ${s.pixelLighting ? 'btn-gold' : ''}" id="set-toggle-lighting">${s.pixelLighting ? `✅ ${t('开启', 'ON')}` : `⬜ ${t('关闭', 'OFF')}`}</button>
              </div>
              <div class="setting-row">
                <div>
                  <div>🌿 ${t('动态摇曳草丛与脚印交互', 'Interactive Foliage & Ground Tracks')}</div>
                  <div class="card-sub" style="font-size:10.5px;">${t('风浪摆动草丛/晶体、角色拨草、雪地沙地脚印与遮挡透视', 'Wind-wave grass/crystals, physical entity parting, biome footprints & pillar see-through')}</div>
                </div>
                <button class="btn btn-sm ${s.dynamicFoliage ? 'btn-gold' : ''}" id="set-toggle-foliage">${s.dynamicFoliage ? `✅ ${t('开启', 'ON')}` : `⬜ ${t('关闭', 'OFF')}`}</button>
              </div>
              <div class="setting-row">
                <span>📊 ${t('战斗界面显示实时 FPS', 'Show Live FPS Counter')}</span>
                <button class="btn btn-sm ${s.showFps ? 'btn-gold' : ''}" id="set-toggle-fps">${s.showFps ? `✅ ${t('开启', 'ON')}` : `⬜ ${t('关闭', 'OFF')}`}</button>
              </div>
            </div>

            <div class="settings-card">
              <div class="settings-section-title">🎨 ${t('画面反馈与语言', 'Display & Language')}</div>
              <div class="setting-row">
                <span>💥 ${t('战斗打击震屏', 'Screen Shake')}</span>
                <button class="btn btn-sm ${s.screenShake ? 'btn-gold' : ''}" id="set-toggle-shake">${s.screenShake ? `✅ ${t('开启', 'ON')}` : `⬜ ${t('关闭', 'OFF')}`}</button>
              </div>
              <div class="setting-row">
                <span>🔢 ${t('伤害数字飘字', 'Damage Numbers')}</span>
                <button class="btn btn-sm ${s.showDamageNumbers ? 'btn-gold' : ''}" id="set-toggle-dmgnum">${s.showDamageNumbers ? `✅ ${t('开启', 'ON')}` : `⬜ ${t('关闭', 'OFF')}`}</button>
              </div>
              <div class="setting-row">
                <span>🌐 ${t('界面语言', 'Language')}</span>
                <button class="btn btn-sm" id="set-toggle-lang">${isEn() ? 'English → 切换中文' : '简体中文 → Switch to English'}</button>
              </div>
            </div>

            ${
              isAdsEnabled()
                ? `<div class="settings-card">
              <div class="settings-section-title">🎬 ${t('激励广告引擎状态', 'Rewarded Ads Provider')}</div>
              <div class="setting-row">
                <div>
                  <div>${t('当前广告引擎', 'Active Ad Provider')}</div>
                  <div class="card-sub" style="font-size:10.5px;">
                    ${
                      adStat.mode === 'admob_native'
                        ? t(
                            `已接入 Google AdMob 原生 SDK${adStat.testMode ? ' · 官方测试广告位' : ' · 正式广告位'}`,
                            `Google AdMob Native SDK${adStat.testMode ? ' · Test Ad Unit' : ' · Live'}`
                          )
                        : adStat.mode === 'google_h5'
                        ? t(
                            `已接入 Google AdSense H5 (${adStat.publisherId})${adStat.testMode ? ' · 测试模式' : ' · 正式模式'}`,
                            `Google H5 Games Ads (${adStat.publisherId})${adStat.testMode ? ' · Test Mode' : ' · Live'}`
                          )
                        : t(
                            '网页演示模拟模式（可在 src/game/AdConfig.ts 填入正式广告 ID）',
                            'Web Preview Simulator (set live IDs in src/game/AdConfig.ts)'
                          )
                    }
                  </div>
                </div>
                <span class="ad-status-pill ${adStat.mode === 'admob_native' || adStat.mode === 'google_h5' ? 'live' : 'demo'}">
                  ${adStat.mode === 'admob_native' ? 'AdMob' : adStat.mode === 'google_h5' ? 'Google H5' : t('演示模式', 'Demo')}
                </span>
              </div>
              <div class="setting-row">
                <span class="card-sub" style="font-size:11px;">${t(`已完整观看激励广告：${adStat.totalAdsWatched} 次`, `Rewarded Ads Watched: ${adStat.totalAdsWatched}`)}</span>
                <button class="btn btn-sm btn-ad" id="set-test-ad">🎬 ${t('试看激励广告', 'Preview Rewarded Ad')}</button>
              </div>
            </div>`
                : ''
            }
          </div>
        </div>
      </div>
    `;

    let container: HTMLElement;
    if (isOverlay && wrap) {
      this.root.querySelector('#settings-modal-overlay')?.remove();
      wrap.innerHTML = html;
      container = wrap.firstElementChild as HTMLElement;
      this.root.appendChild(container);
    } else {
      this.root.innerHTML = html;
      container = this.root;
    }

    let cleanupEsc: (() => void) | null = null;
    const modalBoxEl = container.querySelector<HTMLElement>('.modal-box');
    const rerender = () => {
      const prevScroll = modalBoxEl?.scrollTop ?? 0;
      cleanupEsc?.();
      this.renderSettingsModal(onClose, isOverlay);
      const nextBox = (isOverlay ? this.root.querySelector('#settings-modal-overlay') : this.root)?.querySelector<HTMLElement>('.modal-box');
      if (nextBox && prevScroll > 0) nextBox.scrollTop = prevScroll;
    };

    const masterSlider = container.querySelector<HTMLInputElement>('#set-master-vol');
    const masterVal = container.querySelector<HTMLElement>('#set-master-val');
    masterSlider?.addEventListener('input', () => {
      const v = Number(masterSlider.value);
      if (masterVal) masterVal.textContent = `${v}%`;
      updateSettings({ masterVolume: v, muted: v === 0 ? true : getSettings().muted });
    });

    const sfxSlider = container.querySelector<HTMLInputElement>('#set-sfx-vol');
    const sfxVal = container.querySelector<HTMLElement>('#set-sfx-val');
    sfxSlider?.addEventListener('input', () => {
      const v = Number(sfxSlider.value);
      if (sfxVal) sfxVal.textContent = `${v}%`;
      updateSettings({ sfxVolume: v });
    });

    container.querySelector('#set-toggle-mute')?.addEventListener('click', () => {
      updateSettings({ muted: !getSettings().muted });
      rerender();
    });
    container.querySelector('#set-test-sfx')?.addEventListener('click', () => {
      if (getSettings().muted) updateSettings({ muted: false });
      sound.levelUp();
    });
    container.querySelectorAll<HTMLElement>('[data-joy-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        const mode = el.dataset.joyMode as JoystickMode;
        this.keyboardHiddenJoystick = false;
        updateSettings({ joystickMode: mode });
        this.syncJoystickModeUI();
        rerender();
      });
    });
    container.querySelector('#set-toggle-kb-hide')?.addEventListener('click', () => {
      updateSettings({ autoHideJoyOnKeyboard: !getSettings().autoHideJoyOnKeyboard });
      this.syncJoystickModeUI();
      rerender();
    });
    container.querySelectorAll<HTMLElement>('[data-gfx-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        const mode = el.dataset.gfxMode as GraphicsQuality;
        updateSettings({ graphicsQuality: mode });
        rerender();
      });
    });
    container.querySelector('#set-toggle-lighting')?.addEventListener('click', () => {
      updateSettings({ pixelLighting: !getSettings().pixelLighting });
      rerender();
    });
    container.querySelector('#set-toggle-foliage')?.addEventListener('click', () => {
      updateSettings({ dynamicFoliage: !getSettings().dynamicFoliage });
      rerender();
    });
    container.querySelector('#set-toggle-fps')?.addEventListener('click', () => {
      updateSettings({ showFps: !getSettings().showFps });
      rerender();
    });
    container.querySelector('#set-toggle-shake')?.addEventListener('click', () => {
      updateSettings({ screenShake: !getSettings().screenShake });
      rerender();
    });
    container.querySelector('#set-toggle-dmgnum')?.addEventListener('click', () => {
      updateSettings({ showDamageNumbers: !getSettings().showDamageNumbers });
      rerender();
    });
    container.querySelector('#set-toggle-lang')?.addEventListener('click', () => {
      this.actions.onToggleLang();
      if (isOverlay) rerender();
    });
    container.querySelector('#set-test-ad')?.addEventListener('click', async () => {
      await adManager.showRewardedAd({
        placementName: 'settings_preview',
        title: t('激励广告接口测试', 'Rewarded Ad Integration Test'),
        rewardText: t('验证静音暂停、提前跳过拒绝与完播回调', 'Verifies mute/pause, skip rejection & reward callback')
      });
      rerender();
    });
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeSettings();
      }
    };
    cleanupEsc = () => window.removeEventListener('keydown', onEsc);
    const closeSettings = () => {
      cleanupEsc?.();
      if (isOverlay) container.remove();
      onClose();
    };
    window.addEventListener('keydown', onEsc);
    const overlayEl = isOverlay ? container : container.querySelector<HTMLElement>('#settings-modal-overlay');
    overlayEl?.addEventListener('click', (ev) => {
      if (ev.target === overlayEl) closeSettings();
    });
    container.querySelector('#btn-close-settings')?.addEventListener('click', closeSettings);
  }

  public renderMenu(metaSave: MetaSaveData): void {
    this.hudMounted = false;
    this.cleanupJoystickListeners();
    this.modalReturnTo = 'menu';

    if (this.activeSubModal === 'talents') {
      this.renderTalentsModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'codex') {
      this.renderWeaponCodexModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'quests') {
      this.renderQuestsModal(metaSave);
      return;
    }
    if (this.activeSubModal === 'settings') {
      this.renderSettingsModal(() => this.renderBackFromSubModal(metaSave));
      return;
    }

    const selHeroRaw = getHeroById(this.selectedHeroId);
    const selHero = locHero(selHeroRaw);
    const selHeroUnlock = getHeroUnlockProgress(metaSave, selHeroRaw);
    const selHeroWpn = locWeapon(getWeaponById(selHero.startWeaponId));
    const selDiff = locDifficulty(getDifficultyById(this.selectedDifficultyId));
    const baseUrl = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
    const mapBgFile: Record<string, string> = {
      whispering_woods: 'ground_whispering_woods.jpg',
      molten_catacombs: 'ground_molten_catacombs.jpg',
      sunken_dunes: 'ground_sunken_dunes.jpg',
      frozen_ruins: 'ground_frozen_ruins.jpg',
      blood_cathedral: 'ground_blood_cathedral.jpg',
      void_sanctum: 'ground_void_sanctum.jpg'
    };

    const unlockedCount = HEROES.filter((h) => getHeroUnlockProgress(metaSave, h).unlocked).length;

    const heroTiles = HEROES.map((rawH) => {
      const h = locHero(rawH);
      const isSel = h.id === this.selectedHeroId;
      const prog = getHeroUnlockProgress(metaSave, rawH);
      const isSecretLocked = !prog.unlocked && Boolean(rawH.unlockRule?.secret);
      const shortName = isSecretLocked ? '？？？' : h.name.split('·')[0].split(' - ')[0].trim();
      return `
        <button class="v7-hero-tile ${isSel ? 'selected' : ''} ${prog.unlocked ? '' : 'locked'} ${isSecretLocked ? 'secret-locked' : ''}" data-hero-id="${h.id}" style="--accent:${isSecretLocked ? '#b875ff' : h.accentColor}" title="${isSecretLocked ? t('神秘隐藏英雄 · 探索深渊解锁', 'Secret Hero · Explore to Unlock') : h.name}">
          ${prog.unlocked ? '' : `<span class="v7-lock-badge ${isSecretLocked ? 'secret' : ''}">${isSecretLocked ? '?' : '🔒'}</span>`}
          <div class="v7-hero-tile-art">
            <img class="art-img" src="${getSpriteDataUrl(h.spriteKey)}" alt="${shortName}" />
          </div>
          <span class="v7-hero-tile-name">${shortName}</span>
          ${
            prog.unlocked || isSecretLocked
              ? ''
              : `<div class="v7-tile-prog"><div style="width:${prog.pct}%"></div></div>`
          }
        </button>
      `;
    }).join('');

    const isSelSecretLocked = !selHeroUnlock.unlocked && Boolean(selHeroRaw.unlockRule?.secret);
    const prosHtml = selHero.pros
      .map((line) => `<div class="v7-trait-line pro"><span>✓</span><span>${line}</span></div>`)
      .join('');
    const consHtml = selHero.cons
      .map((line) => `<div class="v7-trait-line con"><span>✗</span><span>${line}</span></div>`)
      .join('');
    const rulePillsHtml = this.buildHeroRuleBadgesHtml(selHeroRaw, false);

    const startWpnBadgeHtml =
      selHeroRaw.maxWeapons === 0
        ? `<div class="v7-rule-row">${rulePillsHtml}</div>`
        : `
          <div class="v7-rule-row">
            <div class="v7-start-wpn">
              <img class="art-img" src="${getSpriteDataUrl(selHeroWpn.spriteKey)}" alt="${selHeroWpn.name}" />
              <span>${t('初始', 'Start')}: <strong>${selHeroWpn.name}</strong></span>
            </div>
            ${rulePillsHtml}
          </div>
        `;
    const unlockRuleText = selHeroRaw.unlockRule
      ? isEn()
        ? selHeroRaw.unlockRule.labelEn
        : selHeroRaw.unlockRule.label
      : '';
    const secretHintText = selHeroRaw.unlockRule
      ? isEn()
        ? selHeroRaw.unlockRule.hintEn || 'Explore hidden trials within the Abyss to awaken this hero...'
        : selHeroRaw.unlockRule.hint || '在深渊试炼中探索未知之境，方能唤醒这位神秘英雄……'
      : '';
    const unlockBannerHtml =
      !selHeroUnlock.unlocked && selHeroRaw.unlockRule
        ? isSelSecretLocked
          ? `
            <div class="v7-unlock-banner secret">
              <div class="v7-unlock-banner-head">
                <span>🔮 ${t('隐藏探索线索', 'Secret Exploration Clue')}</span>
                <span class="v7-unlock-count" style="color:#d6a6ff;">${t('未发掘', 'Undiscovered')}</span>
              </div>
              <div class="v7-secret-clue-copy">“${secretHintText}”</div>
            </div>
          `
          : `
            <div class="v7-unlock-banner">
              <div class="v7-unlock-banner-head">
                <span>🔒 ${t('公开解锁条件', 'Unlock Challenge')}: <strong>${unlockRuleText}</strong></span>
                <span class="v7-unlock-count">${selHeroUnlock.current} / ${selHeroUnlock.target}</span>
              </div>
              <div class="v7-unlock-bar"><div style="width:${selHeroUnlock.pct}%"></div></div>
            </div>
          `
        : '';

    const mapCards = MAPS.map((rawM) => {
      const m = locMap(rawM);
      const isSel = m.id === this.selectedMapId;
      const cleared = metaSave.clearedMaps.includes(m.id);
      const cleared20 = metaSave.clearedMaps20.includes(m.id);
      const best = metaSave.bestWaveByMap[m.id] ?? 0;
      const bgImg = `${baseUrl}sprites/${mapBgFile[m.id] ?? 'ground_void_sanctum.jpg'}`;
      const statusBadge = cleared20
        ? `<span class="v7-map-badge gold">👑 20W</span>`
        : cleared
        ? `<span class="v7-map-badge green">🏆 10W</span>`
        : best > 0
        ? `<span class="v7-map-badge">W${best}</span>`
        : '';

      const miniBossRaw = ENEMIES[rawM.miniBossIds[0]];
      const majorBossRaw = ENEMIES[rawM.bossId];
      const miniBossName = miniBossRaw ? locEnemy(miniBossRaw).name : '';
      const majorBossName = majorBossRaw ? locEnemy(majorBossRaw).name : '';

      return `
        <button class="v7-map-card ${isSel ? 'selected' : ''}" data-map-id="${m.id}" style="--map-accent:${m.palette.accentHex};background-image:linear-gradient(135deg, rgba(10,8,16,0.34), rgba(10,8,16,0.82)), url('${bgImg}');" title="${m.description}">
          <div class="v7-map-card-top">
            <span class="v7-map-name">${m.name}</span>
            ${statusBadge}
          </div>
          <div class="v7-map-bottom-row">
            <div class="v7-map-hazard">${m.hazardName}</div>
            <div class="v7-map-boss-pair" title="W5: ${miniBossName} · W10: ${majorBossName}">
              ${miniBossRaw ? `<img class="v7-map-boss-ico mini" src="${getSpriteDataUrl(miniBossRaw.spriteKey)}" alt="${miniBossName}" />` : ''}
              ${majorBossRaw ? `<img class="v7-map-boss-ico major" src="${getSpriteDataUrl(majorBossRaw.spriteKey)}" alt="${majorBossName}" />` : ''}
            </div>
          </div>
        </button>
      `;
    }).join('');

    const diffPills = DIFFICULTIES.map((rawD) => {
      const d = locDifficulty(rawD);
      const isSel = d.id === this.selectedDifficultyId;
      return `
        <button class="v7-seg-btn ${isSel ? 'active' : ''}" data-diff-id="${d.id}" title="${d.desc}" style="--seg-color:${d.color}">
          ${d.name}
        </button>
      `;
    }).join('');

    const completedCount = metaSave.completedQuests.length;
    const totalStaticQuests = MILESTONE_QUESTS.length + ACHIEVEMENT_QUESTS.length;
    const modeDesc =
      this.selectedRunMode === 'expedition_20'
        ? t('20 波远征（W5/15 小首领 · W10/20 大首领 · 首通解锁魔偶+星穹刃+星盘+赐福！）', '20-Wave Expedition (Unlocks Singularity Golem, Astral Blade, Astrolabe & Blessing!)')
        : t('10 波快节奏爽局（W5 小首领 · W10 终极首领）', 'Fast 10-Wave Run (W5 Mini-Boss · W10 Major Boss)');
    const activeBlessingCount = MASTERY_BLESSINGS.filter((b) => isBlessingUnlocked(metaSave, b.id)).length;
    const diffUnlockHint =
      this.selectedDifficultyId === 'unarmed'
        ? t(' · 怪血-8%/攻-5%（刷怪量/速全难度一致） · 0 武器+空明气韵(CD+20%/回蓝+1.2) · 解锁【无手行者+虚空法轮+气劲指环】', ' · HP -8% / ATK -5% (Uniform Swarm Speed) · 0 Weapons + Chi Aura · Unlocks Armless Mystic, Void Prism & Chi Band')
        : this.selectedDifficultyId === 'nightmare'
        ? t(' · 怪血+38%/攻+28%（刷怪量/速全难度一致） · 通关解锁【血月魔琴+重置沙漏】', ' · HP +38% / ATK +28% (Uniform Swarm Speed) · Unlocks Crimson Harp & Reset Hourglass')
        : this.selectedDifficultyId === 'hell'
        ? t(' · 怪血+78%/攻+55%（刷怪量/速全难度一致） · 通关解锁【太阳神杖+地狱火环+炼狱加冕】', ' · HP +78% / ATK +55% (Uniform Swarm Speed) · Unlocks Solar Scepter, Hellfire Core & Crown Blessing')
        : t(' · 怪血100%/攻100% · 刷怪量与速度随阶段激增（全难度一致）', ' · HP 100% / ATK 100% · Stage-Escalating Swarm Count & Speed (Uniform Across Difficulties)');

    this.root.innerHTML = `
      <div class="screen-overlay v7-lobby-screen">
        <div class="v7-lobby-shell" data-mobile-lobby-tab="${this.mobileLobbyTab}">
          <div class="v7-lobby-topbar">
            <div class="v7-lobby-left">
              <button class="v7-ghost-btn" id="btn-back-home">← ${t('首页', 'Home')}</button>
              <span class="v7-lobby-heading">${t('备战出征', 'PREPARE FOR BATTLE')}</span>
              <div class="mobile-only-tabs" role="tablist">
                <button class="mobile-tab-btn ${this.mobileLobbyTab === 'hero' ? 'active' : ''}" data-mob-lobby-tab="hero">🧙 ${t('选英雄', 'Hero')}</button>
                <button class="mobile-tab-btn ${this.mobileLobbyTab === 'battle' ? 'active' : ''}" data-mob-lobby-tab="battle">🗺️ ${t('战场', 'Arena')}</button>
              </div>
            </div>
            <div class="v7-lobby-actions">
              <div class="soul-pill v7-soul-compact">💎 <span>${metaSave.soulShards}</span></div>
              <button class="v7-ghost-btn" id="btn-open-talents">✨ ${t('天赋', 'Talents')}</button>
              <button class="v7-ghost-btn" id="btn-open-quests">📜 ${t('任务', 'Quests')} <small>${completedCount}/${totalStaticQuests}</small></button>
              <button class="v7-ghost-btn" id="btn-open-codex">🗡️ ${t('图鉴', 'Codex')}</button>
              <button class="v7-icon-btn" id="btn-open-settings" title="${t('设置', 'Settings')}">⚙️</button>
              <button class="v7-icon-btn v7-lang-btn" id="btn-toggle-lang">${isEn() ? '中文' : 'EN'}</button>
              <button class="btn btn-primary mobile-quick-launch" id="btn-start-run-top" ${selHeroUnlock.unlocked ? '' : 'disabled'}>⚔️ ${t('开战', 'Play')}</button>
            </div>
          </div>

          <div class="v7-lobby-grid">
            <div class="v7-lobby-col">
              <div class="v7-pane-label">${t('选择英雄', 'SELECT HERO')} <span class="v7-roster-count">${unlockedCount}/${HEROES.length}</span></div>

              <div class="v7-hero-spotlight ${selHeroUnlock.unlocked ? '' : 'is-locked'} ${isSelSecretLocked ? 'is-secret' : ''}" style="--accent:${isSelSecretLocked ? '#b875ff' : selHero.accentColor}">
                <div class="v7-spotlight-top">
                  <div class="v7-spotlight-avatar">
                    <img class="art-img" src="${getSpriteDataUrl(selHero.spriteKey)}" alt="${isSelSecretLocked ? '???' : selHero.name}" />
                  </div>
                  <div class="v7-spotlight-info">
                    <div class="v7-spotlight-name-row">
                      <h2 class="v7-spotlight-name">${isSelSecretLocked ? `🔮 ${t('？？？ · 隐藏英雄', '??? · Secret Hero')}` : `${selHeroUnlock.unlocked ? '' : '🔒 '}${selHero.name}`}</h2>
                      <span class="v7-spotlight-role">${isSelSecretLocked ? t('未知身份', 'Unknown') : selHero.title}</span>
                    </div>
                    ${
                      isSelSecretLocked
                        ? `<div class="v7-secret-mystery-desc">${t('该英雄隐藏于深渊的秘密试炼之中。完成隐藏探索后，其专属立绘、规则特性与全套技能将被永久揭示！', 'Hidden behind a secret Abyss trial. Discover and complete the hidden feat to reveal this hero’s art, rules, and full kit!')}</div>`
                        : `${startWpnBadgeHtml}
                           <div class="v7-pros-cons">
                             ${prosHtml}
                             ${consHtml}
                           </div>`
                    }
                  </div>
                </div>

                ${unlockBannerHtml}

                ${
                  isSelSecretLocked
                    ? `
                      <div class="v7-skill-strip">
                        <div class="v7-skill-chip secret-locked-chip"><span class="v7-skill-key">${t('被动', 'PAS')}</span><div class="v7-skill-copy"><strong>？？？</strong><span>${t('解锁后揭示专属被动机制', 'Passive revealed on unlock')}</span></div></div>
                        <div class="v7-skill-chip secret-locked-chip"><span class="v7-skill-key gold">Space</span><div class="v7-skill-copy"><strong>？？？</strong><span>${t('解锁后揭示主动技能', 'Active skill revealed on unlock')}</span></div></div>
                        <div class="v7-skill-chip secret-locked-chip"><span class="v7-skill-key soul">Q</span><div class="v7-skill-copy"><strong>？？？</strong><span>${t('解锁后揭示终极大招', 'Ultimate revealed on unlock')}</span></div></div>
                      </div>
                    `
                    : `
                      <div class="v7-skill-strip">
                        <div class="v7-skill-chip" title="${selHero.passiveDesc}">
                          <span class="v7-skill-key">${t('被动', 'PAS')}</span>
                          <div class="v7-skill-copy">
                            <strong>${selHero.passiveName}</strong>
                            <span>${selHero.passiveDesc}</span>
                          </div>
                        </div>
                        <div class="v7-skill-chip" title="${selHero.skillDesc}">
                          <span class="v7-skill-key gold">Space</span>
                          <div class="v7-skill-copy">
                            <strong>${selHero.skillName} <small>${selHero.skillManaCost}MP${selHeroRaw.skillHpCostPct ? ` +${Math.round(selHeroRaw.skillHpCostPct * 100)}%HP` : ''}</small></strong>
                            <span>${selHero.skillDesc}</span>
                          </div>
                        </div>
                        <div class="v7-skill-chip" title="${selHero.ultDesc}">
                          <span class="v7-skill-key soul">Q</span>
                          <div class="v7-skill-copy">
                            <strong>${selHero.ultName} <small>${selHero.ultManaCost}MP${selHeroRaw.ultHpCostPct ? ` +${Math.round(selHeroRaw.ultHpCostPct * 100)}%HP` : ''}</small></strong>
                            <span>${selHero.ultDesc}</span>
                          </div>
                        </div>
                      </div>
                    `
                }
              </div>

              <div class="v7-hero-roster v7-roster-24">${heroTiles}</div>
            </div>

            <div class="v7-lobby-col v7-battle-col">
              <div>
                <div class="v7-pane-label">${t('选择战场', 'SELECT ARENA')} <span class="v7-roster-count">${MAPS.length} ${t('大秘境', 'Arenas')}</span></div>
                <div class="v7-map-grid">${mapCards}</div>
              </div>

              <div class="v7-setup-box">
                <div class="v7-setup-row">
                  <span class="v7-setup-lbl">${t('难度', 'Difficulty')}</span>
                  <div class="v7-seg-bar v7-diff-4">${diffPills}</div>
                </div>
                <div class="v7-setup-row">
                  <span class="v7-setup-lbl">${t('赛制', 'Mode')}</span>
                  <div class="v7-seg-bar">
                    <button class="v7-seg-btn ${this.selectedRunMode === 'standard_10' ? 'active' : ''}" data-run-mode="standard_10" style="--seg-color:#5ce8ff">${t('标准 10 波', '10 Waves')}</button>
                    <button class="v7-seg-btn ${this.selectedRunMode === 'expedition_20' ? 'active' : ''}" data-run-mode="expedition_20" style="--seg-color:#f6c963">${t('远征 20 波', '20 Waves')}</button>
                  </div>
                </div>
                <div class="v7-setup-summary">
                  <strong style="color:${selDiff.color}">${selDiff.name}</strong> · ${modeDesc}${diffUnlockHint}${activeBlessingCount > 0 ? ` · <span style="color:#ffe285;">✨ ${t(`已激活 ${activeBlessingCount}/${MASTERY_BLESSINGS.length} 征服共鸣`, `${activeBlessingCount}/${MASTERY_BLESSINGS.length} Mastery Blessings`)}</span>` : ''}
                </div>
              </div>

              <div class="v7-launch-wrap">
                <button class="btn btn-primary v7-launch-btn" id="btn-start-run" ${selHeroUnlock.unlocked ? '' : 'disabled'}>
                  ${
                    selHeroUnlock.unlocked
                      ? `⚔️ ${t('踏入深渊 · 开始战斗', 'ENTER THE ABYSS')}`
                      : isSelSecretLocked
                      ? `🔮 ${t('完成隐藏探索解锁此神秘英雄', 'Complete Secret Trial to Unlock')}`
                      : `🔒 ${t(`完成任务解锁「${selHero.name.split('·')[0].trim()}」`, `Complete Quest to Unlock`)}`
                  }
                </button>
                <div class="v7-launch-hint desktop-only">
                  <kbd>WASD</kbd> ${t('移动', 'Move')} · <kbd>Shift</kbd> ${t('闪避', 'Dodge')} · <kbd>Space</kbd> ${t('技能', 'Skill')} · <kbd>Q</kbd> ${t('大招', 'Ult')}
                </div>
                <div class="v7-launch-hint mobile-only">
                  ${t('左手触屏滑动移动 · 右手点击释放闪避与技能', 'Left thumb to move · Right buttons for skills')}
                </div>
              </div>
            </div>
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

    this.root.querySelectorAll<HTMLElement>('[data-run-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedRunMode = el.dataset.runMode as RunModeId;
        this.renderMenu(metaSave);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-mob-lobby-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.mobileLobbyTab = el.dataset.mobLobbyTab as 'hero' | 'battle';
        this.renderMenu(metaSave);
      });
    });

    this.root.querySelector('#btn-start-run-top')?.addEventListener('click', () => {
      if (!selHeroUnlock.unlocked) return;
      this.actions.onStartRun(this.selectedHeroId, this.selectedMapId, this.selectedDifficultyId, this.selectedRunMode);
    });

    this.root.querySelector('#btn-back-home')?.addEventListener('click', () => this.actions.onGoHome());
    this.root.querySelector('#btn-open-settings')?.addEventListener('click', () => {
      this.activeSubModal = 'settings';
      this.renderMenu(metaSave);
    });
    this.root.querySelector('#btn-toggle-lang')?.addEventListener('click', () => this.actions.onToggleLang());
    this.root.querySelector('#btn-open-quests')?.addEventListener('click', () => {
      this.activeSubModal = 'quests';
      this.renderMenu(metaSave);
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
      this.actions.onStartRun(
        this.selectedHeroId,
        this.selectedMapId,
        this.selectedDifficultyId,
        this.selectedRunMode
      );
    });
  }

  private renderQuestsModal(metaSave: MetaSaveData): void {
    const publicAchievements = ACHIEVEMENT_QUESTS.filter((q) => !q.hidden);
    const secretAchievements = ACHIEVEMENT_QUESTS.filter((q) => q.hidden);
    const msDone = MILESTONE_QUESTS.filter((q) => metaSave.completedQuests.includes(q.id)).length;
    const achDone = publicAchievements.filter((q) => metaSave.completedQuests.includes(q.id)).length;
    const secDone = secretAchievements.filter((q) => metaSave.completedQuests.includes(q.id)).length;

    let listHtml = '';
    if (this.activeQuestTab === 'bounties') {
      listHtml = metaSave.activeBounties
        .map((slot) => {
          const rawQ = getQuestById(slot.questId);
          if (!rawQ) return '';
          const q = locQuest(rawQ);
          const pct = Math.min(100, Math.round((slot.progress / Math.max(1, slot.target)) * 100));
          return `
            <div class="quest-card active-bounty">
              <div class="quest-icon">${q.icon}</div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div class="card-title" style="color:#ffd54a;">${q.name}</div>
                  <span class="soul-reward-tag">💎 +${q.rewardShards} ${t('魂晶', 'Shards')}</span>
                </div>
                <div class="card-desc" style="margin:3px 0 7px;">${q.desc}</div>
                <div class="quest-progress-wrap">
                  <div class="quest-progress-bar"><div class="quest-progress-fill" style="width:${pct}%"></div></div>
                  <span class="quest-progress-txt">${slot.progress} / ${slot.target}</span>
                </div>
              </div>
            </div>
          `;
        })
        .join('');
    } else if (this.activeQuestTab === 'secrets') {
      listHtml = secretAchievements
        .map((rawQ) => {
          const q = locQuest(rawQ);
          const done = metaSave.completedQuests.includes(q.id);
          const unlockHero = rawQ.unlocksHeroId ? locHero(getHeroById(rawQ.unlocksHeroId)) : null;
          if (!done) {
            const clue = isEn()
              ? rawQ.hintEn || 'Explore uncharted conditions in the Abyss...'
              : rawQ.hint || '在深渊试炼中探索未知条件，发掘隐藏秘密……';
            return `
              <div class="quest-card secret-mystery">
                <div class="quest-icon">🔮</div>
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div class="card-title" style="color:#d6a6ff;">${t('隐藏探索 · ？？？', 'Secret Trial · ???')}</div>
                    <span class="soul-reward-tag secret-tag">${unlockHero ? `🎭 ${t('隐藏英雄', 'Secret Hero')} + ` : ''}💎 +${q.rewardShards}</span>
                  </div>
                  <div class="card-desc secret-clue" style="margin-top:4px;">“${clue}”</div>
                </div>
              </div>
            `;
          }
          return `
            <div class="quest-card done secret-revealed">
              <div class="quest-icon">${q.icon}</div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div class="card-title" style="color:#7dffcb;">✅ ${q.name}</div>
                  <span class="soul-reward-tag claimed">${t('已发掘', 'Discovered')} · 💎 +${q.rewardShards}</span>
                </div>
                <div class="card-desc" style="margin-top:3px;">${q.desc}</div>
                ${unlockHero ? `<div class="quest-hero-unlock-pill">🎭 ${t(`已解锁隐藏英雄：${unlockHero.name}`, `Unlocked Secret Hero: ${unlockHero.name}`)}</div>` : ''}
              </div>
            </div>
          `;
        })
        .join('');
    } else {
      const src = this.activeQuestTab === 'milestones' ? MILESTONE_QUESTS : publicAchievements;
      listHtml = src
        .map((rawQ) => {
          const q = locQuest(rawQ);
          const done = metaSave.completedQuests.includes(q.id);
          const unlockHero = rawQ.unlocksHeroId ? locHero(getHeroById(rawQ.unlocksHeroId)) : null;
          return `
            <div class="quest-card ${done ? 'done' : ''} ${unlockHero ? 'hero-unlock-quest' : ''}">
              <div class="quest-icon">${q.icon}</div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div class="card-title" style="color:${done ? '#6bffab' : unlockHero ? '#ffe078' : 'var(--text)'}">${done ? '✅ ' : ''}${q.name}</div>
                  <span class="soul-reward-tag ${done ? 'claimed' : ''}">${done ? t('已领取', 'Claimed') : `💎 +${q.rewardShards}`}</span>
                </div>
                <div class="card-desc" style="margin-top:3px;">${q.desc}</div>
                ${unlockHero ? `<div class="quest-hero-unlock-pill">${done ? '🔓' : '🎁'} ${t(`解锁英雄：${unlockHero.name}`, `Unlocks Hero: ${unlockHero.name}`)}</div>` : ''}
              </div>
            </div>
          `;
        })
        .join('');
    }

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(1020px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title" style="color:#ffd54a;">📜 ${t('深渊任务、试炼与隐藏探索', 'Abyss Quests, Trials & Secrets')}</div>
              <div class="card-sub">${t(
                '高难公开试炼与神秘隐藏任务均可解锁专属英雄与巨额魂晶！隐藏任务仅提供线索，静待探索发掘。',
                'Conquer public trials & uncover hidden secret quests to unlock exclusive heroes & Soul Shards!'
              )}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="soul-pill">💎 ${metaSave.soulShards}</div>
              <button class="btn btn-primary" id="btn-close-quests" style="padding:8px 18px;font-size:14px;">${t('返回大厅', 'Back')}</button>
            </div>
          </div>

          <div class="quest-tabs">
            <button class="btn btn-sm ${this.activeQuestTab === 'bounties' ? 'btn-gold' : ''}" data-qtab="bounties">🎯 ${t('轮换悬赏', 'Bounties')} (${metaSave.activeBounties.length})</button>
            <button class="btn btn-sm ${this.activeQuestTab === 'milestones' ? 'btn-gold' : ''}" data-qtab="milestones">🏆 ${t('波次里程碑', 'Milestones')} (${msDone}/${MILESTONE_QUESTS.length})</button>
            <button class="btn btn-sm ${this.activeQuestTab === 'achievements' ? 'btn-gold' : ''}" data-qtab="achievements">⭐ ${t('公开成就与试炼', 'Public Trials')} (${achDone}/${publicAchievements.length})</button>
            <button class="btn btn-sm ${this.activeQuestTab === 'secrets' ? 'btn-soul' : ''}" data-qtab="secrets">🔮 ${t('隐藏探索', 'Secrets')} (${secDone}/${secretAchievements.length})</button>
          </div>

          <div class="quests-list">${listHtml}</div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLElement>('[data-qtab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.activeQuestTab = el.dataset.qtab as 'bounties' | 'milestones' | 'achievements' | 'secrets';
        this.renderQuestsModal(metaSave);
      });
    });
    this.root.querySelector('#btn-close-quests')?.addEventListener('click', () => {
      this.renderBackFromSubModal(metaSave);
    });
  }

  private formatBossSkillTag(sk: BossSkillId): { label: string; color: string } {
    switch (sk) {
      case 'mirror_clones':
        return { label: t('👥 幻象分身', '👥 Mirror Clones'), color: '#54f0ff' };
      case 'healing_totem':
        return { label: t('🗿 噬魂图腾', '🗿 Soul Totem'), color: '#58ffb2' };
      case 'blink_ambush':
        return { label: t('⚡ 暗影瞬移斩', '⚡ Blink Strike'), color: '#ff527a' };
      case 'spiral_barrage':
        return { label: t('🌀 螺旋弹幕', '🌀 Spiral Barrage'), color: '#ffd559' };
      case 'gravity_vortex':
        return { label: t('🌌 引力黑洞', '🌌 Gravity Vortex'), color: '#d988ff' };
      case 'meteor_storm':
        return { label: t('☄️ 天灾陨星阵', '☄️ Meteor Storm'), color: '#ff8242' };
    }
  }

  private renderWeaponCodexModal(metaSave: MetaSaveData): void {
    const allEnemies = Object.values(ENEMIES);
    const bossesAndMinis = allEnemies.filter((e) => e.role === 'boss' || e.role === 'miniboss');
    const regularAndElites = allEnemies.filter((e) => e.role !== 'boss' && e.role !== 'miniboss');

    const unlockedWeaponsCount = WEAPONS.filter((w) => isWeaponUnlocked(metaSave, w)).length;
    const unlockedRelicsCount = RELICS.filter((r) => isRelicUnlocked(metaSave, r)).length;

    let bodyHtml = '';
    if (this.activeCodexTab === 'weapons') {
      const cards = WEAPONS.map((rawW) => {
        const w = locWeapon(rawW);
        const unlocked = isWeaponUnlocked(metaSave, rawW);
        const prog = getContentUnlockProgress(metaSave, rawW.unlockRule);
        const unlockTxt = rawW.unlockRule ? (isEn() ? rawW.unlockRule.labelEn : rawW.unlockRule.label) : '';
        return `
        <div class="codex-card ${unlocked ? '' : 'codex-locked'} ${rawW.unlockRule ? 'codex-exotic' : ''}" style="border-color:${unlocked ? (rawW.unlockRule ? 'rgba(255,215,87,0.52)' : 'rgba(255,255,255,0.16)') : 'rgba(184,117,255,0.35)'}">
          <div style="display:flex;align-items:center;gap:10px;">
            <div class="offer-icon" style="border:1px solid ${w.color}">
              <img class="art-img" src="${getSpriteDataUrl(w.spriteKey)}" alt="${w.name}" />
            </div>
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <div class="card-title" style="color:${w.color};font-size:13.5px;">${unlocked ? '' : '🔒 '}${w.name}</div>
                ${rawW.unlockRule ? `<span class="codex-exotic-tag ${unlocked ? 'ok' : ''}">${unlocked ? t('秘宝已解锁', 'Unlocked') : `${prog.current}/${prog.target}`}</span>` : ''}
              </div>
              <div class="card-sub">${w.tags.join(' · ')}</div>
            </div>
          </div>
          <div class="card-desc">${w.description}</div>
          <div class="offer-stats">${t(`基础伤 ${w.baseDamage} · 冷却 ${w.attackCooldown}s · 射程 ${w.range}`, `DMG ${w.baseDamage} · CD ${w.attackCooldown}s · Range ${w.range}`)}</div>
          ${rawW.unlockRule && !unlocked ? `<div class="codex-unlock-req">🔓 ${unlockTxt}</div>` : ''}
        </div>
      `;
      }).join('');
      bodyHtml = `<div class="codex-grid">${cards}</div>`;
    } else if (this.activeCodexTab === 'relics') {
      const blessingCards = MASTERY_BLESSINGS.map((b) => {
        const active = isBlessingUnlocked(metaSave, b.id);
        const prog = getContentUnlockProgress(metaSave, b.unlockRule);
        const bName = isEn() ? b.nameEn : b.name;
        const bDesc = isEn() ? b.descEn : b.desc;
        const bReq = isEn() ? b.unlockRule.labelEn : b.unlockRule.label;
        return `
          <div class="codex-blessing-card ${active ? 'active' : 'locked'}">
            <div class="codex-blessing-ico">${b.icon}</div>
            <div style="min-width:0;flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="color:${active ? '#ffe484' : '#b8b0cc'};font-size:13px;">${active ? '✅ ' : '🔒 '}${bName}</strong>
                <span class="codex-exotic-tag ${active ? 'ok' : ''}">${active ? t('全局生效中', 'Active') : `${prog.current}/${prog.target}`}</span>
              </div>
              <div class="card-desc" style="margin-top:3px;">${bDesc}</div>
              ${active ? '' : `<div class="codex-unlock-req" style="margin-top:4px;">🎯 ${bReq}</div>`}
            </div>
          </div>
        `;
      }).join('');

      const relicCards = RELICS.map((rawR) => {
        const r = locRelic(rawR);
        const tm = TIER_META[r.tier];
        const unlocked = isRelicUnlocked(metaSave, rawR);
        const prog = getContentUnlockProgress(metaSave, rawR.unlockRule);
        const unlockTxt = rawR.unlockRule ? (isEn() ? rawR.unlockRule.labelEn : rawR.unlockRule.label) : '';
        return `
          <div class="codex-card ${unlocked ? '' : 'codex-locked'} ${rawR.unlockRule ? 'codex-exotic' : ''}" style="border-color:${unlocked ? tm.color + '66' : 'rgba(184,117,255,0.35)'}">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="offer-icon" style="border:1px solid ${tm.color};background:${tm.bg}">
                <img class="art-img" src="${getSpriteDataUrl(r.spriteKey)}" alt="${r.name}" />
              </div>
              <div style="min-width:0;flex:1;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <div class="card-title" style="color:${tm.color};font-size:13px;">${unlocked ? '' : '🔒 '}${r.name}</div>
                  ${rawR.unlockRule ? `<span class="codex-exotic-tag ${unlocked ? 'ok' : ''}">${unlocked ? t('传世已解锁', 'Unlocked') : `${prog.current}/${prog.target}`}</span>` : ''}
                </div>
                <div class="card-sub">${getTierName(r.tier, tm.name)} · 🪙${r.price}</div>
              </div>
            </div>
            <div class="card-desc">${r.description}</div>
            <div class="offer-stats">${formatRelicMods(r.statMods)}</div>
            ${r.specialDesc ? `<div class="hazard-box" style="margin-top:4px;font-size:10.8px;">✨ ${r.specialDesc}</div>` : ''}
            ${rawR.unlockRule && !unlocked ? `<div class="codex-unlock-req">🔓 ${unlockTxt}</div>` : ''}
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div class="codex-scroll-wrap">
          <div class="codex-section-title">🌟 ${t('深渊征服共鸣（解锁后永久自动生效，无需手动装配）', 'Mastery Blessings (Always Active Automatically Once Unlocked)')}</div>
          <div class="codex-blessings-grid">${blessingCards}</div>
          <div class="codex-section-title" style="margin-top:14px;">🔮 ${t('全遗物与传世秘宝图鉴', 'Relics & Unlockable Mythic Artifacts')} (${unlockedRelicsCount}/${RELICS.length})</div>
          <div class="codex-grid codex-grid-inner">${relicCards}</div>
        </div>
      `;
    } else if (this.activeCodexTab === 'bosses') {
      const sorted = [...bossesAndMinis].sort((a, b) => (a.role === b.role ? a.hp - b.hp : a.role === 'boss' ? -1 : 1));
      const cards = sorted
        .map((rawE) => {
          const e = locEnemy(rawE);
          const hex = `#${rawE.color.toString(16).padStart(6, '0')}`;
          const mapName = rawE.biomeId ? locMap(getMapById(rawE.biomeId)).name : t('深渊裂隙', 'Abyss Rift');
          const roleBadge =
            rawE.role === 'boss'
              ? `<span class="v7-boss-role-tag major">👑 ${t('10波大首领', 'W10/20 Major Boss')}</span>`
              : `<span class="v7-boss-role-tag mini">⚔️ ${t('5波小首领', 'W5/15 Mini-Boss')}</span>`;
          const skillPills = (rawE.bossSkills ?? [])
            .map((sk) => {
              const meta = this.formatBossSkillTag(sk);
              return `<span class="v7-boss-skill-pill" style="--sk-col:${meta.color}">${meta.label}</span>`;
            })
            .join('');
          return `
            <div class="codex-card v7-bestiary-card ${rawE.role}" style="--boss-col:${hex}">
              <div style="display:flex;align-items:center;gap:12px;">
                <div class="v7-bestiary-avatar">
                  <img class="art-img" src="${getSpriteDataUrl(rawE.spriteKey)}" alt="${e.name}" />
                </div>
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                    <div class="card-title" style="color:${hex};font-size:14px;">${e.name}</div>
                    ${roleBadge}
                  </div>
                  <div class="card-sub" style="margin-top:2px;">📍 ${mapName} · HP ${rawE.hp} · DMG ${rawE.damage}</div>
                </div>
              </div>
              <div class="card-desc">${e.title ?? ''}</div>
              <div class="v7-boss-skills-row">${skillPills}</div>
            </div>
          `;
        })
        .join('');
      bodyHtml = `<div class="codex-grid bestiary-boss-grid">${cards}</div>`;
    } else {
      const roleLabel = (r: string) => {
        switch (r) {
          case 'elite':
            return t('⚠️ 秘境精英', '⚠️ Biome Elite');
          case 'healer':
            return t('💚 群体治疗师', '💚 Field Healer');
          case 'splitter':
            return t('🪲 亡语裂殖', '🪲 Death Splitter');
          case 'blinker':
            return t('⚡ 暗影闪烁', '⚡ Shadow Blinker');
          case 'bomber':
            return t('💥 自爆冲锋', '💥 Suicide Bomber');
          case 'shooter':
            return t('🏹 远程弹幕', '🏹 Ranged Shooter');
          case 'tank':
            return t('🛡️ 重甲巨卫', '🛡️ Heavy Juggernaut');
          case 'charger':
            return t('🗡️ 突进刺客', '🗡️ Dash Charger');
          case 'totem_ward':
            return t('🗿 首领召唤物', '🗿 Boss Totem Ward');
          case 'goblin_loot':
            return t('💰 赏金事件怪', '💰 Treasure Goblin');
          default:
            return t('👹 深渊爪牙', '👹 Abyss Minion');
        }
      };
      const cards = regularAndElites
        .map((rawE) => {
          const e = locEnemy(rawE);
          const hex = `#${rawE.color.toString(16).padStart(6, '0')}`;
          const mapName = rawE.biomeId ? locMap(getMapById(rawE.biomeId)).name : t('全局随机', 'Global Event');
          return `
            <div class="codex-card" style="border-color:rgba(255,255,255,0.14)">
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="offer-icon" style="border:1px solid ${hex}">
                  <img class="art-img" src="${getSpriteDataUrl(rawE.spriteKey)}" alt="${e.name}" />
                </div>
                <div>
                  <div class="card-title" style="color:${hex};font-size:13px;">${e.name}</div>
                  <div class="card-sub">${roleLabel(rawE.role)} · ${mapName}</div>
                </div>
              </div>
              ${e.title ? `<div class="card-desc">${e.title}</div>` : ''}
              <div class="offer-stats">HP ${rawE.hp} · ${t('伤害', 'DMG')} ${rawE.damage} · ${t('移速', 'SPD')} ${rawE.speed}</div>
            </div>
          `;
        })
        .join('');
      bodyHtml = `<div class="codex-grid">${cards}</div>`;
    }

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(1180px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title">📖 ${t('深渊万象图鉴 · 神兵、首领与魔物生态', 'Abyss Compendium · Armory, Bosses & Bestiary')}</div>
              <div class="card-sub">${t('每 5 波降临专属小首领（必掉黄金秘宝箱），每 10 波迎战拥有独特机制的终极首领！', 'Every 5th wave summons a Mini-Boss (Golden Chest drop); every 10th wave summons a Major Boss with unique skills!')}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="btn btn-sm" id="btn-codex-lang">🌐 ${isEn() ? '中文' : 'English'}</button>
              <button class="btn btn-primary" id="btn-close-codex" style="padding:8px 20px;font-size:14px;">${t('返回大厅', 'Back')}</button>
            </div>
          </div>

          <div class="quest-tabs" style="margin-bottom:12px;">
            <button class="btn btn-sm ${this.activeCodexTab === 'weapons' ? 'btn-gold' : ''}" data-ctab="weapons">🗡️ ${t('神兵与远征秘宝', 'Weapons')} (${unlockedWeaponsCount}/${WEAPONS.length})</button>
            <button class="btn btn-sm ${this.activeCodexTab === 'relics' ? 'btn-gold' : ''}" data-ctab="relics">✨ ${t('遗物与征服共鸣', 'Relics & Blessings')} (${unlockedRelicsCount}/${RELICS.length})</button>
            <button class="btn btn-sm ${this.activeCodexTab === 'bosses' ? 'btn-gold' : ''}" data-ctab="bosses">👑 ${t('大小首领与专属技能', 'Bosses & Mini-Bosses')} (${bossesAndMinis.length})</button>
            <button class="btn btn-sm ${this.activeCodexTab === 'monsters' ? 'btn-gold' : ''}" data-ctab="monsters">👹 ${t('秘境魔物生态', 'Monsters & Elites')} (${regularAndElites.length})</button>
          </div>

          ${bodyHtml}
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLElement>('[data-ctab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.activeCodexTab = el.dataset.ctab as 'weapons' | 'relics' | 'bosses' | 'monsters';
        this.renderWeaponCodexModal(metaSave);
      });
    });
    this.root.querySelector('#btn-codex-lang')?.addEventListener('click', () => this.actions.onToggleLang());
    this.root.querySelector('#btn-close-codex')?.addEventListener('click', () => {
      this.renderBackFromSubModal(metaSave);
    });
  }

  private renderTalentsModal(metaSave: MetaSaveData): void {
    const anyAllocated = Object.values(metaSave.talents).some((r) => r > 0);
    const adsOn = isAdsEnabled();
    const shardAdsLeft = adsOn ? adManager.getDailyTalentShardAdsLeft() : 0;
    const freeUpAdsLeft = adsOn ? adManager.getDailyTalentFreeUpgradeAdsLeft() : 0;
    const shardBonus = MONETIZATION_RULES.DAILY_TALENT_AD_SHARDS_AMOUNT;

    const cards = META_TALENTS.map((rawT) => {
      const tal = locTalent(rawT);
      const rank = getTalentRank(metaSave, tal.id);
      const isMax = rank >= tal.maxRank;
      const cost = getTalentUpgradeCost(tal, rank);
      const canBuy = !isMax && metaSave.soulShards >= cost;
      const canAdUpgrade = !isMax && !canBuy && freeUpAdsLeft > 0;
      const pips = Array.from({ length: tal.maxRank })
        .map((_, idx) => `<div class="talent-pip ${idx < rank ? 'on' : ''}"></div>`)
        .join('');
      return `
        <div class="talent-card ${isMax ? 'maxed' : ''}">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
              <span style="font-size:22px;">${tal.icon}</span>
              <span class="card-sub" style="color:${isMax ? 'var(--gold)' : '#d6b0ff'};font-weight:800;">Lv.${rank} / ${tal.maxRank}</span>
            </div>
            <div class="card-title" style="font-size:13.5px;">${tal.name}</div>
            <div class="card-desc" style="margin:3px 0 7px;font-size:10.8px;">${tal.desc}</div>
            <div class="talent-pips">${pips}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            <button class="btn btn-sm ${isMax ? '' : 'btn-soul'}" data-upgrade-talent="${tal.id}" ${canBuy ? '' : 'disabled'}>
              ${isMax ? `✨ ${t('已满级', 'MAX')}` : `💎 ${cost} ${t('强化', 'Upgrade')}`}
            </button>
            ${
              canAdUpgrade
                ? `<button class="btn btn-sm btn-ad" data-ad-upgrade-talent="${tal.id}" title="${t(`魂晶不足？看广告直接免费升 1 级（今日剩余 ${freeUpAdsLeft}/${MONETIZATION_RULES.DAILY_TALENT_FREE_UPGRADE_LIMIT} 次）`, `Short on Shards? Watch an Ad to upgrade +1 free (${freeUpAdsLeft}/${MONETIZATION_RULES.DAILY_TALENT_FREE_UPGRADE_LIMIT} left today)`)}">
                    🎬 ${t('看广告免费升', 'Ad Free +1')} (${freeUpAdsLeft})
                  </button>`
                : ''
            }
          </div>
        </div>
      `;
    }).join('');

    const toastText = this.talentsToastMsg;
    this.talentsToastMsg = '';

    this.root.innerHTML = `
      <div class="screen-overlay">
        <div class="modal-box" style="width:min(1080px, 100%);">
          <div class="modal-header">
            <div>
              <div class="modal-title" style="color:#e0b5ff;">✨ ${t('魂晶天赋殿堂（10 大永久成长）', 'Soul Shard Talents (10 Permanent Paths)')}</div>
              <div class="card-sub">${t(
                `魂晶不足可看广告领补给或免费升阶 · 随时免费洗点 100% 返还 · 累计征战 ${metaSave.totalRuns} 局`,
                `Short on Shards? Watch Ads for Shards or Free Rank-Up · Free 100% Respec · Runs: ${metaSave.totalRuns}`
              )}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${
                adsOn
                  ? `<button class="btn btn-sm btn-ad" id="btn-ad-talent-shards" ${shardAdsLeft <= 0 ? 'disabled' : ''}>
                🎬 ${t(`看广告领 +${shardBonus}💎`, `Ad +${shardBonus}💎`)} (${shardAdsLeft}/${MONETIZATION_RULES.DAILY_TALENT_AD_SHARDS_LIMIT})
              </button>`
                  : ''
              }
              <button class="btn btn-sm btn-danger" id="btn-reset-talents" ${anyAllocated ? '' : 'disabled'}>♻️ ${t('免费洗点', 'Free Reset')}</button>
              <div class="soul-pill">💎 ${metaSave.soulShards} ${t('魂晶', 'Shards')}</div>
              <button class="btn btn-primary" id="btn-close-talents" style="padding:8px 18px;font-size:14px;">${t('返回大厅', 'Back')}</button>
            </div>
          </div>
          ${toastText ? `<div class="shop-toast" style="color:#6bffab;font-weight:800;text-align:center;margin-bottom:8px;">${toastText}</div>` : ''}
          <div class="talents-grid five-col">${cards}</div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-ad-talent-shards')?.addEventListener('click', () => this.actions.onAdGrantTalentShards());
    this.root.querySelector('#btn-reset-talents')?.addEventListener('click', () => this.actions.onResetTalents());
    this.root.querySelectorAll<HTMLElement>('[data-upgrade-talent]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onUpgradeTalent(el.dataset.upgradeTalent!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-ad-upgrade-talent]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onAdUpgradeTalent(el.dataset.adUpgradeTalent!));
    });
    this.root.querySelector('#btn-close-talents')?.addEventListener('click', () => {
      this.renderBackFromSubModal(metaSave);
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

    const maxWpnSlots = getMaxWeapons(state);
    const weaponSlots =
      maxWpnSlots === 0
        ? `<div class="v7-noweapon-hud-badge">🚫 ${t('无武器流', 'No Weapons')}</div>`
        : Array.from({ length: maxWpnSlots })
            .map((_, idx) => {
              const w = state.weapons[idx];
              if (!w) {
                return `<div class="weapon-hud-slot" style="opacity:0.32"></div>`;
              }
              const def = locWeapon(getWeaponById(w.defId));
              const tm = TIER_META[w.tier];
              const enc = w.enchant ? locEnchantInstance(w.enchant) : null;
              const encTm = w.enchant ? TIER_META[w.enchant.tier] : null;
              return `
                <div class="weapon-hud-slot" style="border-color:${tm.color};background:${tm.bg};box-shadow:0 0 10px ${tm.glow}" title="${def.name} (${getTierName(w.tier, tm.name)})${enc && encTm ? ` · [${getTierName(w.enchant!.tier, encTm.name)} ${enc.name}] ${enc.desc}` : ''}">
                  <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" alt="${def.name}" />
                  ${enc && encTm ? `<span class="enc-dot" style="background:${encTm.color}"></span>` : ''}
                  <span class="tier-dot" style="color:${tm.color}">T${w.tier}</span>
                </div>
              `;
            })
            .join('');

    this.root.innerHTML = `
      <div class="combat-vignette"></div>
      <div class="low-hp-vignette" id="hud-low-hp"></div>
      <div class="wave-iris-transition" id="hud-wave-iris"></div>
      <div class="touch-joy-zone" id="touch-joy-zone">
        <div class="touch-joy-base" id="touch-joy-base">
          <div class="touch-joy-knob" id="touch-joy-knob"></div>
        </div>
      </div>
      <div class="hud-layer v7-hud">
        <div class="hud-top">
          <div class="hud-bars v7-hud-vitals">
            <div class="v7-vitals-head">
              <div class="v7-hud-avatar" style="border-color:${hero.accentColor}">
                <img class="art-img" src="${getSpriteDataUrl(hero.spriteKey)}" alt="${hero.name}" />
              </div>
              <div class="v7-vitals-bars">
                <div class="bar-row">
                  <div class="bar-fill hp-trail" id="hud-hp-trail" style="width:100%"></div>
                  <div class="bar-fill hp" id="hud-hp-fill" style="width:100%"></div>
                  <div class="bar-fill shield" id="hud-shield-fill" style="width:0%"></div>
                  <div class="bar-text"><span>HP</span><span id="hud-hp-text">-- / --</span></div>
                </div>
                <div class="bar-row mp-slim">
                  <div class="bar-fill mp" id="hud-mp-fill" style="width:100%"></div>
                  <div class="bar-text"><span>MP</span><span id="hud-mp-text">-- / --</span></div>
                </div>
              </div>
            </div>
            <div class="bar-row xp-hairline">
              <div class="bar-fill xp" id="hud-xp-fill" style="width:0%"></div>
              <div class="bar-text"><span id="hud-lvl-text">Lv.1</span><span id="hud-xp-text">0 / 24</span></div>
            </div>
            <div class="hud-meta-row">
              <span class="gold-text">🪙 <span id="hud-gold">0</span></span>
              <span>💀 <span id="hud-kills">0</span></span>
              <span id="hud-pending-lvl"></span>
            </div>
            <div class="hud-fps-pill ${getSettings().showFps ? 'visible' : ''}" id="hud-fps-pill">60 FPS</div>
          </div>

          <div class="hud-center">
            <div class="wave-box v7-wave-pill" id="hud-wave-box">
              <div class="wave-label" id="hud-wave-label">第 1 / 10 波</div>
              <div class="wave-timer" id="hud-wave-timer">25s</div>
              <div id="hud-ground-loot"></div>
              <div id="hud-wave-event"></div>
            </div>
            <div id="hud-boss-container" style="width:100%;display:flex;justify-content:center;"></div>
            <div id="hud-banner-container"></div>
          </div>

          <div class="hud-right-col">
            <div class="hud-actions v7-hud-actions">
              <button class="v7-icon-btn" id="hud-aim-btn" title="${t('切换自动/手动瞄准 (Tab)', 'Toggle Auto/Manual Aim (Tab)')}">🎯</button>
              <button class="v7-icon-btn" id="hud-mute-btn" title="${t('静音切换', 'Mute')}">${state.muted ? '🔇' : '🔊'}</button>
              <button class="v7-icon-btn" id="hud-pause-btn" title="${t('暂停 / 设置 (Esc)', 'Pause / Settings (Esc)')}">⏸</button>
            </div>
            <div class="minimap-card v7-minimap" title="${t('战场雷达：绿=自己 · 黄=金币/宝箱 · 青=奇遇 · 红=敌群', 'Radar: Green=You · Gold=Loot · Cyan=Event · Red=Foes')}">
              <canvas id="hud-minimap" width="136" height="96"></canvas>
            </div>
            <div id="hud-combo-container"></div>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="hud-bottom-stack">
            ${activeSynHtml ? `<div class="hud-synergy-row">${activeSynHtml}</div>` : ''}
            <div class="skill-dock v7-skill-dock">
              <button class="skill-btn-box dodge ready" id="hud-dodge-box" title="${t('按 Shift 无敌闪避翻滚 (0 MP)', 'Press Shift to Dodge Roll (0 MP)')}">
                <div class="skill-cd-overlay" id="hud-dodge-cd" style="width:100%"></div>
                <span class="v7-key-badge">Shift</span>
                <span class="skill-main-lbl">💨 ${t('闪避', 'Dodge')}</span>
                <span class="skill-sub-lbl" id="hud-dodge-sub">${t('就绪', 'Ready')}</span>
              </button>
              <button class="skill-btn-box ready" id="hud-skill-box" title="${t('按 Space / E 释放', 'Press Space / E to cast')}">
                <div class="skill-cd-overlay" id="hud-skill-cd" style="width:100%"></div>
                <span class="v7-key-badge">Space</span>
                <span class="skill-main-lbl" id="hud-skill-text">⚡ ${hero.skillName}</span>
                <span class="skill-sub-lbl" id="hud-skill-sub">${hero.skillManaCost} MP</span>
              </button>
              <button class="skill-btn-box ult ready" id="hud-ult-box" title="${t('按 Q 或 鼠标右键 释放', 'Press Q or Right-Click to cast')}">
                <div class="skill-cd-overlay" id="hud-ult-cd" style="width:100%"></div>
                <span class="v7-key-badge ult">Q</span>
                <span class="skill-main-lbl" id="hud-ult-text">🌟 ${hero.ultName}</span>
                <span class="skill-sub-lbl" id="hud-ult-sub">${hero.ultManaCost} MP</span>
              </button>
              <div class="weapon-hud-strip">${weaponSlots}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Cache every HUD DOM node once so 12.5Hz HUD ticks perform zero querySelector scans!
    const minimapCanvas = this.root.querySelector<HTMLCanvasElement>('#hud-minimap');
    this.hudDom = {
      hpFill: this.root.querySelector('#hud-hp-fill'),
      hpTrail: this.root.querySelector('#hud-hp-trail'),
      shieldFill: this.root.querySelector('#hud-shield-fill'),
      hpText: this.root.querySelector('#hud-hp-text'),
      mpFill: this.root.querySelector('#hud-mp-fill'),
      mpText: this.root.querySelector('#hud-mp-text'),
      xpFill: this.root.querySelector('#hud-xp-fill'),
      lvlText: this.root.querySelector('#hud-lvl-text'),
      xpText: this.root.querySelector('#hud-xp-text'),
      gold: this.root.querySelector('#hud-gold'),
      kills: this.root.querySelector('#hud-kills'),
      lowHp: this.root.querySelector('#hud-low-hp'),
      pendingLvl: this.root.querySelector('#hud-pending-lvl'),
      waveLabel: this.root.querySelector('#hud-wave-label'),
      waveBox: this.root.querySelector('#hud-wave-box'),
      waveTimer: this.root.querySelector('#hud-wave-timer'),
      groundLoot: this.root.querySelector('#hud-ground-loot'),
      waveEvent: this.root.querySelector('#hud-wave-event'),
      aimBtn: this.root.querySelector('#hud-aim-btn'),
      muteBtn: this.root.querySelector('#hud-mute-btn'),
      dodgeBox: this.root.querySelector('#hud-dodge-box'),
      dodgeCd: this.root.querySelector('#hud-dodge-cd'),
      dodgeSub: this.root.querySelector('#hud-dodge-sub'),
      skillBox: this.root.querySelector('#hud-skill-box'),
      skillCd: this.root.querySelector('#hud-skill-cd'),
      skillSub: this.root.querySelector('#hud-skill-sub'),
      ultBox: this.root.querySelector('#hud-ult-box'),
      ultCd: this.root.querySelector('#hud-ult-cd'),
      ultSub: this.root.querySelector('#hud-ult-sub'),
      comboContainer: this.root.querySelector('#hud-combo-container'),
      bossContainer: this.root.querySelector('#hud-boss-container'),
      bannerContainer: this.root.querySelector('#hud-banner-container'),
      fpsPill: this.root.querySelector('#hud-fps-pill'),
      irisEl: this.root.querySelector('#hud-wave-iris'),
      minimapCanvas,
      minimapCtx: minimapCanvas ? minimapCanvas.getContext('2d') : null
    };
    this.lastPendingHtml = '';
    this.lastGroundLootHtml = '';
    this.lastWaveEventHtml = '';
    this.lastComboTier = '';
    this.lastBossKey = '';
    this.lastBannerText = '';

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
    const bindActionBtn = (sel: string, fn: () => void) => {
      const btn = this.root.querySelector<HTMLButtonElement>(sel);
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.blur();
        fn();
      });
    };
    bindActionBtn('#hud-dodge-box', () => this.actions.onTriggerDodge());
    bindActionBtn('#hud-skill-box', () => this.actions.onTriggerSkill());
    bindActionBtn('#hud-ult-box', () => this.actions.onTriggerUlt());

    this.bindVirtualJoystick();
  }

  public triggerWaveTransition(isBoss = false): void {
    const iris = this.hudDom?.irisEl ?? this.root.querySelector<HTMLElement>('#hud-wave-iris');
    if (!iris) return;
    iris.classList.remove('play', 'boss-iris');
    if (isBoss) iris.classList.add('boss-iris');
    // Force single frame reflow only on wave transition start (never during combat)
    void iris.offsetWidth;
    iris.classList.add('play');
  }

  private cleanupJoystickListeners(): void {
    if (this.joyCleanupFn) {
      this.joyCleanupFn();
      this.joyCleanupFn = null;
    }
  }

  private syncJoystickModeUI(): void {
    const zone = this.root.querySelector<HTMLElement>('#touch-joy-zone');
    const base = this.root.querySelector<HTMLElement>('#touch-joy-base');
    if (!zone || !base) return;
    const s = getSettings();

    zone.classList.toggle('joy-disabled', s.joystickMode === 'off');
    zone.classList.toggle('joy-mode-floating', s.joystickMode === 'floating');
    zone.classList.toggle('joy-mode-fixed', s.joystickMode === 'fixed');
    zone.classList.toggle('joy-kb-hidden', s.autoHideJoyOnKeyboard && this.keyboardHiddenJoystick);

    if (s.joystickMode === 'fixed') {
      base.style.left = '';
      base.style.top = '';
    }
  }

  private bindVirtualJoystick(): void {
    this.cleanupJoystickListeners();
    const zone = this.root.querySelector<HTMLElement>('#touch-joy-zone');
    const base = this.root.querySelector<HTMLElement>('#touch-joy-base');
    const knob = this.root.querySelector<HTMLElement>('#touch-joy-knob');
    if (!zone || !base || !knob) return;

    this.syncJoystickModeUI();

    let activePointerId: number | null = null;
    let originX = 0;
    let originY = 0;
    const maxRadius = 46;

    const resetJoy = () => {
      activePointerId = null;
      base.classList.remove('active');
      if (getSettings().joystickMode === 'floating') {
        base.style.left = '';
        base.style.top = '';
      }
      knob.style.transform = 'translate(-50%, -50%)';
      this.actions.onVirtualMove(0, 0);
    };

    const onKeyboardMove = () => {
      if (!getSettings().autoHideJoyOnKeyboard) return;
      if (!this.keyboardHiddenJoystick) {
        this.keyboardHiddenJoystick = true;
        resetJoy();
        this.syncJoystickModeUI();
      }
    };

    const onGlobalTouch = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch' && this.keyboardHiddenJoystick) {
        this.keyboardHiddenJoystick = false;
        this.syncJoystickModeUI();
      }
    };

    window.addEventListener('abyss-keyboard-move', onKeyboardMove);
    window.addEventListener('pointerdown', onGlobalTouch, { passive: true });
    this.joyCleanupFn = () => {
      window.removeEventListener('abyss-keyboard-move', onKeyboardMove);
      window.removeEventListener('pointerdown', onGlobalTouch);
    };

    zone.addEventListener('pointerdown', (e) => {
      const s = getSettings();
      if (s.joystickMode === 'off') return;
      // Only activate floating joystick on touch/pen (or narrow mobile screens), or fixed mode if explicitly chosen
      if (e.pointerType === 'mouse' && window.innerWidth > 900 && s.joystickMode !== 'fixed') return;
      if (activePointerId !== null) return;
      e.preventDefault();

      if (this.keyboardHiddenJoystick) {
        this.keyboardHiddenJoystick = false;
        this.syncJoystickModeUI();
      }

      activePointerId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const rect = zone.getBoundingClientRect();

      if (s.joystickMode === 'fixed') {
        const bRect = base.getBoundingClientRect();
        originX = bRect.left + bRect.width * 0.5 - rect.left;
        originY = bRect.top + bRect.height * 0.5 - rect.top;
        base.classList.add('active');
        // Immediately steer toward touch point relative to fixed center!
        const dx = e.clientX - rect.left - originX;
        const dy = e.clientY - rect.top - originY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(maxRadius, dist);
        const ang = Math.atan2(dy, dx);
        const kx = Math.cos(ang) * clamped;
        const ky = Math.sin(ang) * clamped;
        knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
        if (dist > 6) this.actions.onVirtualMove(kx / maxRadius, ky / maxRadius);
      } else {
        // Floating mode: center joystick right where finger touched!
        originX = e.clientX - rect.left;
        originY = e.clientY - rect.top;
        base.style.left = `${originX}px`;
        base.style.top = `${originY}px`;
        base.classList.add('active');
        knob.style.transform = 'translate(-50%, -50%)';
        this.actions.onVirtualMove(0, 0);
      }
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId) return;
      e.preventDefault();
      const rect = zone.getBoundingClientRect();
      const dx = e.clientX - rect.left - originX;
      const dy = e.clientY - rect.top - originY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxRadius, dist);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      if (dist > 6) {
        this.actions.onVirtualMove(kx / maxRadius, ky / maxRadius);
      } else {
        this.actions.onVirtualMove(0, 0);
      }
    });

    zone.addEventListener('pointerup', (e) => {
      if (e.pointerId === activePointerId) resetJoy();
    });
    zone.addEventListener('pointercancel', (e) => {
      if (e.pointerId === activePointerId) resetJoy();
    });
  }

  public updateCombatHud(snap: HudSnapshot, muted: boolean): void {
    if (!this.hudMounted || !this.hudDom) return;
    const dom = this.hudDom;

    const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
    const shieldPct = Math.max(0, Math.min(100, (snap.shield / Math.max(1, snap.maxHp)) * 100));
    const mpPct = Math.max(0, Math.min(100, (snap.mp / Math.max(1, snap.maxMp)) * 100));
    const xpPct = Math.max(0, Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100));

    const setW = (el: HTMLElement | null, pct: number) => {
      if (el) el.style.width = `${pct.toFixed(1)}%`;
    };
    const setT = (el: HTMLElement | null, txt: string) => {
      if (el && el.textContent !== txt) el.textContent = txt;
    };

    const isNarrow = window.innerWidth <= 600;
    setW(dom.hpFill, hpPct);
    setW(dom.hpTrail, hpPct);
    setW(dom.shieldFill, shieldPct);
    setT(
      dom.hpText,
      snap.shield > 0
        ? isNarrow
          ? `${snap.hp}/${snap.maxHp}+${snap.shield}`
          : `${snap.hp} / ${snap.maxHp} (+🛡️${snap.shield})`
        : isNarrow
        ? `${snap.hp}/${snap.maxHp}`
        : `${snap.hp} / ${snap.maxHp}`
    );
    setW(dom.mpFill, mpPct);
    setT(dom.mpText, isNarrow ? `${snap.mp}/${snap.maxMp}` : `${snap.mp} / ${snap.maxMp} (+${snap.mpRegen}/s)`);
    setW(dom.xpFill, xpPct);
    setT(dom.lvlText, `Lv.${snap.level}`);
    setT(dom.xpText, `${snap.xp} / ${snap.xpToNext}`);
    setT(dom.gold, `${snap.gold}`);
    setT(dom.kills, `${snap.kills}`);

    if (dom.lowHp) dom.lowHp.classList.toggle('active', snap.lowHpWarning);

    if (dom.fpsPill) {
      const showFps = getSettings().showFps;
      dom.fpsPill.classList.toggle('visible', showFps);
      if (showFps && snap.fps !== undefined) {
        const qTag = snap.activeQuality ? ` · ${snap.activeQuality.toUpperCase()}` : '';
        setT(dom.fpsPill, `${snap.fps} FPS${qTag}`);
        dom.fpsPill.classList.toggle('warn', snap.fps < 55 && snap.fps >= 42);
        dom.fpsPill.classList.toggle('low', snap.fps < 42);
      }
    }

    if (dom.pendingLvl) {
      const nextPending =
        snap.pendingLevelUps > 0
          ? `<span class="pending-lvl-badge">${isNarrow ? `⬆+${snap.pendingLevelUps}` : t(`待选强化 +${snap.pendingLevelUps}`, `Upgrades +${snap.pendingLevelUps}`)}</span>`
          : '';
      if (nextPending !== this.lastPendingHtml) {
        this.lastPendingHtml = nextPending;
        dom.pendingLvl.innerHTML = nextPending;
      }
    }

    const waveTitle = snap.isEndless
      ? `♾️ ${t(`无尽第 ${snap.wave} 波`, `Endless W${snap.wave}`)}`
      : snap.isBossWave
      ? `👑 ${t(`第 ${snap.wave} 波 BOSS 战`, `Wave ${snap.wave} BOSS`)}`
      : t(`第 ${snap.wave} / ${snap.totalWaves} 波`, `Wave ${snap.wave} / ${snap.totalWaves}`);

    setT(dom.waveLabel, `${waveTitle} · ${snap.difficultyName}`);

    if (dom.waveBox) dom.waveBox.classList.toggle('final-five', snap.isFinalFiveSec);
    if (dom.waveTimer) {
      const timerTxt = snap.isBossWave ? t('BOSS战', 'BOSS') : `${snap.waveTimeLeft}s`;
      setT(dom.waveTimer, timerTxt);
      const timerCol = snap.isBossWave ? '#ff6978' : snap.isFinalFiveSec ? '#ffd44d' : '#f0f4fc';
      if (dom.waveTimer.style.color !== timerCol) dom.waveTimer.style.color = timerCol;
    }

    if (dom.groundLoot) {
      let nextLoot = '';
      if (snap.uncollectedGold > 0 || snap.uncollectedChests > 0) {
        const chestStr = snap.uncollectedChests > 0 ? ` · 🎁${snap.uncollectedChests}` : '';
        const urgentPrefix = snap.isFinalFiveSec ? `⚠️ ${t('速捡！', 'GRAB! ')}` : '';
        nextLoot = `<div class="ground-loot-pill ${snap.isFinalFiveSec ? 'urgent' : ''}">${urgentPrefix}${t('地面未捡', 'On Floor')}: 🪙${snap.uncollectedGold}${chestStr}</div>`;
      }
      if (nextLoot !== this.lastGroundLootHtml) {
        this.lastGroundLootHtml = nextLoot;
        dom.groundLoot.innerHTML = nextLoot;
      }
    }

    if (dom.waveEvent) {
      const nextHtml = snap.waveEventLabel ? `<div class="wave-event-pill">${snap.waveEventLabel}</div>` : '';
      if (nextHtml !== this.lastWaveEventHtml) {
        this.lastWaveEventHtml = nextHtml;
        dom.waveEvent.innerHTML = nextHtml;
      }
    }

    setT(dom.aimBtn, snap.aimMode === 'auto' ? '🎯' : '🖱️');
    setT(dom.muteBtn, muted ? '🔇' : '🔊');

    if (dom.dodgeBox && dom.dodgeCd && dom.dodgeSub) {
      if (snap.dodgeCooldownLeft <= 0) {
        dom.dodgeBox.classList.add('ready');
        setW(dom.dodgeCd, 100);
        setT(dom.dodgeSub, t('就绪', 'Ready'));
      } else {
        dom.dodgeBox.classList.remove('ready');
        const pct = Math.max(0, Math.min(100, (1 - snap.dodgeCooldownLeft / Math.max(0.1, snap.dodgeCooldownMax)) * 100));
        setW(dom.dodgeCd, pct);
        setT(dom.dodgeSub, `${snap.dodgeCooldownLeft.toFixed(1)}s`);
      }
    }

    if (dom.skillBox && dom.skillCd && dom.skillSub) {
      const hasMp = snap.mp >= snap.skillManaCost;
      if (snap.skillCooldownLeft <= 0) {
        dom.skillBox.classList.toggle('ready', hasMp);
        dom.skillBox.classList.toggle('no-mp', !hasMp);
        setW(dom.skillCd, hasMp ? 100 : 0);
        setT(dom.skillSub, hasMp ? `${snap.skillManaCost} MP` : t('缺蓝', 'Low MP'));
      } else {
        dom.skillBox.classList.remove('ready', 'no-mp');
        const pct = Math.max(0, Math.min(100, (1 - snap.skillCooldownLeft / Math.max(0.1, snap.skillCooldownMax)) * 100));
        setW(dom.skillCd, pct);
        setT(dom.skillSub, `${snap.skillCooldownLeft.toFixed(1)}s`);
      }
    }

    if (dom.ultBox && dom.ultCd && dom.ultSub) {
      const hasMp = snap.mp >= snap.ultManaCost;
      if (snap.ultActiveLeft > 0) {
        dom.ultBox.classList.add('ready');
        dom.ultBox.classList.remove('no-mp');
        setW(dom.ultCd, 100);
        setT(dom.ultSub, `${snap.ultActiveLeft.toFixed(1)}s`);
      } else if (snap.ultCooldownLeft <= 0) {
        dom.ultBox.classList.toggle('ready', hasMp);
        dom.ultBox.classList.toggle('no-mp', !hasMp);
        setW(dom.ultCd, hasMp ? 100 : 0);
        setT(dom.ultSub, hasMp ? `${snap.ultManaCost} MP` : t('缺蓝', 'Low MP'));
      } else {
        dom.ultBox.classList.remove('ready', 'no-mp');
        const pct = Math.max(0, Math.min(100, (1 - snap.ultCooldownLeft / Math.max(0.1, snap.ultCooldownMax)) * 100));
        setW(dom.ultCd, pct);
        setT(dom.ultSub, `${snap.ultCooldownLeft.toFixed(1)}s`);
      }
    }

    if (dom.comboContainer) {
      if (snap.combo >= 3) {
        const tierTxt =
          snap.combo >= 40
            ? t('🔥 深渊主宰 (+15%伤 +9%速)', '🔥 Overlord (+15% DMG +9% Spd)')
            : snap.combo >= 15
            ? t('⚡ 疾风连斩 (+9%移速)', '⚡ Gale Streak (+9% Spd)')
            : t('⚔️ 连杀进行中', '⚔️ Combo Active');
        if (this.lastComboTier === '') {
          dom.comboContainer.innerHTML = `
            <div class="combo-box">
              <div class="combo-num" id="hud-combo-num">${snap.combo} COMBO</div>
              <div class="combo-tag" id="hud-combo-tag">${tierTxt}</div>
              <div class="combo-bar"><div class="combo-bar-fill" id="hud-combo-fill" style="width:${snap.comboTimerPct.toFixed(1)}%"></div></div>
            </div>
          `;
          this.lastComboTier = tierTxt;
        } else {
          setT(dom.comboContainer.querySelector('#hud-combo-num'), `${snap.combo} COMBO`);
          if (this.lastComboTier !== tierTxt) {
            this.lastComboTier = tierTxt;
            setT(dom.comboContainer.querySelector('#hud-combo-tag'), tierTxt);
          }
          setW(dom.comboContainer.querySelector('#hud-combo-fill'), snap.comboTimerPct);
        }
      } else if (this.lastComboTier !== '') {
        this.lastComboTier = '';
        dom.comboContainer.innerHTML = '';
      }
    }

    if (dom.bossContainer) {
      if (snap.bossBar) {
        const pct = Math.max(0, Math.min(100, (snap.bossBar.hp / Math.max(1, snap.bossBar.maxHp)) * 100));
        const icon = snap.bossBar.isMiniBoss ? '⚔️ ' : snap.bossBar.isBoss ? '👑 ' : '⚠️ ';
        const bossKey = `${snap.bossBar.name}|${snap.bossBar.isMiniBoss ? 1 : 0}`;
        const label = `${icon}${snap.bossBar.name}${snap.bossBar.title ? ` · ${snap.bossBar.title}` : ''}`;
        const hpStr = `${snap.bossBar.hp} / ${snap.bossBar.maxHp}`;
        if (this.lastBossKey !== bossKey) {
          this.lastBossKey = bossKey;
          dom.bossContainer.innerHTML = `
            <div class="boss-bar-wrap ${snap.bossBar.isMiniBoss ? 'is-miniboss' : ''}">
              <div class="boss-bar-title">
                <span id="hud-boss-lbl">${label}</span>
                <span id="hud-boss-hp">${hpStr}</span>
              </div>
              <div class="boss-bar-track">
                <div class="boss-bar-trail" id="hud-boss-trail" style="width:${pct.toFixed(1)}%"></div>
                <div class="boss-bar-fill" id="hud-boss-fill" style="width:${pct.toFixed(1)}%"></div>
              </div>
            </div>
          `;
        } else {
          setT(dom.bossContainer.querySelector('#hud-boss-lbl'), label);
          setT(dom.bossContainer.querySelector('#hud-boss-hp'), hpStr);
          setW(dom.bossContainer.querySelector('#hud-boss-fill'), pct);
          setW(dom.bossContainer.querySelector('#hud-boss-trail'), pct);
        }
      } else if (this.lastBossKey !== '') {
        this.lastBossKey = '';
        dom.bossContainer.innerHTML = '';
      }
    }

    if (dom.bannerContainer) {
      const nextBanner = snap.banner ?? '';
      if (nextBanner !== this.lastBannerText) {
        this.lastBannerText = nextBanner;
        dom.bannerContainer.innerHTML = nextBanner ? `<div class="banner-toast">${nextBanner}</div>` : '';
      }
    }

    this.drawTacticalMinimap(snap);
  }

  private drawTacticalMinimap(snap: HudSnapshot): void {
    const canvas = this.hudDom?.minimapCanvas;
    const ctx = this.hudDom?.minimapCtx;
    if (!canvas || !ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const sx = cw / Math.max(1, snap.radar.arenaW);
    const sy = ch / Math.max(1, snap.radar.arenaH);
    const pulse = 0.65 + Math.sin(performance.now() * 0.012) * 0.35;

    ctx.fillStyle = 'rgba(8, 11, 20, 0.94)';
    ctx.fillRect(0, 0, cw, ch);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cw / 2, 4);
    ctx.lineTo(cw / 2, ch - 4);
    ctx.moveTo(4, ch / 2);
    ctx.lineTo(cw - 4, ch / 2);
    ctx.stroke();

    const vw = Math.min(cw, window.innerWidth * sx);
    const vh = Math.min(ch, window.innerHeight * sy);
    const vx = Math.max(1, Math.min(cw - vw - 1, snap.radar.px * sx - vw / 2));
    const vy = Math.max(1, Math.min(ch - vh - 1, snap.radar.py * sy - vh / 2));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.strokeRect(vx, vy, vw, vh);

    const blips = snap.radar.blips;
    for (let i = 0; i < blips.length; i++) {
      const b = blips[i];
      const bx = b.x * sx;
      const by = b.y * sy;
      if (b.kind === 'enemy') {
        ctx.fillStyle = 'rgba(239, 68, 89, 0.85)';
        ctx.fillRect(bx - 1.2, by - 1.2, 2.4, 2.4);
      } else if (b.kind === 'pillar') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.62)';
        ctx.fillRect(bx - 1.8, by - 1.8, 3.6, 3.6);
      } else if (b.kind === 'gold') {
        ctx.fillStyle = snap.isFinalFiveSec
          ? `rgba(255, 224, 71, ${pulse})`
          : 'rgba(255, 215, 87, 0.85)';
        const sz = snap.isFinalFiveSec ? 3.8 : 2.6;
        ctx.fillRect(bx - sz * 0.5, by - sz * 0.5, sz, sz);
      } else if (b.kind === 'barrel') {
        ctx.fillStyle = '#ff8c38';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      } else if (b.kind === 'crystal' || b.kind === 'chest') {
        ctx.fillStyle = `rgba(255, 232, 85, ${pulse})`;
        ctx.fillRect(bx - 2.6, by - 2.6, 5.2, 5.2);
      } else if (b.kind === 'ally') {
        ctx.fillStyle = '#73f5ff';
        ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
      } else if (b.kind === 'wind') {
        ctx.strokeStyle = '#63f2ff';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(bx - 2.2, by - 2.2, 4.4, 4.4);
      } else if (b.kind === 'shrine') {
        ctx.fillStyle = '#63f5ff';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      } else if (b.kind === 'alchemist') {
        ctx.fillStyle = '#58f5a6';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      } else if (b.kind === 'seal') {
        ctx.fillStyle = '#e85cff';
        ctx.beginPath();
        ctx.moveTo(bx, by - 4);
        ctx.lineTo(bx + 3.5, by);
        ctx.lineTo(bx, by + 4);
        ctx.lineTo(bx - 3.5, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'goblin') {
        ctx.fillStyle = '#ffe047';
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'boss' || b.kind === 'elite') {
        ctx.fillStyle = '#ff3860';
        ctx.beginPath();
        ctx.arc(bx, by, b.kind === 'boss' ? 4.4 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const px = snap.radar.px * sx;
    const py = snap.radar.py * sy;
    ctx.fillStyle = '#5effa1';
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  public renderWaveReport(state: RunState, rep: WaveLootReport): void {
    this.hudMounted = false;
    const rateColor = rep.pickupRatePct >= 95 ? '#ffd54a' : rep.pickupRatePct >= 75 ? '#6bffab' : '#ff6b7d';
    const rateBadge =
      rep.pickupRatePct >= 95
        ? `🏆 ${t('颗粒归仓！完美清道夫', 'Clean Sweep! Perfect Harvest')}`
        : rep.pickupRatePct >= 75
        ? `✨ ${t('收割稳健', 'Solid Harvest')}`
        : `⚠️ ${t('流失偏多！建议升级拾取范围/移速或购入「拾荒者魔囊」', 'High Loss! Boost Pickup Range, Speed, or Scavenger Satchel')}`;

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:660px;">
          <div class="modal-header" style="margin-bottom:12px;">
            <div>
              <div style="font-size:11.5px;letter-spacing:2.5px;color:var(--gold);">WAVE ${rep.wave} LOOT LEDGER</div>
              <div class="modal-title">⚖️ ${t(`第 ${rep.wave} 波战利品结算（未拾取即流失）`, `Wave ${rep.wave} Loot Ledger (Uncollected Lost)`)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="pickup-rate-badge" style="border-color:${rateColor};color:${rateColor}">
                ${t('拾取率', 'Pickup')} <strong>${rep.pickupRatePct}%</strong>
              </div>
              <button class="v7-icon-btn" id="btn-modal-home" title="${t('返回主页 / 大厅', 'Return to Home / Lobby')}">🏠</button>
            </div>
          </div>

          <div class="ledger-grid">
            <div class="ledger-col earned">
              <div class="ledger-col-title">✅ ${t('本波实收战利品', 'Collected This Wave')}</div>
              <div class="ledger-row"><span>🪙 ${t('实收金币', 'Gold Collected')}</span><strong class="gold-text">+${rep.goldCollected}</strong></div>
              ${rep.goldInterest > 0 ? `<div class="ledger-row"><span>💍 ${t('贪婪之戒利息', 'Greed Interest')}</span><strong class="gold-text">+${rep.goldInterest}</strong></div>` : ''}
              ${rep.goldBankedFromBag > 0 ? `<div class="ledger-row"><span>🎒 ${t('魔囊抢救存入下波', 'Satchel Salvaged')}</span><strong style="color:#63f5ff;">+${rep.goldBankedFromBag}</strong></div>` : ''}
              <div class="ledger-row"><span>💎 ${t('实收经验', 'XP Collected')}</span><strong style="color:#5ce8ff;">+${rep.xpCollected}</strong></div>
              <div class="ledger-row"><span>🎁 ${t('拾取宝箱', 'Chests Claimed')}</span><strong style="color:#ffd54a;">${rep.chestsCollected}</strong></div>
            </div>

            <div class="ledger-col lost">
              <div class="ledger-col-title">💨 ${t('波次结束未捡损失', 'Lost at Wave End')}</div>
              <div class="ledger-row"><span>🪙 ${t('损失金币', 'Gold Lost')}</span><strong style="color:${rep.goldLost > 0 ? '#ff6b7d' : '#7a8ba8'};">-${rep.goldLost}</strong></div>
              <div class="ledger-row"><span>💎 ${t('损失经验', 'XP Lost')}</span><strong style="color:${rep.xpLost > 0 ? '#ff6b7d' : '#7a8ba8'};">-${rep.xpLost}</strong></div>
              <div class="ledger-row"><span>🎁 ${t('遗失宝箱', 'Chests Lost')}</span><strong style="color:${rep.chestsLost > 0 ? '#ff475c' : '#7a8ba8'};">-${rep.chestsLost}</strong></div>
              <div class="ledger-row" style="border-top:1px solid rgba(255,255,255,0.1);margin-top:4px;padding-top:6px;">
                <span>🏦 ${t('当前可用金币', 'Current Gold')}</span>
                <strong class="gold-text">🪙 ${state.gold}</strong>
              </div>
            </div>
          </div>

          <div class="ledger-tip" style="color:${rateColor};border-color:${rateColor}44;">${rateBadge}</div>

          <div style="display:flex;justify-content:center;margin-top:16px;">
            <button class="btn btn-primary" id="btn-wave-report-next">➡️ ${t('进入休整结算', 'Proceed to Rewards & Shop')}</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-wave-report-next')?.addEventListener('click', () => {
      this.actions.onDismissWaveReport();
    });
    this.root.querySelector('#btn-modal-home')?.addEventListener('click', () => this.openLeaveRunModal());
  }

  public renderPactModal(state: RunState, pacts: AbyssPactOption[]): void {
    this.hudMounted = false;
    const cardsHtml = pacts
      .map((rawP, idx) => {
        const p = locPact(rawP, state.wave);
        return `
          <div class="pact-card" data-pact-idx="${idx}">
            <div class="pact-icon">${p.icon}</div>
            <div class="card-title" style="color:#ffd54a;font-size:16px;">${p.title}</div>
            <div class="pact-benefit">✨ ${p.benefitText}</div>
            <div class="pact-cost">☠️ ${t('代价：', 'Cost: ')}${p.costText}</div>
            <button class="btn btn-sm btn-gold" style="margin-top:auto;">🩸 ${t('签下契约', 'Sign Pact')}</button>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:860px;border-color:#c94bff;">
          <div class="modal-header">
            <div>
              <div style="font-size:11.5px;letter-spacing:2.5px;color:#e08aff;">ABYSS BLACK MARKET · WAVE ${state.wave}</div>
              <div class="modal-title" style="color:#f0b8ff;">🕯️ ${t('深渊黑市禁忌契约', 'Abyss Black Market Pact')}</div>
              <div class="card-sub">${t('每 5 波现身的黑市恶魔！以风险换取毁灭性的成长爆发，或拒绝契约稳步推进', 'Appears every 5 waves! Trade risk for explosive power, or decline safely.')}</div>
            </div>
            <button class="v7-icon-btn" id="btn-modal-home" title="${t('返回主页 / 大厅', 'Return to Home / Lobby')}">🏠</button>
          </div>

          <div class="upgrade-grid">${cardsHtml}</div>

          <div style="display:flex;justify-content:center;margin-top:16px;">
            <button class="btn" id="btn-skip-pact">🛡️ ${t('拒绝所有契约，稳健前行', 'Decline Pact & Continue')}</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLElement>('[data-pact-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.pactIdx);
        this.actions.onSelectPact(pacts[idx]);
      });
    });
    this.root.querySelector('#btn-skip-pact')?.addEventListener('click', () => this.actions.onSkipPact());
    this.root.querySelector('#btn-modal-home')?.addEventListener('click', () => this.openLeaveRunModal());
  }

  public renderChestReward(relicId: string, bonusGold: number, remainingChests: number): void {
    this.hudMounted = false;
    const relic = locRelic(getRelicById(relicId));
    const tm = TIER_META[relic.tier];
    const tName = getTierName(relic.tier, tm.name);
    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:520px;text-align:center;position:relative;">
          <button class="v7-icon-btn" id="btn-modal-home" title="${t('返回主页 / 大厅', 'Return to Home / Lobby')}" style="position:absolute;top:14px;right:14px;">🏠</button>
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
    this.root.querySelector('#btn-modal-home')?.addEventListener('click', () => this.openLeaveRunModal());
  }

  private buildHeroRuleBadgesHtml(heroRaw: HeroDef, showAllClearBadge = false, unarmedChallenge = false): string {
    const pills: Array<{ text: string; kind: 'ban' | 'info' | 'ok' }> = [];
    if (heroRaw.maxWeapons === 0 || unarmedChallenge) {
      pills.push({
        text:
          heroRaw.maxWeapons === 0
            ? t('🚫 禁装备武器 · 0 槽纯技能/体术', '🚫 No Weapons (0 Slots · Pure Skill/Body)')
            : t('🚫 空手誓约 · 0 武器通关试炼', '🚫 Unarmed Vow · 0 Weapons Challenge'),
        kind: 'ban'
      });
    } else {
      if (typeof heroRaw.maxWeapons === 'number') {
        pills.push({
          text:
            heroRaw.maxWeapons > 6
              ? t(`👑 ${heroRaw.maxWeapons} 格扩展武器槽`, `👑 ${heroRaw.maxWeapons} Weapon Slots`)
              : t(`⚡ 限 ${heroRaw.maxWeapons} 武器槽`, `⚡ Max ${heroRaw.maxWeapons} Slots`),
          kind: 'info'
        });
      }
      const banned = heroRaw.bannedWeaponCategories ?? [];
      if (banned.includes('ranged') && banned.includes('magic')) {
        pills.push({ text: t('🚫 仅限近战（禁远程/法术）', '🚫 Melee Only'), kind: 'ban' });
      } else if (banned.includes('melee') && banned.includes('magic')) {
        pills.push({ text: t('🚫 仅限远程（禁近战/法术）', '🚫 Ranged Only'), kind: 'ban' });
      } else if (banned.includes('ranged')) {
        pills.push({ text: t('🚫 禁远程（可配近战/法术）', '🚫 No Ranged'), kind: 'ban' });
      } else if (banned.includes('melee')) {
        pills.push({ text: t('🚫 禁近战（可配远程/法术）', '🚫 No Melee'), kind: 'ban' });
      }
    }
    if (heroRaw.disableHpRegen) pills.push({ text: t('💔 零自然回血', '💔 0 HP Regen'), kind: 'ban' });
    if (heroRaw.disableLifesteal) pills.push({ text: t('🩸 零吸血', '🩸 0 Lifesteal'), kind: 'ban' });
    if (heroRaw.disableCrit) pills.push({ text: t('🎯 暴击锁 0%', '🎯 0% Crit'), kind: 'ban' });
    if (heroRaw.disableDodge) pills.push({ text: t('🛡️ 闪避锁 0%', '🛡️ 0% Dodge'), kind: 'ban' });
    if (heroRaw.maxCdrCap && heroRaw.maxCdrCap > 45) {
      pills.push({ text: t(`⏳ 冷却上限 ${heroRaw.maxCdrCap}%`, `⏳ CDR Cap ${heroRaw.maxCdrCap}%`), kind: 'info' });
    }
    if (heroRaw.skillHpCostPct || heroRaw.ultHpCostPct) {
      pills.push({ text: t('🩸 技能卖血施放', '🩸 HP-Cost Casting'), kind: 'info' });
    }
    if (showAllClearBadge && pills.length === 0) {
      pills.push({ text: t('✅ 全类型武器通用 (6槽)', '✅ All Weapon Types (6 Slots)'), kind: 'ok' });
    }
    return pills
      .map((p) => `<span class="v7-rule-pill ${p.kind === 'ok' ? 'is-ok' : p.kind === 'info' ? 'is-info' : ''}">${p.text}</span>`)
      .join('');
  }

  private getRelicConflictWarning(heroRaw: HeroDef, relic: RelicDef, unarmedChallenge = false): string | null {
    const warns: string[] = [];
    const mods = relic.statMods;
    const isZeroWpn = heroRaw.maxWeapons === 0 || unarmedChallenge;
    if (heroRaw.disableCrit && ((mods.critChance ?? 0) > 0 || (mods.critDamage ?? 0) > 0)) {
      warns.push(t('暴击已锁 0%', 'Crit locked at 0%'));
    }
    if (heroRaw.disableHpRegen && (mods.hpRegen ?? 0) > 0) {
      warns.push(t('自然回血锁 0', 'HP Regen locked at 0'));
    }
    if (heroRaw.disableLifesteal && (mods.lifesteal ?? 0) > 0) {
      warns.push(t('吸血锁 0%', 'Lifesteal locked at 0%'));
    }
    if (heroRaw.disableDodge && (mods.dodge ?? 0) > 0) {
      warns.push(t('闪避锁 0%', 'Dodge locked at 0%'));
    }
    if (isZeroWpn && (mods.attackSpeedPct ?? 0) > 0) {
      warns.push(t('无武器不吃攻速', 'No weapons for Atk Spd'));
    }
    const banned = heroRaw.bannedWeaponCategories ?? [];
    if (banned.includes('melee') && (mods.meleeDamage ?? 0) > 0 && heroRaw.specialTrait !== 'bull_explosive' && heroRaw.specialTrait !== 'handless_chi') {
      warns.push(t('禁近战武器', 'Melee banned'));
    }
    if ((banned.includes('ranged') || isZeroWpn) && (mods.rangedDamage ?? 0) > 0) {
      warns.push(t('禁远程武器', 'Ranged banned'));
    }
    if (banned.includes('magic') && (mods.magicDamage ?? 0) > 0 && heroRaw.specialTrait !== 'plague_contagion') {
      warns.push(t('禁法术武器', 'Magic banned'));
    }
    if (warns.length === 0) return null;
    return `⚠️ ${t('注意：本英雄', 'Note: Hero has ')}${warns.join(' · ')}`;
  }

  private renderInRunHeroBanner(state: RunState, mode: 'shop' | 'levelup' | 'pause'): string {
    const heroRaw = getHeroById(state.heroId);
    const hero = locHero(heroRaw);
    const rulesHtml = this.buildHeroRuleBadgesHtml(heroRaw, true, state.unarmedChallenge);
    const expanded = mode === 'pause' || (mode === 'shop' && this.showShopHeroDetails);
    const prosHtml = hero.pros
      .map((line) => `<div class="v7-trait-line pro"><span>✓</span><span>${line}</span></div>`)
      .join('');
    const consHtml = hero.cons
      .map((line) => `<div class="v7-trait-line con"><span>✗</span><span>${line}</span></div>`)
      .join('');

    return `
      <div class="v7-inrun-hero-bar mode-${mode}" style="--accent:${hero.accentColor}">
        <div class="v7-inrun-hero-head">
          <div class="v7-inrun-hero-id">
            <div class="v7-inrun-hero-avatar">
              <img class="art-img" src="${getSpriteDataUrl(hero.spriteKey)}" alt="${hero.name}" />
            </div>
            <div class="v7-inrun-hero-meta">
              <div class="v7-inrun-hero-title-row">
                <strong style="color:${hero.accentColor}">${hero.name}</strong>
                <span class="v7-inrun-hero-sub">${hero.title}</span>
                <div class="v7-inrun-rule-list">${rulesHtml}</div>
              </div>
              <div class="v7-inrun-passive-line">
                <span class="v7-skill-key">${t('被动', 'PAS')}</span>
                <strong>${hero.passiveName}：</strong>
                <span>${hero.passiveDesc}</span>
              </div>
            </div>
          </div>
          ${
            mode === 'shop'
              ? `<button class="btn btn-sm v7-hero-toggle-btn" id="btn-toggle-shop-hero-details">
                  ${expanded ? `${t('收起能力详情', 'Hide Abilities')} ▴` : `📖 ${t('展开技能与优缺点', 'Hero Skills & Rules')} ▾`}
                </button>`
              : ''
          }
        </div>
        ${
          expanded
            ? `
              <div class="v7-inrun-hero-drawer">
                <div class="v7-inrun-pros-cons">
                  <div class="v7-pros-cons">${prosHtml}</div>
                  <div class="v7-pros-cons">${consHtml}</div>
                </div>
                <div class="v7-skill-strip v7-inrun-skills">
                  <div class="v7-skill-chip">
                    <span class="v7-skill-key">${t('被动', 'PAS')}</span>
                    <div class="v7-skill-copy">
                      <strong>${hero.passiveName}</strong>
                      <span>${hero.passiveDesc}</span>
                    </div>
                  </div>
                  <div class="v7-skill-chip">
                    <span class="v7-skill-key gold">Space</span>
                    <div class="v7-skill-copy">
                      <strong>${hero.skillName} <small>${hero.skillManaCost}MP${heroRaw.skillHpCostPct ? ` +${Math.round(heroRaw.skillHpCostPct * 100)}%HP` : ''} · ${hero.skillCooldown}s</small></strong>
                      <span>${hero.skillDesc}</span>
                    </div>
                  </div>
                  <div class="v7-skill-chip">
                    <span class="v7-skill-key soul">Q</span>
                    <div class="v7-skill-copy">
                      <strong>${hero.ultName} <small>${hero.ultManaCost}MP${heroRaw.ultHpCostPct ? ` +${Math.round(heroRaw.ultHpCostPct * 100)}%HP` : ''} · ${hero.ultCooldown}s</small></strong>
                      <span>${hero.ultDesc}</span>
                    </div>
                  </div>
                </div>
              </div>
            `
            : ''
        }
      </div>
    `;
  }

  public renderLevelUp(state: RunState, cards: UpgradeCard[], rerollCost: number): void {
    this.hudMounted = false;
    const eff = computeEffectiveStats(state);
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
          <div class="modal-header" style="margin-bottom:10px;">
            <div>
              <div class="modal-title">⬆️ ${t(`升级属性强化（剩余 ${state.pendingLevelUps} 次）`, `Level Up! Choose an Upgrade (${state.pendingLevelUps} left)`)}</div>
              <div class="card-sub">${t(`当前等级 Lv.${state.level} · 选择 1 项永久强化属性`, `Level ${state.level} · Pick 1 permanent stat boost`)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="gold-text" style="font-weight:800;">🪙 ${state.gold}</span>
              <button class="btn btn-sm btn-gold" id="btn-reroll-upg" ${state.gold < rerollCost ? 'disabled' : ''}>🎲 ${t('刷新', 'Reroll')} (-${rerollCost})</button>
              <button class="v7-icon-btn" id="btn-modal-home" title="${t('返回主页 / 大厅', 'Return to Home / Lobby')}">🏠</button>
            </div>
          </div>
          ${renderTierOddsBar(state.wave, eff.luck)}
          <div style="margin-top:10px;">${this.renderInRunHeroBanner(state, 'levelup')}</div>
          <div class="upgrade-grid" style="margin-top:12px;">${cardsHtml}</div>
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
    this.root.querySelector('#btn-modal-home')?.addEventListener('click', () => this.openLeaveRunModal());
  }

  public renderShop(state: RunState, toastMsg = ''): void {
    this.hudMounted = false;
    const eff = computeEffectiveStats(state);
    const heroRaw = getHeroById(state.heroId);
    const map = locMap(getMapById(state.mapId));
    const diff = locDifficulty(getDifficultyById(state.difficultyId));
    const synergies = evaluateSynergies(state.weapons);
    const nextWave = state.wave + 1;
    const isNextBoss =
      (!state.isEndless && nextWave >= state.totalWaves) ||
      (state.runMode === 'expedition_20' && nextWave === 10) ||
      (state.isEndless && nextWave % 10 === 0);
    const isNextMiniBoss = !isNextBoss && nextWave % 5 === 0;
    const isNextElite = !isNextBoss && !isNextMiniBoss && (nextWave === 3 || nextWave === 7 || nextWave === 9 || nextWave === 12 || nextWave === 14 || nextWave >= 16);

    const adsOn = isAdsEnabled();
    const adClaimAvail = adsOn && state.shopAdClaimUsedWave !== state.wave;
    const adGoldAvail = adsOn && state.shopAdGoldUsedWave !== state.wave;
    const adRerollAvail = adsOn && state.shopAdRerollUsedWave !== state.wave;
    const adGoldBonus = MONETIZATION_RULES.SHOP_AD_GOLD_BASE + state.wave * MONETIZATION_RULES.SHOP_AD_GOLD_PER_WAVE;

    const offersHtml = state.shopOffers
      .map((o) => {
        const tm = TIER_META[o.tier];
        const tName = getTierName(o.tier, tm.name);
        const canAfford = state.gold >= o.price;

        if (o.kind === 'potion') {
          const healAmt = Math.round(eff.maxHp * 0.45);
          const fullHp = state.hp >= eff.maxHp;
          const showAdClaim = !o.purchased && !canAfford && !fullHp && adClaimAvail;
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
                ${
                  showAdClaim
                    ? `<button class="btn btn-sm btn-ad btn-buy" data-ad-claim-offer="${o.uid}" title="${t('金币不足？看广告免费饮用（本波限 1 次）', 'Not enough Gold? Watch Ad to claim free (1/wave)')}">🎬 ${t('看广告免费饮', 'Free via Ad')}</button>`
                    : `<button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford || fullHp ? 'disabled' : ''}>
                        ${o.purchased ? t('已饮用', 'Used') : fullHp ? t('生命已满', 'Full HP') : `🪙 ${o.price} ${t('饮用', 'Drink')}`}
                      </button>`
                }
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
          const fullAndNoMerge = state.weapons.length >= getMaxWeapons(state) && !mergeMatch;
          const showAdClaim = !o.purchased && !canAfford && !fullAndNoMerge && adClaimAvail;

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
                ${
                  showAdClaim
                    ? `<button class="btn btn-sm btn-ad btn-buy" data-ad-claim-offer="${o.uid}" title="${t(`原价 ${o.price} 金币 · 没钱可看广告免费拿（每波限 1 件）`, `Price ${o.price}g · Watch an Ad to claim free (1/wave)`)}">🎬 ${t('看广告免费拿', 'Ad Free')} (${o.price}g)</button>`
                    : `<button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford || fullAndNoMerge ? 'disabled' : ''}>
                        ${o.purchased ? t('已购入', 'Sold') : fullAndNoMerge ? t('武器槽满', 'Slots Full') : `🪙 ${o.price} ${t('购买', 'Buy')}`}
                      </button>`
                }
                <button class="btn btn-sm" data-lock-offer="${o.uid}" ${o.purchased ? 'disabled' : ''} title="${t('锁定保留到下一波', 'Lock for next wave')}">
                  ${o.locked ? '🔒' : '🔓'}
                </button>
              </div>
            </div>
          `;
        } else {
          const relicRaw = getRelicById(o.itemId);
          const relic = locRelic(relicRaw);
          const conflictWarn = this.getRelicConflictWarning(heroRaw, relicRaw, state.unarmedChallenge);
          const showAdClaim = !o.purchased && !canAfford && adClaimAvail;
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
                ${conflictWarn ? `<div class="v7-relic-conflict-warn">${conflictWarn}</div>` : ''}
              </div>
              <div class="offer-actions">
                ${
                  showAdClaim
                    ? `<button class="btn btn-sm btn-ad btn-buy" data-ad-claim-offer="${o.uid}" title="${t(`原价 ${o.price} 金币 · 没钱可看广告免费拿（每波限 1 件）`, `Price ${o.price}g · Watch an Ad to claim free (1/wave)`)}">🎬 ${t('看广告免费拿', 'Ad Free')} (${o.price}g)</button>`
                    : `<button class="btn btn-sm btn-gold btn-buy" data-buy-offer="${o.uid}" ${o.purchased || !canAfford ? 'disabled' : ''}>
                        ${o.purchased ? t('已购入', 'Sold') : `🪙 ${o.price} ${t('购买', 'Buy')}`}
                      </button>`
                }
                <button class="btn btn-sm" data-lock-offer="${o.uid}" ${o.purchased ? 'disabled' : ''} title="${t('锁定保留到下一波', 'Lock for next wave')}">
                  ${o.locked ? '🔒' : '🔓'}
                </button>
              </div>
            </div>
          `;
        }
      })
      .join('');

    const visibleSynergies = synergies.filter((s) => s.count > 0);
    const synergyHtml = visibleSynergies
      .map((s) => {
        const synDef = locSynergy(s.def);
        const isActive = s.activeTierIndex >= 0;
        const nextReq = synDef.bonuses[0].threshold;
        const bonusLabel = isActive
          ? synDef.bonuses[s.activeTierIndex].label
          : `${s.count}/${nextReq}`;
        return `
          <div class="synergy-chip ${isActive ? 'active' : ''}" style="border-color:${isActive ? synDef.color : 'rgba(255,255,255,0.12)'}">
            <span>${synDef.icon}</span>
            <span style="color:${isActive ? synDef.color : 'var(--text)'}">${synDef.name}</span>
            <span style="font-size:11px;opacity:0.85;">${bonusLabel}</span>
          </div>
        `;
      })
      .join('');

    const hasAnyMergeable = state.weapons.some((w) => w.tier < 4 && Boolean(findMergePartner(state, w.uid)));

    const maxSlots = getMaxWeapons(state);
    const invHtml = Array.from({ length: maxSlots })
      .map((_, i) => {
        const w = state.weapons[i];
        if (!w) {
          return `<div class="inv-slot empty v7-inv-empty"><span>${i + 1}</span></div>`;
        }
        const def = locWeapon(getWeaponById(w.defId));
        const tm = TIER_META[w.tier];
        const tName = getTierName(w.tier, tm.name);
        const partner = findMergePartner(state, w.uid);
        const sellVal = getWeaponSellValue(def, w.tier);
        const enc = w.enchant ? locEnchantInstance(w.enchant) : null;
        const encTm = w.enchant ? TIER_META[w.enchant.tier] : null;
        const encTierName = w.enchant && encTm ? getTierName(w.enchant.tier, encTm.name) : '';
        return `
          <div class="inv-slot v7-inv-slot" style="border-color:${tm.color};background:linear-gradient(180deg, ${tm.bg}, rgba(13,11,20,0.96));box-shadow:0 0 12px ${tm.glow}">
            <div class="v7-inv-tier-pill" style="color:${tm.color}">T${w.tier}</div>
            <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" alt="${def.name}" />
            <div class="v7-inv-meta">
              <div class="v7-inv-name" style="color:${tm.color}">${def.name}</div>
              <div class="v7-inv-dmg">${t('伤', 'DMG ')}${getWeaponTierDamage(def, w.tier, w.enchant)}</div>
              ${enc && encTm ? `<div class="enchant-pill" style="color:${encTm.color};border-color:${encTm.color}66;" title="${encTierName} ${enc.name}: ${enc.desc}">${enc.icon} ${enc.name}</div>` : ''}
            </div>
            <div class="inv-slot-btns">
              ${partner ? `<button class="btn btn-sm btn-gold" data-merge-wpn="${w.uid}" style="padding:3px 6px;font-size:10.5px;">⚡ ${t(`升 T${w.tier + 1}`, `T${w.tier + 1}`)}</button>` : ''}
              <div class="v7-inv-row-btns">
                <button class="btn btn-sm btn-soul" data-open-forge="${w.uid}" title="${t('铁匠附魔炉', 'Blacksmith Forge')}">🔨 ${t('附魔', 'Forge')}</button>
                <button class="btn btn-sm btn-danger" data-sell-wpn="${w.uid}" ${state.weapons.length <= 1 ? 'disabled' : ''} title="${t(`出售 +${sellVal}g`, `Sell +${sellVal}g`)}">+${sellVal}</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    const relicEntries = Object.entries(state.relics).filter(([, qty]) => qty > 0);
    const totalRelicCount = relicEntries.reduce((acc, [, q]) => acc + q, 0);
    const relicChips = relicEntries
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

    const coreStatKeys: Array<keyof PlayerStats> = [
      'maxHp',
      'damagePct',
      'attackSpeedPct',
      'critChance',
      'armor',
      'moveSpeed',
      'lifesteal',
      'luck'
    ];
    const coreStatsGridHtml = coreStatKeys
      .map((k) => {
        const meta = getStatLabel(k, STAT_LABELS[k]);
        return `<div class="v7-stat-cell"><span>${meta.name}</span><strong>${eff[k]}${meta.suffix}</strong></div>`;
      })
      .join('');

    const allStatRowsHtml = (Object.keys(STAT_LABELS) as Array<keyof PlayerStats>)
      .map((k) => {
        const meta = getStatLabel(k, STAT_LABELS[k]);
        return `<div class="stat-row"><span>${meta.name}</span><span>${eff[k]}${meta.suffix}</span></div>`;
      })
      .join('');

    const rep = state.lastWaveReport;
    const ledgerSummaryHtml = rep
      ? `<div class="v7-mini-ledger">
          <div class="v7-ledger-item"><span>${t('上波实收', 'Earned')}</span><strong class="gold-text">+${rep.goldCollected}🪙</strong></div>
          <div class="v7-ledger-item"><span>${t('未捡损失', 'Lost')}</span><strong style="color:${rep.goldLost > 0 ? '#ff6b7d' : '#6bffab'}">-${rep.goldLost}🪙</strong></div>
          <div class="v7-ledger-item"><span>${t('回收率', 'Pickup')}</span><strong style="color:${rep.pickupRatePct >= 85 ? '#6bffab' : '#ffd54a'}">${rep.pickupRatePct}%</strong></div>
        </div>`
      : '';

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="shop-shell v7-shop-shell" data-mobile-shop-tab="${this.mobileShopTab}">
          <div class="shop-topbar v7-shop-topbar">
            <div class="v7-shop-title-group">
              <div class="modal-title v7-shop-heading">${t(`第 ${state.wave} 波 · 战间商店`, `Wave ${state.wave} · Shop`)}</div>
              <div class="v7-shop-sub">
                <span>${map.name}</span>
                <span>·</span>
                <span style="color:${diff.color}">${diff.name}</span>
                <span>·</span>
                <span>❤️ <strong style="color:#ff7b8d">${Math.ceil(state.hp)}/${eff.maxHp}</strong></span>
                ${isNextBoss ? `<span class="v7-next-alert boss">👑 ${t('下波大首领', 'MAJOR BOSS NEXT')}</span>` : isNextMiniBoss ? `<span class="v7-next-alert miniboss">⚔️ ${t('下波小首领', 'MINI-BOSS NEXT')}</span>` : isNextElite ? `<span class="v7-next-alert elite">⚠️ ${t('下波精英', 'ELITE NEXT')}</span>` : ''}
              </div>
            </div>
            <div class="mobile-only-tabs" role="tablist">
              <button class="mobile-tab-btn ${this.mobileShopTab === 'goods' ? 'active' : ''}" data-mob-shop-tab="goods">🛒 ${t('商品', 'Goods')}</button>
              <button class="mobile-tab-btn ${this.mobileShopTab === 'gear' ? 'active' : ''}" data-mob-shop-tab="gear">🎒 ${t('装备', 'Gear')} (${state.weapons.length}/${maxSlots})</button>
            </div>
            <div class="v7-shop-controls">
              <div class="v7-gold-badge">🪙 <strong>${state.gold}</strong></div>
              ${
                adGoldAvail
                  ? `<button class="btn btn-sm btn-ad" id="btn-ad-shop-gold" title="${t('观看广告领战备金币（每波 1 次）', 'Watch Ad for bonus Gold (1/wave)')}">🎬 +${adGoldBonus}🪙</button>`
                  : ''
              }
              ${
                hasFreeRelicRerollThisWave(state)
                  ? `<button class="btn btn-sm btn-gold" id="btn-reroll-shop">✨ ${t('圣杯免费刷新', 'Free Reroll')} (0)</button>`
                  : state.gold < state.shopRerollCost && adRerollAvail
                  ? `<button class="btn btn-sm btn-ad" id="btn-ad-reroll-shop">🎬 ${t('免费刷新', 'Ad Reroll')}</button>`
                  : `<button class="btn btn-sm btn-gold" id="btn-reroll-shop" ${state.gold < state.shopRerollCost ? 'disabled' : ''}>🎲 ${t('刷新', 'Reroll')} (${state.shopRerollCost})</button>`
              }
              <button class="v7-icon-btn v7-lang-btn" id="btn-shop-lang">${isEn() ? '中' : 'EN'}</button>
              <button class="v7-icon-btn" id="btn-shop-home" title="${t('返回主页 / 备战大厅', 'Return to Home / Lobby')}">🏠</button>
              <button class="btn btn-primary" id="btn-next-wave" style="padding:9px 22px;font-size:14.5px;">${t(`第 ${nextWave} 波`, `Wave ${nextWave}`)} →</button>
            </div>
          </div>

          ${this.renderInRunHeroBanner(state, 'shop')}

          <div class="shop-body v7-shop-body">
            <div class="shop-main v7-shop-main">
              <div>
                <div class="offers-grid v7-offers-grid">${offersHtml}</div>
                ${toastMsg ? `<div class="shop-toast v7-shop-toast">${toastMsg}</div>` : ''}
              </div>

              <div class="v7-arsenal-section">
                ${
                  maxSlots === 0
                    ? `<div class="v7-noweapon-shop-banner">
                        🚫 <strong>${t('禁止装备武器特性已生效', 'Weaponless Hero Rule Active')}</strong> · ${t('本英雄无法携带武器，商店已自动切换为 100% 遗物与补给货架，专注堆叠属性与遗物特效！', 'This hero cannot equip weapons. Shop automatically offers 100% Relics & Potions!')}
                      </div>`
                    : `
                      <div class="v7-arsenal-head">
                        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                          <span class="v7-pane-label" style="margin:0;">${t(`已装配武器`, `WEAPONS`)} (${state.weapons.length}/${maxSlots})</span>
                          ${synergyHtml ? `<div class="v7-inline-synergies">${synergyHtml}</div>` : ''}
                        </div>
                        ${hasAnyMergeable ? `<button class="btn btn-sm btn-gold" id="btn-auto-merge-all">⚡ ${t('一键合成', 'Merge All')}</button>` : ''}
                      </div>
                      <div class="inventory-grid v7-inventory-grid ${maxSlots === 7 ? 'slots-7' : ''}">${invHtml}</div>
                    `
                }
              </div>
            </div>

            <div class="shop-sidebar v7-shop-sidebar">
              <div class="v7-tab-bar">
                <button class="v7-tab-btn ${this.shopSidebarTab === 'stats' ? 'active' : ''}" data-shop-tab="stats">${t('角色属性', 'Stats')}</button>
                <button class="v7-tab-btn ${this.shopSidebarTab === 'relics' ? 'active' : ''}" data-shop-tab="relics">${t('遗物 & 战报', 'Relics & Log')} (${totalRelicCount})</button>
              </div>

              ${
                this.shopSidebarTab === 'stats'
                  ? `
                    <div class="v7-sidebar-pane">
                      <div class="v7-core-stats-grid">${coreStatsGridHtml}</div>
                      <div style="margin-top:8px;">${renderTierOddsBar(state.wave, eff.luck)}</div>
                      <button class="v7-expand-stats-btn" id="btn-toggle-all-stats">
                        ${this.showAllStats ? `${t('收起详细属性', 'Hide Full Stats')} ▴` : `${t('查看全部 19 项属性', 'Show All 19 Stats')} ▾`}
                      </button>
                      ${this.showAllStats ? `<div class="stats-panel v7-full-stats-list">${allStatRowsHtml}</div>` : ''}
                    </div>
                  `
                  : `
                    <div class="v7-sidebar-pane">
                      ${ledgerSummaryHtml}
                      <div class="v7-pane-label" style="margin-top:4px;">${t('已收集遗物', 'COLLECTED RELICS')}</div>
                      <div class="relic-strip">${relicChips || `<span class="card-sub">${t('尚未购入遗物', 'No relics yet')}</span>`}</div>
                      <div style="margin-top:6px;">
                        ${renderDamageBreakdownHtml(state.waveDamageBySource, t('本波输出构成', 'Wave Damage'))}
                      </div>
                    </div>
                  `
              }
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLElement>('[data-mob-shop-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.mobileShopTab = el.dataset.mobShopTab as 'goods' | 'gear';
        this.renderShop(state);
      });
    });

    this.root.querySelector('#btn-toggle-shop-hero-details')?.addEventListener('click', () => {
      this.showShopHeroDetails = !this.showShopHeroDetails;
      this.renderShop(state);
    });
    this.root.querySelectorAll<HTMLElement>('[data-shop-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.shopSidebarTab = el.dataset.shopTab as 'stats' | 'relics';
        this.renderShop(state);
      });
    });
    this.root.querySelector('#btn-toggle-all-stats')?.addEventListener('click', () => {
      this.showAllStats = !this.showAllStats;
      this.renderShop(state);
    });

    this.root.querySelector('#btn-shop-lang')?.addEventListener('click', () => this.actions.onToggleLang());
    this.root.querySelector('#btn-shop-home')?.addEventListener('click', () => this.openLeaveRunModal());
    this.root.querySelector('#btn-ad-shop-gold')?.addEventListener('click', () => this.actions.onAdShopGold());
    this.root.querySelector('#btn-ad-reroll-shop')?.addEventListener('click', () => this.actions.onAdRerollShop());
    this.root.querySelectorAll<HTMLElement>('[data-buy-offer]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onBuyOffer(el.dataset.buyOffer!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-ad-claim-offer]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onAdClaimOffer(el.dataset.adClaimOffer!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-lock-offer]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onToggleLockOffer(el.dataset.lockOffer!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-merge-wpn]').forEach((el) => {
      el.addEventListener('click', () => this.actions.onMergeWeapon(el.dataset.mergeWpn!));
    });
    this.root.querySelectorAll<HTMLElement>('[data-open-forge]').forEach((el) => {
      el.addEventListener('click', () => {
        this.activeForgeWeaponUid = el.dataset.openForge!;
        this.selectedLockEnchantId = null;
        this.renderShop(state);
      });
    });
    this.root.querySelector('#btn-auto-merge-all')?.addEventListener('click', () => this.actions.onAutoMergeAll());
    this.root.querySelectorAll<HTMLElement>('[data-sell-wpn]').forEach((el) => {
      el.addEventListener('click', () => {
        if (this.activeForgeWeaponUid === el.dataset.sellWpn) this.activeForgeWeaponUid = null;
        this.actions.onSellWeapon(el.dataset.sellWpn!);
      });
    });
    this.root.querySelector('#btn-reroll-shop')?.addEventListener('click', () => this.actions.onRerollShop());
    this.root.querySelector('#btn-next-wave')?.addEventListener('click', () => {
      this.activeForgeWeaponUid = null;
      this.selectedLockEnchantId = null;
      this.actions.onStartNextWave();
    });

    // If Blacksmith Enchant Forge modal is open for a weapon, render it cleanly on top!
    if (this.activeForgeWeaponUid) {
      const wpn = state.weapons.find((w) => w.uid === this.activeForgeWeaponUid);
      if (wpn) {
        this.mountBlacksmithForgeModal(state, wpn, toastMsg);
      } else {
        this.activeForgeWeaponUid = null;
      }
    }
  }

  private mountBlacksmithForgeModal(state: RunState, wpn: RunState['weapons'][number], toastMsg: string): void {
    const eff = computeEffectiveStats(state);
    const def = locWeapon(getWeaponById(wpn.defId));
    const wTm = TIER_META[wpn.tier];
    const randCost = getEnchantCost(wpn.tier);
    const lockCost = getEnchantCost(wpn.tier, 'sharp');
    const curEnc = wpn.enchant ? locEnchantInstance(wpn.enchant) : null;
    const curEncTm = wpn.enchant ? TIER_META[wpn.enchant.tier] : null;
    const curEncTierName = wpn.enchant && curEncTm ? getTierName(wpn.enchant.tier, curEncTm.name) : '';

    const heroRaw = getHeroById(state.heroId);
    const enchantCards = (Object.keys(ENCHANTS) as EnchantId[])
      .map((id) => {
        const eDef = locEnchant(ENCHANTS[id]);
        const disabledByHero =
          (heroRaw.disableCrit && id === 'lethal') ||
          (heroRaw.disableLifesteal && id === 'vampiric');
        const isLocked = !disabledByHero && this.selectedLockEnchantId === id;
        const v1 = eDef.valuesByTier[1];
        const v2 = eDef.valuesByTier[2];
        const v3 = eDef.valuesByTier[3];
        const v4 = eDef.valuesByTier[4];
        return `
          <div class="forge-enc-card ${isLocked ? 'locked' : ''} ${disabledByHero ? 'hero-disabled' : ''}" ${disabledByHero ? '' : `data-lock-enc="${id}"`}>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-weight:900;color:${eDef.color};font-size:13px;">${eDef.icon} ${eDef.name}</span>
              <span class="forge-lock-pill">${disabledByHero ? `🚫 ${t('本英雄无效', 'Disabled')}` : isLocked ? `🔒 ${t('已锁定', 'Locked')}` : t('点击锁定', 'Lock')}</span>
            </div>
            <div class="card-desc" style="font-size:10.8px;">${eDef.descTemplate.replace('{v}', `${v1}~${v4}`)}</div>
            <div class="forge-tier-scale">
              <span style="color:${TIER_META[1].color}">T1:${v1}${eDef.unit}</span>
              <span style="color:${TIER_META[2].color}">T2:${v2}${eDef.unit}</span>
              <span style="color:${TIER_META[3].color}">T3:${v3}${eDef.unit}</span>
              <span style="color:${TIER_META[4].color}">T4:${v4}${eDef.unit}</span>
            </div>
          </div>
        `;
      })
      .join('');

    const lockedDef = this.selectedLockEnchantId ? locEnchant(ENCHANTS[this.selectedLockEnchantId]) : null;
    const overlay = document.createElement('div');
    overlay.id = 'forge-modal';
    overlay.className = 'screen-overlay transparent-dim';
    overlay.style.zIndex = '45';
    overlay.innerHTML = `
      <div class="modal-box" style="max-width:860px;border-color:#c875ff;">
        <div class="modal-header" style="margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="offer-icon" style="border:2px solid ${wTm.color};background:${wTm.bg};width:54px;height:54px;">
              <img class="art-img" src="${getSpriteDataUrl(def.spriteKey)}" style="width:46px;height:46px;" alt="${def.name}" />
            </div>
            <div>
              <div class="modal-title" style="font-size:19px;color:#e5b3ff;">🔨 ${t('深渊铁匠附魔炉', 'Abyss Blacksmith Forge')} · <span style="color:${wTm.color}">${def.name} (T${wpn.tier})</span></div>
              <div class="card-sub">
                ${t('当前附魔：', 'Current Enchant: ')}
                ${
                  curEnc && curEncTm
                    ? `<strong style="color:${curEncTm.color}">[${curEncTierName} · ${curEnc.icon}${curEnc.name}] ${curEnc.desc}</strong>`
                    : `<span style="color:var(--muted)">${t('暂无附魔', 'None')}</span>`
                }
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="gold-text" style="font-weight:900;font-size:16px;">🪙 ${state.gold}</span>
            <button class="btn btn-sm" id="btn-close-forge">${t('返回商店', 'Back to Shop')}</button>
          </div>
        </div>

        ${renderTierOddsBar(state.wave, eff.luck)}

        <div class="card-sub" style="margin:8px 0 6px;">
          ${t(
            '附魔品质（普通/精良/史诗/传说）遵循当前波次与幸运概率；可低价随机锻造，或点击下方任意属性锁定后支付高额金币定向锻造！',
            'Enchant quality (Common/Rare/Epic/Legendary) uses current wave & Luck odds. Forge randomly for cheap, or click any stat below to LOCK it at a premium price!'
          )}
        </div>

        <div class="forge-grid">${enchantCards}</div>

        <div class="shop-toast" style="text-align:center;color:#ffe478;font-weight:800;margin:8px 0;">${toastMsg}</div>

        <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:6px;">
          <button class="btn btn-gold" id="btn-forge-random" ${!state.freeEnchantAvailable && state.gold < randCost ? 'disabled' : ''}>
            ${
              state.freeEnchantAvailable
                ? `✨ ${t('深渊锻造师 · 首锻免费', 'Forgemaster · Free First Forge')} (0🪙)`
                : `🎲 ${t('随机属性附魔', 'Random Enchant')} (-🪙${randCost})`
            }
          </button>
          ${
            isAdsEnabled() && !state.freeEnchantAvailable && state.gold < randCost && state.shopAdForgeUsedWave !== state.wave
              ? `<button class="btn btn-ad" id="btn-forge-ad-free">
                  🎬 ${t('没钱？看广告免费附魔（本波 1 次）', 'Short on Gold? Free Ad Enchant (1/wave)')}
                </button>`
              : ''
          }
          <button class="btn btn-soul" id="btn-forge-locked" ${!lockedDef || state.gold < lockCost ? 'disabled' : ''}>
            🔒 ${
              lockedDef
                ? t(`锁定【${lockedDef.icon}${lockedDef.name}】定向附魔`, `Locked [${lockedDef.icon}${lockedDef.name}] Forge`)
                : t('请先在上方选择要锁定的属性', 'Select a Stat Above to Lock')
            } (-🪙${lockCost})
          </button>
        </div>
      </div>
    `;
    this.root.appendChild(overlay);

    overlay.querySelectorAll<HTMLElement>('[data-lock-enc]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.lockEnc as EnchantId;
        this.selectedLockEnchantId = this.selectedLockEnchantId === id ? null : id;
        this.renderShop(state);
      });
    });
    overlay.querySelector('#btn-forge-random')?.addEventListener('click', () => {
      this.actions.onEnchantWeapon(wpn.uid);
    });
    overlay.querySelector('#btn-forge-ad-free')?.addEventListener('click', () => {
      this.actions.onAdEnchantWeapon(wpn.uid);
    });
    overlay.querySelector('#btn-forge-locked')?.addEventListener('click', () => {
      if (!this.selectedLockEnchantId) return;
      this.actions.onEnchantWeapon(wpn.uid, this.selectedLockEnchantId);
    });
    overlay.querySelector('#btn-close-forge')?.addEventListener('click', () => {
      this.activeForgeWeaponUid = null;
      this.selectedLockEnchantId = null;
      this.renderShop(state);
    });
  }

  public dismissReviveModal(): void {
    this.root.querySelector('#revive-modal')?.remove();
  }

  public renderReviveModal(state: RunState, metaSave: MetaSaveData, toastMsg = ''): void {
    this.dismissReviveModal();
    const { goldCost, shardCost } = getReviveCosts(state.wave, state.revivesUsed);
    const revivesLeft = Math.max(0, MONETIZATION_RULES.MAX_REVIVES_PER_RUN - state.revivesUsed);
    const canPayGold = state.gold >= goldCost;
    const canPayShards = metaSave.soulShards >= shardCost;
    const noCurrency = !canPayGold && !canPayShards;
    const hero = locHero(getHeroById(state.heroId));

    const div = document.createElement('div');
    div.id = 'revive-modal';
    div.className = 'screen-overlay transparent-dim';
    div.style.zIndex = '48';
    div.innerHTML = `
      <div class="modal-box revive-modal-box">
        <div style="text-align:center;margin-bottom:14px;">
          <div style="font-size:11.5px;letter-spacing:3px;color:#ff6e82;font-weight:800;">SECOND CHANCE · ${t(`第 ${state.wave} 波濒死抉择`, `WAVE ${state.wave} REVIVAL`)}</div>
          <h2 class="modal-title" style="font-size:26px;margin:4px 0;color:#ffe082;">⚡ ${t('圣光复苏 · 是否原地复活？', 'Fallen in Battle · Revive Now?')}</h2>
          <div class="card-sub">
            ${hero.name} · ${t(`本局剩余复活机会：`, `Revives Left This Run: `)}<strong style="color:#6bffab;">${revivesLeft}/${MONETIZATION_RULES.MAX_REVIVES_PER_RUN}</strong>
            · ${t('复活后满血满蓝 + 3.5 秒无敌清弹幕震退敌群！', 'Full HP/MP + 3.5s Invulnerability & Knockback Shockwave!')}
          </div>
        </div>

        <div class="revive-wallet-bar">
          <span>${t('当前金币：', 'Gold: ')}<strong class="gold-text">🪙 ${state.gold}</strong></span>
          <span>${t('当前魂晶：', 'Shards: ')}<strong style="color:#e0b5ff;">💎 ${metaSave.soulShards}</strong></span>
        </div>

        ${toastMsg ? `<div class="revive-toast">${toastMsg}</div>` : ''}

        <div class="revive-options-grid">
          <div class="revive-option-card ${canPayGold ? '' : 'muted-card'}">
            <div class="revive-opt-icon">🪙</div>
            <div class="revive-opt-title">${t('金币复活', 'Revive with Gold')}</div>
            <div class="revive-opt-sub">${t(`消耗局内 ${goldCost} 金币`, `Spend ${goldCost} Run Gold`)}</div>
            <button class="btn btn-gold" id="btn-revive-gold" ${canPayGold ? '' : 'disabled'}>
              ${canPayGold ? `🪙 ${goldCost} ${t('立即复活', 'Revive')}` : t(`金币不足 (需 ${goldCost})`, `Need ${goldCost}g`)}
            </button>
          </div>

          <div class="revive-option-card ${canPayShards ? '' : 'muted-card'}">
            <div class="revive-opt-icon">💎</div>
            <div class="revive-opt-title">${t('魂晶复活', 'Revive with Shards')}</div>
            <div class="revive-opt-sub">${t(`消耗 ${shardCost} 永久魂晶`, `Spend ${shardCost} Soul Shards`)}</div>
            <button class="btn btn-soul" id="btn-revive-shards" ${canPayShards ? '' : 'disabled'}>
              ${canPayShards ? `💎 ${shardCost} ${t('立即复活', 'Revive')}` : t(`魂晶不足 (需 ${shardCost})`, `Need ${shardCost}💎`)}
            </button>
          </div>

          ${
            isAdsEnabled()
              ? `<div class="revive-option-card featured ${noCurrency ? 'pulse-focus' : ''}">
            <div class="revive-opt-tag">${noCurrency ? t('没钱救命推荐', 'FREE RESCUE') : t('免费复活', 'FREE')}</div>
            <div class="revive-opt-icon">🎬</div>
            <div class="revive-opt-title">${t('看广告免费复活', 'Watch Ad · Free Revive')}</div>
            <div class="revive-opt-sub">${t('无需金币与魂晶，完整观看激励广告即可复苏', '0 Gold / 0 Shards · Watch rewarded ad to revive')}</div>
            <button class="btn btn-ad" id="btn-revive-ad">
              🎬 ${t('观看广告 · 免费复活', 'Watch Ad · Revive Free')}
            </button>
          </div>`
              : ''
          }
        </div>

        <div style="text-align:center;margin-top:14px;">
          <button class="btn btn-sm btn-danger" id="btn-revive-giveup">💀 ${t('放弃复活，直接进入战绩结算', 'Give Up & View Run Summary')}</button>
        </div>
      </div>
    `;

    this.root.appendChild(div);
    div.querySelector('#btn-revive-gold')?.addEventListener('click', () => this.actions.onReviveWithGold());
    div.querySelector('#btn-revive-shards')?.addEventListener('click', () => this.actions.onReviveWithShards());
    div.querySelector('#btn-revive-ad')?.addEventListener('click', () => this.actions.onReviveWithAd());
    div.querySelector('#btn-revive-giveup')?.addEventListener('click', () => this.actions.onGiveUpRevive());
  }

  public renderPauseOverlay(show: boolean, state?: RunState | null): void {
    const existing = this.root.querySelector('#pause-modal');
    if (!show) {
      existing?.remove();
      return;
    }
    if (existing) return;

    let quickStatsHtml = '';
    if (state) {
      const eff = computeEffectiveStats(state);
      quickStatsHtml = `
        <div style="margin:10px 0 14px;text-align:left;display:flex;flex-direction:column;gap:8px;">
          ${this.renderInRunHeroBanner(state, 'pause')}
          ${renderTierOddsBar(state.wave, eff.luck)}
          <div class="pause-stats-grid">
            <span>⚔️ ${t('伤', 'DMG ')}${eff.damagePct >= 0 ? '+' : ''}${eff.damagePct}%</span>
            <span>⚡ ${t('攻速', 'Spd ')}${eff.attackSpeedPct >= 0 ? '+' : ''}${eff.attackSpeedPct}%</span>
            <span>🎯 ${t('暴击', 'Crit')} ${eff.critChance}%</span>
            <span>🛡️ ${t('护甲', 'Arm')} ${eff.armor}</span>
            <span>🧲 ${t('拾取', 'Pick')} ${eff.pickupRange}</span>
            <span>🍀 ${t('幸运', 'Luck')} ${eff.luck}</span>
          </div>
        </div>
      `;
    }

    const div = document.createElement('div');
    div.id = 'pause-modal';
    div.className = 'screen-overlay transparent-dim';
    div.style.zIndex = '40';
    div.innerHTML = `
      <div class="modal-box" style="max-width:660px;max-height:92vh;overflow-y:auto;text-align:center;">
        <h2 class="modal-title" style="margin-top:0;">⏸ ${t('游戏已暂停', 'Paused')}</h2>
        <div class="card-desc">${t('Esc / P 恢复 · [Shift] 闪避 · [Space] 技能 · [Q/右键] 大招', 'Esc / P to resume · [Shift] Dodge · [Space] Skill · [Q/RMB] Ult')}</div>
        ${quickStatsHtml}
        <div style="display:flex;flex-direction:column;gap:9px;">
          <button class="btn btn-primary" id="btn-resume">${t('继续战斗', 'Resume')}</button>
          <button class="btn btn-gold" id="btn-pause-settings">⚙️ ${t('游戏设置（摇杆 / 音量）', 'Settings (Joystick / Audio)')}</button>
          <button class="btn" id="btn-pause-lang">🌐 ${isEn() ? '切换为中文 (Switch to Chinese)' : 'Switch to English (切换英文)'}</button>
          <button class="btn" id="btn-pause-restart">${t('重新开始本局', 'Restart Run')}</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
            <button class="btn btn-danger" id="btn-pause-menu">🏛️ ${t('返回备战大厅', 'Return to Lobby')}</button>
            <button class="btn btn-danger" id="btn-pause-home">🏠 ${t('返回主页', 'Return to Home')}</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(div);
    div.querySelector('#btn-resume')?.addEventListener('click', () => this.actions.onTogglePause());
    div.querySelector('#btn-pause-settings')?.addEventListener('click', () => {
      this.renderSettingsModal(() => {
        this.syncJoystickModeUI();
      }, true);
    });
    div.querySelector('#btn-pause-lang')?.addEventListener('click', () => {
      this.actions.onToggleLang();
      this.renderPauseOverlay(false);
      this.renderPauseOverlay(true, state);
    });
    div.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.actions.onRestartRun());
    div.querySelector('#btn-pause-menu')?.addEventListener('click', () => this.actions.onQuitToMenu());
    div.querySelector('#btn-pause-home')?.addEventListener('click', () => this.actions.onGoHome());
  }

  public toggleLeaveRunModal(): void {
    const existing = this.root.querySelector('#leave-run-modal');
    if (existing) {
      existing.remove();
      return;
    }
    this.openLeaveRunModal();
  }

  public closeTopOverlayOrSubModal(metaSave: MetaSaveData): boolean {
    const settingsOverlay = this.root.querySelector('#settings-modal-overlay');
    if (settingsOverlay) {
      settingsOverlay.remove();
      this.syncJoystickModeUI();
      return true;
    }
    const leaveModal = this.root.querySelector('#leave-run-modal');
    if (leaveModal) {
      leaveModal.remove();
      return true;
    }
    const closeForgeBtn = this.root.querySelector<HTMLButtonElement>('#btn-close-forge');
    if (closeForgeBtn) {
      closeForgeBtn.click();
      return true;
    }
    if (this.activeSubModal !== 'none') {
      this.renderBackFromSubModal(metaSave);
      return true;
    }
    return false;
  }

  public showExitToast(message: string): void {
    document.getElementById('abyss-exit-toast')?.remove();
    const toast = document.createElement('div');
    toast.id = 'abyss-exit-toast';
    toast.textContent = message;
    toast.style.cssText =
      'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9999;' +
      'padding:10px 20px;border-radius:999px;background:rgba(12,16,28,0.92);' +
      'border:1px solid rgba(255,213,79,0.45);color:#fff2cc;font-size:13.5px;font-weight:700;' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.55);pointer-events:none;white-space:nowrap;';
    document.body.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, 1850);
  }

  private openLeaveRunModal(): void {
    if (this.root.querySelector('#leave-run-modal')) return;
    const div = document.createElement('div');
    div.id = 'leave-run-modal';
    div.className = 'screen-overlay transparent-dim';
    div.style.zIndex = '48';
    div.innerHTML = `
      <div class="modal-box" style="max-width:440px;text-align:center;">
        <h2 class="modal-title" style="margin-top:0;">🏠 ${t('离开当前对局？', 'Leave Current Run?')}</h2>
        <div class="card-desc" style="margin:8px 0 18px;">
          ${t('离开后将结束本局挑战并返回主页或备战大厅（已解锁内容与悬赏进度会保留）。', 'End this run and return to Home or Lobby (unlocked items and quest progress are kept).')}
        </div>
        <div style="display:flex;flex-direction:column;gap:9px;">
          <button class="btn btn-primary" id="btn-leave-stay">${t('继续留在当前页面', 'Stay in Current Run')}</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
            <button class="btn btn-danger" id="btn-leave-lobby">🏛️ ${t('返回备战大厅', 'Lobby')}</button>
            <button class="btn btn-danger" id="btn-leave-home">🏠 ${t('返回主页', 'Home')}</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(div);
    div.querySelector('#btn-leave-stay')?.addEventListener('click', () => div.remove());
    div.querySelector('#btn-leave-lobby')?.addEventListener('click', () => {
      div.remove();
      this.actions.onQuitToMenu();
    });
    div.querySelector('#btn-leave-home')?.addEventListener('click', () => {
      div.remove();
      this.actions.onGoHome();
    });
  }

  public renderGameOver(summary: RunSummary): void {
    this.hudMounted = false;
    const mins = Math.floor(summary.timeSeconds / 60);
    const secs = Math.floor(summary.timeSeconds % 60);
    const timeStr = isEn()
      ? `${mins}m ${secs.toString().padStart(2, '0')}s`
      : `${mins}分${secs.toString().padStart(2, '0')}秒`;

    const rewardsListHtml =
      summary.completedRewards.length > 0
        ? summary.completedRewards
            .map((r) => {
              const rawQ = getQuestById(r.questId);
              const qName = rawQ ? locQuest(rawQ).name : r.name;
              const badge =
                r.category === 'milestone'
                  ? t('里程碑', 'Milestone')
                  : r.category === 'achievement'
                  ? t('成就', 'Achievement')
                  : t('悬赏', 'Bounty');
              return `<div class="reward-item"><span><small>[${badge}]</small> ${qName}</span><strong style="color:#e0b5ff;">+💎 ${r.shards}</strong></div>`;
            })
            .join('')
        : `<div class="card-sub" style="padding:4px 0;">${t('本局未达成新里程碑或悬赏（悬赏进度已跨局累计，可在大厅「📜 任务悬赏」查看）', 'No new quests completed this run (Bounty progress saved — check Quests in Lobby)')}</div>`;

    const unlockCards: string[] = [];
    for (const hid of summary.newlyUnlockedHeroIds ?? []) {
      const h = locHero(getHeroById(hid));
      unlockCards.push(`
        <div class="v7-unlocked-hero-card" style="border-color:${h.accentColor}">
          <img class="art-img" src="${getSpriteDataUrl(h.spriteKey)}" alt="${h.name}" />
          <div>
            <div class="v7-unlock-kind-tag">${t('新英雄', 'HERO')}</div>
            <strong style="color:${h.accentColor}">${h.name}</strong>
          </div>
        </div>
      `);
    }
    for (const wid of summary.newlyUnlockedWeaponIds ?? []) {
      const w = locWeapon(getWeaponById(wid));
      unlockCards.push(`
        <div class="v7-unlocked-hero-card" style="border-color:${w.color}">
          <img class="art-img" src="${getSpriteDataUrl(w.spriteKey)}" alt="${w.name}" />
          <div>
            <div class="v7-unlock-kind-tag">${t('专属神兵入池', 'EXOTIC WEAPON')}</div>
            <strong style="color:${w.color}">${w.name}</strong>
          </div>
        </div>
      `);
    }
    for (const rid of summary.newlyUnlockedRelicIds ?? []) {
      const r = locRelic(getRelicById(rid));
      const tm = TIER_META[r.tier];
      unlockCards.push(`
        <div class="v7-unlocked-hero-card" style="border-color:${tm.color}">
          <img class="art-img" src="${getSpriteDataUrl(r.spriteKey)}" alt="${r.name}" />
          <div>
            <div class="v7-unlock-kind-tag">${t('传世遗物入池', 'MYTHIC RELIC')}</div>
            <strong style="color:${tm.color}">${r.name}</strong>
          </div>
        </div>
      `);
    }
    for (const bid of summary.newlyUnlockedBlessingIds ?? []) {
      const b = MASTERY_BLESSINGS.find((x) => x.id === bid);
      if (!b) continue;
      unlockCards.push(`
        <div class="v7-unlocked-hero-card" style="border-color:#ffd757">
          <span style="font-size:28px;">${b.icon}</span>
          <div>
            <div class="v7-unlock-kind-tag">${t('永久征服共鸣', 'PERMANENT BLESSING')}</div>
            <strong style="color:#ffe484">${isEn() ? b.nameEn : b.name}</strong>
          </div>
        </div>
      `);
    }

    const unlockedBannerHtml =
      unlockCards.length > 0
        ? `
          <div class="v7-gameover-unlocks">
            <div class="v7-gameover-unlocks-title">🎉 ${t('达成里程碑 · 解锁全新深渊内容！', 'MILESTONE REACHED · NEW CONTENT UNLOCKED!')}</div>
            <div class="v7-gameover-unlocks-row">${unlockCards.join('')}</div>
          </div>
        `
        : '';

    this.root.innerHTML = `
      <div class="screen-overlay transparent-dim">
        <div class="modal-box" style="max-width:780px;max-height:94vh;overflow-y:auto;">
          <div style="text-align:center;">
            <div style="font-size:12px;letter-spacing:3px;color:${summary.victory ? '#6bffab' : '#ff6b7d'}">
              ${summary.victory ? 'ABYSS CONQUERED' : 'YOU HAVE FALLEN'}
            </div>
            <h2 class="modal-title" style="font-size:28px;margin:4px 0;color:${summary.victory ? '#ffd757' : '#ff6b7d'}">
              ${summary.victory ? `🏆 ${t('深渊征服 · 完美通关！', 'Victory! Abyss Conquered!')}` : `💀 ${t('陨落深渊 · 挑战失败', 'Defeated in the Abyss')}`}
            </h2>
            <div class="card-sub">${summary.heroName} · ${summary.mapName} · ${summary.difficultyName}</div>
          </div>

          ${unlockedBannerHtml}

          <div class="gameover-rewards-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="color:#e4bdff;">📜 ${t('本局任务与悬赏魂晶结算', 'Quest & Bounty Soul Shards Earned')}</strong>
              <span class="soul-pill" style="padding:4px 11px;">💎 +${summary.soulShardsEarned}</span>
            </div>
            <div class="rewards-list">${rewardsListHtml}</div>
          </div>

          <div class="summary-grid four-col">
            <div class="summary-tile"><div class="card-sub">${t('抵达波次', 'Wave')}</div><div class="val">${summary.waveReached}${summary.totalWaves < 900 ? `/${summary.totalWaves}` : '♾️'}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('击杀 / 精英', 'Kills / Elites')}</div><div class="val">${summary.kills}/${summary.elitesKilled}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('最高连杀', 'Max Combo')}</div><div class="val">${summary.maxCombo}x</div></div>
            <div class="summary-tile"><div class="card-sub">${t('战斗时长', 'Time')}</div><div class="val">${timeStr}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('总伤害', 'Total DMG')}</div><div class="val">${Math.round(summary.damageDealt).toLocaleString()}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('总金币', 'Gold Earned')}</div><div class="val">${summary.goldEarned}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('未捡损失金币', 'Gold Lost')}</div><div class="val" style="color:${summary.totalGoldLost > 0 ? '#ff6b7d' : '#6bffab'}">-${summary.totalGoldLost}</div></div>
            <div class="summary-tile"><div class="card-sub">${t('平均拾取率', 'Pickup Rate')}</div><div class="val" style="color:${summary.avgPickupRatePct >= 85 ? '#6bffab' : '#ffd54a'}">${summary.avgPickupRatePct}%</div></div>
          </div>

          <div style="margin-bottom:16px;">
            ${renderDamageBreakdownHtml(summary.damageBySource, t('⚔️ 全程伤害构成排行', '⚔️ Full-Run Damage Breakdown'))}
          </div>

          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            ${summary.canContinueEndless ? `<button class="btn btn-primary" id="btn-over-endless" style="background:linear-gradient(180deg,#d882ff,#7a26d6);border-color:#f0c4ff;color:#fff;">♾️ ${t(`继续无尽深渊 (第 ${summary.waveReached + 1} 波+)`, `Continue Endless (Wave ${summary.waveReached + 1}+)`)}</button>` : ''}
            <button class="btn btn-primary" id="btn-over-restart">⚔️ ${t('再来一局', 'Play Again')}</button>
            <button class="btn btn-gold" id="btn-over-quests">📜 ${t('查看任务', 'Quests')}</button>
            <button class="btn btn-soul" id="btn-over-talents">✨ ${t('魂晶天赋', 'Talents')}</button>
            <button class="btn" id="btn-over-menu">🏛️ ${t('返回大厅', 'Lobby')}</button>
            <button class="btn" id="btn-over-home">🏠 ${t('返回主页', 'Home')}</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-over-endless')?.addEventListener('click', () => this.actions.onContinueEndless());
    this.root.querySelector('#btn-over-restart')?.addEventListener('click', () => this.actions.onRestartRun());
    this.root.querySelector('#btn-over-menu')?.addEventListener('click', () => this.actions.onQuitToMenu());
    this.root.querySelector('#btn-over-home')?.addEventListener('click', () => this.actions.onGoHome());
    this.root.querySelector('#btn-over-quests')?.addEventListener('click', () => {
      this.activeSubModal = 'quests';
      this.actions.onQuitToMenu();
    });
    this.root.querySelector('#btn-over-talents')?.addEventListener('click', () => {
      this.activeSubModal = 'talents';
      this.actions.onQuitToMenu();
    });
  }
}
