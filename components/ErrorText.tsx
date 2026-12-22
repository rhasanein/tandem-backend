import { StyleSheet, Text } from 'react-native';

export default function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  error: {
    color: '#C0392B',
    fontSize: 14,
    textAlign: 'center',
    marginVertical: 10,
  },
});
