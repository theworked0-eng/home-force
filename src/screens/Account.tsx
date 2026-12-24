import { useEffect, useState } from 'react';
import { Alert, Image, Linking, Pressable, View } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { LinkAccount } from './AccountLink';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Profile, ruError, supabase } from '../supabase';
import { setReminders } from '../reminders';
import { Btn, Card, Choice, H, Rank, Row, Screen, T } from '../ui';
import { levelOf, rankOf } from '../game';
import { C } from '../theme';

export default function Account({ profile, user, edit, reload }:
  { profile: Profile; user: User; edit: () => void; reload: () => Promise<void> }) {
  const [hour, setHour] = useState('off');
  const [msg, setMsg] = useState('');
  useEffect(() => { AsyncStorage.getItem('reminder').then(v => v && setHour(v)); }, []);

  async function reminder(v: string) {
    const ok = await setReminders(v === 'off' ? null : Number(v));
    if (!ok) return setMsg('Разрешите уведомления в настройках телефона');
    setHour(v); setMsg('');
    await AsyncStorage.setItem('reminder', v);
  }

  async function avatar() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 });
    if (res.canceled) return;
    try {
      const body = await (await fetch(res.assets[0].uri)).arrayBuffer();
      const path = `${profile.id}/avatar`;
      const up = await supabase.storage.from('avatars').upload(path, body, { upsert: true, contentType: res.assets[0].mimeType ?? 'image/jpeg' });
      if (up.error) return setMsg(ruError(up.error.message));
      const url = `${supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', profile.id);
      if (error) return setMsg(ruError(error.message));
      await reload();
    } catch (e) { setMsg(ruError(e instanceof Error ? e.message : String(e))); }
  }

  async function signOut() {
    await setReminders(null);
    await AsyncStorage.removeItem('reminder');
    await supabase.auth.signOut({ scope: 'local' });
  }

  function remove() {
    Alert.alert('Удалить аккаунт?', 'Профиль и весь прогресс будут удалены без возможности восстановления.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: async () => {
        const file = await supabase.storage.from('avatars').remove([`${profile.id}/avatar`]);
        if (file.error) return setMsg(ruError(file.error.message));
        const { error } = await supabase.rpc('delete_account');
        if (error) setMsg(ruError(error.message)); else await signOut();
      } },
    ]);
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Сменить аватар" onPress={avatar}>
          {profile.avatar_url
            ? <Image source={{ uri: profile.avatar_url }} style={{ width: 112, height: 112, borderRadius: 56, borderWidth: 2, borderColor: C.neon }} />
            : <Rank letter={rankOf(levelOf(profile.xp)).letter} size={112} />}
        </Pressable>
        <H>{profile.name}</H>
        <T dim small>{profile.nickname}</T>
      </View>
      <Card>
        {[['Возраст', `${profile.age}`], ['Рост', `${profile.height_cm} см`], ['Вес', `${profile.weight_kg} кг`], ['Максимум отжиманий', `${profile.max_pushups}`]].map(([k, v], i) => (
          <Row key={k} line={i > 0}><View style={{ flex: 1 }}><T dim>{k}</T></View><T>{v}</T></Row>
        ))}
      </Card>
      <LinkAccount user={user} />
      <Btn ghost title="Сменить аватар" onPress={avatar} />
      <Btn ghost title="Изменить данные" onPress={edit} />
      <Choice label="Напоминания (пн, ср, пт)" value={hour} onChange={reminder} options={[['off', 'Выкл'], ['8', '08:00'], ['13', '13:00'], ['19', '19:00']]} />
      {!!msg && <T>{msg}</T>}
      {!user.is_anonymous && <Btn ghost title="Выйти" onPress={signOut} />}
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://github.com/theworked0-eng/home-force/blob/main/docs/privacy.md')} style={{ alignItems: 'center', padding: 8 }}>
        <T color={C.glow}>Политика конфиденциальности</T>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={remove} style={{ alignItems: 'center', padding: 12 }}><T color={C.bad}>Удалить аккаунт</T></Pressable>
    </Screen>
  );
}
