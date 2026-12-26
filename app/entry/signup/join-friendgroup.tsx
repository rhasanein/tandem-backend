import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import ErrorText from '@/components/ErrorText';
import LogoCircles from '@/components/LogoCircles';
import { useSubmit } from '@/components/useSubmit';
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
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <LogoCircles />
      </View>
      <Text style={styles.title}>Join your{"\n"}friend group</Text>
      <Text style={styles.subtitle}>
        Enter the invite code a friend{"\n"}shared with you. They'll let you in.
      </Text>
      <TextInput
        placeholder="Enter invite code"
        placeholderTextColor="#222"
        style={styles.input}
        value={inviteCode}
        onChangeText={setInviteCode}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <ErrorText>{error}</ErrorText>
      <TouchableOpacity
        style={styles.joinButton}
        onPress={ask}
        disabled={asking || !inviteCode.trim()}
        accessibilityRole="button"
      >
        <Text style={styles.joinButtonText}>{asking ? 'Asking...' : 'Ask to Join'}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => router.push('/entry/signup/create-group')}>
        <Text style={styles.noCodeText}>I don't have a code.</Text>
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
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    color: '#222',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#222',
    marginBottom: 32,
  },
  input: {
    backgroundColor: '#E5DED8',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 24,
    fontSize: 18,
    fontWeight: '400',
    color: '#222',
    width: '100%',
    marginBottom: 32,
  },
  joinButton: {
    backgroundColor: '#FFB6B6',
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
    width: 220,
    marginBottom: 32,
  },
  joinButtonText: {
    color: '#222',
    fontSize: 18,
    fontWeight: '700',
  },
  noCodeText: {
    color: '#222',
    fontSize: 16,
    textAlign: 'center',
  },
});
