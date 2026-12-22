import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import ErrorText from '@/components/ErrorText';
import LogoCircles from '@/components/LogoCircles';
import { useSubmit } from '@/components/useSubmit';
import { useSession } from '@/context/SessionContext';
import { createProfile } from '@/lib/api';
import { auth } from '@/lib/firebase';

export default function SignUpScreen() {
  const router = useRouter();
  const { user } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit();

  const signUp = () =>
    submit(async () => {
      // Signing up is two steps: the account, then the profile. If the second
      // one fails, the account already exists, so trying again skips to it.
      if (!auth.currentUser) {
        const { user: created } = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        // Not being able to send the email shouldn't stop them from joining.
        // They can resend it from the next screen.
        await sendEmailVerification(created).catch(() => undefined);
      }
      try {
        await createProfile({ firstName: name });
      } catch (err) {
        if ((err as { code?: string }).code !== 'functions/already-exists') throw err;
      }
      router.replace('/entry/signup/verify');
    });

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <LogoCircles />
      </View>
      <View style={styles.inputContainer}>
        <TextInput
          placeholder="Name"
          placeholderTextColor="#222"
          style={styles.input}
          value={name}
          onChangeText={setName}
        />
        {/* Someone who has an account but no profile only needs a name. */}
        {(!user || busy) && (
          <>
            <TextInput
              placeholder="Email Address"
              placeholderTextColor="#222"
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            <TextInput
              placeholder="Password"
              placeholderTextColor="#222"
              secureTextEntry
              style={styles.input}
              value={password}
              onChangeText={setPassword}
            />
          </>
        )}
      </View>
      <ErrorText>{error}</ErrorText>
      <TouchableOpacity
        style={styles.signUpButton}
        onPress={signUp}
        disabled={busy || !name.trim()}
        accessibilityRole="button"
      >
        <Text style={styles.signUpText}>{busy ? 'Signing Up...' : 'Sign Up'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF3EC',
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  inputContainer: {
    gap: 24,
    marginBottom: 40,
  },
  input: {
    backgroundColor: '#E5DED8',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 24,
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
  },
  signUpButton: {
    backgroundColor: '#FFB6B6',
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  signUpText: {
    color: '#222',
    fontSize: 18,
    fontWeight: '700',
  },
});
