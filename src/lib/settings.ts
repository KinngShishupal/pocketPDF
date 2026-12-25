import { reloadAppAsync } from 'expo';
import { File, Paths } from 'expo-file-system';
import { DevSettings } from 'react-native';

/**
 * App preferences, read synchronously once when the JS bundle loads.
 *
 * Colors and text are baked into styles and constants at module load, so a
 * change is applied by saving it and reloading the app (see `applySettings`).
 * This module must not import theme or i18n: both read it while loading.
 */
export type ThemePref = 'system' | 'light' | 'dark';
export type Language = 'en' | 'hi';
export type Settings = { theme: ThemePref; language: Language };

const DEFAULTS: Settings = { theme: 'system', language: 'en' };
const file = new File(Paths.document, 'settings.json');

function read(): Settings {
  try {
    if (!file.exists) return DEFAULTS;
    const raw = JSON.parse(file.textSync()) as Partial<Settings>;
    return {
      theme: raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system' ? raw.theme : DEFAULTS.theme,
      language: raw.language === 'hi' || raw.language === 'en' ? raw.language : DEFAULTS.language,
    };
  } catch {
    return DEFAULTS;
  }
}

/** The preferences this run of the app started with. */
export const settings: Readonly<Settings> = read();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Saves a change and reloads the app so every screen picks it up. If no
 * reload happens (Expo Go can resolve `reloadAppAsync` without reloading),
 * falls back to React Native's dev reload, then throws so the caller can ask
 * the user to reopen the app. The change is saved either way.
 */
export async function applySettings(patch: Partial<Settings>) {
  const next = { ...settings, ...patch };
  if (!file.exists) file.create();
  file.writeSync(JSON.stringify(next));

  reloadAppAsync('Settings changed').catch(() => {});
  await wait(1500);

  // Still running: the native reload didn't happen.
  if (__DEV__) {
    DevSettings.reload('Settings changed');
    await wait(1500);
  }
  throw new Error('App did not reload');
}
