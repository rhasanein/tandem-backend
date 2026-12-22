import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { homeRoute, useSession } from '@/context/SessionContext';

export default function SplashScreen() {
  const router = useRouter();

  const session = useSession();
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
      <Image
        source={require('../../../assets/images/splash-icon.png')}
        style={styles.circles}
        resizeMode="contain"
      />
      <Text style={styles.title}>Tandem</Text>
      <Text style={styles.tagline}>
        Your way of making the most of college with friends.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF3EC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  circles: {
    width: 160,
    height: 90,
    marginBottom: 32,
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    fontFamily: 'Inter',
    marginBottom: 16,
    color: '#000',
  },
  tagline: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    color: '#000',
  },
});