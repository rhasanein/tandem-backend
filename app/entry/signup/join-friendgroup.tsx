import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Field from '@/components/Field';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { fonts } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import { requestToJoin } from '@/lib/api';

export default function JoinFriendGroupScreen() {
  const router = useRouter();
  const [inviteCode, setInviteCode] = useState('');
  const { busy, error, submit } = useSubmit();
  const { joinRequest } = useSession();
  const [askedGroupId, setAskedGroupId] = useState<string | null>(null);

  // Wait for the new request to load before moving on. If this group declined
  // them before, the next screen would show the old answer for a moment.
  const asked =
    joinRequest?.groupId === askedGroupId && joinRequest?.status !== 'declined';
  useEffect(() => {
    if (askedGroupId && asked) router.replace('/entry/signup/waiting');
  }, [askedGroupId, asked, router]);

  const ask = () =>
    submit(async () => {
      const { groupId, status } = await requestToJoin({ code: inviteCode.trim().toUpperCase() });
      if (status === 'accepted') router.replace('/tabs/explore');
      else setAskedGroupId(groupId);
    });
  const asking = busy || askedGroupId !== null;

  return (
    <Screen
      topInset={false}
      footer={
        <>
          <Button
            label={asking ? 'Asking...' : 'Ask to join'}
            onPress={ask}
            disabled={asking || !inviteCode.trim()}
          />
          <Button
            label="Start a new group"
            variant="quiet"
            onPress={() => router.push('/entry/signup/create-group')}
          />
        </>
      }
    >
      <Text variant="title">Join your friends</Text>
      <Text style={styles.intro}>
        Enter the code a friend sent you. Someone in the group will let you in.
      </Text>
      <View style={styles.form}>
        <Field
          label="Invite code"
          style={inviteCode ? styles.code : undefined}
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
          autoCorrect={false}
          onSubmitEditing={ask}
        />
        <ErrorText>{error}</ErrorText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 10 },
  form: { marginTop: 28 },
  code: { fontFamily: fonts.title, fontSize: 22, letterSpacing: 3 },
});
