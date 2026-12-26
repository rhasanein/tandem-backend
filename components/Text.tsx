import { StyleSheet, Text as RNText, TextProps } from 'react-native';
import { colors, fonts } from '@/constants/theme';

type Variant = 'hero' | 'title' | 'heading' | 'body' | 'strong' | 'meta';

export default function Text({
  variant = 'body',
  style,
  ...props
}: TextProps & { variant?: Variant }) {
  const isHeading = variant === 'hero' || variant === 'title' || variant === 'heading';
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      style={[styles[variant], style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  hero: {
    fontFamily: fonts.title,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -1.2,
    color: colors.ink,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: colors.ink,
  },
  heading: { fontFamily: fonts.title, fontSize: 19, lineHeight: 25, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  strong: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 22, color: colors.ink },
  meta: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.muted },
});
