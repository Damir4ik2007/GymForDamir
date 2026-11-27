'use strict';
/* Личное приложение для зала. Все данные хранятся на устройстве (localStorage). */

const STORE_KEY = 'gym.v1';
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);

function ex(id, name, alt, sets, repMin, repMax, rest, type, warmups, step) {
  return { id, name, alt, sets, repMin, repMax, rest, type, warmups, step: step || 2.5, useAlt: false };
}

function defaultProgram() {
  return { days: [
    { id: 'tue', weekday: 2, name: 'Вторник', title: 'Грудь и бицепс', exercises: [
      ex('bench', 'Жим лёжа', 'Жим гантелей лёжа', 3, 6, 10, 150, 'weight', 3),
      ex('incline-db', 'Жим гантелей на наклонной (30°)', 'Жим на наклонной в Смите', 3, 8, 12, 120, 'weight', 1),
      ex('fly', 'Сведения в кроссовере / бабочке', 'Разводка гантелей лёжа', 2, 12, 15, 90, 'weight', 0),
      ex('scott', 'Сгибания на скамье Скотта', 'Сгибания EZ-штанги стоя', 3, 8, 12, 90, 'weight', 1),
      ex('hammer', 'Молотки', 'Сгибания с канатом на нижнем блоке', 3, 10, 12, 90, 'weight', 0),
    ] },
    { id: 'fri', weekday: 5, name: 'Пятница', title: 'Спина и трицепс', exercises: [
      ex('pullup', 'Подтягивания', 'Подтягивания в гравитроне / с резинкой', 3, null, null, 180, 'pullup', 1),
      ex('cable-row', 'Тяга нижнего блока', 'Тяга гантели в наклоне с упором', 3, 8, 12, 120, 'weight', 1),
      ex('lat', 'Тяга верхнего блока', 'Пуловер на верхнем блоке', 3, 10, 12, 90, 'weight', 0),
      ex('hyper', 'Гиперэкстензия', 'Ягодичный мост', 3, 10, 15, 90, 'weight', 0),
      ex('pushdown', 'Разгибания на блоке (канат)', 'Разгибания на блоке из-за головы', 3, 10, 15, 90, 'weight', 1),
    ] },
    { id: 'sun', weekday: 0, name: 'Воскресенье', title: 'Ноги и плечи', exercises: [
      ex('legpress', 'Жим ногами', 'Гоблет-присед с гантелью', 4, 8, 12, 150, 'weight', 2, 5),
      ex('rdl', 'Румынская тяга с гантелями', 'Гиперэкстензия с акцентом на бедро', 3, 8, 12, 120, 'weight', 1),
      ex('legcurl', 'Сгибания ног лёжа / сидя', 'Сгибания ног стоя по одной', 2, 10, 15, 90, 'weight', 0),
      ex('db-press', 'Жим гантелей сидя', 'Жим в тренажёре для плеч', 3, 8, 12, 120, 'weight', 1),
      ex('lateral', 'Махи гантелями в стороны', 'Отведения на нижнем блоке', 3, 12, 15, 75, 'weight', 0),
      ex('calves', 'Подъёмы на носки стоя', 'Носки в тренажёре жима ногами', 3, 10, 15, 60, 'weight', 0),
    ] },
  ] };
}

function freshState() {
  return {
    version: 1,
    program: defaultProgram(),
    history: [],
    active: null,
    settings: { pauseStart: '2026-12-11', pauseEnd: '2027-01-11' },
    ui: { tab: 'today', progDay: 'tue', progView: 'history', progEx: null },
  };
}

let S = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      const base = freshState();
      return { ...base, ...s, settings: { ...base.settings, ...s.settings }, ui: { ...base.ui, ...s.ui } };
    }
  } catch (e) { console.error(e); }
  return freshState();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch (e) { toast('Не удалось сохранить данные'); console.error(e); }
}

