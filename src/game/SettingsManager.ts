import { sound } from './SoundEngine';

export type JoystickMode = 'floating' | 'fixed' | 'off';

export interface GameSettings {
  masterVolume: number; // 0..100
  sfxVolume: number; // 0..100
  muted: boolean;
  joystickMode: JoystickMode;
  autoHideJoyOnKeyboard: boolean;
  screenShake: boolean;
  showDamageNumbers: boolean;
}

const SETTINGS_KEY = 'abyss_arena_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 80,
  sfxVolume: 100,
  muted: false,
  joystickMode: 'floating',
  autoHideJoyOnKeyboard: true,
  screenShake: true,
  showDamageNumbers: true
};

let currentSettings: GameSettings = loadSettings();
applySettingsToAudio(currentSettings);

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.masterVolume)))
          : DEFAULT_SETTINGS.masterVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.sfxVolume)))
          : DEFAULT_SETTINGS.sfxVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      joystickMode:
        parsed.joystickMode === 'floating' || parsed.joystickMode === 'fixed' || parsed.joystickMode === 'off'
          ? parsed.joystickMode
          : DEFAULT_SETTINGS.joystickMode,
      autoHideJoyOnKeyboard:
        typeof parsed.autoHideJoyOnKeyboard === 'boolean'
          ? parsed.autoHideJoyOnKeyboard
          : DEFAULT_SETTINGS.autoHideJoyOnKeyboard,
      screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : DEFAULT_SETTINGS.screenShake,
      showDamageNumbers:
        typeof parsed.showDamageNumbers === 'boolean'
          ? parsed.showDamageNumbers
          : DEFAULT_SETTINGS.showDamageNumbers
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function applySettingsToAudio(s: GameSettings): void {
  sound.muted = s.muted;
  sound.masterVolume = s.masterVolume / 100;
  sound.sfxVolume = s.sfxVolume / 100;
}

export function getSettings(): GameSettings {
  return currentSettings;
}

export function updateSettings(patch: Partial<GameSettings>): GameSettings {
  currentSettings = { ...currentSettings, ...patch };
  applySettingsToAudio(currentSettings);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('abyss-settings-changed', { detail: currentSettings }));
  return currentSettings;
}
