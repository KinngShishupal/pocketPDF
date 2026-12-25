import { Alert, Platform } from 'react-native';

import { t } from './i18n';

/**
 * Play Store update prompt.
 *
 * On launch, asks Google Play (In-App Updates API) whether a newer version of
 * the app is published. If so, shows an "Update available" popup; "Update"
 * starts Google's immediate update flow, which downloads, installs and
 * restarts the app. "Later" asks again on the next launch.
 *
 * Only works for installs that came from Google Play (including test tracks).
 * In Expo Go the native module is missing, so this does nothing.
 */
type UpdatesModule = typeof import('expo-in-app-updates');

let updates: UpdatesModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  updates = require('expo-in-app-updates') as UpdatesModule;
} catch {
  updates = null;
}

let checked = false;

export async function checkForAppUpdate() {
  if (checked || !updates || Platform.OS !== 'android' || __DEV__) return;
  checked = true;
  const mod = updates;
  try {
    const info = await mod.checkForUpdate();

    // A background update was already downloaded earlier: just install it.
    if (info.readyToInstall) {
      await mod.completeUpdate();
      return;
    }
    // The user started an update and left the app mid-way: resume it.
    if (info.updateInProgress) {
      await mod.startUpdate(true);
      return;
    }
    if (!info.updateAvailable) return;

    const immediate = info.immediateAllowed !== false;
    Alert.alert(
      t('Update available'),
      t('A new version of 1TapPDF is ready with improvements and fixes. Update now to get the latest features.'),
      [
        { text: t('Later'), style: 'cancel' },
        {
          text: t('Update'),
          onPress: () => {
            mod.startUpdate(immediate).catch(() => {});
          },
        },
      ],
      { cancelable: true },
    );
  } catch {
    // Not installed from Play, offline, or Play services unavailable: skip silently.
  }
}