/* ---------- утилиты ---------- */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtW = w => (Math.round(w * 100) / 100).toString().replace('.', ',');
const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDate = ts => new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
const fmtShort = ts => { const d = new Date(ts); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`; };
const fmtClock = sec => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${pad(sec % 60)}`; };
const fmtDur = ms => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`; };
const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dateKey(new Date(y, m - 1, d + n)); };
const roundTo = (v, step) => Math.round(v / step) * step;
const repsText = e => e.type === 'pullup' || e.repMin == null ? 'макс. чисто' : `${e.repMin}–${e.repMax}`;
const restText = s => s >= 60 && s % 30 === 0 ? `${String(s / 60).replace('.', ',')} мин` : `${s} с`;
const workSets = e => e.sets.filter(s => s.kind === 'work');
const setStr = (s, type) => type === 'pullup'
  ? `${s.reps}${s.weight ? ` (+${fmtW(s.weight)} кг)` : ''}`
  : `${fmtW(s.weight)} × ${s.reps}`;

function toast(text) {
  const t = $('#toast');
  t.innerHTML = `<div>${esc(text)}</div>`;
  clearTimeout(toast.h);
  toast.h = setTimeout(() => (t.innerHTML = ''), 2200);
}

/* Фаза: пауза в зале и лёгкие недели после неё */
function phase(now = new Date()) {
  const k = dateKey(now), { pauseStart: a, pauseEnd: b } = S.settings;
  if (!a || !b) return null;
  if (k >= a && k <= b) return { kind: 'pause', text: `Пауза в зале до ${fmtDate(new Date(b + 'T12:00'))}. Отдыхай, программа подождёт.` };
  if (k > b && k <= addDays(b, 7)) return { kind: 'light', text: 'Лёгкая неделя после паузы: по 2 рабочих подхода, около 70% прошлого веса, запас 3–4 повторения. Приложение уже уменьшило подходы.' };
  if (k > addDays(b, 7) && k <= addDays(b, 14)) return { kind: 'back', text: 'Вторая неделя после паузы: обычное число подходов, около 90% прошлого веса.' };
  return null;
}

/* ---------- история и подсказки ---------- */
const exKey = e => e.id + (e.useAlt ? '~alt' : '');

function lastPerf(key) {
  for (let i = S.history.length - 1; i >= 0; i--) {
    const e = S.history[i].exercises.find(x => x.key === key && workSets(x).length);
    if (e) return { workout: S.history[i], ex: e };
  }
  return null;
}

/* ---------- запуск и ведение тренировки ---------- */
function startWorkout(dayId) {
  const day = S.program.days.find(d => d.id === dayId);
  if (!day) return;
  const ph = phase();
  const light = ph && ph.kind === 'light';
  const back = ph && ph.kind === 'back';
  S.active = {
    id: uid(), dayId: day.id, dayName: day.name, title: day.title,
    startedAt: Date.now(), light, idx: 0, restEndsAt: null, restTotal: 0, restNotified: true,
    // Снимок программы: дальнейшие правки программы не меняют эту тренировку и историю.
    exercises: day.exercises.map(p => {
      const name = p.useAlt && p.alt ? p.alt : p.name;
      const key = p.useAlt && p.alt ? p.id + '~alt' : p.id;
      const e = {
        key, exId: p.id, name, mainName: p.name, altName: p.alt, usingAlt: !!(p.useAlt && p.alt),
        type: p.type, plannedSets: light ? Math.min(2, p.sets) : p.sets,
        repMin: p.repMin, repMax: p.repMax, rest: p.rest, step: p.step || 2.5,
        warmups: p.warmups || 0, sets: [],
      };
      e.draft = makeDraft(e, light ? 0.7 : back ? 0.9 : 1);
      return e;
    }),
  };
  S.ui.tab = 'workout';
  save(); render();
}

function makeDraft(e, factor = 1) {
  const prev = lastPerf(e.key);
  const pw = prev ? workSets(prev.ex) : [];
  let weight = pw.length ? pw[0].weight : 0;
  if (factor !== 1 && weight) weight = Math.max(0, roundTo(weight * factor, e.step));
  if (e.type === 'pullup' && factor !== 1) weight = 0;
  const reps = e.type === 'pullup' ? (pw[0] ? (factor !== 1 ? Math.max(1, Math.round(pw[0].reps / 2)) : pw[0].reps) : 5) : (e.repMin || 10);
  return { kind: e.warmups > 0 ? 'warmup' : 'work', weight, reps, factor };
}

function curEx() { return S.active && S.active.exercises[S.active.idx]; }

function recordSet() {
  const e = curEx(); if (!e) return;
  const d = e.draft;
  const reps = Math.round(num(d.reps)), weight = Math.max(0, num(d.weight));
  if (reps <= 0) { toast('Укажи число повторений'); return; }
  e.sets.push({ kind: d.kind, weight, reps, at: Date.now() });
  const warmDone = e.sets.filter(s => s.kind === 'warmup').length;
  const restSec = d.kind === 'warmup' ? 60 : e.rest;
  S.active.restEndsAt = Date.now() + restSec * 1000;
  S.active.restTotal = restSec;
  S.active.restNotified = false;
  // Следующий подход: после разминки переключаемся на рабочие, подставляем прошлый результат.
  if (d.kind === 'warmup' && warmDone >= e.warmups) {
    d.kind = 'work';
    const prev = lastPerf(e.key);
    const pw = prev ? workSets(prev.ex) : [];
    if (pw[0]) {
      d.weight = d.factor !== 1 ? (e.type === 'pullup' ? 0 : roundTo(pw[0].weight * d.factor, e.step)) : pw[0].weight;
      if (e.type === 'pullup' && d.factor === 1) d.reps = pw[0].reps;
    }
  } else if (d.kind === 'work') {
    const prev = lastPerf(e.key);
    const pw = prev ? workSets(prev.ex) : [];
    const n = workSets(e).length;
    if (pw[n] && d.factor === 1) d.reps = pw[n].reps;
  }
  save(); render();
  unlockAudio();
}

function finishWorkout() {
  const a = S.active; if (!a) return;
  const done = a.exercises.filter(e => e.sets.length);
  if (!done.length) {
    S.active = null; S.ui.tab = 'today'; save(); render();
    toast('Пустая тренировка не сохранена');
    return;
  }
  const w = {
    id: a.id, dayId: a.dayId, dayName: a.dayName, title: a.title, light: a.light,
    startedAt: a.startedAt, endedAt: Date.now(),
    exercises: a.exercises.map(({ draft, ...rest }) => rest),
  };
  S.history.push(w);
  S.active = null;
  S.ui.tab = 'progress'; S.ui.progView = 'history';
  save(); render();
  openWorkoutDetail(w.id, true);
}

/* ---------- звук окончания отдыха ---------- */
let actx = null;
function unlockAudio() {
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { /* без звука */ }
}
function beep() {
  try {
    if (!actx) return;
    [0, 0.25, 0.5].forEach(t => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; g.gain.value = 0.15;
      o.connect(g); g.connect(actx.destination);
      o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 0.15);
    });
  } catch (e) { /* без звука */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

/* ---------- модальные окна ---------- */
let modalHandlers = {};
function openModal(html, handlers = {}) {
  modalHandlers = handlers;
  $('#modal').innerHTML = `<div class="back" data-a="modal-close-bg"><div class="sheet">${html}</div></div>`;
}
function closeModal() { $('#modal').innerHTML = ''; modalHandlers = {}; }
function confirmModal(text, okLabel, onOk, danger = false) {
  openModal(`<h3>${esc(text)}</h3><div class="stack" style="margin-top:16px">
    <button class="btn ${danger ? 'danger' : 'primary'}" data-a="modal-ok">${esc(okLabel)}</button>
    <button class="btn ghost" data-a="modal-close">Отмена</button></div>`, { ok: onOk });
}

/* ---------- экраны ---------- */
const TABS = [
  ['today', '☀️', 'Сегодня'], ['workout', '🏋️', 'Тренировка'], ['program', '📋', 'Программа'], ['progress', '📈', 'Прогресс'],
];

function render() {
  $('#tabs').innerHTML = TABS.map(([id, ic, label]) =>
    `<button class="${S.ui.tab === id ? 'on' : ''}" data-a="tab" data-id="${id}"><span class="ic">${ic}</span><span>${label}${id === 'workout' && S.active ? '<span class="dot"></span>' : ''}</span></button>`).join('');
  const v = { today: viewToday, workout: viewWorkout, program: viewProgram, progress: viewProgress }[S.ui.tab] || viewToday;
  $('#app').innerHTML = v();
  tick();
}

function dayPlanList(day) {
  return `<ul class="exlist">${day.exercises.map(e => `<li><span>${esc(e.useAlt && e.alt ? e.alt : e.name)}</span><span class="muted">${e.sets}×${repsText(e)}</span></li>`).join('')}</ul>`;
}

function viewToday() {
  const now = new Date();
  const ph = phase(now);
  const wd = now.getDay();
  const today = S.program.days.find(d => d.weekday === wd);
  let next = null;
  for (let i = 1; i <= 7 && !next; i++) next = S.program.days.find(d => d.weekday === (wd + i) % 7);
  const title = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  let h = `<h1>Сегодня</h1><div class="muted">${esc(title[0].toUpperCase() + title.slice(1))}</div>`;
  if (ph) h += `<div class="banner ${ph.kind === 'pause' ? 'blue' : ''}">${esc(ph.text)}</div>`;

  if (S.active) {
    const a = S.active, n = a.exercises.reduce((s, e) => s + e.sets.length, 0);
    h += `<div class="card"><h3>Тренировка идёт</h3><div class="muted">${esc(a.dayName)} · ${esc(a.title)}<br>Записано подходов: ${n}</div>
      <div class="stack" style="margin-top:14px"><button class="btn primary big" data-a="tab" data-id="workout">Продолжить</button>
      <button class="btn danger" data-a="cancel-workout">Отменить тренировку</button></div></div>`;
    return h;
  }

  const plan = today || next;
  if (plan) {
    h += `<div class="card"><div class="muted small">${today ? 'По расписанию сегодня' : `Сегодня отдых. Следующая: ${esc(next.name.toLowerCase())}`}</div>
      <h2 style="margin-top:4px">${esc(plan.name)} · ${esc(plan.title)}</h2>${dayPlanList(plan)}
      <button class="btn primary big" style="margin-top:14px" data-a="start" data-id="${plan.id}">${today ? 'Начать' : 'Начать её сейчас'}</button></div>`;
  }
  h += `<h2>Другой день</h2><div class="stack">${S.program.days.filter(d => d !== plan).map(d =>
    `<button class="btn" data-a="start" data-id="${d.id}">${esc(d.name)} · ${esc(d.title)}</button>`).join('')}</div>`;
  const last = S.history[S.history.length - 1];
  if (last) h += `<p class="muted small" style="margin-top:18px">Последняя тренировка: ${fmtDate(last.startedAt)}, ${esc(last.dayName.toLowerCase())} · ${esc(last.title.toLowerCase())}.</p>`;
  return h;
}

function viewWorkout() {
  const a = S.active;
  if (!a) return `<h1>Тренировка</h1><div class="card"><p>Сейчас тренировка не идёт.</p><button class="btn primary big" data-a="tab" data-id="today">Выбрать тренировку</button></div>`;
  const e = curEx(), d = e.draft;
  const ws = workSets(e), warm = e.sets.filter(s => s.kind === 'warmup');
  const prev = lastPerf(e.key);
  const isPull = e.type === 'pullup';

  let h = `<div class="spread"><div><h1 style="margin-bottom:0">${esc(a.title)}</h1><div class="muted small">${esc(a.dayName)} · идёт <span id="elapsed"></span>${a.light ? ' · лёгкая неделя' : ''}</div></div>
    <button class="btn sm ghost" data-a="finish">Завершить</button></div>`;
  h += `<div id="rest"></div>`;
  h += `<div class="chips">${a.exercises.map((x, i) => {
    const full = workSets(x).length >= x.plannedSets;
    return `<button class="chip ${i === a.idx ? 'on' : ''} ${full ? 'done' : ''}" data-a="goto" data-i="${i}">${full ? '✓ ' : ''}${i + 1}</button>`;
  }).join('')}</div>`;

  h += `<div class="card"><div class="spread"><div class="grow"><div class="muted small">Упражнение ${a.idx + 1} из ${a.exercises.length}</div><h2 style="margin:2px 0">${esc(e.name)}</h2></div></div>
    <div class="muted">${e.plannedSets} × ${repsText(e)} · отдых ${restText(e.rest)}${e.warmups ? ` · разминка ${e.warmups}` : ''}</div>`;
  if (e.altName && !e.sets.length) h += `<button class="btn sm ghost" style="margin-top:10px" data-a="swap">Тренажёр занят: ${esc(e.usingAlt ? e.mainName : e.altName)}</button>`;
  if (prev) {
    const pw = workSets(prev.ex);
    h += `<div class="hint">Прошлый раз (${fmtShort(prev.workout.startedAt)}): ${pw.map(s => setStr(s, e.type)).join(' · ')}${isPull ? ` · сумма ${pw.reduce((t, s) => t + s.reps, 0)}` : ''}</div>`;
  } else h += `<div class="hint">Первый раз. Начни с веса, который сделаешь технично с запасом 2–3 повторения.</div>`;
  if (isPull) {
    const sum = ws.reduce((t, s) => t + s.reps, 0);
    const psum = prev ? workSets(prev.ex).reduce((t, s) => t + s.reps, 0) : null;
    h += `<div class="hint">Сумма сегодня: <b>${sum}</b>${psum != null ? ` · цель: ${psum + 1}+` : ''}. Отдых между подходами ровно 3 минуты.</div>`;
  } else if (a.light && d.factor !== 1) {
    h += `<div class="hint">Лёгкая неделя: вес уже уменьшен примерно до 70%.</div>`;
  }

  h += `<div class="seg" style="margin-top:14px"><button class="${d.kind === 'warmup' ? 'on warm' : ''}" data-a="kind" data-k="warmup">Разминка</button><button class="${d.kind === 'work' ? 'on' : ''}" data-a="kind" data-k="work">Рабочий</button></div>`;
  const label = d.kind === 'warmup' ? `Разминочный подход ${warm.length + 1}${e.warmups ? ` из ${e.warmups}` : ''}` : `Рабочий подход ${ws.length + 1} из ${e.plannedSets}${ws.length >= e.plannedSets ? ' (дополнительный)' : ''}`;
  h += `<div class="setlabel ${d.kind === 'warmup' ? 'warm' : ''}">${label}</div>`;
  h += `<div class="stepper"><span class="lab">${isPull ? 'Доп. вес, кг' : 'Вес, кг'}</span><button data-a="w" data-d="-1" aria-label="меньше">−</button>
    <input id="in-w" inputmode="decimal" value="${fmtW(d.weight)}" data-in="weight"><button data-a="w" data-d="1" aria-label="больше">+</button></div>`;
  h += `<div class="stepper"><span class="lab">Повторы</span><button data-a="r" data-d="-1" aria-label="меньше">−</button>
    <input id="in-r" inputmode="numeric" value="${d.reps}" data-in="reps"><button data-a="r" data-d="1" aria-label="больше">+</button></div>`;
  h += `<button class="btn primary big" data-a="record">Записать подход</button>`;

  if (e.sets.length) {
    let wi = 0, wu = 0;
    h += `<ul class="sets">${e.sets.map((s, i) => {
      const tag = s.kind === 'warmup' ? `<span class="tag warm">Р${++wu}</span>` : `<span class="tag">П${++wi}</span>`;
      return `<li>${tag}<span>${setStr(s, e.type)}${s.kind === 'warmup' ? ' <span class="muted small">разминка</span>' : ''}</span><button class="x" data-a="del-set" data-i="${i}" aria-label="удалить">✕</button></li>`;
    }).join('')}</ul>`;
  }
  h += `</div>`;

  const isLast = a.idx === a.exercises.length - 1;
  const full = ws.length >= e.plannedSets;
  h += `<div class="row" style="margin-top:4px">
    <button class="btn" style="flex:1${a.idx === 0 ? ';opacity:.4' : ''}" data-a="goto" data-i="${a.idx - 1}" ${a.idx === 0 ? 'disabled' : ''}>‹ Назад</button>
    ${isLast ? `<button class="btn ${full ? 'ok' : ''}" style="flex:2" data-a="finish">Завершить тренировку</button>`
      : `<button class="btn ${full ? 'ok' : ''}" style="flex:2" data-a="goto" data-i="${a.idx + 1}">Следующее ›</button>`}</div>`;
  return h;
}

function tick() {
  const a = S.active;
  const el = $('#elapsed');
  if (el && a) el.textContent = fmtDur(Date.now() - a.startedAt);
  const r = $('#rest');
  if (!a) return;
  if (a.restEndsAt) {
    const left = (a.restEndsAt - Date.now()) / 1000;
    if (left <= 0 && !a.restNotified) { a.restNotified = true; save(); beep(); }
    if (r) {
      const done = left <= 0;
      const html = done
        ? `<div class="rest done"><div class="spread"><div><div class="small">Отдых окончен</div><div class="time">Пора!</div></div><button class="btn sm ghost" data-a="rest-skip">Скрыть</button></div></div>`
        : `<div class="rest"><div class="spread"><div><div class="small muted">Отдых</div><div class="time">${fmtClock(left)}</div></div>
            <div class="row"><button class="btn sm ghost" data-a="rest-add">+30 с</button><button class="btn sm ghost" data-a="rest-skip">Хватит</button></div></div></div>`;
      if (r.dataset.state !== html) { r.innerHTML = html; r.dataset.state = html; }
    }
  } else if (r && r.innerHTML) { r.innerHTML = ''; r.dataset.state = ''; }
}
setInterval(tick, 250);

/* ---------- Программа ---------- */
function viewProgram() {
  const day = S.program.days.find(d => d.id === S.ui.progDay) || S.program.days[0];
  let h = `<h1>Программа</h1><div class="muted small">Изменения действуют на новые тренировки. Прошлые записи и текущая тренировка не меняются.</div>`;
  h += `<div class="seg" style="margin-top:14px">${S.program.days.map(d => `<button class="${d === day ? 'on' : ''}" data-a="prog-day" data-id="${d.id}">${esc(d.name)}</button>`).join('')}</div>`;
  h += `<div class="card"><h3>${esc(day.title)}</h3>`;
  h += day.exercises.map((e, i) => `<div class="prog-ex">
      <div class="grow"><div>${esc(e.useAlt && e.alt ? e.alt : e.name)}${e.useAlt && e.alt ? '<span class="pill">замена</span>' : ''}</div>
      <div class="muted small">${e.sets}×${repsText(e)} · отдых ${restText(e.rest)}${e.warmups ? ` · разминка ${e.warmups}` : ''}</div></div>
      <button class="mv" data-a="mv" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="выше">↑</button>
      <button class="mv" data-a="mv" data-i="${i}" data-d="1" ${i === day.exercises.length - 1 ? 'disabled' : ''} aria-label="ниже">↓</button>
      <button class="mv" data-a="edit-ex" data-i="${i}" aria-label="изменить">✎</button></div>`).join('');
  h += `<button class="btn" style="margin-top:12px" data-a="add-ex">+ Добавить упражнение</button></div>`;
  h += `<h2>Пауза в зале</h2><div class="card"><div class="f2">
      <label class="f">С<input type="date" id="p-a" value="${esc(S.settings.pauseStart)}"></label>
      <label class="f">По<input type="date" id="p-b" value="${esc(S.settings.pauseEnd)}"></label></div>
      <button class="btn" style="margin-top:12px" data-a="save-pause">Сохранить даты</button></div>`;
  h += `<button class="btn danger" style="margin-top:18px" data-a="reset-program">Вернуть исходную программу</button>`;
  return h;
}

function openExEditor(i) {
  const day = S.program.days.find(d => d.id === S.ui.progDay) || S.program.days[0];
  const e = i == null ? ex(uid(), '', '', 3, 8, 12, 90, 'weight', 0) : day.exercises[i];
  openModal(`<h3>${i == null ? 'Новое упражнение' : 'Упражнение'}</h3>
    <label class="f">Название<input id="e-name" value="${esc(e.name)}"></label>
    <label class="f">Замена (если тренажёр занят)<input id="e-alt" value="${esc(e.alt)}"></label>
    <label class="check"><input type="checkbox" id="e-usealt" ${e.useAlt ? 'checked' : ''}> Делать замену вместо основного</label>
    <label class="f">Тип<select id="e-type"><option value="weight" ${e.type === 'weight' ? 'selected' : ''}>С весом</option><option value="pullup" ${e.type === 'pullup' ? 'selected' : ''}>Подтягивания (повторы + доп. вес)</option></select></label>
    <div class="f2"><label class="f">Рабочих подходов<input id="e-sets" inputmode="numeric" value="${e.sets}"></label>
      <label class="f">Разминочных<input id="e-warm" inputmode="numeric" value="${e.warmups}"></label></div>
    <div class="f2"><label class="f">Повторы от<input id="e-min" inputmode="numeric" value="${e.repMin ?? ''}" placeholder="макс."></label>
      <label class="f">до<input id="e-max" inputmode="numeric" value="${e.repMax ?? ''}" placeholder="макс."></label></div>
    <div class="f2"><label class="f">Отдых, сек<input id="e-rest" inputmode="numeric" value="${e.rest}"></label>
      <label class="f">Шаг веса, кг<input id="e-step" inputmode="decimal" value="${fmtW(e.step || 2.5)}"></label></div>
    <div class="stack" style="margin-top:18px"><button class="btn primary" data-a="modal-ok">Сохранить</button>
      ${i == null ? '' : '<button class="btn danger" data-a="modal-del">Удалить упражнение</button>'}
      <button class="btn ghost" data-a="modal-close">Отмена</button></div>`, {
    ok() {
      const name = $('#e-name').value.trim();
      if (!name) { toast('Введи название'); return false; }
      const mn = $('#e-min').value.trim(), mx = $('#e-max').value.trim();
      const upd = {
        ...e, name, alt: $('#e-alt').value.trim(), useAlt: $('#e-usealt').checked,
        type: $('#e-type').value,
        sets: Math.max(1, Math.round(num($('#e-sets').value)) || 1),
        warmups: Math.max(0, Math.round(num($('#e-warm').value))),
        repMin: mn === '' ? null : Math.max(1, Math.round(num(mn))),
        repMax: mx === '' ? null : Math.max(1, Math.round(num(mx))),
        rest: Math.max(15, Math.round(num($('#e-rest').value)) || 90),
        step: Math.max(0.25, num($('#e-step').value) || 2.5),
      };
      if (upd.repMin != null && upd.repMax == null) upd.repMax = upd.repMin;
      if (upd.repMax != null && upd.repMin == null) upd.repMin = upd.repMax;
      if (upd.repMin > upd.repMax) [upd.repMin, upd.repMax] = [upd.repMax, upd.repMin];
      if (!upd.alt) upd.useAlt = false;
      if (i == null) day.exercises.push(upd); else day.exercises[i] = upd;
      save(); render(); toast('Сохранено');
    },
    del() {
      confirmModal(`Удалить «${e.name}» из программы? История останется.`, 'Удалить', () => {
        day.exercises.splice(i, 1); save(); render();
      }, true);
      return false;
    },
  });
}

/* ---------- Прогресс ---------- */
function exerciseIndex() {
  const map = new Map();
  S.history.forEach(w => w.exercises.forEach(e => {
    if (workSets(e).length) map.set(e.key, { key: e.key, name: e.name, type: e.type });
  }));
  return [...map.values()];
}

function viewProgress() {
  let h = `<h1>Прогресс</h1><div class="seg" style="margin-top:10px">
    <button class="${S.ui.progView === 'history' ? 'on' : ''}" data-a="pview" data-v="history">История</button>
    <button class="${S.ui.progView === 'ex' ? 'on' : ''}" data-a="pview" data-v="ex">Упражнения</button></div>`;
  if (S.ui.progView === 'ex') h += viewExerciseProgress();
  else {
    if (!S.history.length) h += `<div class="card muted">Здесь появятся завершённые тренировки.</div>`;
    h += S.history.slice().reverse().map(w => {
      const n = w.exercises.reduce((s, e) => s + workSets(e).length, 0);
      return `<button class="hist" data-a="open-w" data-id="${w.id}"><div class="spread"><b>${fmtDate(w.startedAt)} · ${esc(w.title)}</b><span class="muted">›</span></div>
        <div class="muted small">${esc(w.dayName)} · ${fmtDur(w.endedAt - w.startedAt)} · рабочих подходов: ${n}${w.light ? ' · лёгкая' : ''}</div></button>`;
    }).join('');
  }
  h += `<h2>Резервная копия</h2><div class="card"><div class="muted small">Данные хранятся только на этом телефоне. Иногда сохраняй копию в «Файлы».</div>
    <div class="row" style="margin-top:12px"><button class="btn" data-a="export">Сохранить копию</button>
    <label class="btn" style="text-align:center;line-height:32px">Загрузить<input type="file" id="import" accept="application/json,.json" hidden></label></div></div>`;
  return h;
}

function viewExerciseProgress() {
  const list = exerciseIndex();
  if (!list.length) return `<div class="card muted">Пока нет данных. Заверши хотя бы одну тренировку.</div>`;
  let cur = list.find(x => x.key === S.ui.progEx) || list.find(x => x.key === 'pullup') || list[0];
  let h = `<select class="big" id="pex" style="margin-top:12px">${list.map(x => `<option value="${esc(x.key)}" ${x === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  const rows = [];
  S.history.forEach(w => w.exercises.forEach(e => { if (e.key === cur.key && workSets(e).length) rows.push({ w, e }); }));
  const isPull = cur.type === 'pullup';
  const pts = rows.map(({ w, e }) => {
    const ws = workSets(e);
    return { t: w.startedAt, v: isPull ? ws.reduce((s, x) => s + x.reps, 0) : Math.max(...ws.map(x => x.weight)) };
  });
  h += `<div class="card"><div class="muted small">${isPull ? 'Сумма повторений за тренировку' : 'Максимальный рабочий вес, кг'}</div>${chart(pts)}</div>`;
  h += `<div class="card"><table class="t">${rows.slice().reverse().map(({ w, e }) => {
    const ws = workSets(e);
    const body = isPull
      ? `Сумма <b>${ws.reduce((s, x) => s + x.reps, 0)}</b>: ${ws.map(x => x.reps).join(' / ')}${ws.some(x => x.weight) ? ` <span class="muted">(доп. вес: ${ws.map(x => fmtW(x.weight)).join(' / ')} кг)</span>` : ''}`
      : ws.map(x => `${fmtW(x.weight)}×${x.reps}`).join(' · ');
    return `<tr><td>${fmtShort(w.startedAt)}</td><td>${body}</td></tr>`;
  }).join('')}</table></div>`;
  return h;
}

function chart(pts) {
  if (!pts.length) return '';
  const W = 320, H = 150, P = 26;
  const vs = pts.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs);
  const lo = mn === mx ? mn - 1 : mn, hi = mn === mx ? mx + 1 : mx;
  const x = i => pts.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = v => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  const line = pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="график">
    <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" stroke="#333845"/>
    <polyline points="${line}" fill="none" stroke="#ff8a3d" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
    ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="#ff8a3d"/>`).join('')}
    <text x="${x(0)}" y="${H - 8}" fill="#9aa1ad" font-size="11" text-anchor="middle">${fmtShort(pts[0].t)}</text>
    ${pts.length > 1 ? `<text x="${x(pts.length - 1)}" y="${H - 8}" fill="#9aa1ad" font-size="11" text-anchor="middle">${fmtShort(pts[pts.length - 1].t)}</text>` : ''}
    <text x="${x(pts.length - 1)}" y="${y(pts[pts.length - 1].v) - 9}" fill="#f2f3f5" font-size="12" text-anchor="middle">${fmtW(pts[pts.length - 1].v)}</text>
  </svg>`;
}

function openWorkoutDetail(id, justFinished = false) {
  const w = S.history.find(x => x.id === id); if (!w) return;
  const body = w.exercises.filter(e => e.sets.length).map(e => {
    const ws = workSets(e), wu = e.sets.filter(s => s.kind === 'warmup');
    return `<div style="padding:10px 0;border-top:1px solid var(--line)"><b>${esc(e.name)}</b>
      <div>${ws.length ? ws.map(s => setStr(s, e.type)).join(' · ') : '<span class="muted">только разминка</span>'}${e.type === 'pullup' && ws.length ? ` · сумма <b>${ws.reduce((t, s) => t + s.reps, 0)}</b>` : ''}</div>
      ${wu.length ? `<div class="muted small">Разминка: ${wu.map(s => setStr(s, e.type)).join(' · ')}</div>` : ''}</div>`;
  }).join('');
  openModal(`${justFinished ? '<div class="banner" style="margin-top:0">Тренировка сохранена 💪</div>' : ''}
    <h3>${fmtDate(w.startedAt)} · ${esc(w.title)}</h3><div class="muted small">${esc(w.dayName)} · ${fmtDur(w.endedAt - w.startedAt)}</div>
    <div style="margin-top:10px">${body}</div>
    <div class="stack" style="margin-top:16px"><button class="btn primary" data-a="modal-close">Готово</button>
    ${justFinished ? '' : '<button class="btn danger" data-a="modal-del">Удалить тренировку</button>'}</div>`, {
    del() {
      confirmModal('Удалить эту тренировку из истории?', 'Удалить', () => {
        S.history = S.history.filter(x => x.id !== id); save(); render();
      }, true);
      return false;
    },
  });
}

function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'gym', exportedAt: new Date().toISOString(), data: S }, null, 1)], { type: 'application/json' });
  const name = `zal-backup-${dateKey(new Date())}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name }).catch(() => {});
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}
function importData(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result);
      const d = j.data || j;
      if (!d.program || !Array.isArray(d.history)) throw new Error('bad');
      confirmModal(`Заменить данные копией (${d.history.length} тренировок)?`, 'Заменить', () => {
        S = { ...freshState(), ...d, ui: { ...freshState().ui } }; save(); render(); toast('Копия загружена');
      }, true);
    } catch (e) { toast('Это не похоже на копию приложения'); }
  };
  r.readAsText(file);
}

