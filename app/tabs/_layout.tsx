import { Redirect, Tabs } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';
import Loading from '@/components/Loading';
import { useGroup } from '@/context/GroupContext';
import { homeRoute, useSession } from '@/context/SessionContext';
import Colors from '../../constants/Colors';

export default function TabsLayout() {
  const session = useSession();
  const { requests } = useGroup();
  // This also runs if they sign out or get removed while the app is open.
  if (!session.ready) return <Loading />;
  if (!session.user || !session.profile || !session.membership) {
    return <Redirect href={homeRoute(session)} />;
  }

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#FFADAD',
        tabBarInactiveTintColor: '#000',
        tabBarStyle: {
          backgroundColor: Colors.light.tab,
          height: 75,
        },
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof FontAwesome.glyphMap = 'circle';

          switch (route.name) {
            case 'explore':
              iconName = 'compass';
              break;
            case 'bucket':
              iconName = 'archive';
              break;
            case 'friends':
              iconName = 'users';
              break;
            case 'profile':
              iconName = 'user';
              break;
          }

          return <FontAwesome name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="bucket" options={{ title: 'Bucket' }} />
      <Tabs.Screen
        name="profile"
        // Shows owners and admins that someone is waiting to be let in.
        options={{ title: 'Profile', tabBarBadge: requests.length || undefined }}
      />
    </Tabs>
  );
}
