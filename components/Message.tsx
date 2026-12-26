import { StyleSheet, useWindowDimensions } from 'react-native';
import { Stack } from 'expo-router';
import { colors } from '@/constants/theme';
import LogoCircles from './LogoCircles';
import Screen from './Screen';
import Text from './Text';

/** A sign-up screen that says one thing, with what to do next at the bottom. */
export default function Message({
  title,
  children,
  footer,
  openSpot,
}: {
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  /** Shows the logo with one spot still open. */
  openSpot?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  // As wide as the screen, unless that leaves no room for the text below.
  const size = Math.min((width - 40) / 3.44, height / 7);
  return (
    <>
      <Stack.Screen
        options={{ headerStyle: { backgroundColor: colors.ink }, headerTintColor: colors.surface }}
      />
      <Screen
        topInset={false}
        footer={footer}
        hero={
          <>
            <LogoCircles size={size} openSpot={openSpot} />
            <Text variant="hero" style={styles.title}>
              {title}
            </Text>
          </>
        }
      >
        {children}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 28, color: colors.surface },
});