/* ---------- обработка нажатий ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-a]');
  if (!t) return;
  const a = t.dataset.a;
  if (a === 'modal-close-bg' && ev.target !== t) return; // клик внутри окна
  unlockAudio();
  const A = S.active, e = curEx();
  switch (a) {
    case 'tab': S.ui.tab = t.dataset.id; save(); render(); window.scrollTo(0, 0); break;
    case 'start':
      if (S.active) { toast('Сначала заверши текущую тренировку'); break; }
      startWorkout(t.dataset.id); window.scrollTo(0, 0); break;
    case 'cancel-workout':
      confirmModal('Отменить тренировку? Записанные подходы не сохранятся.', 'Отменить тренировку', () => {
        S.active = null; save(); render();
      }, true); break;
    case 'goto': {
      const i = +t.dataset.i;
      if (A && i >= 0 && i < A.exercises.length) { A.idx = i; save(); render(); window.scrollTo(0, 0); }
      break;
    }
    case 'kind': e.draft.kind = t.dataset.k; save(); render(); break;
    case 'w': e.draft.weight = Math.max(0, roundTo(num(e.draft.weight) + (+t.dataset.d) * e.step, 0.25)); save(); $('#in-w').value = fmtW(e.draft.weight); break;
    case 'r': e.draft.reps = Math.max(0, Math.round(num(e.draft.reps)) + (+t.dataset.d)); save(); $('#in-r').value = e.draft.reps; break;
    case 'record': recordSet(); break;
    case 'del-set':
      confirmModal('Удалить этот подход?', 'Удалить', () => { e.sets.splice(+t.dataset.i, 1); save(); render(); }, true); break;
    case 'swap':
      if (e.sets.length) break;
      e.usingAlt = !e.usingAlt;
      e.name = e.usingAlt ? e.altName : e.mainName;
      e.key = e.usingAlt ? e.exId + '~alt' : e.exId;
      e.draft = makeDraft(e, e.draft.factor);
      save(); render(); break;
    case 'rest-add': if (A && A.restEndsAt) { A.restEndsAt = Math.max(A.restEndsAt, Date.now()) + 30000; A.restNotified = false; save(); tick(); } break;
    case 'rest-skip': if (A) { A.restEndsAt = null; A.restNotified = true; save(); tick(); } break;
    case 'finish': {
      const left = A.exercises.filter(x => workSets(x).length < x.plannedSets).length;
      confirmModal(left ? `Завершить тренировку? Не до конца сделано упражнений: ${left}.` : 'Завершить тренировку и сохранить в историю?', 'Завершить и сохранить', finishWorkout);
      break;
    }
    case 'prog-day': S.ui.progDay = t.dataset.id; save(); render(); break;
    case 'mv': {
      const day = S.program.days.find(d => d.id === S.ui.progDay) || S.program.days[0];
      const i = +t.dataset.i, j = i + (+t.dataset.d);
      if (j >= 0 && j < day.exercises.length) { [day.exercises[i], day.exercises[j]] = [day.exercises[j], day.exercises[i]]; save(); render(); }
      break;
    }
    case 'edit-ex': openExEditor(+t.dataset.i); break;
    case 'add-ex': openExEditor(null); break;
    case 'save-pause': S.settings.pauseStart = $('#p-a').value; S.settings.pauseEnd = $('#p-b').value; save(); toast('Даты сохранены'); break;
    case 'reset-program':
      confirmModal('Вернуть исходную программу? История тренировок останется.', 'Вернуть', () => { S.program = defaultProgram(); save(); render(); }, true); break;
    case 'pview': S.ui.progView = t.dataset.v; save(); render(); break;
    case 'open-w': openWorkoutDetail(t.dataset.id); break;
    case 'export': exportData(); break;
    case 'modal-ok': case 'modal-del': {
      // Если обработчик открыл новое окно (или вернул false), текущее не закрываем.
      const fn = modalHandlers[a === 'modal-ok' ? 'ok' : 'del'];
      const before = $('#modal').firstChild;
      const r = fn ? fn() : undefined;
      if (r !== false && $('#modal').firstChild === before) closeModal();
      break;
    }
    case 'modal-close': case 'modal-close-bg': closeModal(); break;
  }
});

document.addEventListener('input', ev => {
  const f = ev.target.dataset && ev.target.dataset.in;
  const e = curEx();
  if (f && e) { e.draft[f] = ev.target.value; save(); }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'pex') { S.ui.progEx = ev.target.value; save(); render(); }
  if (ev.target.id === 'import' && ev.target.files[0]) importData(ev.target.files[0]);
  if (ev.target.dataset && ev.target.dataset.in === 'weight') { const e = curEx(); if (e) { e.draft.weight = Math.max(0, num(ev.target.value)); save(); } }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); else tick(); });

/* ---------- запуск ---------- */
if (S.active) S.ui.tab = 'workout'; // вернуться к текущему подходу после закрытия
render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
