import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Field from '@/components/Field';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { useSession } from '@/context/SessionContext';
import { createGroup, createInvite } from '@/lib/api';

export default function CreateGroupScreen() {
  const [groupName, setGroupName] = useState('');
  const router = useRouter();
  const { profile } = useSession();
  const { busy, error, submit } = useSubmit();
  const createdGroupId = useRef<string | null>(null);

  const create = () =>
    submit(async () => {
      // If only the invite failed, trying again shouldn't make a second group.
      if (!createdGroupId.current) {
        const name = groupName.trim() || `${profile?.firstName ?? 'My'}'s group`;
        createdGroupId.current = (await createGroup({ name })).groupId;
      }
      const { code } = await createInvite({ groupId: createdGroupId.current });
      router.replace({ pathname: '/entry/signup/group-created', params: { code } });
    });

  return (
    <Screen
      topInset={false}
      footer={
        <Button
          label={busy ? 'Creating...' : 'Create group'}
          onPress={create}
          disabled={busy}
        />
      }
    >
      <Text variant="title">Start a group</Text>
      <Text style={styles.intro}>You&apos;ll get a code to send to your friends.</Text>
      <View style={styles.form}>
        <Field
          label="Group name"
          placeholder={`${profile?.firstName ?? 'My'}'s group`}
          value={groupName}
          onChangeText={setGroupName}
          maxLength={60}
          onSubmitEditing={create}
        />
        <ErrorText>{error}</ErrorText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 10 },
  form: { marginTop: 28 },
});
