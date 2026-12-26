import { StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';
import Text from './Text';

export default function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: 15, lineHeight: 21, marginVertical: 8 },
});
