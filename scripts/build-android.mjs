import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const androidDir = path.join(rootDir, 'android');

const args = new Set(process.argv.slice(2));
const syncOnly = args.has('--sync-only');
const buildAab = args.has('--aab');
const buildApk = args.has('--apk') || (!syncOnly && !buildAab);

function run(cmd, opts = {}) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, {
    cwd: rootDir,
    stdio: 'inherit',
    ...opts
  });
}

function ensureAndroidSdk() {
  const localPropsPath = path.join(androidDir, 'local.properties');
  let sdkDir = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '';

  if (!sdkDir && process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const candidate = path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
    if (fs.existsSync(candidate)) sdkDir = candidate;
  } else if (!sdkDir && process.platform === 'darwin') {
    const candidate = path.join(os.homedir(), 'Library', 'Android', 'sdk');
    if (fs.existsSync(candidate)) sdkDir = candidate;
  } else if (!sdkDir) {
    const candidate = path.join(os.homedir(), 'Android', 'Sdk');
    if (fs.existsSync(candidate)) sdkDir = candidate;
  }

  if (sdkDir && !fs.existsSync(localPropsPath)) {
    const escaped = sdkDir.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
    fs.writeFileSync(localPropsPath, `sdk.dir=${escaped}\n`, 'utf8');
    console.log(`[Android] Auto-generated android/local.properties -> ${sdkDir}`);
  }

  return sdkDir;
}

function ensureJava21() {
  const candidates = [];
  if (process.platform === 'win32') {
    if (process.env.ProgramFiles) {
      candidates.push(path.join(process.env.ProgramFiles, 'Android', 'Android Studio', 'jbr'));
    }
    if (process.env.LOCALAPPDATA) {
      candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Android Studio', 'jbr'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Android Studio.app/Contents/jbr/Contents/Home');
  } else {
    candidates.push('/opt/android-studio/jbr', '/usr/lib/jvm/java-21-openjdk-amd64');
  }

  // If JAVA_HOME already points to Java 21+, keep it
  const javaBin = process.platform === 'win32' ? 'java.exe' : 'java';
  if (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, 'bin', javaBin))) {
    try {
      const out = execSync(`"${path.join(process.env.JAVA_HOME, 'bin', javaBin)}" -version 2>&1`, { encoding: 'utf8' });
      const m = out.match(/version "(\d+)/);
      if (m && Number(m[1]) >= 21) return process.env.JAVA_HOME;
    } catch {
      // fall through to candidates
    }
  }

  for (const dir of candidates) {
    const exe = path.join(dir, 'bin', javaBin);
    if (fs.existsSync(exe)) {
      console.log(`[Android] Auto-detected Java 21 JBR -> ${dir}`);
      return dir;
    }
  }
  return process.env.JAVA_HOME || '';
}

const env = { ...process.env, VITE_PLATFORM: 'android' };
const sdkDir = ensureAndroidSdk();
if (sdkDir) {
  env.ANDROID_HOME = sdkDir;
  env.ANDROID_SDK_ROOT = sdkDir;
}
const javaHome = ensureJava21();
if (javaHome) {
  env.JAVA_HOME = javaHome;
  env.PATH = `${path.join(javaHome, 'bin')}${path.delimiter}${env.PATH || ''}`;
}

// 1. Build web bundle with Android platform flag
run('npm run build', { env });

// 2. Sync dist + native plugins into android/
run('npx cap sync android', { env });

if (syncOnly) {
  console.log('\n[Android] Sync complete.');
  process.exit(0);
}

const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
const keystorePath = path.join(androidDir, 'keystore.properties');
if (fs.existsSync(keystorePath)) {
  console.log('[Android] Using Release Keystore from android/keystore.properties');
} else {
  console.log('[Android] No android/keystore.properties found — signing with debug keystore (fine for local sideload testing; add keystore.properties for Google Play upload).');
}

const tasks = [];
if (buildApk) tasks.push('assembleRelease');
if (buildAab) tasks.push('bundleRelease');

run(`${gradlew} ${tasks.join(' ')}`, { cwd: androidDir, env });

if (buildApk) {
  const apkPath = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (fs.existsSync(apkPath)) {
    const mb = (fs.statSync(apkPath).size / (1024 * 1024)).toFixed(2);
    console.log(`\n[Android] APK ready: ${apkPath} (${mb} MB)`);
  }
}

if (buildAab) {
  const aabPath = path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
  if (fs.existsSync(aabPath)) {
    const mb = (fs.statSync(aabPath).size / (1024 * 1024)).toFixed(2);
    console.log(`\n[Android] AAB (Google Play) ready: ${aabPath} (${mb} MB)`);
  }
}
