import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Field from '@/components/Field';
import LogoCircles from '@/components/LogoCircles';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { colors } from '@/constants/theme';
import { homeRoute, useSession } from '@/context/SessionContext';
import { auth } from '@/lib/firebase';

export default function LoginIndex() {
  const router = useRouter();
  const session = useSession();
  const isFocused = useIsFocused();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const { busy, error, submit } = useSubmit();

  // Signing in only changes the session. Once their profile and group have
  // loaded, we know which screen to open.
  const next = session.ready && session.user ? homeRoute(session) : null;
  useEffect(() => {
    // Sign-up opens on top of this screen, so ignore changes made there.
    if (next && isFocused) router.replace(next);
  }, [next, isFocused, router]);

  const signIn = () =>
    submit(async () => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    });

  const resetPassword = () =>
    submit(async () => {
      setResetSent(false);
      await sendPasswordResetEmail(auth, email.trim());
      setResetSent(true);
    });

  return (
    <Screen
      hero={
        <>
          <LogoCircles size={72} animated />
          <Text variant="title" style={styles.title}>
            Make the most of college, together.
          </Text>
          <Text style={styles.intro}>
            Keep one bucket list with your friends, and a photo of everything you finish.
          </Text>
        </>
      }
    >
      <View style={styles.form}>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={signIn}
        />
        <ErrorText>{error}</ErrorText>
        {resetSent && <Text>If that email has an account, we sent it a reset link.</Text>}
        <Button label={busy ? 'One moment...' : 'Sign in'} onPress={signIn} disabled={busy} />
        <Button
          label="Create an account"
          variant="secondary"
          onPress={() => router.push('/entry/signup')}
        />
        <Button label="Forgot password" variant="quiet" onPress={resetPassword} disabled={busy} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 24, marginBottom: 10, color: colors.surface },
  intro: { color: colors.onInk },
  form: { gap: 14 },
});
