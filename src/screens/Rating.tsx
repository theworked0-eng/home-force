import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { ruError, supabase } from '../supabase';
import { levelOf, rankOf } from '../game';
import { Btn, H, Rank, Screen, T } from '../ui';
import { C } from '../theme';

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
      {rows?.map(r => {
        const level = levelOf(r.xp);
        return (
          <View key={r.nickname} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1,
            borderColor: r.is_me ? C.neon : C.line, backgroundColor: r.is_me ? C.raise : C.card }}>
            <View style={{ width: 34, alignItems: 'center' }}><T display color={r.place === 1 ? C.gold : r.place < 4 ? C.glow : C.dim}>{r.place}</T></View>
            {r.avatar_url ? <Image source={{ uri: r.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} /> : <Rank letter={rankOf(level).letter} size={44} />}
            <View style={{ flex: 1 }}>
              <T>{r.nickname}{r.is_me ? ' (вы)' : ''}</T>
              <T dim small>Ранг {rankOf(level).letter}, уровень {level}</T>
            </View>
            <T color={C.glow}>{r.xp} XP</T>
          </View>
        );
      })}
      <Btn ghost title="Обновить" onPress={load} />
    </Screen>
  );
}
