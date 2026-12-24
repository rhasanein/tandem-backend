import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ErrorText from './ErrorText';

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
          <Text style={styles.message}>{confirmation?.message}</Text>
          <ErrorText>{error}</ErrorText>
          <TouchableOpacity
            style={styles.confirm}
            onPress={onConfirm}
            disabled={busy}
            accessibilityRole="button"
          >
            <Text style={styles.confirmText}>{busy ? 'One moment...' : confirmation?.button}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.cancel}
            onPress={onClose}
            disabled={busy}
            accessibilityRole="button"
          >
            <Text style={styles.cancelText}>Never mind</Text>
          </TouchableOpacity>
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
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  card: {
    width: 300,
    padding: 24,
    borderRadius: 16,
    backgroundColor: '#fff',
  },
  message: {
    fontSize: 16,
    color: '#222',
    marginBottom: 16,
    textAlign: 'center',
  },
  confirm: {
    backgroundColor: '#FFADAD',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmText: {
    color: '#222',
    fontSize: 16,
    fontWeight: '600',
  },
  cancel: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    color: '#6B6054',
    fontSize: 15,
  },
});
