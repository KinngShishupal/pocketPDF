import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { C, isDark } from '@/constants/theme';
import { initAds } from '@/lib/ads';
import { checkForAppUpdate } from '@/lib/app-update';
import { clearPicked } from '@/lib/pickers';

SplashScreen.preventAutoHideAsync();

const base = isDark ? DarkTheme : DefaultTheme;
const theme = {
  ...base,
  colors: { ...base.colors, background: C.bg, card: C.surface, primary: C.accent, text: C.text, border: C.border },
};

export default function RootLayout() {
  useEffect(() => {
    clearPicked();
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});
    SplashScreen.hideAsync();
    initAds();
    checkForAppUpdate();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
    <ThemeProvider value={theme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="result" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}
