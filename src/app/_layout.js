import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppProvider } from '../state/AppStore';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <AppProvider>
      <Stack
        screenOptions={{
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.card },
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="restaurant/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="cart" options={{ title: 'Checkout' }} />
        <Stack.Screen name="order/[id]" options={{ title: 'Order status' }} />
        <Stack.Screen name="wallet" options={{ title: 'Qlockit Wallet' }} />
        <Stack.Screen name="refer" options={{ title: 'Refer a Restaurant' }} />
        <Stack.Screen name="partner" options={{ title: 'Restaurant dashboard (demo)' }} />
      </Stack>
      <StatusBar style="auto" />
    </AppProvider>
  );
}
