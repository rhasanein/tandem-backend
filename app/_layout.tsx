import { Stack } from 'expo-router';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { colors } from '@/constants/theme';
import { GroupProvider } from '@/context/GroupContext';
import { SessionProvider } from '@/context/SessionContext';

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.ground, text: colors.ink },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Onest_400Regular,
    Onest_600SemiBold,
    Onest_700Bold,
  });
  // If the fonts can't load, the app still works with the system one.
  if (!loaded && !error) return null;

  return (
    <SessionProvider>
      <GroupProvider>
        <ThemeProvider value={theme}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            {/* Entry point — you can redirect based on auth status */}
            <Stack.Screen name="index" />

            {/* Login flow */}
            <Stack.Screen name="entry" />

            {/* Tabbed app */}
            <Stack.Screen name="tabs" />
          </Stack>
        </ThemeProvider>
      </GroupProvider>
    </SessionProvider>
  );
}
