import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Image, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { ruError, supabase } from '../supabase';
import { C, F, FB } from '../theme';

type Msg = { id: number; nickname: string; avatar_url: string | null; body: string; created_at: string; is_me: boolean };

const newId = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
const problem = (m: string) => /could not find the function/i.test(m) ? 'Чат ещё не включён на сервере' : ruError(m);
const when = (iso: string) => {
  const d = new Date(iso), two = (n: number) => String(n).padStart(2, '0');
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return d.toDateString() === new Date().toDateString() ? time : `${two(d.getDate())}.${two(d.getMonth() + 1)} ${time}`;
};

export default function Chat({ userId }: { userId: string }) {
  const cacheKey = `chat:${userId}`, draftKey = `chatdraft:${userId}`;
  const [rows, setRows] = useState<Msg[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(0);
  const [busy, setBusy] = useState(false);
  const older = useRef<Msg[]>([]);
  const noMore = useRef(false);
  const loading = useRef(false);
  const seq = useRef(0);
  // номер повторяется при повторной отправке того же текста, чтобы не было дублей
  const pending = useRef<{ body: string; id: string } | null>(null);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    const { data, error } = await supabase.rpc('chat_list', { p_before: null });
    if (mine !== seq.current) return;
    if (error) {
      setError(problem(error.message));
      setRows(r => r ?? []);
      return;
    }
    const latest = data as Msg[];
    const min = latest.length === 50 ? latest[49].id : 0;
    older.current = min ? older.current.filter(m => m.id < min) : [];
    setRows([...latest, ...older.current]);
    setError('');
    AsyncStorage.setItem(cacheKey, JSON.stringify(latest));
  }, [cacheKey]);

  useEffect(() => {
    AsyncStorage.getItem(cacheKey).then(v => { if (v) setRows(r => r ?? JSON.parse(v)); });
    AsyncStorage.getItem(draftKey).then(v => { if (v) setText(t => t || v); });
    load();
    supabase.rpc('chat_blocked').then(({ data }) => setBlocked(data ?? 0));
    const timer = setInterval(() => { if (AppState.currentState === 'active') load(); }, 5000);
    return () => { clearInterval(timer); seq.current++; };
  }, [load, cacheKey, draftKey]);

  const more = async () => {
    if (loading.current || noMore.current || !rows || rows.length < 50) return;
    loading.current = true;
    const { data, error } = await supabase.rpc('chat_list', { p_before: rows[rows.length - 1].id });
    loading.current = false;
    if (error) return;
    if (data.length < 50) noMore.current = true;
    older.current = [...older.current, ...data];
    setRows(r => [...(r ?? []), ...data]);
  };

  const type = (v: string) => { setText(v); AsyncStorage.setItem(draftKey, v); };

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    if (pending.current?.body !== body) pending.current = { body, id: newId() };
    setBusy(true);
    setNote('');
    const { error } = await supabase.rpc('chat_send', { p_body: body, p_client: pending.current.id });
    setBusy(false);
    if (error) return setNote(problem(error.message));
    pending.current = null;
    type('');
    await load();
  };

  const act = async (fn: 'chat_delete' | 'chat_report' | 'chat_block', id: number, done: string) => {
    const { error } = await supabase.rpc(fn, { p_id: id });
    if (error) return setNote(problem(error.message));
    setOpen(null);
    setNote(done);
    older.current = older.current.filter(m => m.id !== id);
    if (fn === 'chat_block') { older.current = []; noMore.current = false; setBlocked(b => b + 1); }
    await load();
  };

  const unblock = async () => {
    const { error } = await supabase.rpc('chat_unblock_all');
    if (error) return setNote(problem(error.message));
    setBlocked(0);
    setNote('Блокировка снята');
    older.current = [];
    noMore.current = false;
    await load();
  };

  const Action = ({ title, onPress }: { title: string; onPress: () => void }) => (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress}><Text style={s.action}>{title}</Text></Pressable>
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <View style={s.head}>
        <Text style={s.title}>Общий чат</Text>
        <Text style={s.hint}>Его видят все. Не пишите телефон и адрес.</Text>
        {blocked > 0 && <Action title={`Разблокировать всех (${blocked})`} onPress={unblock} />}
        {!!error && <Text style={s.hint} accessibilityRole="alert">{error}</Text>}
      </View>

      {rows?.length
        ? <FlatList inverted data={rows} keyExtractor={m => String(m.id)} onEndReached={more} onEndReachedThreshold={0.4}
            keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.list}
            renderItem={({ item: m }) => (
              <View style={[s.line, m.is_me && { justifyContent: 'flex-end' }]}>
                {!m.is_me && (m.avatar_url
                  ? <Image source={{ uri: m.avatar_url }} style={s.avatar} />
                  : <View style={[s.avatar, s.letter]}><Text style={s.letterText}>{m.nickname[0].toUpperCase()}</Text></View>)}
                <Pressable accessibilityRole="button" accessibilityHint="Открыть действия с сообщением"
                  onPress={() => setOpen(open === m.id ? null : m.id)} style={[s.bubble, m.is_me && s.mine]}>
                  {!m.is_me && <Text style={s.nick}>{m.nickname}</Text>}
                  <Text style={[s.body, m.is_me && { color: C.on }]}>{m.body}</Text>
                  <Text style={[s.time, m.is_me && { color: C.line }]}>{when(m.created_at)}</Text>
                  {open === m.id && (
                    <View style={s.actions}>
                      {m.is_me
                        ? <Pressable accessibilityRole="button" hitSlop={8} onPress={() => act('chat_delete', m.id, 'Сообщение удалено')}>
                            <Text style={[s.action, { color: C.on }]}>Удалить у всех</Text>
                          </Pressable>
                        : <>
                            <Action title="Пожаловаться" onPress={() => act('chat_report', m.id, 'Жалоба отправлена, сообщение скрыто у вас')} />
                            <Action title="Заблокировать" onPress={() => act('chat_block', m.id, `Сообщения ${m.nickname} скрыты`)} />
                          </>}
                    </View>
                  )}
                </Pressable>
              </View>
            )} />
        : <View style={s.empty}><Text style={s.hint}>{rows ? (error ? '' : 'Сообщений пока нет. Напишите первым.') : 'Загрузка…'}</Text></View>}

      {!!note && <Text style={s.note}>{note}</Text>}
      <View style={s.form}>
        <TextInput accessibilityLabel="Сообщение" placeholder="Сообщение" placeholderTextColor={C.dim}
          value={text} onChangeText={type} multiline maxLength={500} style={s.input} />
        <Pressable accessibilityRole="button" accessibilityLabel="Отправить" onPress={send} disabled={busy || !text.trim()}
          style={[s.send, (busy || !text.trim()) && { backgroundColor: C.raise }]}>
          <Ionicons name="arrow-up" size={24} color={busy || !text.trim() ? C.dim : C.on} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 8, gap: 4 },
  title: { color: C.text, fontSize: 30, fontFamily: F, letterSpacing: -0.5 },
  hint: { color: C.dim, fontSize: 13, lineHeight: 18, fontFamily: FB },
  list: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  letter: { backgroundColor: C.raise, alignItems: 'center', justifyContent: 'center' },
  letterText: { color: C.text, fontFamily: F, fontSize: 14 },
  bubble: { maxWidth: '80%', backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 8 },
  mine: { backgroundColor: C.neon, borderColor: C.neon, borderBottomLeftRadius: 18, borderBottomRightRadius: 4 },
  nick: { color: C.text, fontFamily: F, fontSize: 13 },
  body: { color: C.text, fontFamily: FB, fontSize: 16, lineHeight: 22 },
  time: { color: C.dim, fontFamily: FB, fontSize: 11, alignSelf: 'flex-end' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingTop: 8 },
  action: { color: C.glow, fontFamily: F, fontSize: 13 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  note: { color: C.glow, fontFamily: FB, fontSize: 13, paddingHorizontal: 24, paddingBottom: 4 },
  form: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12 },
  input: { flex: 1, minHeight: 48, maxHeight: 120, color: C.text, backgroundColor: C.card, borderColor: C.line, borderWidth: 1.5, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, fontFamily: FB },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.neon, alignItems: 'center', justifyContent: 'center' },
});
