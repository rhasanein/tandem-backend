import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import Text from './Text';

interface Props {
  title: string;
  /** Shown under the title. */
  note?: string;
  checked: boolean;
  /** The circle's color once it's checked. */
  color: string;
  /** Leave out when it can't be changed. */
  onPress?: () => void;
}

export default function CheckRow({ title, note, checked, color, onPress }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      aria-checked={checked}
    >
      <View style={[styles.circle, checked && { backgroundColor: color, borderColor: color }]}>
        {checked && <Ionicons name="checkmark" size={18} color={colors.ink} />}
      </View>
      <View style={styles.text}>
        <Text variant="strong">{title}</Text>
        {note && <Text variant="meta">{note}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.7 },
  circle: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: colors.muted,
  },
  text: { flex: 1 },
});
