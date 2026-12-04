import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { supabase } from './supabase';

// Push notifications for orders ("New order", "Your Order Is Ready!").
// The backend sends them through the Expo push service, which delivers through
// Firebase Cloud Messaging on Android and APNs on iPhone.
// Needs a development or store build: Expo Go cannot receive remote pushes.

const canPush = () => Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient';
let tapListener = null;

export async function registerPushToken(uid) {
  if (!supabase || !canPush()) return;
  try {
    const Notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Orders',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 250, 150, 250],
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return; // run "eas init" first (see BACKEND_SETUP.md)
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await supabase.from('push_tokens').upsert({ token, user_id: uid, platform: Platform.OS, updated_at: new Date().toISOString() });

    // Tapping a notification opens the order (customer) or the dashboard (vendor).
    if (!tapListener) {
      tapListener = Notifications.addNotificationResponseReceivedListener((response) => {
        const url = response.notification.request.content.data?.url;
        if (typeof url === 'string' && url.startsWith('/')) router.push(url);
      });
    }
  } catch {
    // Push is a bonus; the app works without it.
  }
}

// Call before signing out so this phone stops getting the old account's alerts.
export async function forgetPushToken() {
  if (!supabase || !canPush()) return;
  try {
    const Notifications = await import('expo-notifications');
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await supabase.from('push_tokens').delete().eq('token', token);
  } catch {
    // ignore
  }
}
