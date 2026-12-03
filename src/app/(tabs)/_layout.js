import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { colors } from '../../theme';
import { mapSettings } from '../../config/mapSettings';

function icon(name) {
  const TabIcon = ({ color, size }) => <Ionicons name={name} size={size} color={color} />;
  TabIcon.displayName = `TabIcon(${name})`;
  return TabIcon;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'Qlockit', tabBarIcon: icon('home') }} />
      <Tabs.Screen
        name="nearby"
        options={{
          title: 'Nearby',
          tabBarIcon: icon('location'),
          // Admin can switch the Nearby feature off (PRD 3.4).
          href: mapSettings.nearby_enabled ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          headerTitle: 'Explore Qlockit Maps',
          tabBarIcon: icon('map'),
          href: mapSettings.route_maps_enabled ? undefined : null,
        }}
      />
      <Tabs.Screen name="orders" options={{ title: 'My Orders', tabBarIcon: icon('receipt') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person') }} />
    </Tabs>
  );
}
