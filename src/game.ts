import type { Profile } from './supabase';

export type Exercise = { id: string; name: string; group: string; unit: 'повт.' | 'сек'; tip: string };
export const EXERCISES: Exercise[] = [
  { id: 'pushup', name: 'Отжимания', group: 'Грудь', unit: 'повт.', tip: 'Корпус прямой, грудь почти касается пола.' },
  { id: 'knee_pushup', name: 'Отжимания с колен', group: 'Грудь', unit: 'повт.', tip: 'Спина прямая от головы до колен.' },
  { id: 'wide_pushup', name: 'Широкие отжимания', group: 'Грудь', unit: 'повт.', tip: 'Ладони шире плеч, локти под контролем.' },
  { id: 'narrow_pushup', name: 'Узкие отжимания', group: 'Трицепс', unit: 'повт.', tip: 'Ладони под грудью, локти вдоль тела.' },
  { id: 'bag_curl', name: 'Подъём сумки с книгами', group: 'Бицепс', unit: 'повт.', tip: 'Локти прижаты, без раскачки.' },
  { id: 'bag_press', name: 'Жим лёгкой сумки', group: 'Плечи', unit: 'повт.', tip: 'Жмите вверх, не прогибая поясницу.' },
  { id: 'bag_row', name: 'Тяга сумки в наклоне', group: 'Спина', unit: 'повт.', tip: 'Спина ровная, тяните к поясу.' },
  { id: 'crunch', name: 'Скручивания', group: 'Пресс', unit: 'повт.', tip: 'Поясница на полу, шею не тянуть.' },
  { id: 'plank', name: 'Планка', group: 'Пресс', unit: 'сек', tip: 'Ровная линия, дышите спокойно.' },
  { id: 'squat', name: 'Приседания', group: 'Ноги', unit: 'повт.', tip: 'Пятки на полу, колени по направлению носков.' },
  { id: 'lunge', name: 'Выпады (всего на обе ноги)', group: 'Ноги', unit: 'повт.', tip: 'Шаг вперёд, колено не заваливать внутрь.' },
];
export const byId = (id: string) => EXERCISES.find(e => e.id === id)!;

export type Item = { id: string; sets: number; reps: number };
export type Day = { title: string; rest: number; items: Item[] };

const GOALS = { strength: { reps: 0.8, rest: 90 }, muscle: { reps: 1, rest: 75 }, endurance: { reps: 1.35, rest: 45 }, health: { reps: 0.85, rest: 60 } };

// Три тренировки в неделю (пн, ср, пт), остальные дни — восстановление.
export function planFor(p: Profile, date = new Date()): Day | null {
  const idx = [1, 3, 5].indexOf(date.getDay());
  if (idx < 0) return null;
  const g = GOALS[p.goal];
  const lvl = { beginner: 0, middle: 1, advanced: 2 }[p.fitness];
  const gentle = p.age < 16 || p.age > 55;
  const sets = gentle ? 2 : 2 + Math.min(lvl, 1) + (p.xp >= 3000 ? 1 : 0);
  const load = Number(p.load ?? 1); // подстраивается под то, справляется ли человек
  const r = (n: number) => Math.max(3, Math.round(n * g.reps * load * (gentle ? 0.8 : 1)));
  const push = p.max_pushups < 5 ? 'knee_pushup' : 'pushup';
  const pushReps = r(p.max_pushups < 5 ? 6 : Math.min(p.max_pushups * 0.6, 40));
  const base = [8, 12, 16][lvl];
  const item = (id: string, reps: number): Item => ({ id, sets, reps });
  const days: [string, Item[]][] = [
    ['Грудь и трицепс', [item(push, pushReps), item(p.max_pushups < 10 ? 'knee_pushup' : 'wide_pushup', r(p.max_pushups < 10 ? 6 : p.max_pushups * 0.45)),
      item(p.max_pushups < 15 ? push : 'narrow_pushup', r(Math.max(4, Math.min(p.max_pushups * 0.35, 25)))), item('plank', r(20 + lvl * 15))]],
    ['Ноги и пресс', [item('squat', r(base * 1.5)), item('lunge', r(base)), item('crunch', r(base * 1.3)), item('plank', r(20 + lvl * 15))]],
    ['Спина, плечи, бицепс', [item('bag_row', r(base)), item('bag_press', r(base * 0.8)), item('bag_curl', r(base)), item(push, pushReps)]],
  ];
  // упражнение не должно повторяться в одном дне
  const items = days[idx][1].filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
  return { title: days[idx][0], rest: g.rest + (gentle ? 15 : 0), items };
}

// Опыт для уровня L: 15·L·(L−1). Уровень 100 — около 148 500 XP.
export const xpFor = (level: number) => 15 * level * (level - 1);
export function levelOf(xp: number) {
  let l = 1;
  while (l < 100 && xp >= xpFor(l + 1)) l++;
  return l;
}
export function rankOf(level: number) {
  if (level >= 75) return { letter: 'S', title: 'Легенда' };
  if (level >= 50) return { letter: 'A', title: 'Мастер' };
  if (level >= 35) return { letter: 'B', title: 'Боец' };
  if (level >= 20) return { letter: 'C', title: 'Атлет' };
  if (level >= 10) return { letter: 'D', title: 'Ученик' };
  return { letter: 'E', title: 'Новичок' };
}

export const ACHIEVEMENTS: Record<string, [string, string]> = {
  first: ['Первый шаг', 'Первая тренировка'],
  ten: ['Привычка', '10 тренировок'],
  fifty: ['Железная воля', '50 тренировок'],
  streak7: ['Серия', '7 тренировок подряд без долгих перерывов'],
  push500: ['500 отжиманий', 'Суммарно за всё время'],
  plank120: ['Камень', 'Планка 2 минуты'],
};
export const QUESTS = [
  { id: 'train', title: 'Завершить тренировку', xp: 30 },
  { id: 'squats', title: '30 приседаний за день', xp: 20 },
  { id: 'plank', title: '60 секунд планки за день', xp: 20 },
];
export const isoDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bishkek' }).format(d);
