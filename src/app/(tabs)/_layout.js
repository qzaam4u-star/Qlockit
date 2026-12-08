import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { colors, font } from '../../theme';
import { mapSettings } from '../../config/mapSettings';

// Filled icon for the active tab, outline for the rest.
function icon(name) {
  const TabIcon = ({ color, focused }) => <Ionicons name={focused ? name : `${name}-outline`} size={23} color={color} />;
  TabIcon.displayName = `TabIcon(${name})`;
  return TabIcon;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: 11 },
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleStyle: { color: colors.navy, fontFamily: font.display, fontSize: 20 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen
        name="nearby"
        options={{
          title: 'Nearby',
          // Full-screen map with its own floating header.
          headerShown: false,
          tabBarIcon: icon('location'),
          // Admin can switch the Nearby feature off (PRD 3.4).
          href: mapSettings.nearby_enabled ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          headerShown: false,
          tabBarIcon: icon('map'),
          href: mapSettings.route_maps_enabled ? undefined : null,
        }}
      />
      <Tabs.Screen name="orders" options={{ title: 'Orders', headerTitle: 'My Orders', tabBarIcon: icon('receipt') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person') }} />
    </Tabs>
  );
}
