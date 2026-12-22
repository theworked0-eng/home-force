import { useEffect, useState } from 'react';
import { Alert, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Profile, ruError, supabase } from '../supabase';
import { setReminders } from '../reminders';
import { Btn, Card, Choice, H, Screen, T } from '../ui';

export default function Account({ profile, email, edit, reload }:
  { profile: Profile; email: string; edit: () => void; reload: () => Promise<void> }) {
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
      <H>{profile.nickname}</H>
      {profile.avatar_url && <Image source={{ uri: profile.avatar_url }} style={{ width: 96, height: 96, borderRadius: 48 }} />}
      <Card><T>{profile.name}, {profile.age}</T><T dim>{email}</T><T dim>{profile.height_cm} см · {profile.weight_kg} кг · максимум отжиманий: {profile.max_pushups}</T></Card>
      <Btn ghost title="Сменить аватар" onPress={avatar} />
      <Btn ghost title="Изменить данные" onPress={edit} />
      <Choice label="Напоминания (пн, ср, пт)" value={hour} onChange={reminder} options={[['off', 'Выкл'], ['8', '08:00'], ['13', '13:00'], ['19', '19:00']]} />
      {!!msg && <T>{msg}</T>}
      <Btn title="Выйти" onPress={signOut} />
      <Btn ghost title="Удалить аккаунт" onPress={remove} />
    </Screen>
  );
}
