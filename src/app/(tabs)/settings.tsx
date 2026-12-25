import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Screen, SectionLabel, Txt, tap } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { isPrivacyOptionsRequired, showAdPrivacyOptions, subscribeAdsReady } from '@/lib/ads';
import { t } from '@/lib/i18n';
import { applySettings, settings, type Language, type ThemePref } from '@/lib/settings';
import type { IconName } from '@/lib/tools';

const THEMES: { value: ThemePref; label: string; icon: IconName; swatch: [string, string] }[] = [
  { value: 'system', label: t('System'), icon: 'phone-portrait-outline', swatch: ['#F5F5FA', '#07070F'] },
  { value: 'light', label: t('Light'), icon: 'sunny-outline', swatch: ['#F5F5FA', '#FFFFFF'] },
  { value: 'dark', label: t('Dark'), icon: 'moon-outline', swatch: ['#07070F', '#181828'] },
];

// Language names are always shown in their own script so anyone can find theirs.
const LANGUAGES: { value: Language; name: string; english: string }[] = [
  { value: 'en', name: 'English', english: 'English' },
  { value: 'hi', name: 'हिन्दी', english: 'Hindi' },
];

export default function Settings() {
  const insets = useSafeAreaInsets();
  const [applying, setApplying] = useState(false);
  const privacyRequired = useSyncExternalStore(subscribeAdsReady, isPrivacyOptionsRequired, isPrivacyOptionsRequired);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const change = async (patch: { theme?: ThemePref; language?: Language }) => {
    if ((patch.theme ?? settings.theme) === settings.theme && (patch.language ?? settings.language) === settings.language) return;
    tap();
    setApplying(true);
    try {
      await applySettings(patch);
    } catch {
      setApplying(false);
      Alert.alert(t('Saved'), t('Close and reopen the app to apply this change.'));
    }
  };

  return (
    <Screen>
      <View style={[styles.head, { paddingTop: insets.top + S.lg }]}>
        <Txt variant="display">{t('Settings')}</Txt>
        <Txt variant="caption">{t('Theme, language & more')}</Txt>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Animated.View entering={FadeInDown.duration(400)}>
          <SectionLabel>{t('Theme')}</SectionLabel>
          <View style={styles.themes}>
            {THEMES.map((o) => {
              const active = settings.theme === o.value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => change({ theme: o.value })}
                  style={({ pressed }) => [styles.theme, active && styles.themeActive, pressed && { opacity: 0.85 }]}>
                  <View style={styles.swatch}>
                    <View style={{ flex: 1, backgroundColor: o.swatch[0] }} />
                    <View style={{ flex: 1, backgroundColor: o.swatch[1] }} />
                    <View style={[styles.swatchIcon, { backgroundColor: active ? C.accent : C.surface2 }]}>
                      <Ionicons name={o.icon} size={14} color={active ? '#fff' : C.sub} />
                    </View>
                  </View>
                  <Text style={[styles.themeLabel, active && { color: C.text }]}>{o.label}</Text>
                  <View style={[styles.radio, active && { borderColor: C.accent }]}>{active && <View style={styles.radioDot} />}</View>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(60).duration(400)}>
          <SectionLabel>{t('Language')}</SectionLabel>
          <View style={styles.group}>
            {LANGUAGES.map((l, i) => {
              const active = settings.language === l.value;
              return (
                <Pressable
                  key={l.value}
                  onPress={() => change({ language: l.value })}
                  style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { backgroundColor: C.cardHi }]}>
                  <View style={[styles.langBadge, active && { backgroundColor: C.accent + '26' }]}>
                    <Text style={[styles.langBadgeText, active && { color: C.accent }]}>{l.value === 'en' ? 'A' : 'अ'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt variant="label">{l.name}</Txt>
                    {l.name !== l.english && <Txt variant="caption">{l.english}</Txt>}
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={22} color={C.accent} />}
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        <View style={styles.note}>
          <Ionicons name="refresh-circle-outline" size={16} color={C.faint} />
          <Txt variant="caption" style={{ flex: 1 }}>
            {t('The app restarts for a moment to apply a new theme or language.')}
          </Txt>
        </View>

        <Animated.View entering={FadeInDown.delay(120).duration(400)}>
          <SectionLabel>{t('About')}</SectionLabel>
          <View style={styles.group}>
            {privacyRequired && (
              <Pressable onPress={showAdPrivacyOptions} style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.cardHi }]}>
                <Ionicons name="shield-checkmark-outline" size={20} color={C.sub} />
                <Txt variant="label" style={{ flex: 1 }}>
                  {t('Ad privacy options')}
                </Txt>
                <Ionicons name="chevron-forward" size={18} color={C.faint} />
              </Pressable>
            )}
            <View style={[styles.row, privacyRequired && styles.divider]}>
              <Ionicons name="information-circle-outline" size={20} color={C.sub} />
              <Txt variant="label" style={{ flex: 1 }}>
                {t('Version')}
              </Txt>
              <Txt variant="caption">{version}</Txt>
            </View>
          </View>
        </Animated.View>
      </ScrollView>

      {applying && (
        <View style={styles.applying}>
          <ActivityIndicator color={C.accent} size="large" />
          <Txt variant="label">{t('Applying…')}</Txt>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: S.lg, marginBottom: S.sm },
  body: { paddingHorizontal: S.lg, paddingBottom: 140 },
  themes: { flexDirection: 'row', gap: S.sm },
  theme: {
    flex: 1,
    alignItems: 'center',
    gap: S.sm,
    padding: S.md,
    borderRadius: R.md,
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderColor: C.border,
  },
  themeActive: { borderColor: C.accent, backgroundColor: C.accent + '14' },
  swatch: {
    width: '100%',
    height: 64,
    flexDirection: 'row',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderStrong,
  },
  swatchIcon: {
    position: 'absolute',
    alignSelf: 'center',
    left: '50%',
    top: 18,
    marginLeft: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeLabel: { color: C.sub, fontSize: 14, fontWeight: '700' },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  group: {
    borderRadius: R.lg,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, minHeight: 60, paddingVertical: S.sm },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  langBadge: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface2 },
  langBadgeText: { color: C.sub, fontSize: 16, fontWeight: '800' },
  note: { flexDirection: 'row', alignItems: 'center', gap: S.sm, marginTop: S.md },
  applying: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: S.md,
    backgroundColor: C.bg + 'E6',
  },
});
