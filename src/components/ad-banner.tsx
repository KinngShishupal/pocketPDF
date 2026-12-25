import { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { adRequestOptions, adsReady, getAdsModule, getBannerUnitId, subscribeAdsReady } from '@/lib/ads';
import { t } from '@/lib/i18n';

/**
 * An adaptive AdMob banner in its own labeled strip, so it can't be mistaken
 * for one of the app's tools. Takes no space when ads aren't available (Expo
 * Go, no consent, no ad unit configured, or no ad to show).
 */
export function AdBanner({ style }: { style?: StyleProp<ViewStyle> }) {
  const ready = useSyncExternalStore(subscribeAdsReady, adsReady, adsReady);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const ads = getAdsModule();
  const unitId = getBannerUnitId();

  if (!ads || !unitId || !ready || failed) return null;

  const { BannerAd, BannerAdSize } = ads;

  return (
    <View style={[styles.strip, !loaded && styles.hidden, style]}>
      <Text style={styles.label}>{t('Ad')}</Text>
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={adRequestOptions}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    alignItems: 'center',
    overflow: 'hidden',
    paddingTop: S.xs,
    paddingBottom: S.sm,
    borderRadius: R.md,
    backgroundColor: C.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderStrong,
  },
  // Kept mounted (so the ad can load) but invisible until there is an ad to label.
  hidden: { position: 'absolute', opacity: 0 },
  label: {
    alignSelf: 'flex-start',
    marginLeft: S.md,
    marginBottom: S.xs,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: C.faint,
  },
});
