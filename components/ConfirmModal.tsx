import { Modal, StyleSheet, View } from 'react-native';
import { colors } from '@/constants/theme';
import Button from './Button';
import ErrorText from './ErrorText';
import Text from './Text';

export interface Confirmation {
  message: string;
  button: string;
  run: () => Promise<unknown>;
}

/** Asks before doing something. Alert.alert would be simpler, but it does nothing on web. */
export default function ConfirmModal({
  confirmation,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  confirmation: Confirmation | null;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={confirmation !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text>{confirmation?.message}</Text>
          <ErrorText>{error}</ErrorText>
          <View style={styles.buttons}>
            <Button
              label={busy ? 'One moment...' : (confirmation?.button ?? '')}
              onPress={onConfirm}
              disabled={busy}
            />
            <Button label="Never mind" variant="quiet" onPress={onClose} disabled={busy} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(31, 26, 61, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: 24,
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  buttons: { marginTop: 20, gap: 4 },
});
