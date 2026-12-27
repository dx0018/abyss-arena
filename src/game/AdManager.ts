import { AD_CONFIG, MONETIZATION_RULES } from './AdConfig';
import { GameSettings, getSettings } from './SettingsManager';
import { sound } from './SoundEngine';
import { t } from './i18n';

interface AdPlacementConfig {
  preloadAdBreaks?: 'on' | 'auto';
  sound?: 'on' | 'off';
  onReady?: () => void;
}

interface AdBreakPlacementInfo {
  breakType: string;
  breakName: string;
  breakFormat: string;
  breakStatus:
    | 'notReady'
    | 'timeout'
    | 'invalid'
    | 'error'
    | 'noAdPreloaded'
    | 'frequencyCapped'
    | 'ignored'
    | 'other'
    | 'dismissed'
    | 'viewed';
}

interface AdBreakOptions {
  type: 'reward' | 'start' | 'pause' | 'next' | 'browse';
  name: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: AdBreakPlacementInfo) => void;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    adBreak?: (o: AdBreakOptions) => void;
    adConfig?: (o: AdPlacementConfig) => void;
  }
}

export interface RewardedAdRequest {
  placementName: string;
  title: string;
  rewardText: string;
  onPause?: () => void;
  onResume?: () => void;
}

export interface RewardedAdResult {
  rewarded: boolean;
  status: 'viewed' | 'dismissed' | 'unavailable' | 'error';
  provider: 'google_h5' | 'demo';
}

export interface AdProviderStatus {
  mode: 'google_h5' | 'demo';
  publisherId: string;
  testMode: boolean;
  sdkReady: boolean;
  totalAdsWatched: number;
}

interface DailyAdQuota {
  dateKey: string;
  talentShardAdsUsed: number;
  talentFreeUpgradeAdsUsed: number;
  totalAdsWatched: number;
}

const DAILY_AD_STORAGE_KEY = 'abyss_arena_ad_quota_v1';

function todayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadDailyQuota(): DailyAdQuota {
  const today = todayKey();
  try {
    const raw = localStorage.getItem(DAILY_AD_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<DailyAdQuota>;
      const total = typeof p.totalAdsWatched === 'number' ? p.totalAdsWatched : 0;
      if (p.dateKey === today) {
        return {
          dateKey: today,
          talentShardAdsUsed: typeof p.talentShardAdsUsed === 'number' ? p.talentShardAdsUsed : 0,
          talentFreeUpgradeAdsUsed:
            typeof p.talentFreeUpgradeAdsUsed === 'number' ? p.talentFreeUpgradeAdsUsed : 0,
          totalAdsWatched: total
        };
      }
      return {
        dateKey: today,
        talentShardAdsUsed: 0,
        talentFreeUpgradeAdsUsed: 0,
        totalAdsWatched: total
      };
    }
  } catch {
    // ignore storage error
  }
  return {
    dateKey: today,
    talentShardAdsUsed: 0,
    talentFreeUpgradeAdsUsed: 0,
    totalAdsWatched: 0
  };
}

function saveDailyQuota(q: DailyAdQuota): void {
  try {
    localStorage.setItem(DAILY_AD_STORAGE_KEY, JSON.stringify(q));
  } catch {
    // ignore storage error
  }
}

class AdManager {
  private initialized = false;
  private sdkReady = false;
  private adPlaying = false;
  private quota: DailyAdQuota = loadDailyQuota();

  private hasValidGoogleClient(): boolean {
    return /^ca-pub-\d{10,}$/.test(AD_CONFIG.ADSENSE_PUBLISHER_ID);
  }

  public init(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.quota = loadDailyQuota();

    if (this.hasValidGoogleClient()) {
      this.injectGoogleH5AdsSdk(AD_CONFIG.ADSENSE_PUBLISHER_ID, AD_CONFIG.ADSENSE_TEST_MODE);
    }

    window.addEventListener('abyss-settings-changed', (ev: Event) => {
      const s = (ev as CustomEvent<GameSettings>).detail ?? getSettings();
      if (this.hasValidGoogleClient() && typeof window.adConfig === 'function') {
        try {
          window.adConfig({ sound: s.muted ? 'off' : 'on' });
        } catch {
          // ignore
        }
      }
    });
  }

