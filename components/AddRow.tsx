import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { inputStyle } from './Field';

interface Props {
  placeholder: string;
  /** Resolves to false if it wasn't added, so what they typed comes back. */
  onAdd: (title: string) => Promise<boolean> | boolean;
  disabled?: boolean;
}

/** Types a new thing for a list and adds it, without leaving the screen. */
export default function AddRow({ placeholder, onAdd, disabled }: Props) {
  const [title, setTitle] = useState('');
  const canAdd = !disabled && title.trim() !== '';

  const add = async () => {
    if (!canAdd) return;
    // Clear it right away, so they can start on the next one.
    setTitle('');
    if (!(await onAdd(title.trim()))) setTitle((typed) => typed || title);
  };

  return (
    <View style={styles.row}>
      <TextInput
        style={[inputStyle.input, styles.input]}
        value={title}
        onChangeText={setTitle}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={placeholder}
        maxLength={100}
        onSubmitEditing={add}
        submitBehavior="submit"
      />
      <Pressable
        style={[styles.button, !canAdd && styles.off]}
        onPress={add}
        disabled={!canAdd}
        accessibilityRole="button"
        accessibilityLabel="Add"
      >
        <Ionicons name="add" size={26} color={colors.surface} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, minWidth: 0 },
  button: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: colors.ink,
  },
  off: { opacity: 0.25 },
});
