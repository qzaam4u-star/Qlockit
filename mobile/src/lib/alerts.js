import { Platform, Vibration } from 'react-native';
import Constants from 'expo-constants';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// Order alerts: a sound, a vibration and (where supported) a phone notification.
//  - 'newOrder': restaurant gets a new order (insistent ring)
//  - 'ready':    customer's order is ready (chime)

const SOURCES = {
  newOrder: require('../../assets/sounds/new-order.wav'),
  ready: require('../../assets/sounds/order-ready.wav'),
};

const players = {};
let audioModeSet = false;

export function playAlert(kind) {
  try {
    if (!audioModeSet) {
      audioModeSet = true;
      setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    }
    if (!players[kind]) players[kind] = createAudioPlayer(SOURCES[kind]);
    const player = players[kind];
    player.seekTo(0).then(() => player.play(), () => player.play());
  } catch {
    // Sound is a nice-to-have; never let it break the order flow.
  }
  if (Platform.OS !== 'web') Vibration.vibrate(kind === 'newOrder' ? [0, 400, 200, 400] : 300);
}

// Phone notifications. Skipped on web, and in Expo Go on Android where the
// notifications module is limited (the in-app banner still shows there).
const notificationsSupported =
  Platform.OS !== 'web' && !(Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient');

let notificationsModule = null;

async function loadNotifications() {
  if (!notificationsSupported) return null;
  if (notificationsModule) return notificationsModule;
  try {
    const N = await import('expo-notifications');
    N.setNotificationHandler({
      // While the app is open, the in-app banner already shows order news, so a
      // pushed copy from the server only goes to the notification list.
      handleNotification: async (n) => {
        const pushed = n.request.trigger?.type === 'push';
        return { shouldPlaySound: !pushed, shouldSetBadge: false, shouldShowBanner: !pushed, shouldShowList: true };
      },
    });
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('orders', {
        name: 'Order updates',
        importance: N.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    notificationsModule = N;
    return N;
  } catch {
    return null;
  }
}

// Ask once (on first order); returns true when notifications can be shown.
export async function enableNotifications() {
  const N = await loadNotifications();
  if (!N) return false;
  try {
    const current = await N.getPermissionsAsync();
    if (current.granted || current.status === 'granted') return true;
    const asked = await N.requestPermissionsAsync();
    return asked.granted || asked.status === 'granted';
  } catch {
    return false;
  }
}

export async function notify(title, body, data = {}) {
  const N = await loadNotifications();
  if (!N) return;
  try {
    await N.scheduleNotificationAsync({ content: { title, body, data }, trigger: null });
  } catch {
    // Ignore: the in-app banner already told the user.
  }
}
