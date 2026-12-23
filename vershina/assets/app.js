const STORE = 'vershina-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = n => n.toLocaleString('ru-RU');
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

let state = load(), tab = 'today', dayOffset = 0, shown = '';

function load() {
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (validState(s)) return s; } catch (e) {}
  return { habits: [], rewards: {} };
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); }
  catch (e) { toast('Не удалось сохранить. Освободите память телефона.'); }
}
function toast(text) {
  const t = $('#toast'); t.textContent = text; t.className = 'show';
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.className = '', 3000);
}
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const daysText = n => n + ' ' + plural(n, 'день', 'дня', 'дней');

function mountain(alt) {
  // Гребень идёт от старта к вершине; отметка стоит на высоте пользователя.
  const pts = [[0,150],[40,132],[70,138],[110,108],[140,118],[185,82],[215,96],[255,56],[285,70],[330,22]];
  const x = 14 + 316 * (alt - START) / (CAMPS[CAMPS.length - 1][0] - START);
  let y = 150;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    if (x >= ax && x <= bx) y = ay + (by - ay) * (x - ax) / (bx - ax);
  }
  const line = pts.map(p => p.join(',')).join(' ');
  return `<svg viewBox="0 0 360 168" role="img" aria-label="Ваше место на склоне">
    <polygon points="0,120 60,70 100,104 170,40 240,110 300,66 360,108 360,168 0,168" fill="#2c4f80"/>
    <polygon points="${line} 360,58 360,168 0,168" fill="#eef3f7"/>
    <polyline points="0,150 40,132 70,138 110,108 140,118 185,82 215,96 255,56 285,70 330,22" fill="none" stroke="#f26a2e" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
    <path d="M330 22V4l18 6-18 6" fill="#f26a2e" stroke="#f26a2e" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="9" fill="#f26a2e" stroke="#122236" stroke-width="3"/></svg>`;
}

const IDEAS = ['Выпить стакан воды', 'Читать 10 страниц', 'Зарядка', 'Лечь до 23:00', 'Учить английский'];

function todayView() {
  const now = key(new Date()), day = shift(now, dayOffset), s = summary(state, now);
  const next = CAMPS[s.level + 1];
  const list = state.habits.filter(h => !h.archived && planned(h, day) && (dayOffset === 0 || h.created <= day));
  const active = state.habits.some(h => !h.archived);
  const rows = list.map(h => {
    const st = habitStats(h, now);
    return `<div class="row ${h.done[day] ? 'done' : ''}">
      <button class="check" data-check="${esc(h.id)}" aria-label="Отметить: ${esc(h.name)}" aria-pressed="${!!h.done[day]}">✓</button>
      <button class="info" data-edit="${esc(h.id)}"><span class="name">${esc(h.name)}</span>
      <span class="sub">${st.streak ? 'Серия: ' + daysText(st.streak) : 'Начните серию'}</span></button></div>`;
  }).join('');
  return `<header class="hero"><div class="top">
    <h1 class="alt">${num(s.altitude)}<small>м</small></h1>
    <p class="next">${next ? `До «${next[1]}» осталось ${num(next[0] - s.altitude)} м` : 'Вы на высшей точке!'}</p>
    </div>${mountain(s.altitude)}</header>
    <div class="pad">
    <div class="seg"><button data-day="-1" class="${dayOffset ? 'on' : ''}">Вчера</button><button data-day="0" class="${dayOffset ? '' : 'on'}">Сегодня</button></div>
    ${rows || `<p class="empty">${active ? 'На этот день привычек нет. Можно отдохнуть.' : 'Добавьте первую привычку. Каждая отметка поднимет вас минимум на 40 метров.'}</p>`}
    ${active ? '' : `<div class="chips">${IDEAS.map(i => `<button data-idea="${i}">${i}</button>`).join('')}</div>`}
    <button class="main" data-add>Добавить привычку</button></div>`;
}

