import { useEffect, useState } from 'react';
import { Pressable, View, Vibration } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Profile, ruError, supabase } from '../supabase';
import { byId, EXERCISES, isoDay, Item, planFor } from '../game';
import Figure from '../Figure';
import PlankTimer from '../PlankTimer';
import { enqueue, flush, uuid } from '../sync';
import { Bar, Btn, Card, H, Screen, Stepper, Sub, T } from '../ui';
import { C } from '../theme';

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
  const [open, setOpen] = useState<string | null>(null);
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

  function addSet(it: Item, value?: number) {
    const n = value ?? Number(inputs[it.id] ?? it.reps);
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
    // доля выполненного плана: от неё зависит нагрузка в следующий раз
    const planned = plan?.items ?? [];
    const target = planned.reduce((a, i) => a + i.sets * i.reps, 0);
    const got = planned.reduce((a, i) => a + Math.min(i.sets * i.reps, (log[i.id] ?? []).reduce((x, y) => x + y, 0)), 0);

    const client = uuid();
    await enqueue(profile.id, { client, day: isoDay(new Date()), items: payload });
    setLog({}); setExtra([]); setRestUntil(0); setOpen(null);
    await AsyncStorage.removeItem(key);
    const res = await flush(profile.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    let note = '';
    if (target) {
      const old = Number(profile.load ?? 1), share = got / target;
      const load = Math.round(Math.max(0.6, Math.min(1.6, old + (share >= 1 ? 0.05 : share < 0.6 ? -0.1 : 0))) * 100) / 100;
      if (load !== old) {
        const { error } = await supabase.from('profiles').update({ load }).eq('id', profile.id);
        if (!error) note = load > old ? ' План выполнен: в следующий раз нагрузка чуть выше.' : ' В следующий раз нагрузка будет легче.';
      }
    }
    if (res.sent.includes(client)) setMsg(`Тренировка сохранена: +${res.xp} XP, задания: +${res.bonus} XP.${note}`);
    else setMsg(res.rejected || 'Тренировка сохранена на телефоне и отправится, когда появится связь.');
    await onSaved();
  }

  const current = open ?? items.find(it => (log[it.id]?.length ?? 0) < it.sets)?.id ?? null;
  const planned = items.reduce((a, it) => a + it.sets, 0);
  const made = items.reduce((a, it) => a + Math.min(it.sets, log[it.id]?.length ?? 0), 0);

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <H>{plan ? plan.title : 'Восстановление'}</H>
        {planned > 0 && <><Bar value={made / planned} /><T dim small>Подходы: {made} из {planned}</T></>}
        {!plan && <T dim>Мышцам нужен отдых. Если хочется подвигаться, добавьте лёгкое упражнение ниже.</T>}
        {items.map(it => {
          const e = byId(it.id), done = log[it.id] ?? [], full = done.length >= it.sets, shown = current === it.id;
          return (
            <Card key={it.id} active={shown}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: shown }} onPress={() => setOpen(it.id)} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <T display>{e.name}</T>
                    <T dim small>{e.group}: {it.sets} × {it.reps} {e.unit}</T>
                  </View>
                  {full && <Ionicons name="checkmark-circle" size={26} color={C.ok} />}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {Array.from({ length: Math.max(it.sets, done.length) }, (_, i) => (
                    <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < done.length ? (full ? C.ok : C.neon) : C.line }} />
                  ))}
                </View>
              </Pressable>
              {shown && <>
                <Figure id={it.id} />
                <T dim small>{e.tip}</T>
                {it.id === 'plank' && <PlankTimer target={it.reps} onDone={sec => { addSet(it, sec); setOpen(null); }} />}
                <Stepper label={e.unit === 'сек' ? 'секунд' : 'повторов'} step={e.unit === 'сек' ? 5 : 1}
                  value={inputs[it.id] ?? String(it.reps)} onChange={v => setInputs(x => ({ ...x, [it.id]: v }))} />
                <Btn ghost={it.id === 'plank'} title={it.id === 'plank' ? 'Записать вручную' : 'Подход выполнен'} onPress={() => { addSet(it); setOpen(null); }} />
                {done.length > 0 && <>
                  <T dim small>Сделано: {done.join(', ')}</T>
                  <Btn ghost title="Убрать последний подход" onPress={() => setLog(l => ({ ...l, [it.id]: done.slice(0, -1) }))} />
                </>}
              </>}
            </Card>
          );
        })}
        {!!msg && <T color={C.glow}>{msg}</T>}
        <Btn title="Завершить тренировку" onPress={finish} disabled={!Object.values(log).some(v => v.length)} />
        <Sub>Добавить упражнение</Sub>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {EXERCISES.filter(e => !items.some(i => i.id === e.id)).map(e => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => { setExtra(x => [...x, e.id]); setOpen(e.id); }}
              style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.raise, borderRadius: 12, padding: 12 }}>
              <Ionicons name="add" size={18} color={C.glow} /><T small>{e.name}</T>
            </Pressable>
          ))}
        </View>
      </Screen>
      {restUntil > 0 && (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.raise, borderTopWidth: 2, borderColor: C.neon }}>
          <T display color={C.glow}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</T>
          <View style={{ flex: 1 }}><T>Отдых</T></View>
          <Pressable accessibilityRole="button" onPress={() => setRestUntil(0)} hitSlop={12}><T color={C.glow}>Пропустить</T></Pressable>
        </View>
      )}
    </View>
  );
}
