import { Pressable, StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';
import Text from './Text';

interface Props {
  label: string;
  onPress: () => void;
  /** `small` is for actions that repeat down a list. */
  variant?: 'primary' | 'secondary' | 'quiet' | 'small';
  /** Makes a small button stand out from the ones next to it. */
  strong?: boolean;
  danger?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}

export default function Button({
  label,
  onPress,
  variant = 'primary',
  strong = false,
  danger = false,
  disabled = false,
  accessibilityLabel = label,
}: Props) {
  const onInk = variant === 'primary' || strong;
  const color = danger ? colors.danger : onInk ? colors.surface : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={variant === 'small' ? 6 : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        strong && styles.strong,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text variant="strong" style={[{ color }, variant === 'small' && styles.smallText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  primary: { minHeight: 54, paddingHorizontal: 28, backgroundColor: colors.ink },
  secondary: {
    minHeight: 54,
    paddingHorizontal: 28,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
  quiet: { minHeight: 44, paddingHorizontal: 12 },
  small: { minHeight: 34, paddingHorizontal: 14, backgroundColor: colors.ground },
  strong: { backgroundColor: colors.ink },
  smallText: { fontSize: 14, lineHeight: 18 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