function routeView() {
  const s = summary(state, key(new Date()));
  const camps = CAMPS.map(([m, name, text], i) => {
    const r = state.rewards[i], got = i <= s.level;
    return `<div class="camp ${got ? 'got' : ''}"><div class="pin"><i></i><b></b></div><div class="body">
      <span class="name">${name}</span><span class="sub">${num(m)} м. ${text}</span>
      ${i ? `<button class="reward ${r ? 'set' : ''}" data-reward="${i}">${r ? (got ? 'Награда открыта: ' : 'Награда: ') + esc(r) : 'Назначить себе награду'}</button>` : ''}
      </div></div>`;
  });
  return `<div class="pad"><h2>Маршрут к пику Победы</h2>${camps.reverse().join('')}</div>`;
}

function logView() {
  const now = key(new Date()), s = summary(state, now);
  const first = shift(now, -weekday(now) - 28);
  let cells = DAYS.map(d => `<span>${d}</span>`).join('');
  for (let i = 0; i < 35; i++) {
    const k = shift(first, i);
    const due = state.habits.filter(h => h.done[k] || (!h.archived && h.created <= k && planned(h, k)));
    const n = due.filter(h => h.done[k]).length;
    const cls = k > now ? 'off' : !n ? '' : n === due.length ? 'l2' : 'l1';
    cells += `<div class="${cls} ${k === now ? 'now' : ''}" title="${k}: ${n} из ${due.length}">${fromKey(k).getDate()}</div>`;
  }
  const medals = [
    ['Первый шаг', 'Одна отметка', s.total >= 1], ['Неделя подряд', 'Серия 7 дней', s.best >= 7],
    ['Месяц подряд', 'Серия 30 дней', s.best >= 30], ['Сотня', '100 отметок', s.total >= 100],
    ['Три тысячи', 'Высота 3 000 м', s.altitude >= 3000], ['Победа', 'Дойти до вершины', s.altitude >= 7439]
  ];
  return `<div class="pad"><h2>Последние 5 недель</h2><div class="cal">${cells}</div>
    <p class="sub" style="margin-top:8px">Тёмный день: выполнено всё. Светлый: часть.</p>
    <h2>Всего</h2><p>Отметок: ${s.total}. Лучшая серия: ${daysText(s.best)}.</p>
    <h2>Значки</h2><div class="medals">${medals.map(m => `<div class="medal ${m[2] ? 'got' : ''}"><b>${m[0]}</b>${m[1]}${m[2] ? ', получено' : ''}</div>`).join('')}</div>
    <h2>Резервная копия</h2><p class="sub">Данные хранятся только в этом телефоне.</p>
    <button class="ghost" data-backup>Сохранить копию</button><button class="ghost" data-restore>Восстановить из копии</button></div>`;
}

function render() {
  shown = key(new Date());
  $('#view').innerHTML = { today: todayView, route: routeView, log: logView }[tab]();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}

// Нижняя панель для форм.
function open(html, onSubmit) {
  const box = $('#box');
  box.innerHTML = html + '<button type="button" class="ghost" data-close>Отмена</button>';
  box.onsubmit = e => { e.preventDefault(); onSubmit(box); };
  $('#sheet').hidden = false;
}
function close() { $('#sheet').hidden = true; $('#box').innerHTML = ''; }

