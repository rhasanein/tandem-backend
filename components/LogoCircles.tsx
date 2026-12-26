import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { circleColors, colors } from '@/constants/theme';

/**
 * The logo. With `animated`, the circles arrive one at a time, like friends do.
 * With `openSpot`, the last one is an outline, for someone who isn't in yet.
 */
export default function LogoCircles({ size = 110, animated = false, openSpot = false }) {
  const progress = useRef(new Animated.Value(animated ? 0 : 1)).current;

  useEffect(() => {
    if (!animated) return;
    let stopped = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (stopped) return;
      Animated.timing(progress, {
        toValue: 1,
        duration: reduce ? 0 : 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    });
    return () => {
      stopped = true;
    };
  }, [animated, progress]);

  const gap = size * 0.22;
  return (
    <View aria-hidden style={[styles.grid, { width: size * 3 + gap * 2, gap }]}>
      {circleColors.map((backgroundColor, i) => {
        const start = i * 0.12;
        const scale = progress.interpolate({
          inputRange: [start, start + 0.4],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={backgroundColor}
            style={[
              { width: size, height: size, borderRadius: size / 2, transform: [{ scale }] },
              openSpot && i === circleColors.length - 1 ? styles.open : { backgroundColor },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  open: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.onInk },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
});
