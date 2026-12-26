import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Button from '@/components/Button';
import Message from '@/components/Message';
import Text from '@/components/Text';
import { colors } from '@/constants/theme';

export default function GroupCreatedScreen() {
  const { code } = useLocalSearchParams();
  const router = useRouter();
  return (
    <Message
      title="Now bring your friends"
      footer={
        <Button
          label="Pick your first activities"
          onPress={() => router.replace('/entry/signup/add-activities')}
        />
      }
    >
      <Text>
        Send them this code. When someone uses it, you can let them in from your profile.
      </Text>
      <View style={styles.card}>
        <Text variant="title" style={styles.code} selectable>
          {code}
        </Text>
      </View>
    </Message>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 28,
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  code: { letterSpacing: 2 },
});