function habitForm(h) {
  const days = new Set(h ? h.days : [0, 1, 2, 3, 4, 5, 6]);
  open(`<h2>${h ? 'Изменить привычку' : 'Новая привычка'}</h2>
    <input type="text" name="title" maxlength="60" placeholder="Например: читать 10 страниц" value="${h ? esc(h.name) : ''}">
    <div class="days">${DAYS.map((d, i) => `<button type="button" data-wd="${i}" class="${days.has(i) ? 'on' : ''}" aria-pressed="${days.has(i)}">${d}</button>`).join('')}</div>
    <button class="main">${h ? 'Сохранить' : 'Добавить'}</button>
    ${h ? '<button type="button" class="ghost danger" data-del>Убрать привычку</button>' : ''}`, box => {
      const name = box.elements.title.value.trim();
      const picked = [...box.querySelectorAll('[data-wd].on')].map(b => +b.dataset.wd);
      if (!name) return toast('Напишите название привычки');
      if (!picked.length) return toast('Выберите хотя бы один день');
      if (h) Object.assign(h, { name, days: picked });
      else addHabit(name, picked);
      save(); close(); render();
    });
  const del = $('#box [data-del]');
  if (del) del.onclick = () => {
    if (del.dataset.sure) { h.archived = true; save(); close(); render(); toast('Привычка убрана. Набранная высота осталась.'); }
    else { del.dataset.sure = 1; del.textContent = 'Нажмите ещё раз, чтобы убрать'; }
  };
}
function addHabit(name, days) {
  state.habits.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, days, created: key(new Date()), done: {} });
}

function toggle(id) {
  const now = key(new Date());
  if (now !== shown) { render(); return toast('Наступил новый день. Список обновлён.'); }
  const h = state.habits.find(x => x.id === id), day = shift(now, dayOffset);
  const before = summary(state, now);
  if (h.done[day]) delete h.done[day]; else h.done[day] = 1;
  const after = summary(state, now);
  save(); render();
  if (after.level > before.level) {
    const r = state.rewards[after.level];
    toast(`Новый лагерь: ${CAMPS[after.level][1]}!` + (r ? ' Награда открыта: ' + r : ''));
  } else if (after.altitude > before.altitude) toast(`Подъём на ${after.altitude - before.altitude} м`);
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b && b.dataset;
  if (e.target.id === 'sheet') return close();
  if (!b) return;
  if (d.tab) { tab = d.tab; dayOffset = 0; render(); scrollTo(0, 0); }
  else if (d.day) { dayOffset = +d.day; render(); }
  else if (d.check) toggle(d.check);
  else if (d.edit) habitForm(state.habits.find(h => h.id === d.edit));
  else if ('add' in d) habitForm();
  else if (d.idea) { addHabit(d.idea, [0, 1, 2, 3, 4, 5, 6]); save(); render(); }
  else if ('close' in d) close();
  else if (d.wd) { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); }
  else if (d.reward) {
    const i = +d.reward;
    open(`<h2>Награда за «${CAMPS[i][1]}»</h2><input type="text" name="reward" maxlength="80" placeholder="Например: поход в кино" value="${esc(state.rewards[i] || '')}"><button class="main">Сохранить</button>`, box => {
      const v = box.elements.reward.value.trim();
      if (v) state.rewards[i] = v; else delete state.rewards[i];
      save(); close(); render();
    });
  } else if ('backup' in d) {
    open('<h2>Ваша копия</h2><p class="sub">Скопируйте текст и отправьте себе в мессенджер.</p><textarea name="data" readonly></textarea><button class="main">Скопировать</button>', box => {
      box.elements.data.select();
      toast(document.execCommand('copy') ? 'Копия скопирована' : 'Выделите и скопируйте текст вручную');
    });
    $('#box textarea').value = JSON.stringify(state);
  } else if ('restore' in d) {
    open('<h2>Восстановление</h2><p class="sub">Вставьте текст копии. Нынешние данные будут заменены.</p><textarea name="data"></textarea><button class="main">Заменить данные</button>', box => {
      try {
        const s = JSON.parse(box.elements.data.value);
        if (!validState(s)) throw 0;
        state = s; save(); close(); render(); toast('Данные восстановлены');
      } catch (err) { toast('Это не похоже на копию «Вершины». Вставьте текст целиком.'); }
    });
  }
});

// Кнопка «Назад» на Android.
function goBack() {
  if (!$('#sheet').hidden) { close(); return true; }
  if (tab !== 'today') { tab = 'today'; render(); return true; }
  return false;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && shown !== key(new Date())) { dayOffset = 0; render(); } });
render();
