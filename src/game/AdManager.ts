import { Capacitor } from '@capacitor/core';
import { AdMob, RewardAdOptions } from '@capacitor-community/admob';
import { AD_CONFIG, getBuildPlatform, isAdsEnabled, MONETIZATION_RULES } from './AdConfig';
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
  provider: 'admob_native' | 'google_h5' | 'demo' | 'disabled';
}

export interface AdProviderStatus {
  mode: 'admob_native' | 'google_h5' | 'demo' | 'disabled';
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
  private admobPrepared = false;
  private admobPreparing = false;
  private quota: DailyAdQuota = loadDailyQuota();

  private isNativeAndroid(): boolean {
    return Capacitor.isNativePlatform() && getBuildPlatform() === 'android';
  }

  private hasValidGoogleClient(): boolean {
    return /^ca-pub-\d{10,}$/.test(AD_CONFIG.ADSENSE_PUBLISHER_ID);
  }

  public init(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.quota = loadDailyQuota();

    if (!isAdsEnabled()) return;

    if (this.isNativeAndroid()) {
      void this.initNativeAdMob();
      return;
    }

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

  private async initNativeAdMob(): Promise<void> {
    try {
      await AdMob.initialize({
        initializeForTesting: AD_CONFIG.ADMOB_TEST_MODE
      });
      this.sdkReady = true;
      void this.preloadNativeRewardedAd();
    } catch (err) {
      console.warn('[AdManager] Native AdMob init failed:', err);
      this.sdkReady = false;
    }
  }

  private async preloadNativeRewardedAd(): Promise<boolean> {
    if (!this.isNativeAndroid() || this.admobPreparing) return this.admobPrepared;
    if (this.admobPrepared) return true;
    this.admobPreparing = true;
    try {
      const options: RewardAdOptions = {
        adId: AD_CONFIG.ADMOB_REWARDED_AD_UNIT_ID,
        isTesting: AD_CONFIG.ADMOB_TEST_MODE
      };
      await AdMob.prepareRewardVideoAd(options);
      this.admobPrepared = true;
      return true;
    } catch (err) {
      console.warn('[AdManager] AdMob prepareRewardVideoAd failed:', err);
      this.admobPrepared = false;
      return false;
    } finally {
      this.admobPreparing = false;
    }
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
    if (!isAdsEnabled()) {
      return {
        mode: 'disabled',
        publisherId: '',
        testMode: false,
        sdkReady: false,
        totalAdsWatched: this.quota.totalAdsWatched
      };
    }
    if (this.isNativeAndroid()) {
      return {
        mode: 'admob_native',
        publisherId: AD_CONFIG.ADMOB_REWARDED_AD_UNIT_ID,
        testMode: AD_CONFIG.ADMOB_TEST_MODE,
        sdkReady: this.sdkReady,
        totalAdsWatched: this.quota.totalAdsWatched
      };
    }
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
   * 展示激励视频广告（三端自动适配）：
   * - Android 原生：调用 Google AdMob 激励视频 SDK（绝不弹出网页模拟广告）
   * - Web 网页版：已配 AdSense 用 H5 Ads，否则走内置演示模拟器方便测试流程
   * - Steam PC 版：禁用广告直接返回 unavailable
   */
  public showRewardedAd(req: RewardedAdRequest): Promise<RewardedAdResult> {
    if (!isAdsEnabled()) {
      return Promise.resolve({
        rewarded: false,
        status: 'unavailable',
        provider: 'disabled'
      });
    }

    if (this.adPlaying) {
      return Promise.resolve({
        rewarded: false,
        status: 'unavailable',
        provider: this.isNativeAndroid() ? 'admob_native' : this.hasValidGoogleClient() ? 'google_h5' : 'demo'
      });
    }

    this.init();
    this.adPlaying = true;

    if (this.isNativeAndroid()) {
      return this.runNativeAdMobRewardedAd(req);
    }

    if (this.hasValidGoogleClient() && typeof window.adBreak === 'function') {
      return this.runGoogleH5RewardedAd(req);
    }
    return this.runDemoRewardedAdOverlay(req);
  }

  private async runNativeAdMobRewardedAd(req: RewardedAdRequest): Promise<RewardedAdResult> {
    sound.setAdMute(true);
    req.onPause?.();
    try {
      if (!this.sdkReady) {
        await this.initNativeAdMob();
      }
      const ready = await this.preloadNativeRewardedAd();
      if (!ready) {
        return { rewarded: false, status: 'unavailable', provider: 'admob_native' };
      }

      this.admobPrepared = false;
      const reward = await AdMob.showRewardVideoAd();
      const granted = Boolean(reward && (typeof reward.amount !== 'number' || reward.amount > 0));
      if (granted) {
        this.recordAdWatched();
        return { rewarded: true, status: 'viewed', provider: 'admob_native' };
      }
      return { rewarded: false, status: 'dismissed', provider: 'admob_native' };
    } catch (err) {
      console.warn('[AdManager] AdMob showRewardVideoAd error:', err);
      return { rewarded: false, status: 'dismissed', provider: 'admob_native' };
    } finally {
      sound.setAdMute(false);
      req.onResume?.();
      this.adPlaying = false;
      // Preload the next rewarded video in the background for instant playback
      void this.preloadNativeRewardedAd();
    }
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
   * 网页测试用内置仿真激励广告播放器（仅 Web 预览模式使用，Android APK 原生走 AdMob）
   */
  private runDemoRewardedAdOverlay(req: RewardedAdRequest): Promise<RewardedAdResult> {
    return new Promise((resolve) => {
      const totalSec = Math.max(3, AD_CONFIG.DEMO_AD_DURATION_SEC);
      let leftMs = totalSec * 1000;
      let finishedCountdown = false;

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
              <span>Web Test Ads · ${t('网页测试模拟模式', 'Web Preview Simulator')}</span>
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
                '当前为网页测试模拟模式（游戏音频已自动静音）。打包 Android APK 后将自动调用原生 Google AdMob 激励广告。',
                'Web test simulator (game audio auto-muted). Native Android builds automatically use Google AdMob rewarded ads.'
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
              '激励广告播放完成，点击下方按钮即可领取奖励！',
              'Rewarded ad completed. Click below to claim your reward!'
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
