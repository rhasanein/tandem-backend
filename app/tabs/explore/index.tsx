import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import MemoryImage from '@/components/MemoryImage';
import ProgressCircles from '@/components/ProgressCircles';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { usePhotoUrls } from '@/components/usePhotoUrls';
import { colors } from '@/constants/theme';
import { useGroup } from '@/context/GroupContext';
import { personColor } from '@/lib/people';
import { timeAgo } from '@/lib/time';

const VERBS = { item_added: 'added', item_completed: 'finished' };

const MAX_AVATARS = 5;
const MAX_ENTRIES = 3;

export default function HomeScreen() {
  const router = useRouter();
  const { groupId, groupName, members, items, memories, activity } = useGroup();
  const { photos, refresh } = usePhotoUrls(
    groupId,
    memories.map((m) => m.id)
  );
  const shared = items.filter((i) => i.ownerUid === null);
  // Photos have their own section, so they don't need an entry too.
  const lately = activity
    .flatMap((a) => (a.type === 'memory_added' ? [] : [{ ...a, type: a.type }]))
    .slice(0, MAX_ENTRIES);
  const doneCount = shared.filter((i) => i.completed).length;
  const leftCount = shared.length - doneCount;

  return (
    <Screen
      hero={
        <>
          <Pressable
            style={styles.avatars}
            onPress={() => router.push('/tabs/profile/members')}
            accessibilityRole="button"
            accessibilityLabel={`Members, ${members.length}`}
          >
            {members.slice(0, MAX_AVATARS).map((m) => (
              <View key={m.id} style={styles.avatar}>
                <Avatar name={m.firstName} color={personColor(members, m.id)} size={36} />
              </View>
            ))}
            {members.length > MAX_AVATARS && (
              <Text variant="strong" style={styles.more}>
                +{members.length - MAX_AVATARS}
              </Text>
            )}
          </Pressable>
          <Text variant="hero" style={styles.groupName}>
            {groupName}
          </Text>
          {shared.length > 0 ? (
            <>
              <Text variant="strong" style={styles.count}>
                {leftCount === 0
                  ? `All ${doneCount} done`
                  : `${doneCount} done, ${leftCount} to go`}
              </Text>
              <Pressable
                onPress={() => router.navigate('/tabs/bucket')}
                accessibilityRole="button"
                accessibilityLabel={`Open the bucket list, ${doneCount} of ${shared.length} done`}
              >
                <ProgressCircles
                  items={shared}
                  members={members}
                  memories={memories}
                  photos={photos}
                  refresh={refresh}
                />
              </Pressable>
            </>
          ) : (
            <Text style={styles.count}>
              Your list is empty. Add the first thing you want to do together.
            </Text>
          )}
        </>
      }
    >
      {shared.length === 0 && (
        <Button label="Add something" onPress={() => router.navigate('/tabs/bucket')} />
      )}
      {lately.length > 0 && (
        <View style={styles.section}>
          <Text variant="heading">Lately</Text>
          {lately.map((entry) => (
            <View key={entry.id} style={styles.entry}>
              <Avatar
                name={entry.actorName}
                color={personColor(members, entry.actorUid)}
                size={30}
              />
              <Text style={styles.entryText}>
                <Text variant="strong">{entry.actorName}</Text> {VERBS[entry.type]} “
                {entry.itemTitle}”
              </Text>
              <Text variant="meta">{timeAgo(entry.createdAt.toDate())}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text variant="heading">Memories</Text>
        {memories.length === 0 && (
          <Text style={styles.empty}>Finish something on your list to add the first photo.</Text>
        )}
        {memories.map((memory) => (
          <View key={memory.id} style={styles.memory}>
            <MemoryImage
              photo={photos[memory.id]}
              label={memory.itemTitle ?? 'A memory'}
              onExpired={() => refresh(memory.id)}
              style={styles.image}
            />
            <View style={styles.caption}>
              <Avatar
                name={memory.createdByName}
                color={personColor(members, memory.createdBy)}
                size={36}
              />
              <View style={styles.captionText}>
                {memory.itemTitle && <Text variant="strong">{memory.itemTitle}</Text>}
                <Text variant="meta">
                  {memory.createdByName},{' '}
                  {memory.createdAt
                    .toDate()
                    .toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatars: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingLeft: 7,
  },
  avatar: { marginLeft: -10, borderRadius: 21, borderWidth: 3, borderColor: colors.ink },
  more: { marginLeft: 6, fontSize: 14, color: colors.surface },
  groupName: { marginTop: 14, color: colors.surface },
  count: { marginTop: 8, marginBottom: 22, color: colors.onInk },
  section: { marginTop: 8, marginBottom: 28, gap: 12 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  entryText: { flex: 1, lineHeight: 21 },
  empty: { color: colors.muted },
  memory: { overflow: 'hidden', borderRadius: 24, backgroundColor: colors.surface },
  image: { width: '100%', aspectRatio: 4 / 3, backgroundColor: colors.line },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  captionText: { flex: 1 },
});
