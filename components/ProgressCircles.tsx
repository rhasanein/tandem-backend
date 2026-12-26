import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors } from '@/constants/theme';
import type { BucketItem, Member, Memory } from '@/context/GroupContext';
import { personColor } from '@/lib/people';
import Avatar from './Avatar';
import MemoryImage from './MemoryImage';
import Text from './Text';
import type { usePhotoUrls } from './usePhotoUrls';

const GAP = 10;
/** The space on both sides of the home screen, and how wide it can get. */
const PADDING = 40;
const MAX_WIDTH = 520;

/** Three in a row like the logo, and more once the list gets long. */
function columnsFor(count: number) {
  if (count <= 9) return 3;
  if (count <= 16) return 4;
  return count <= 42 ? 6 : 10;
}

interface Props extends ReturnType<typeof usePhotoUrls> {
  items: BucketItem[];
  members: Member[];
  memories: Memory[];
}

/**
 * One circle for each thing on the list. It starts as an outline with what
 * there is to do. Finishing it fills it in with your color, and then your photo.
 */
export default function ProgressCircles({ items, members, memories, photos, refresh }: Props) {
  const { width } = useWindowDimensions();
  const columns = columnsFor(items.length);
  const row = Math.min(width, MAX_WIDTH) - PADDING;
  const size = Math.floor((row - GAP * (columns - 1)) / columns);
  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={styles.circles}>
      {[...items.filter((i) => i.completed), ...items.filter((i) => !i.completed)].map((item) => {
        if (!item.completed) {
          return (
            <View key={item.id} style={[circle, styles.open]}>
              {columns === 3 && (
                <Text variant="strong" numberOfLines={4} style={[styles.todo, size < 95 && styles.small]}>
                  {item.title}
                </Text>
              )}
            </View>
          );
        }
        const name = members.find((m) => m.id === item.completedBy)?.firstName ?? '';
        const color = personColor(members, item.completedBy);
        const memory = memories.find((m) => m.itemId === item.id);
        if (!memory) return <Avatar key={item.id} name={name} color={color} size={size} />;
        return (
          <View key={item.id} style={circle}>
            <MemoryImage
              photo={photos[memory.id]}
              label={item.title}
              onExpired={() => refresh(memory.id)}
              // Their color shows until the photo loads.
              style={[circle, { backgroundColor: color }]}
            />
            {columns < 6 && (
              <View style={styles.badge}>
                <Avatar name={name} color={color} size={Math.round(size * 0.29)} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  circles: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  open: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  todo: { fontSize: 13, lineHeight: 17, textAlign: 'center', color: colors.surface },
  small: { fontSize: 11, lineHeight: 14 },
  badge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    borderWidth: 3,
    borderColor: colors.ink,
    borderRadius: 999,
  },
});
