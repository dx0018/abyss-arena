import { Capacitor } from '@capacitor/core';

export type BuildPlatform = 'web' | 'android' | 'steam';

const envMap = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const envPlatform = (envMap.VITE_PLATFORM ?? '').trim().toLowerCase();
const envAdsenseClient = (envMap.VITE_ADSENSE_CLIENT ?? '').trim();
const envAdmobRewardedId = (envMap.VITE_ADMOB_REWARDED_ID ?? '').trim();

/** Official Google AdMob Android Test Rewarded Video Unit ID (safe for dev & QA) */
export const GOOGLE_TEST_ADMOB_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

export function getBuildPlatform(): BuildPlatform {
  if (envPlatform === 'steam') return 'steam';
  if (envPlatform === 'android' || Capacitor.isNativePlatform()) return 'android';
  return 'web';
}

/** Steam builds strictly disable all rewarded ads (buy-to-play policy compliance). */
export function isAdsEnabled(): boolean {
  return getBuildPlatform() !== 'steam';
}

/**
 * 广告配置中心（三端自适应）：
 * - Android APK / Play Store：使用原生 Google AdMob（无需域名或 Hosting！）
 *   上架前将 ADMOB_REWARDED_AD_UNIT_ID 替换为你在 AdMob 后台创建的真实激励视频广告单元 ID，
 *   同时将 android/app/src/main/AndroidManifest.xml 中的 APPLICATION_ID 替换为真实应用 ID，
 *   并将 ADMOB_TEST_MODE 改为 false。
 * - Web 网页测试版：保留内置演示模拟播放器（可选配置 AdSense H5 Games Ads），方便快速测试全流程逻辑。
 * - Steam PC 版：设置 VITE_PLATFORM=steam 构建时自动隐藏全部广告入口。
 */
export const AD_CONFIG = {
  /** Android 原生 Google AdMob 激励视频广告单元 ID（未配置时自动使用 Google 官方测试 ID） */
  ADMOB_REWARDED_AD_UNIT_ID: envAdmobRewardedId || GOOGLE_TEST_ADMOB_REWARDED_ID,
  /** Android AdMob 测试模式开关（开发/真机测试保持 true，提交 Google Play 正式版前改为 false） */
  ADMOB_TEST_MODE: !envAdmobRewardedId || envAdmobRewardedId === GOOGLE_TEST_ADMOB_REWARDED_ID,

  /** Web 端可选 Google AdSense Publisher ID (ca-pub-xxxxxxxxxxxxxxxx) */
  ADSENSE_PUBLISHER_ID: envAdsenseClient,
  /** Web 端测试模式开关 */
  ADSENSE_TEST_MODE: true,
  /** Web 端演示模拟激励广告的倒计时秒数 */
  DEMO_AD_DURATION_SEC: 5
};

/** 复活与激励广告平衡规则 */
export const MONETIZATION_RULES = {
  MAX_REVIVES_PER_RUN: 2,
  REVIVE_INVULN_SEC: 3.5,
  SHOP_AD_GOLD_BASE: 20,
  SHOP_AD_GOLD_PER_WAVE: 4,
  DAILY_TALENT_AD_SHARDS_LIMIT: 5,
  DAILY_TALENT_AD_SHARDS_AMOUNT: 25,
  DAILY_TALENT_FREE_UPGRADE_LIMIT: 2
};
