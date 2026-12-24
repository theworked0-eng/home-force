import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { ruError, supabase } from '../supabase';
import { levelOf, rankOf } from '../game';
import { Btn, Choice, Field, H, Rank, Screen, T } from '../ui';
import { C } from '../theme';

type Row = { place: number; nickname: string; avatar_url: string | null; xp: number; score: number; is_me: boolean; is_friend: boolean };

export default function Rating() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [period, setPeriod] = useState<'week' | 'all'>('week');
  const [who, setWho] = useState<'all' | 'friends'>('all');
  const [friend, setFriend] = useState('');
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('board', { p_week: period === 'week', p_friends: who === 'friends' });
    if (error) setMsg(ruError(error.message)); else setRows(data);
  }, [period, who]);
  useEffect(() => { setRows(null); setMsg(''); load(); }, [load]);

  async function change(fn: 'add_friend' | 'remove_friend', nick: string) {
    if (!nick.trim()) return setMsg('Введите никнейм друга');
    const { error } = await supabase.rpc(fn, { p_nick: nick.trim() });
    if (error) return setMsg(ruError(error.message));
    setMsg(fn === 'add_friend' ? 'Друг добавлен' : 'Друг убран');
    setFriend('');
    await load();
  }

  return (
    <Screen>
      <H>Рейтинг</H>
      <Choice label="Период" value={period} onChange={setPeriod} options={[['week', 'Эта неделя'], ['all', 'Всё время']]} />
      <Choice label="Кто" value={who} onChange={setWho} options={[['all', 'Все'], ['friends', 'Друзья']]} />
      {who === 'friends' && <>
        <Field label="Никнейм друга" value={friend} onChangeText={setFriend} autoCapitalize="none" maxLength={20} />
        <Btn ghost title="Добавить друга" onPress={() => change('add_friend', friend)} />
      </>}
      {!!msg && <T color={C.glow}>{msg}</T>}
      {!rows && !msg && <T dim>Загрузка…</T>}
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
              {!r.is_me && (
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => change(r.is_friend ? 'remove_friend' : 'add_friend', r.nickname)}>
                  <T small color={C.glow}>{r.is_friend ? 'Убрать из друзей' : 'Добавить в друзья'}</T>
                </Pressable>
              )}
            </View>
            <T color={C.glow}>{r.score} XP</T>
          </View>
        );
      })}
      <Btn ghost title="Обновить" onPress={load} />
    </Screen>
  );
}
