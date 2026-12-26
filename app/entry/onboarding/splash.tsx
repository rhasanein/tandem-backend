import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import LogoCircles from '@/components/LogoCircles';
import Text from '@/components/Text';
import { colors } from '@/constants/theme';
import { homeRoute, useSession } from '@/context/SessionContext';

export default function SplashScreen() {
  const router = useRouter();
  const session = useSession();
  const { width } = useWindowDimensions();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  const next = shown && session.ready ? homeRoute(session) : null;
  useEffect(() => {
    if (next) router.replace(next);
  }, [next, router]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <LogoCircles size={Math.min((width - 40) / 3.44, 130)} animated />
      <Text variant="hero" style={styles.title}>
        Tandem
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    backgroundColor: colors.ink,
  },
  title: { fontSize: 54, lineHeight: 62, color: colors.surface },
});
