import { useState } from 'react';
import { useRouter } from 'expo-router';
import { sendEmailVerification } from 'firebase/auth';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Message from '@/components/Message';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { useSession } from '@/context/SessionContext';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { user } = useSession();
  const [resent, setResent] = useState(false);
  const { busy, error, submit } = useSubmit();

  const resend = () =>
    submit(async () => {
      if (!user) return;
      await sendEmailVerification(user);
      setResent(true);
    });

  return (
    <Message
      title="Check your email"
      footer={
        <>
          <Button
            label="Continue"
            onPress={() => router.replace('/entry/signup/join-friendgroup')}
          />
          <Button
            label={resent ? 'Send it again' : 'Resend email'}
            variant="quiet"
            onPress={resend}
            disabled={busy}
          />
        </>
      }
    >
      <Text>
        We sent a link to <Text variant="strong">{user?.email}</Text> to confirm it&apos;s yours.
      </Text>
      {resent && <Text>Sent! Check your spam folder too.</Text>}
      <ErrorText>{error}</ErrorText>
    </Message>
  );
}
