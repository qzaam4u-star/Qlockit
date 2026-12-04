import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { photoUrl } from '../../lib/backend';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme';
import { Btn, Empty, ErrorText, Loading, Panel, dbq, ui, useAction, useLoader } from './ui';

// Outlet Gallery & Photos: JPEG, PNG or WEBP · up to 8MB each · max 4 at once · 20 in total.
const MAX_TOTAL = 20;
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function typeOf(asset) {
  if (asset.mimeType && TYPES[asset.mimeType]) return asset.mimeType;
  const ext = (asset.fileName ?? asset.uri).split('.').pop().toLowerCase();
  return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext] ?? null;
}

export default function PhotosSection({ store, onChanged }) {
  const id = store.restaurant_id;
  const list = useLoader(() => dbq(supabase.from('outlet_photos').select('*').eq('restaurant_id', id).order('created_at')), id);
  const act = useAction();
  const [confirm, setConfirm] = useState(null);
  const photos = list.data ?? [];
  const room = MAX_TOTAL - photos.length;

  const pick = () =>
    act.run(async () => {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: Math.min(4, room),
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.length) return;
      const assets = res.assets.slice(0, Math.min(4, room));
      for (const [i, a] of assets.entries()) {
        const type = typeOf(a);
        if (!type) throw new Error('Only JPEG, PNG or WEBP photos can be uploaded.');
        const bytes = await (await fetch(a.uri)).arrayBuffer();
        if (bytes.byteLength > MAX_BYTES) throw new Error('Each photo must be 8MB or smaller.');
        const path = `${id}/${Date.now()}-${i}.${TYPES[type]}`;
        const { error } = await supabase.storage.from('outlet-photos').upload(path, bytes, { contentType: type });
        if (error) throw new Error(error.message);
        await dbq(supabase.from('outlet_photos').insert({ restaurant_id: id, path }));
      }
      list.reload();
      onChanged();
    });

  const remove = (p) =>
    act.run(async () => {
      await supabase.storage.from('outlet-photos').remove([p.path]);
      await dbq(supabase.from('outlet_photos').delete().eq('id', p.id));
      setConfirm(null);
      list.reload();
      onChanged();
    });

  return (
    <Panel title="Outlet Gallery & Photos" sub="Upload photos of your establishment, dining ambience, and signature food dishes">
      <Pressable
        onPress={pick}
        disabled={act.busy || room <= 0}
        style={[ui.card, { alignItems: 'center', paddingVertical: 26, borderStyle: 'dashed', borderColor: '#C9CCF2', backgroundColor: '#FAFAFF' }, room <= 0 && { opacity: 0.5 }]}
      >
        <Ionicons name="cloud-upload-outline" size={30} color={colors.navy2} />
        <Text style={ui.strong}>{act.busy ? 'Uploading…' : 'Click to select images'}</Text>
        <Text style={ui.muted}>JPEG, PNG or WEBP · up to 8MB each · max 4 at once · {photos.length}/{MAX_TOTAL} used</Text>
      </Pressable>
      <ErrorText>{list.error || act.error}</ErrorText>
      {list.loading ? <Loading /> : null}
      {!list.loading && !photos.length ? <Empty icon="image-outline" title="No photos yet" text="Photos appear on your store page for customers." /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {photos.map((p) => (
          <View key={p.id} style={{ width: 150, gap: 6 }}>
            <Image source={{ uri: photoUrl(p.path) }} style={{ width: 150, height: 110, borderRadius: 14, backgroundColor: colors.tint }} />
            {confirm === p.id ? (
              <View style={ui.row}>
                <Btn label="Keep" kind="outline" onPress={() => setConfirm(null)} style={{ flex: 1, paddingHorizontal: 8 }} />
                <Btn label="Delete" kind="danger" busy={act.busy} onPress={() => remove(p)} style={{ flex: 1, paddingHorizontal: 8 }} />
              </View>
            ) : (
              <Btn label="Remove" kind="danger" icon="trash-outline" onPress={() => setConfirm(p.id)} />
            )}
          </View>
        ))}
      </View>
    </Panel>
  );
}
