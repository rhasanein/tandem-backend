import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import AddRow from '@/components/AddRow';
import Avatar from '@/components/Avatar';
import CheckRow from '@/components/CheckRow';
import ErrorText from '@/components/ErrorText';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { colors } from '@/constants/theme';
import { BucketItem, useGroup } from '@/context/GroupContext';
import { useSession } from '@/context/SessionContext';
import { addBucketItem, completeBucketItem } from '@/lib/api';
import { personColor } from '@/lib/people';

export default function BucketScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { groupId, members, items } = useGroup();
  const [picked, setPicked] = useState<string | null>(null);
  const adding = useSubmit();
  const completing = useSubmit();

  // `null` is the shared list. Go back to it if the person you picked leaves.
  const owner = members.find((m) => m.id === picked) ?? null;
  // Each person's list is in their color.
  const heroColor = owner ? personColor(members, owner.id) : colors.ink;
  const isOwn = owner?.id === uid;
  const canEdit = !owner || isOwn;
  const list = items.filter((i) => i.ownerUid === (owner?.id ?? null));
  const todo = list.filter((i) => !i.completed);
  const done = list.filter((i) => i.completed);

  const complete = (item: BucketItem) =>
    completing.submit(async () => {
      if (!groupId) return;
      const { alreadyCompleted } = await completeBucketItem({ groupId, itemId: item.id });
      // If a friend got to it first, there's nothing to celebrate twice.
      if (alreadyCompleted) return;
      router.push({
        pathname: '/tabs/bucket/MemoryUpload',
        params: { activity: item.title, itemId: item.id },
      });
    });

  const add = async (title: string) => {
    let added = false;
    await adding.submit(async () => {
      if (!groupId) return;
      await addBucketItem({ groupId, title, personal: isOwn });
      added = true;
    });
    return added;
  };

  const doneBy = (item: BucketItem) => {
    if (item.completedBy === uid) return 'You did this';
    const name = members.find((m) => m.id === item.completedBy)?.firstName;
    return name ? `${name} did this` : 'Done';
  };

  return (
    <Screen
      heroColor={heroColor}
      hero={
        <>
          <Text variant="hero" style={!owner && styles.onInk}>
            {!owner ? 'Bucket list' : isOwn ? 'Your list' : `${owner.firstName}'s list`}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabs}
            contentContainerStyle={styles.tabsContent}
            accessibilityRole="tablist"
          >
            <ListTab
              label="Together"
              onInk={!owner}
              selected={!owner}
              onPress={() => setPicked(null)}
            />
            {members.map((m) => (
              <ListTab
                key={m.id}
                label={m.id === uid ? 'Just me' : m.firstName}
                avatar={<Avatar name={m.firstName} color={personColor(members, m.id)} size={26} />}
                onInk={!owner}
                selected={owner?.id === m.id}
                onPress={() => setPicked(m.id)}
              />
            ))}
          </ScrollView>
        </>
      }
    >
      {canEdit && (
        <AddRow
          // A new one for each list, so a half-typed idea doesn't end up on the wrong one.
          key={owner?.id ?? 'together'}
          placeholder={isOwn ? 'Add something for yourself' : 'Add something to do together'}
          onAdd={add}
          disabled={adding.busy}
        />
      )}
      <ErrorText>{adding.error ?? completing.error}</ErrorText>

      <View style={styles.list}>
        {todo.map((item) => (
          <CheckRow
            key={item.id}
            title={item.title}
            checked={false}
            color={colors.ink}
            onPress={canEdit ? () => complete(item) : undefined}
          />
        ))}
        {todo.length === 0 && (
          <Text style={styles.empty}>
            {done.length > 0
              ? 'Everything here is done.'
              : canEdit
                ? 'Nothing here yet. What have you always said you would do?'
                : `${owner.firstName} hasn't added anything yet.`}
          </Text>
        )}
      </View>

      {done.length > 0 && (
        <View style={styles.list}>
          <Text variant="heading">Done</Text>
          {done.map((item) => (
            <CheckRow
              key={item.id}
              title={item.title}
              note={doneBy(item)}
              checked
              color={personColor(members, item.completedBy)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

interface ListTabProps {
  label: string;
  avatar?: React.ReactNode;
  selected: boolean;
  /** Which color they're on top of. */
  onInk: boolean;
  onPress: () => void;
}

function ListTab({ label, avatar, selected, onInk, onPress }: ListTabProps) {
  const background = selected
    ? onInk
      ? colors.surface
      : colors.ink
    : onInk
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(255, 255, 255, 0.5)';
  const light = selected !== onInk;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, avatar ? styles.tabWithAvatar : null, { backgroundColor: background }]}
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={selected}
    >
      {avatar}
      <Text variant="strong" style={[styles.tabText, light && styles.onInk]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Lets the row scroll all the way to the edges of the screen.
  tabs: { flexGrow: 0, marginHorizontal: -20, marginTop: 18 },
  tabsContent: { paddingHorizontal: 20, gap: 8 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
  },
  tabWithAvatar: { paddingLeft: 9 },
  tabText: { fontSize: 15 },
  onInk: { color: colors.surface },
  list: { marginTop: 20, gap: 8 },
  empty: { color: colors.muted },
});
