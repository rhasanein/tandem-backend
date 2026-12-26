import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { circleColors, colors } from '@/constants/theme';
import { useGroup } from '@/context/GroupContext';
import { useSession } from '@/context/SessionContext';
import { auth } from '@/lib/firebase';
import { personColor } from '@/lib/people';

const ROLE = {
  owner: "you're the owner",
  admin: "you're an admin",
  member: "you're a member",
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, membership } = useSession();
  const { groupName, members, requests } = useGroup();
  const { error, submit } = useSubmit();
  const name = profile?.firstName ?? '';

  return (
    <Screen
      heroColor={personColor(members, user?.uid)}
      hero={
        <>
          <Avatar name={name} color={colors.surface} size={110} />
          <Text variant="hero" style={styles.name}>
            {name}
          </Text>
          <Text>{user?.email}</Text>
        </>
      }
    >
      <View style={styles.links}>
        <LinkRow
          title={groupName || 'Your group'}
          note={`${members.length} ${members.length === 1 ? 'person' : 'people'}, ${ROLE[membership?.role ?? 'member']}`}
          badge={requests.length}
          onPress={() => router.push('/tabs/profile/members')}
        />
        <LinkRow title="Terms" onPress={() => router.push('/tabs/profile/terms')} />
      </View>

      <ErrorText>{error}</ErrorText>
      <Button label="Sign out" variant="quiet" onPress={() => submit(() => signOut(auth))} />
    </Screen>
  );
}

interface LinkRowProps {
  title: string;
  note?: string;
  badge?: number;
  onPress: () => void;
}

function LinkRow({ title, note, badge = 0, onPress }: LinkRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.linkText}>
        <Text variant="strong">{title}</Text>
        {note && <Text variant="meta">{note}</Text>}
      </View>
      {badge > 0 && (
        <View style={styles.badge}>
          <Text variant="strong" style={styles.badgeText}>
            {badge} waiting
          </Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  name: { marginTop: 20, marginBottom: 4 },
  links: { marginBottom: 16, gap: 8 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.7 },
  linkText: { flex: 1 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: circleColors[0],
  },
  badgeText: { fontSize: 13, lineHeight: 17 },
});
