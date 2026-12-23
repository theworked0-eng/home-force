// Расчёты без привязки к экрану: даты, серии, высота.
const STEP = 40, BONUS = 5, MAX_BONUS = 40, START = 800;
const CAMPS = [
  [800, 'Бишкек', 'Старт пути'],
  [1200, 'Предгорья', 'Первые шаги сделаны'],
  [1750, 'Ущелье Ала-Арча', 'Привычка начинает держаться'],
  [2500, 'Арчовый лес', 'Вы уже не новичок'],
  [3016, 'Озеро Сон-Куль', 'Высота джайлоо'],
  [3560, 'Озеро Ала-Куль', 'Перевал близко'],
  [4540, 'Пик Учитель', 'Первая настоящая вершина'],
  [4860, 'Пик Корона', 'Уверенный альпинист'],
  [5600, 'Высотный лагерь', 'Дисциплина стала характером'],
  [7134, 'Пик Ленина', 'Семитысячник'],
  [7439, 'Пик Победы', 'Высшая точка Кыргызстана']
];

const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const shift = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return key(d); };
const weekday = k => (fromKey(k).getDay() + 6) % 7; // 0 = понедельник
const planned = (h, k) => h.days.includes(weekday(k));

// Высота и серии одной привычки. Пропуск запланированного дня обнуляет серию.
function habitStats(h, today) {
  const done = Object.keys(h.done).sort();
  let meters = 0, run = 0, best = 0;
  if (done.length) {
    for (let k = done[0]; k <= today; k = shift(k, 1)) {
      if (h.done[k]) {
        run++;
        meters += STEP + Math.min(MAX_BONUS, (run - 1) * BONUS);
        best = Math.max(best, run);
      } else if (planned(h, k) && k !== today && !h.archived) run = 0;
    }
  }
  return { meters, streak: run, best, total: done.length };
}

function summary(state, today) {
  let meters = 0, total = 0, best = 0;
  for (const h of state.habits) {
    const s = habitStats(h, today);
    meters += s.meters; total += s.total; best = Math.max(best, s.best);
  }
  const altitude = Math.min(START + meters, CAMPS[CAMPS.length - 1][0]);
  let level = 0;
  while (level + 1 < CAMPS.length && altitude >= CAMPS[level + 1][0]) level++;
  return { altitude, level, total, best };
}

// Проверка резервной копии перед восстановлением.
function validState(s) {
  return !!s && Array.isArray(s.habits) && typeof s.rewards === 'object' && s.rewards !== null &&
    s.habits.every(h => h && typeof h.id === 'string' && typeof h.name === 'string' &&
      Array.isArray(h.days) && h.days.length && h.days.every(d => Number.isInteger(d) && d >= 0 && d < 7) &&
      h.done && typeof h.done === 'object' && Object.keys(h.done).every(k => /^\d{4}-\d\d-\d\d$/.test(k)));
}

if (typeof module !== 'undefined') module.exports = { habitStats, summary, validState, shift, weekday, CAMPS };
