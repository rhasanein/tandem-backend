import { useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';
import Text from './Text';

/** A text input with its label on top, so the label doesn't vanish while typing. */
export default function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text variant="strong" style={styles.label}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[inputStyle.input, focused && inputStyle.focused, style]}
        {...props}
      />
    </View>
  );
}

export const inputStyle = StyleSheet.create({
  input: {
    minHeight: 54,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
    // The border shows focus instead of the browser's outline.
    outlineWidth: 0,
  },
  focused: { borderColor: colors.ink },
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, lineHeight: 18 },
});
