// Очередь тренировок: сохраняются на телефоне и отправляются, когда есть связь.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export type Pending = { client: string; day: string; items: { exercise: string; value: number }[] };
const key = (userId: string) => `queue:${userId}`;
export const uuid = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

export async function pending(userId: string): Promise<Pending[]> {
  return JSON.parse((await AsyncStorage.getItem(key(userId))) ?? '[]');
}

type Result = { xp: number; bonus: number; sent: string[]; rejected: string };
let lock: Promise<unknown> = Promise.resolve();
// все изменения очереди идут строго по одному, чтобы ничего не потерять
function serial<R>(fn: () => Promise<R>): Promise<R> {
  const next = lock.then(fn, fn);
  lock = next.catch(() => {});
  return next;
}

export const enqueue = (userId: string, w: Pending) =>
  serial(async () => AsyncStorage.setItem(key(userId), JSON.stringify([...(await pending(userId)), w])));

export function flush(userId: string): Promise<Result> {
  return serial(async () => {
    const res: Result = { xp: 0, bonus: 0, sent: [], rejected: '' };
    for (const w of await pending(userId)) {
      const { data, error } = await supabase.rpc('complete_workout', { p_items: w.items, p_day: w.day, p_client: w.client });
      // P0001 — сервер отклонил тренировку окончательно; при других ошибках оставляем в очереди
      if (error && error.code !== 'P0001') break;
      if (error) res.rejected = error.message;
      else { res.xp += data.xp; res.bonus += data.bonus; res.sent.push(w.client); }
      await AsyncStorage.setItem(key(userId), JSON.stringify((await pending(userId)).filter(x => x.client !== w.client)));
    }
    return res;
  });
}
