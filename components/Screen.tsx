import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/constants/theme';

interface Props {
  children: React.ReactNode;
  /** The block of color at the top. It scrolls with the rest. */
  hero?: React.ReactNode;
  heroColor?: string;
  /** Stays at the bottom while the rest scrolls. */
  footer?: React.ReactNode;
  /** Off when there's a header above, which already leaves room for the notch. */
  topInset?: boolean;
}

/** The background, padding and scrolling every screen shares. */
export default function Screen({
  children,
  hero,
  heroColor = colors.ink,
  footer,
  topInset = true,
}: Props) {
  // Tabs stay open in the background, so only the one you see sets the status bar.
  const isFocused = useIsFocused();
  return (
    <SafeAreaView
      style={[styles.screen, hero ? { backgroundColor: heroColor } : null]}
      edges={topInset ? ['top', 'left', 'right'] : ['left', 'right']}
    >
      {hero && heroColor === colors.ink && isFocused && <StatusBar style="light" />}
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {hero && (
            <View style={[styles.hero, { backgroundColor: heroColor }]}>
              {/* Keeps the color going when you pull down past the top. */}
              <View style={[styles.above, { backgroundColor: heroColor }]} />
              <View style={styles.heroContent}>{hero}</View>
            </View>
          )}
          <View style={styles.content}>{children}</View>
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const column = { width: '100%', maxWidth: 520, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  fill: { flex: 1, backgroundColor: colors.ground },
  scroll: { flexGrow: 1 },
  hero: { borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  above: { position: 'absolute', left: 0, right: 0, bottom: '100%', height: 800 },
  heroContent: { ...column, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 28 },
  content: { ...column, flexGrow: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32 },
  footer: { ...column, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, gap: 4 },
});
