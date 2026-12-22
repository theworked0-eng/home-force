import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { ruError, supabase } from '../supabase';
import { levelOf, rankOf } from '../game';
import { Btn, Card, H, Screen, T } from '../ui';

type Row = { place: number; nickname: string; avatar_url: string | null; xp: number; is_me: boolean };

export default function Rating() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('leaderboard');
    if (error) setMsg(ruError(error.message)); else { setRows(data); setMsg(''); }
  }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <Screen>
      <H>Рейтинг</H>
      {!rows && !msg && <T dim>Загрузка…</T>}
      {!!msg && <T>{msg}</T>}
      {rows?.map(r => (
        <Card key={r.nickname} active={r.is_me}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T>#{r.place}</T>
            {r.avatar_url ? <Image source={{ uri: r.avatar_url }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : null}
            <View style={{ flex: 1 }}>
              <T>{r.nickname}{r.is_me ? ' (вы)' : ''}</T>
              <T dim>{rankOf(levelOf(r.xp)).letter} · уровень {levelOf(r.xp)} · {r.xp} XP</T>
            </View>
          </View>
        </Card>
      ))}
      <Btn ghost title="Обновить" onPress={load} />
    </Screen>
  );
}
