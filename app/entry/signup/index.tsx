import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Field from '@/components/Field';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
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
    <Screen
      topInset={false}
      footer={
        <Button
          label={busy ? 'Creating your account...' : 'Create account'}
          onPress={signUp}
          disabled={busy || !name.trim()}
        />
      }
    >
      <Text variant="title">Create your account</Text>
      <View style={styles.form}>
        <Field
          label="First name"
          value={name}
          onChangeText={setName}
          autoComplete="given-name"
          maxLength={50}
        />
        {/* Someone who has an account but no profile only needs a name. */}
        {(!user || busy) && (
          <>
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
              autoComplete="new-password"
            />
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: 28, gap: 18 },
});
