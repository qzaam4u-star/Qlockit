import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Outfit_400Regular } from '@expo-google-fonts/outfit/400Regular';
import { Outfit_500Medium } from '@expo-google-fonts/outfit/500Medium';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import CashPopup from '../components/CashPopup';
import OrderAlerts from '../components/OrderAlerts';
import { AppProvider } from '../state/AppStore';
import { colors, font } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <AppProvider>
      <Stack
        screenOptions={{
          headerTintColor: colors.navy,
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: font.display, fontSize: 19, color: colors.navy },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="restaurant/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="cart" options={{ title: 'Checkout' }} />
        <Stack.Screen name="order/[id]" options={{ title: 'Order status' }} />
        <Stack.Screen name="qlockit-cash" options={{ title: 'My Qlockit Cash' }} />
        <Stack.Screen name="my-coupons" options={{ title: 'My Coupons' }} />
        <Stack.Screen name="admin-cash" options={{ title: 'Qlockit Cash Management' }} />
        <Stack.Screen name="refer" options={{ title: 'Refer a Restaurant' }} />
        <Stack.Screen name="partner" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Sign in' }} />
        <Stack.Screen name="payment-done" options={{ headerShown: false }} />
      </Stack>
      <OrderAlerts />
      <CashPopup />
      <StatusBar style="auto" />
    </AppProvider>
  );
}
