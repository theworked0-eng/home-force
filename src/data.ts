import { supabase } from './supabase';
import { isoDay } from './game';

export type Stats = {
  quests: string[]; achievements: string[]; workouts: number;
  days: { day: string; xp: number }[]; records: Record<string, number>; streak: number;
};

export async function loadStats(userId: string): Promise<Stats> {
  const since = isoDay(new Date(Date.now() - 13 * 864e5));
  const [q, a, c, w, s] = await Promise.all([
    supabase.from('quest_claims').select('quest').eq('user_id', userId).eq('day', isoDay(new Date())),
    supabase.from('achievements').select('code').eq('user_id', userId),
    supabase.from('workouts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('workouts').select('day,xp').eq('user_id', userId).gte('day', since),
    // сервер отдаёт не больше 1000 строк, поэтому берём самые большие значения первыми
    supabase.from('workout_sets').select('exercise_id,value').eq('user_id', userId).order('value', { ascending: false }).limit(1000),
  ]);
  const error = q.error || a.error || c.error || w.error || s.error;
  if (error) throw new Error(error.message);
  const streak = await supabase.rpc('my_streak');
  if (streak.error) throw new Error(streak.error.message);
  const records: Record<string, number> = {};
  for (const r of s.data!) records[r.exercise_id] = Math.max(records[r.exercise_id] ?? 0, r.value);
  return {
    quests: q.data!.map(x => x.quest), achievements: a.data!.map(x => x.code), workouts: c.count ?? 0,
    days: w.data!, records, streak: streak.data ?? 0,
  };
}
