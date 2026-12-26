import { Stack } from 'expo-router';
import { colors } from '@/constants/theme';

export default function SignupLayout() {
  return (
    <Stack
      screenOptions={{
        // Only here for the back button. Each screen has its own title.
        title: '',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.ground },
        headerTintColor: colors.ink,
        headerBackButtonDisplayMode: 'minimal',
      }}
    />
  );
}