  private injectGoogleH5AdsSdk(clientId: string, testMode: boolean): void {
    window.adsbygoogle = window.adsbygoogle || [];
    if (typeof window.adBreak !== 'function') {
      window.adBreak = (o: AdBreakOptions) => {
        window.adsbygoogle!.push(o);
      };
    }
    if (typeof window.adConfig !== 'function') {
      window.adConfig = (o: AdPlacementConfig) => {
        window.adsbygoogle!.push(o);
      };
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-abyss-adsense="1"]');
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.dataset.abyssAdsense = '1';
      if (testMode) {
        script.setAttribute('data-adbreak-test', 'on');
      }
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
      script.onload = () => {
        this.sdkReady = true;
      };
      document.head.appendChild(script);
    }

    try {
      window.adConfig({
        preloadAdBreaks: 'on',
        sound: getSettings().muted ? 'off' : 'on',
        onReady: () => {
          this.sdkReady = true;
        }
      });
    } catch {
      // ignore
    }
  }

  public getStatus(): AdProviderStatus {
    this.quota = loadDailyQuota();
    return {
      mode: this.hasValidGoogleClient() ? 'google_h5' : 'demo',
      publisherId: AD_CONFIG.ADSENSE_PUBLISHER_ID,
      testMode: AD_CONFIG.ADSENSE_TEST_MODE,
      sdkReady: this.sdkReady,
      totalAdsWatched: this.quota.totalAdsWatched
    };
  }

  public getDailyTalentShardAdsLeft(): number {
    this.quota = loadDailyQuota();
    return Math.max(0, MONETIZATION_RULES.DAILY_TALENT_AD_SHARDS_LIMIT - this.quota.talentShardAdsUsed);
  }

  public consumeDailyTalentShardAd(): void {
    this.quota = loadDailyQuota();
    this.quota.talentShardAdsUsed += 1;
    saveDailyQuota(this.quota);
  }

  public getDailyTalentFreeUpgradeAdsLeft(): number {
    this.quota = loadDailyQuota();
    return Math.max(
      0,
      MONETIZATION_RULES.DAILY_TALENT_FREE_UPGRADE_LIMIT - this.quota.talentFreeUpgradeAdsUsed
    );
  }

  public consumeDailyTalentFreeUpgradeAd(): void {
    this.quota = loadDailyQuota();
    this.quota.talentFreeUpgradeAdsUsed += 1;
    saveDailyQuota(this.quota);
  }

  private recordAdWatched(): void {
    this.quota = loadDailyQuota();
    this.quota.totalAdsWatched += 1;
    saveDailyQuota(this.quota);
  }

  /**
   * 展示激励视频广告（严格遵循 Google H5 Games Ads Ad Placement API 规范）：
   * - 仅由玩家主动点击触发（Opt-in）
   * - 播放期间强制静音游戏音频并暂停游戏（beforeAd）
   * - 完整看完触发 adViewed 才发放奖励；提前关闭触发 adDismissed 不发放奖励
   * - 结束时无论成败均恢复音频与游戏状态（adBreakDone）
   */
  public showRewardedAd(req: RewardedAdRequest): Promise<RewardedAdResult> {
    if (this.adPlaying) {
      return Promise.resolve({
        rewarded: false,
        status: 'unavailable',
        provider: this.hasValidGoogleClient() ? 'google_h5' : 'demo'
      });
    }

    this.init();
    this.adPlaying = true;

    if (this.hasValidGoogleClient() && typeof window.adBreak === 'function') {
      return this.runGoogleH5RewardedAd(req);
    }
    return this.runDemoRewardedAdOverlay(req);
  }

  private runGoogleH5RewardedAd(req: RewardedAdRequest): Promise<RewardedAdResult> {
    return new Promise((resolve) => {
      let settled = false;
      let viewed = false;
      let dismissed = false;

      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        sound.setAdMute(false);
        req.onResume?.();
        this.adPlaying = false;
        if (result.rewarded) this.recordAdWatched();
        resolve(result);
      };

      const safetyTimer = window.setTimeout(() => {
        finish({ rewarded: false, status: 'unavailable', provider: 'google_h5' });
      }, 7000);

      try {
        window.adBreak!({
          type: 'reward',
          name: req.placementName,
          beforeAd: () => {
            window.clearTimeout(safetyTimer);
            sound.setAdMute(true);
            req.onPause?.();
          },
          beforeReward: (showAdFn) => {
            window.clearTimeout(safetyTimer);
            // Player already clicked explicit Rewarded Ad opt-in CTA in game UI
            showAdFn();
          },
          adDismissed: () => {
            dismissed = true;
          },
          adViewed: () => {
            viewed = true;
          },
          adBreakDone: (info) => {
            if (viewed || info?.breakStatus === 'viewed') {
              finish({ rewarded: true, status: 'viewed', provider: 'google_h5' });
            } else if (dismissed || info?.breakStatus === 'dismissed') {
              finish({ rewarded: false, status: 'dismissed', provider: 'google_h5' });
            } else {
              finish({ rewarded: false, status: 'unavailable', provider: 'google_h5' });
            }
          }
        });
      } catch {
        finish({ rewarded: false, status: 'error', provider: 'google_h5' });
      }
    });
  }

  /**
   * 尚未填入真实 Google AdSense Publisher ID 时的内置仿真激励广告播放器
   * 完整模拟 Google H5 Ads 的 beforeAd(静音/暂停) -> 倒计时 -> adDismissed(提前退出无奖励) / adViewed(完播发奖) -> adBreakDone 生命周期
   */
  private runDemoRewardedAdOverlay(req: RewardedAdRequest): Promise<RewardedAdResult> {
    return new Promise((resolve) => {
      const totalSec = Math.max(3, AD_CONFIG.DEMO_AD_DURATION_SEC);
      let leftMs = totalSec * 1000;
      let finishedCountdown = false;

      // beforeAd: pause & mute
      sound.setAdMute(true);
      req.onPause?.();

      const overlay = document.createElement('div');
      overlay.id = 'abyss-rewarded-ad-overlay';
      overlay.className = 'ad-sim-overlay';
      overlay.innerHTML = `
        <div class="ad-sim-card">
          <div class="ad-sim-topbar">
            <div class="ad-sim-badge">
              <span class="ad-dot"></span>
              <span>Google H5 Games Ads · ${t('演示模拟模式', 'Preview Simulator')}</span>
            </div>
            <button class="ad-sim-skip-btn" id="ad-sim-close-btn">✕ ${t('跳过（放弃奖励）', 'Skip (No Reward)')}</button>
          </div>

          <div class="ad-sim-stage">
            <div class="ad-sim-ring-wrap">
              <svg class="ad-sim-ring" viewBox="0 0 120 120">
                <circle class="ad-ring-bg" cx="60" cy="60" r="52" />
                <circle class="ad-ring-fg" id="ad-ring-fg" cx="60" cy="60" r="52" />
              </svg>
              <div class="ad-sim-countdown" id="ad-sim-countdown">${totalSec}s</div>
            </div>

            <div class="ad-sim-kicker">REWARDED VIDEO PLACEMENT · ${req.placementName.toUpperCase()}</div>
            <div class="ad-sim-title">${req.title}</div>
            <div class="ad-sim-reward-pill">🎁 ${t('完整观看后获得：', 'Reward on completion: ')}<strong>${req.rewardText}</strong></div>

            <div class="ad-sim-bar-track">
              <div class="ad-sim-bar-fill" id="ad-sim-bar-fill" style="width:0%"></div>
            </div>

            <div class="ad-sim-note" id="ad-sim-note">
              ${t(
                '当前为本地演示模式（游戏音频已自动静音）。填入你的 Google AdSense ca-pub ID 后将自动拉取真实 Google 激励视频广告。',
                'Demo preview mode (game audio auto-muted). Configure your Google AdSense ca-pub ID in AdConfig.ts to serve live Google H5 rewarded ads.'
              )}
            </div>
          </div>

          <div class="ad-sim-footer">
            <button class="btn btn-primary ad-sim-claim-btn" id="ad-sim-claim-btn" disabled>
              ⏳ ${t(`广告播放中 (${totalSec}s)...`, `Watching Ad (${totalSec}s)...`)}
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      const countdownEl = overlay.querySelector<HTMLElement>('#ad-sim-countdown');
      const barFillEl = overlay.querySelector<HTMLElement>('#ad-sim-bar-fill');
      const ringFgEl = overlay.querySelector<SVGCircleElement>('#ad-ring-fg');
      const claimBtn = overlay.querySelector<HTMLButtonElement>('#ad-sim-claim-btn');
      const closeBtn = overlay.querySelector<HTMLButtonElement>('#ad-sim-close-btn');
      const noteEl = overlay.querySelector<HTMLElement>('#ad-sim-note');

      const circumference = 2 * Math.PI * 52;
      if (ringFgEl) {
        ringFgEl.style.strokeDasharray = `${circumference}`;
        ringFgEl.style.strokeDashoffset = `${circumference}`;
      }

      const cleanupAndResolve = (result: RewardedAdResult) => {
        window.clearInterval(timer);
        overlay.remove();
        // adBreakDone: restore audio & game state
        sound.setAdMute(false);
        req.onResume?.();
        this.adPlaying = false;
        if (result.rewarded) this.recordAdWatched();
        resolve(result);
      };

      const startTs = performance.now();
      const timer = window.setInterval(() => {
        const elapsed = performance.now() - startTs;
        leftMs = Math.max(0, totalSec * 1000 - elapsed);
        const pct = Math.min(1, elapsed / (totalSec * 1000));
        const secLeft = Math.ceil(leftMs / 1000);

        if (barFillEl) barFillEl.style.width = `${(pct * 100).toFixed(1)}%`;
        if (ringFgEl) ringFgEl.style.strokeDashoffset = `${(circumference * (1 - pct)).toFixed(1)}`;

        if (leftMs > 0) {
          if (countdownEl) countdownEl.textContent = `${secLeft}s`;
          if (claimBtn) {
            claimBtn.textContent = `⏳ ${t(`广告播放中 (${secLeft}s)...`, `Watching Ad (${secLeft}s)...`)}`;
          }
        } else if (!finishedCountdown) {
          finishedCountdown = true;
          window.clearInterval(timer);
          if (countdownEl) {
            countdownEl.textContent = '✓';
            countdownEl.classList.add('done');
          }
          if (claimBtn) {
            claimBtn.disabled = false;
            claimBtn.classList.add('ready');
            claimBtn.textContent = `🎁 ${t('广告已看完 · 点击领取奖励', 'Ad Complete · Claim Reward')}`;
          }
          if (closeBtn) {
            closeBtn.textContent = `✓ ${t('关闭并领取', 'Close & Claim')}`;
          }
          if (noteEl) {
            noteEl.textContent = t(
              '激励广告播放完成，已触发 adViewed 回调，点击下方按钮即可领取奖励！',
              'Rewarded ad completed (adViewed triggered). Click below to claim your reward!'
            );
          }
        }
      }, 60);

      claimBtn?.addEventListener('click', () => {
        if (!finishedCountdown) return;
        cleanupAndResolve({ rewarded: true, status: 'viewed', provider: 'demo' });
      });

      closeBtn?.addEventListener('click', () => {
        if (finishedCountdown) {
          cleanupAndResolve({ rewarded: true, status: 'viewed', provider: 'demo' });
        } else {
          cleanupAndResolve({ rewarded: false, status: 'dismissed', provider: 'demo' });
        }
      });
    });
  }
}

export const adManager = new AdManager();
