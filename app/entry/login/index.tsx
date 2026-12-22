import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import ErrorText from '@/components/ErrorText';
import LogoCircles from '@/components/LogoCircles';
import { useSubmit } from '@/components/useSubmit';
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
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <LogoCircles />
        <Text style={styles.logoText}>Tandem</Text>
      </View>

      <Text style={styles.tagline}>Your way of making the most of college with friends.</Text>

      <View style={styles.inputContainer}>
        <TextInput
          placeholder="Your Email"
          style={styles.input}
          placeholderTextColor="#666"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <TextInput
          placeholder="Password"
          style={styles.input}
          secureTextEntry
          placeholderTextColor="#666"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={signIn}
        />
      </View>

      <ErrorText>{error}</ErrorText>
      {resetSent && (
        <Text style={styles.notice}>If that email has an account, we sent it a reset link.</Text>
      )}

      <Text style={styles.signInHeading}>Sign in</Text>
      <TouchableOpacity
        style={styles.signInButton}
        onPress={signIn}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Sign in"
      >
        {/* No text inside the button, just a pink circle */}
      </TouchableOpacity>

      <View style={styles.bottomLinks}>
        <TouchableOpacity onPress={() => router.push('/entry/signup')} style={styles.linkContainer}>
          <Text style={styles.link}>Sign Up</Text>
          <View style={styles.greenUnderline} />
        </TouchableOpacity>
        <TouchableOpacity onPress={resetPassword} disabled={busy} style={styles.linkContainer}>
          <Text style={styles.link}>Forgot Password</Text>
          <View style={styles.pinkUnderline} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF3EC',
    padding: 20,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  logoText: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 10,
    color: '#000',
  },
  tagline: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    color: '#000',
    fontWeight: '600',
  },
  inputContainer: {
    gap: 15,
    marginBottom: 30,
  },
  input: {
    backgroundColor: '#E5DED8',
    padding: 18,
    borderRadius: 16,
    fontSize: 16,
    color: '#000',
  },
  signInHeading: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
    marginBottom: 10,
    marginLeft: 4,
  },
  signInButton: {
    backgroundColor: '#FFB6B6',
    width: 60,
    height: 60,
    borderRadius: 30,
    alignSelf: 'flex-end',
    marginRight: 20,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  bottomLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginTop: 10,
  },
  linkContainer: {
    alignItems: 'center',
  },
  link: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  greenUnderline: {
    height: 4,
    width: 60,
    backgroundColor: '#D6F5D6',
    borderRadius: 2,
  },
  pinkUnderline: {
    height: 4,
    width: 120,
    backgroundColor: '#FFD6D6',
    borderRadius: 2,
  },
  notice: {
    textAlign: 'center',
    color: '#000',
    marginBottom: 10,
  },
});
