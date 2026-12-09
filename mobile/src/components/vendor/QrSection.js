import { useMemo } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import QRCode from 'qrcode';
import { SITE_URL } from '../../lib/supabase';
import { colors } from '../../theme';
import { Btn, Panel, ui } from './ui';

// Digital QR Terminal: a QR code for the counter that opens this store's menu.
export function menuUrl(storeId) {
  return SITE_URL ? `${SITE_URL}/restaurant/${storeId}` : Linking.createURL(`restaurant/${storeId}`);
}

export default function QrSection({ store }) {
  const router = useRouter();
  const url = menuUrl(store.restaurant_id);
  const qr = useMemo(() => QRCode.create(url, { errorCorrectionLevel: 'M' }).modules, [url]);

  const download = async () => {
    if (Platform.OS === 'web') {
      const svg = await QRCode.toString(url, { type: 'svg', margin: 2, width: 1024, color: { dark: colors.navy, light: '#FFFFFF' } });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      a.download = `qlockit-qr-${store.restaurant_id}.svg`;
      a.click();
      URL.revokeObjectURL(a.href);
    } else {
      await Share.share({ message: `Order ahead at ${store.restaurant_name} on Qlockit: ${url}` });
    }
  };

  const cell = 7;
  return (
    <Panel title="Digital QR Terminal" sub="INSTANT COUNTER TERMINAL">
      <View style={[ui.card, { alignItems: 'center', gap: 12, paddingVertical: 22 }]}>
        <Text style={ui.strong}>Digital Counter QR Code</Text>
        <Text style={[ui.muted, { textAlign: 'center' }]}>Display this QR code at your billing desk for instant digital ordering and token generation.</Text>
        <View style={{ padding: 14, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E4E4E7' }} accessibilityLabel="QR code for your menu">
          {Array.from({ length: qr.size }, (_, y) => (
            <View key={y} style={{ flexDirection: 'row' }}>
              {Array.from({ length: qr.size }, (_, x) => (
                <View key={x} style={{ width: cell, height: cell, backgroundColor: qr.get(x, y) ? colors.navy : '#fff' }} />
              ))}
            </View>
          ))}
        </View>
        <Text style={ui.strong}>{store.restaurant_name}</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={ui.label}>DIRECT MENU URL</Text>
        <Text selectable style={[ui.input, { color: colors.navy2 }]}>{url}</Text>
        {!SITE_URL ? <Text style={ui.hint}>Set EXPO_PUBLIC_SITE_URL to your Cloudflare address so the QR opens in any phone browser.</Text> : null}
      </View>
      <View style={ui.twoCol}>
        <Btn style={ui.col} label={Platform.OS === 'web' ? 'Download Printable QR' : 'Share Menu Link'} icon="download-outline" onPress={download} />
        <Btn style={ui.col} label="Preview Live Menu →" kind="outline" onPress={() => router.push(`/restaurant/${store.restaurant_id}`)} />
      </View>
    </Panel>
  );
}
