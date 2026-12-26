import { StyleSheet, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';
import Text from './Text';

interface Props {
  name: string;
  /** Leave out for someone who isn't in the group yet. */
  color?: string;
  size?: number;
}

/** Someone's circle, with their initial. The name is always next to it, so it's hidden from screen readers. */
export default function Avatar({ name, color, size = 40 }: Props) {
  return (
    <View
      aria-hidden
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
        color ? { backgroundColor: color } : styles.waiting,
      ]}
    >
      <Text style={{ fontFamily: fonts.title, fontSize: size * 0.42, lineHeight: size * 0.56 }}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  waiting: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted },
});
