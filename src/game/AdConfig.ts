/**
 * Google AdSense · H5 Games Ads (Ad Placement API) 配置中心
 *
 * 接入真实 Google 激励广告步骤：
 * 1. 准备独立顶级域名（如 abyssarena.com）并绑定 GitHub Pages，根目录放置 ads.txt
 * 2. 申请通过 Google AdSense 账号，并申请开通 H5 Games Ads (Beta) 权限
 * 3. 将下方 ADSENSE_PUBLISHER_ID 改为你的真实 Publisher ID（例如 'ca-pub-1234567890123456'）
 *    或通过构建环境变量 VITE_ADSENSE_CLIENT 注入
 * 4. 在测试域名验证通过后，将 ADSENSE_TEST_MODE 设为 false 正式上线
 */
const envClient =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ADSENSE_CLIENT ?? '';

export const AD_CONFIG = {
  /** 填入真实 Google AdSense Publisher ID (ca-pub-xxxxxxxxxxxxxxxx) 后自动启用 Google H5 Games Ads SDK */
  ADSENSE_PUBLISHER_ID: envClient.trim(),
  /** 开发与审核测试阶段设为 true（会附加 data-adbreak-test="on"，避免触发无效流量封号） */
  ADSENSE_TEST_MODE: true,
  /** 未配置真实 Publisher ID 时，内置仿真激励广告播放器的倒计时秒数 */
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
