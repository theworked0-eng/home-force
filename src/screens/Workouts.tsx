import { useEffect, useState } from 'react';
import { Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Profile, ruError, supabase } from '../supabase';
import { byId, EXERCISES, isoDay, Item, planFor } from '../game';
import { Btn, Card, Field, H, Screen, T } from '../ui';

// В результате хранится сумма повторов (для планки — лучшее время).
type Log = Record<string, number[]>;

export default function Workouts({ profile, onSaved }: { profile: Profile; onSaved: () => Promise<void> }) {
  const plan = planFor(profile);
  const [log, setLog] = useState<Log>({});
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const [restUntil, setRestUntil] = useState(0);
  const [left, setLeft] = useState(0);
  const [msg, setMsg] = useState('');
  const [ready, setReady] = useState(false);
  const key = `draft:${profile.id}:${isoDay(new Date())}`;

  // Незавершённая тренировка не теряется при переключении вкладок и перезапуске
  useEffect(() => {
    AsyncStorage.getItem(key).then(v => {
      if (v) { const d = JSON.parse(v); setLog(d.log); setExtra(d.extra); }
      setReady(true);
    });
  }, [key]);
  useEffect(() => { if (ready) AsyncStorage.setItem(key, JSON.stringify({ log, extra })); }, [log, extra, ready, key]);

  useEffect(() => {
    if (!restUntil) return;
    const t = setInterval(() => {
      const sec = Math.ceil((restUntil - Date.now()) / 1000);
      setLeft(Math.max(0, sec));
      if (sec <= 0) { Vibration.vibrate(500); setRestUntil(0); }
    }, 250);
    return () => clearInterval(t);
  }, [restUntil]);

  const items: Item[] = [...(plan?.items ?? []), ...extra.filter(id => !plan?.items.some(i => i.id === id)).map(id => ({ id, sets: 1, reps: 10 }))];

  function addSet(it: Item) {
    const n = Number(inputs[it.id] ?? it.reps);
    if (!Number.isInteger(n) || n <= 0 || n > 600) return setMsg('Введите число от 1 до 600');
    setMsg('');
    setLog(l => ({ ...l, [it.id]: [...(l[it.id] ?? []), n] }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const rest = plan?.rest ?? 60;
    setLeft(rest); setRestUntil(Date.now() + rest * 1000);
  }

  async function finish() {
    const payload = Object.entries(log).filter(([, v]) => v.length).map(([exercise, v]) => ({
      exercise, value: exercise === 'plank' ? Math.max(...v) : v.reduce((a, b) => a + b, 0),
    }));
    if (!payload.length) return setMsg('Отметьте хотя бы один подход');
    const { data, error } = await supabase.rpc('complete_workout', { p_items: payload });
    if (error) return setMsg(ruError(error.message));
    setLog({}); setExtra([]); setRestUntil(0);
    await AsyncStorage.removeItem(key);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setMsg(`Тренировка сохранена: +${data.xp} XP, задания: +${data.bonus} XP`);
    await onSaved();
  }

  return (
    <Screen>
      <H>{plan ? plan.title : 'День восстановления'}</H>
      {!plan && <T dim>Мышцам нужен отдых. Если хочется подвигаться, добавьте лёгкое упражнение ниже.</T>}
      {restUntil > 0 && <Card active><T>Отдых: {left} с</T><Btn ghost title="Пропустить" onPress={() => setRestUntil(0)} /></Card>}
      {items.map(it => {
        const e = byId(it.id), done = log[it.id] ?? [];
        return (
          <Card key={it.id} active={done.length >= it.sets}>
            <T>{e.name} · {e.group}</T>
            <T dim>План: {it.sets} × {it.reps} {e.unit}. {e.tip}</T>
            {done.length > 0 && <T>Сделано: {done.join(', ')}</T>}
            <Field label={e.unit === 'сек' ? 'Секунд в подходе' : 'Повторов в подходе'} keyboardType="number-pad"
              value={inputs[it.id] ?? String(it.reps)} onChangeText={v => setInputs(x => ({ ...x, [it.id]: v }))} />
            <Btn ghost title="Подход выполнен" onPress={() => addSet(it)} />
            {done.length > 0 && <Btn ghost title="Убрать последний подход" onPress={() => setLog(l => ({ ...l, [it.id]: done.slice(0, -1) }))} />}
          </Card>
        );
      })}
      {!!msg && <T>{msg}</T>}
      <Btn title="Завершить тренировку" onPress={finish} disabled={!Object.values(log).some(v => v.length)} />
      <H>Все упражнения</H>
      {EXERCISES.filter(e => !items.some(i => i.id === e.id)).map(e =>
        <Btn key={e.id} ghost title={`+ ${e.group}: ${e.name}`} onPress={() => setExtra(x => [...x, e.id])} />)}
    </Screen>
  );
}
