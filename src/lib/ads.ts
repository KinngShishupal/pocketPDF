/**
 * Google AdMob for 1TapPDF.
 *
 * - Ads only run in development/production builds. Expo Go doesn't include the
 *   native AdMob module, so every helper here quietly does nothing there.
 * - On launch the Google UMP consent form is shown where the law requires it
 *   (EEA/UK/Switzerland, some US states); ads are only requested once consent
 *   allows it.
 * - Placements are kept away from working screens (camera, signature pad, page
 *   editor) to avoid accidental taps: one labeled banner on Home, Files and the
 *   result screen, plus a capped interstitial when leaving the result screen.
 */
import { Platform } from 'react-native';

type AdsModule = typeof import('react-native-google-mobile-ads');

let ads: AdsModule | null = null;
try {
  // Throws in Expo Go because the native module isn't there.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ads = require('react-native-google-mobile-ads') as AdsModule;
} catch {
  ads = null;
}

/**
 * Real AdMob ad unit IDs for 1TapPDF. Leave empty until you create them in
 * AdMob: debug builds use Google's test ads, and release builds show no ads
 * while these are empty. Also replace the test App IDs in app.json
 * (react-native-google-mobile-ads plugin) before a release build.
 */
const PRODUCTION_AD_UNITS = {
  banner: Platform.select({ android: 'ca-app-pub-8284285672679424/6383042417', ios: '', default: '' }),
  interstitial: Platform.select({ android: 'ca-app-pub-8284285672679424/4686817369', ios: '', default: '' }),
};

/** Minimum finished tasks (saved PDFs) between two interstitials. */
const TASKS_BETWEEN_INTERSTITIALS = 2;
/** Minimum time between two interstitials. */
const MIN_INTERSTITIAL_GAP_MS = 3 * 60 * 1000;

export const adRequestOptions = {};

export function getAdsModule(): AdsModule | null {
  return ads;
}

function unitId(kind: 'banner' | 'interstitial'): string | null {
  if (!ads) return null;
  if (__DEV__) return kind === 'banner' ? ads.TestIds.ADAPTIVE_BANNER : ads.TestIds.INTERSTITIAL;
  return PRODUCTION_AD_UNITS[kind] || null;
}

// ---------- Readiness (consent + SDK init) ----------

let ready = false;
let privacyOptionsRequired = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function setReady() {
  ready = true;
  notify();
}

/** True once consent allows ads and the SDK is initialized. */
export function adsReady() {
  return ready;
}

/** Subscribe to readiness and privacy-options changes. */
export function subscribeAdsReady(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getBannerUnitId(): string | null {
  return unitId('banner');
}

let started = false;

/** Call once at app start. Gathers consent where required, then starts the SDK. */
export async function initAds() {
  if (!ads || started) return;
  started = true;
  try {
    const info = await ads.AdsConsent.gatherConsent().catch(() => ads!.AdsConsent.getConsentInfo());
    privacyOptionsRequired = info.privacyOptionsRequirementStatus === ads.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
    notify();
    if (!info.canRequestAds) return;
    await ads.default().initialize();
    setReady();
    preloadInterstitial();
  } catch (error) {
    console.log('Ads init failed:', error);
  }
}

/** True when the user must be offered a way to change their ad consent choice. */
export function isPrivacyOptionsRequired() {
  return privacyOptionsRequired;
}

/** Re-opens the consent form so the user can change their choice. */
export async function showAdPrivacyOptions() {
  if (!ads) return;
  try {
    const info = await ads.AdsConsent.showPrivacyOptionsForm();
    if (info.canRequestAds && !ready) {
      await ads.default().initialize();
      setReady();
      preloadInterstitial();
    }
  } catch {
    // Form unavailable (offline etc.); nothing to do.
  }
}

// ---------- Interstitial ----------

type Interstitial = ReturnType<AdsModule['InterstitialAd']['createForAdRequest']>;

let interstitial: Interstitial | null = null;
let interstitialLoaded = false;
let tasksSinceInterstitial = 0;
let lastInterstitialAt = 0;
const countedDocs = new Set<string>();

function preloadInterstitial() {
  const id = unitId('interstitial');
  if (!ads || !id || interstitial) return;

  interstitial = ads.InterstitialAd.createForAdRequest(id, adRequestOptions);
  interstitial.addAdEventListener(ads.AdEventType.LOADED, () => {
    interstitialLoaded = true;
  });
  interstitial.addAdEventListener(ads.AdEventType.CLOSED, () => {
    interstitialLoaded = false;
    interstitial?.load();
  });
  interstitial.addAdEventListener(ads.AdEventType.ERROR, () => {
    interstitialLoaded = false;
    // Try again later instead of hammering the network.
    setTimeout(() => interstitial?.load(), 60 * 1000);
  });
  interstitial.load();
}

/** Call when a task finishes and its result screen opens (counted once per document). */
export function recordTaskCompleted(docId: string) {
  if (countedDocs.has(docId)) return;
  countedDocs.add(docId);
  tasksSinceInterstitial += 1;
}

/**
 * Shows an interstitial if one is loaded and the frequency cap allows it, then
 * runs `next` once the ad closes (or immediately when no ad is shown).
 * Only call this at a natural break: the user leaving the result screen.
 */
export function showInterstitialThen(next: () => void) {
  const due =
    ads &&
    interstitial &&
    interstitialLoaded &&
    tasksSinceInterstitial >= TASKS_BETWEEN_INTERSTITIALS &&
    Date.now() - lastInterstitialAt >= MIN_INTERSTITIAL_GAP_MS;
  if (!due || !ads || !interstitial) {
    next();
    return;
  }

  tasksSinceInterstitial = 0;
  lastInterstitialAt = Date.now();
  interstitialLoaded = false;
  const off = interstitial.addAdEventListener(ads.AdEventType.CLOSED, () => {
    off();
    next();
  });
  interstitial.show().catch(() => {
    off();
    next();
  });
}
