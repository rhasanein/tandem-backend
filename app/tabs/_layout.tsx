import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Loading from '@/components/Loading';
import { circleColors, colors, fonts } from '@/constants/theme';
import { useGroup } from '@/context/GroupContext';
import { homeRoute, useSession } from '@/context/SessionContext';
type IconName = keyof typeof Ionicons.glyphMap;

/** Filled in on the tab you're on. */
const icon =
  (active: IconName, inactive: IconName) =>
  ({ focused, color, size }: { focused: boolean; color: string; size: number }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={color} />
  );

export default function TabsLayout() {
  const session = useSession();
  const { requests } = useGroup();
  const { bottom } = useSafeAreaInsets();
  // This also runs if they sign out or get removed while the app is open.
  if (!session.ready) return <Loading />;
  if (!session.user || !session.profile || !session.membership) {
    return <Redirect href={homeRoute(session)} />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          height: 62 + bottom,
          paddingTop: 6,
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
        },
        tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 12, lineHeight: 16 },
        tabBarBadgeStyle: { backgroundColor: circleColors[0], color: colors.ink },
      }}
    >
      <Tabs.Screen
        name="explore"
        options={{ title: 'Home', tabBarIcon: icon('home', 'home-outline') }}
      />
      <Tabs.Screen
        name="bucket"
        options={{
          title: 'Bucket list',
          tabBarIcon: icon('checkmark-circle', 'checkmark-circle-outline'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: icon('person', 'person-outline'),
          // Shows owners and admins that someone is waiting to be let in.
          tabBarBadge: requests.length || undefined,
        }}
      />
    </Tabs>
  );
}
