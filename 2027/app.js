{
const $ = s => document.querySelector(s), esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmt = (n, d = 1) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: d });
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const k = n % 10; return n > 10 && n < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };

/* ---------- Даты: всегда местные ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const today = () => iso(new Date());
const monday = s => add(s, -((dt(s).getDay() + 6) % 7));
const say = (s, o) => dt(s).toLocaleDateString('ru-RU', o);
const YEAR = 2027, Y0 = `${YEAR}-01-01`, Y1 = `${YEAR}-12-31`;
const quarter = s => s < Y0 ? 1 : s > Y1 ? 4 : Math.ceil((dt(s).getMonth() + 1) / 3);

/* ---------- Хранилище: общая база страницы или localStorage вне Claude ---------- */
const COLS = ['config', 'quests', 'goals', 'bosses', 'rewards', 'days', 'buys'];
const S = Object.fromEntries(COLS.map(c => [c, {}]));
const LS = 'arch2027', chain = {};
let db = null, mcp = null, ready = false, canSave = false;
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(o[k] && typeof o[k] === 'object' ? o[k] : {}, b[k]) : b[k]; return o; };
function queue(key, job) {
  const p = (chain[key] || Promise.resolve()).then(job);
  chain[key] = p.catch(() => {});
  return p.catch(e => { console.error(e); toast('Не сохранилось. Проверь связь и попробуй ещё раз.'); throw e; });
}
function save(col, id, data, whole) {
  if (!canSave) { toast('База ещё не ответила, подожди пару секунд.'); return Promise.reject(new Error('not ready')); }
  if (!db) {
    S[col][id] = whole ? data : merge(S[col][id] || {}, data);
    try { localStorage.setItem(LS, JSON.stringify(S)); } catch { toast('Браузер не разрешил сохранить данные.'); }
    changed(); return Promise.resolve();
  }
  const ref = db.doc(`${col}/${id}`);
  return queue(`${col}/${id}`, () => whole || !S[col][id] ? ref.set(whole ? data : merge(S[col][id] || {}, data)) : ref.update(data));
}
function drop(col, id) {
  if (!db) { delete S[col][id]; try { localStorage.setItem(LS, JSON.stringify(S)); } catch {} changed(); return Promise.resolve(); }
  return queue(`${col}/${id}`, () => db.doc(`${col}/${id}`).delete());
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function boot() {
  if (!window.claude?.use) {
    try { Object.assign(S, JSON.parse(localStorage.getItem(LS)) || {}); } catch {}
    if (!S.config.main) Object.assign(S, structuredClone(DEFAULTS), { days: S.days || {}, buys: S.buys || {} });
    canSave = ready = true; notice('Страница открыта вне Claude: прогресс хранится только в этом браузере, Notion не подключён.'); changed(); return;
  }
  const late = setTimeout(() => notice('База пока не отвечает. Данные появятся, как только вернётся связь.'), 10000);
  db = await claude.use('db').catch(() => null);
  if (!db) { clearTimeout(late); notice('Общая база недоступна в этом окне. Открой страницу в Claude под своим аккаунтом.'); $('#main').innerHTML = ''; return; }
  const sure = new Set();
  for (const c of COLS) db.collection(c).limit(1000).onSnapshot(q => {
    S[c] = Object.fromEntries(q.docs.map(d => [d.id, d.data()]));
    if (!q.metadata.fromCache) sure.add(c);
    if (sure.size === COLS.length && !canSave) { clearTimeout(late); notice(''); canSave = ready = true; startNotion(); }
    if (S.config.main) ready = true;
    changed();
  }, () => { clearTimeout(late); canSave = false; notice('Связь с базой потеряна. Обнови страницу, чтобы продолжить.'); });
}

/* ---------- Правила игры: всё считается из записей, счётчиков нет ---------- */
const RANKS = ['Юнга', 'Матрос', 'Боцман', 'Штурман', 'Капитан', 'Коммодор', 'Адмирал', 'Легенда'];
const need = l => 60 * (l - 1) ** 2, levelOf = xp => Math.floor(Math.sqrt(xp / 60)) + 1;
const sphLevel = xp => Math.min(10, 1 + Math.floor(Math.sqrt(xp / 90)));
const cfg = () => S.config.main || { spheres: [], notion: {}, areaMap: {} };
const sphere = id => cfg().spheres.find(s => s.id === id) || { id, name: 'Без острова', c: 1 };
const col = id => `var(--c${sphere(id).c})`;
const list = c => Object.entries(S[c]).map(([id, v]) => ({ ...v, id })).sort((a, b) => (a.o ?? 99) - (b.o ?? 99));
const quests = () => list('quests').filter(q => !q.off);
const LIVE = 50, PERFECT = 50, ADV = 30, CHEST = 150, TASK = 30;
let device = {}; // показатели из Notion: {дата: {sleep, steps, km, pace, kg, energy}}
const metrics = d => { const o = { ...(device[d] || {}) }; for (const [k, v] of Object.entries(S.days[d]?.m || {})) if (v != null && v !== '') o[k] = v; return o; };
const isDone = (q, d) => { const v = S.days[d]?.q?.[q.id]; return v === 1 || (v !== -1 && !!q.auto && (metrics(d)[q.auto] ?? 0) >= (q.min || 1)); };
const goalPart = g => g.start == null || g.value == null || g.target === g.start ? 0 : clamp((g.value - g.start) / (g.target - g.start), 0, 1);

function derive() {
  const D = { xp: 0, day: {}, sph: {}, sphDay: {}, cnt: {}, chests: 0, tasks: 0, perfect: 0, adv: 0 }, T = today();
  const gain = (s, x, d) => { D.xp += x; if (s) { D.sph[s] = (D.sph[s] || 0) + x; if (d) (D.sphDay[d] ||= {})[s] = (D.sphDay[d][s] || 0) + x; } if (d) D.day[d] = (D.day[d] || 0) + x; };
  const all = list('quests'), daily = quests().filter(q => q.per >= 7);
  const dates = [...new Set([...Object.keys(S.days), ...Object.keys(device)])].filter(d => d <= T).sort(), weeks = {};
  for (const d of dates) {
    const day = S.days[d] || {}, w = monday(d);
    for (const q of all) if (isDone(q, d)) { gain(q.sphere, q.xp, d); D.cnt[q.id] = (D.cnt[q.id] || 0) + 1; (weeks[w] ||= {})[q.id] = (weeks[w][q.id] || 0) + 1; }
    for (const t of Object.values(day.tasks || {})) if (t?.x) { gain(t.s, t.x, d); D.tasks++; }
    if (day.adv) { gain(null, ADV, d); D.adv++; }
    if (daily.length > 1 && daily.every(q => isDone(q, d))) { gain(null, PERFECT, d); D.perfect++; }
  }
  D.weeks = weeks;
  const wq = quests().filter(q => q.per < 7);
  D.chestAt = w => wq.length > 0 && wq.every(q => (weeks[w]?.[q.id] || 0) >= q.per);
  for (const w in weeks) if (D.chestAt(w)) { D.chests++; D.xp += CHEST; }
  D.steps = 0; D.won = 0;
  D.boss = list('bosses').map(b => {
    const st = Object.entries(b.steps || {}).filter(([, s]) => s && !s.gone).map(([id, s]) => ({ ...s, id })).sort((x, y) => (x.o ?? 99) - (y.o ?? 99));
    const done = st.filter(s => s.done); done.forEach(s => { gain(s.sphere, s.xp || 200, s.done); D.steps++; });
    const from = `${YEAR}-${String(b.q * 3 - 2).padStart(2, '0')}-01`, to = iso(new Date(YEAR, b.q * 3, 0, 12));
    const qx = Object.entries(D.day).reduce((a, [d, x]) => a + (d >= from && d <= to ? x : 0), 0);
    // 70% здоровья снимают большие шаги, 30% — ежедневная работа (6000 XP за квартал)
    const hp = Math.max(0, Math.round(100 - (st.length ? 70 * done.length / st.length : 0) - 30 * Math.min(1, qx / 6000)));
    const won = hp === 0; if (won) D.won++;
    return { ...b, st, done: done.length, from, to, hp, won };
  });
  D.goalsDone = 0;
  for (const g of list('goals')) { const p = goalPart(g); gain(g.sphere, Math.round(p * (g.xp || 1000))); if (p >= 1) D.goalsDone++; }
  // Серия: день живой от 50 XP. Каждые 7 живых дней дают щит (до трёх), щит закрывает пропуск.
  let run = 0, best = 0, shield = 1, live = 0; const first = dates.find(d => (D.day[d] || 0) >= LIVE);
  if (first) for (let d = first; d <= T; d = add(d, 1)) {
    if ((D.day[d] || 0) >= LIVE) { run++; live++; if (run % 7 === 0) shield = Math.min(3, shield + 1); best = Math.max(best, run); }
    else if (d === T) break; else if (shield > 0 && run) shield--; else run = 0;
  }
  Object.assign(D, { run, best, shield, live, level: levelOf(D.xp) });
  D.rank = RANKS[Math.min(RANKS.length - 1, Math.floor((D.level - 1) / 4))];
  D.earned = Math.floor(D.xp / 5); D.coins = D.earned - Object.values(S.buys).reduce((a, b) => a + (b.cost || 0), 0);
  D.km = dates.reduce((a, d) => a + (Number(metrics(d).km) || 0), 0);
  D.lv = Object.fromEntries(cfg().spheres.map(s => [s.id, sphLevel(D.sph[s.id] || 0)]));
  return D;
}
const BADGES = [
  ['anchor', 'Отплытие', 'Первый живой день', D => [D.live, 1]], ['flame', 'Неделя в море', 'Серия 7 дней', D => [D.best, 7]], ['flame', 'Месяц в море', 'Серия 30 дней', D => [D.best, 30]], ['flame', 'Сто дней', 'Серия 100 дней', D => [D.best, 100]],
  ['sparkles', 'Чистая вода', 'Идеальный день', D => [D.perfect, 1]], ['sparkles', 'Штиль', '25 идеальных дней', D => [D.perfect, 25]], ['gift', 'Кладоискатель', 'Первый сундук недели', D => [D.chests, 1]], ['gift', 'Хранитель сундуков', '20 сундуков', D => [D.chests, 20]],
  ['check', 'Чистая палуба', '25 задач из Notion', D => [D.tasks, 25]], ['check', 'Машина', '200 задач из Notion', D => [D.tasks, 200]], ['map', 'За горизонт', '10 приключений дня', D => [D.adv, 10]], ['map', 'Первооткрыватель', '100 приключений', D => [D.adv, 100]],
  ['footprints', 'Марафон', '42 км бега суммарно', D => [D.km, 42.2]], ['footprints', 'До Берлина', '570 км бега суммарно', D => [D.km, 570]], ['star', 'Застройка', 'Остров 5-го уровня', D => [Math.max(0, ...Object.values(D.lv)), 5]], ['scale', 'Гармония', 'Все острова от 4-го уровня', D => [Math.min(...Object.values(D.lv), 10), 4]],
  ['swords', 'Охота', 'Первый побеждённый босс', D => [D.won, 1]], ['swords', 'Повелитель морей', 'Все четыре босса', D => [D.won, 4]], ['target', 'Мечта сбылась', 'Первая цель года', D => [D.goalsDone, 1]], ['trophy', 'Легенда', '29-й уровень', D => [D.level, 29]],
];

/* ---------- Состояние экрана ---------- */
let tab = 'today', cur = today(), D = derive(), prev = null, frame = 0, seenToday = today();
const TABS = [['today', 'Сегодня', 'sun'], ['year', 'Год', 'map'], ['boss', 'Боссы', 'swords'], ['shop', 'Награды', 'trophy'], ['links', 'Связи', 'link']];
function changed() { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); }
const typing = () => { const a = document.activeElement; return a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
function notice(t) { $('#notice').textContent = t; }
function toast(t, label, fn) {
  const el = document.createElement('div'); el.append(t);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { el.remove(); fn(); }; el.append(b); }
  $('#toast').append(el); while ($('#toast').children.length > 3) $('#toast').firstChild.remove(); setTimeout(() => el.remove(), label ? 6000 : 3600);
}
const calm = matchMedia('(prefers-reduced-motion:reduce)');
function party() {
  if (calm.matches) return;
  for (let i = 0; i < 46; i++) { const e = document.createElement('i'); e.className = 'cf'; e.style.cssText = `left:${Math.random() * 100}vw;background:var(--c${i % 6 + 1});animation-delay:${Math.random() * .5}s;--dx:${Math.random() * 200 - 100}px;--r:${Math.random() * 1400}deg`; ($('#dlg').open ? $('#dlg') : document.body).append(e); setTimeout(() => e.remove(), 3000); }
}
function celebrate() {
  if (prev && canSave) {
    if (D.level > prev.level) { modal(`<div class="lvlup"><div class="medal">${D.level}</div><h2>Новый уровень</h2><p>${esc(D.rank)}. До следующего уровня ${fmt(need(D.level + 1) - D.xp)} XP.</p><button class="btn sun" data-a="close">Плывём дальше</button></div>`); party(); }
    else for (const s of cfg().spheres) if (D.lv[s.id] > (prev.lv[s.id] || 1)) { toast(`Остров «${s.name}» вырос до ${D.lv[s.id]}-го уровня`); party(); }
    for (const b of BADGES) { const [a, n] = b[3](D), [p] = b[3](prev); if (a >= n && p < n) { toast(`Медаль «${b[1]}»`); party(); } }
    if (D.won > prev.won) party();
    if (D.chests > prev.chests) { toast(`Сундук недели открыт: +${CHEST} XP`); party(); }
    if (D.perfect > prev.perfect) toast(`Идеальный день: +${PERFECT} XP`);
  }
  prev = canSave ? D : null;
}
function render() {
  if (!ready) return;
  if (!S.config.main) { if (canSave) $('#main').innerHTML = `<div class="card"><h2>Море пока пустое</h2><p style="margin:12px 0">Начни со стартового набора островов и квестов. Всё можно поменять.</p><button class="btn sun" data-a="seed">Поднять паруса</button></div>`; return; }
  D = derive(); if (!typing()) celebrate(); hud(); drawMap(); tabsBar();
  if (typing()) return;
  const open = [...document.querySelectorAll('#main details[open]')].map(e => e.id);
  $('#main').innerHTML = VIEWS[tab](); open.forEach(i => i && document.getElementById(i) && (document.getElementById(i).open = true)); charts();
}
function hud() {
  const a = need(D.level), b = need(D.level + 1), T = today(), left = T < Y0 ? diff(T, Y0) : diff(T, Y1);
  $('#hud').innerHTML = `<div class="lvl"><div class="n">${D.level}</div><div><b>${esc(D.rank)}</b> <small>${fmt(D.xp - a, 0)} из ${fmt(b - a, 0)} XP</small><div class="bar"><i style="width:${100 * (D.xp - a) / (b - a)}%"></i></div></div></div>
  <div class="st"><span data-tip="Серия живых дней (от ${LIVE} XP)">${icon('flame')}${D.run}</span><span data-tip="Щиты: каждый прикроет один пропущенный день">${icon('shield')}${D.shield}</span><span data-tip="Монеты на награды">${icon('coins')}${fmt(D.coins, 0)}</span><span data-tip="${T < Y0 ? 'Дней до старта 2027' : 'Дней до конца года'}">${icon('calendar')}${Math.max(0, left)}</span></div>`;
}
const wide = matchMedia('(min-width:861px)'); let mapKey = '';
function drawMap() {
  const T = today(), sp = cfg().spheres.map(s => ({ ...s, lvl: D.lv[s.id] })), key = JSON.stringify([sp, T, wide.matches]);
  if (key === mapKey) return; mapKey = key;
  $('#map').innerHTML = ART.map(sp, 0, wide.matches, esc); ART.place($('#map'), T < Y0 ? 0 : diff(Y0, T) / 364, T < Y0 ? 0 : T > Y1 ? 12 : dt(T).getMonth());
}
wide.addEventListener('change', () => { mapKey = ''; changed(); });
function tabsBar() { $('#tabs').innerHTML = TABS.map(([i, n, ic]) => `<button data-a="tab" data-id="${i}" ${i === tab ? 'aria-current="page"' : ''}>${icon(ic, 22)}${n}</button>`).join(''); }

/* ---------- Экраны ---------- */
const VIEWS = {};
function questRow(q) {
  const done = isDone(q, cur), n = D.weeks[monday(cur)]?.[q.id] || 0, auto = q.auto && done && S.days[cur]?.q?.[q.id] !== 1;
  const sub = q.per >= 7 ? `${esc(sphere(q.sphere).name)}${auto ? ', засчитано по показателям' : ''}` : `<span class="dots">${Array.from({ length: q.per }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span>${n} из ${q.per} за неделю`;
  return `<div class="${done ? 'done' : ''}" style="--k:${col(q.sphere)}"><button class="hit" data-a="quest" data-id="${esc(q.id)}" aria-pressed="${done}"><span class="o">${icon(done ? 'check' : q.icon, 22)}</span><span class="t"><b>${esc(q.name)}</b><small>${sub}</small></span><span class="xp">+${q.xp}</span></button><button class="icb" data-a="editQuest" data-id="${esc(q.id)}" aria-label="Изменить: ${esc(q.name)}">${icon('pencil', 16)}</button></div>`;
}
const advOf = d => ADVENTURES[Math.abs(diff('2026-01-01', d) * 7) % ADVENTURES.length];
VIEWS.today = () => {
  const T = today(), qs = quests(), dl = qs.filter(q => q.per >= 7), wk = qs.filter(q => q.per < 7), day = S.days[cur] || {}, m = S.days[cur]?.m || {}, dv = device[cur] || {}, x = D.day[cur] || 0, w = monday(cur);
  const title = cur === T ? 'Сегодня' : cur === add(T, -1) ? 'Вчера' : say(cur, { weekday: 'long' });
  const inp = (k, l, ph, st = '0.1') => `<label for="m-${k}">${l}<input id="m-${k}" data-m="${k}" type="text" inputmode="decimal" value="${esc(k === 'pace' && m[k] ? pace(m[k]) : m[k] ?? '')}" placeholder="${esc(dv[k] != null ? (k === 'pace' ? pace(dv[k]) : fmt(dv[k])) : ph)}"></label>`;
  return `<div class="day"><button data-a="day" data-id="-1" aria-label="Предыдущий день">${icon('chevron-left')}</button><div><h1>${title}, ${say(cur, { day: 'numeric', month: 'long' })}</h1><p>${x} XP${x >= LIVE ? ', день живой' : `, ещё ${LIVE - x} до живого дня`}</p></div><button data-a="day" data-id="1" aria-label="Следующий день" ${cur >= T ? 'disabled style="opacity:.3"' : ''}>${icon('chevron-right')}</button></div>
  <div class="w7 col"><section class="card"><div class="head"><h2>Каждый день</h2><button class="btn gh" data-a="editQuest">${icon('plus', 18)}Квест</button></div><div class="q">${dl.map(questRow).join('') || '<p class="soft">Добавь первый ежедневный квест.</p>'}</div></section>
  <section class="card"><div class="head"><h2>На этой неделе</h2><span class="soft">${D.chestAt(w) ? 'Сундук открыт' : `Закрой всё и получи сундук +${CHEST} XP`}</span></div><div class="q">${wk.map(questRow).join('') || '<p class="soft">Недельных квестов нет.</p>'}</div></section></div>
  <div class="w5 col"><section class="card adv"><span class="soft">Приключение дня, +${ADV} XP</span><p class="big">${esc(advOf(cur))}</p><button class="btn" data-a="adv" aria-pressed="${!!day.adv}">${icon(day.adv ? 'check' : 'sparkles', 18)}${day.adv ? 'Сделано' : 'Готово'}</button></section>
  ${tasksCard()}
  <section class="card"><div class="head"><h2>Показатели</h2><span class="soft">Часы подставят сами</span></div><div class="fields">${inp('sleep', 'Сон, часов', '7,5')}${inp('steps', 'Шаги', '8000')}${inp('km', 'Бег, км', '5')}${inp('pace', 'Темп, мин/км', '6:10')}${inp('kg', 'Вес, кг', '')}${inp('energy', 'Энергия, 1–5', '4')}</div><label for="m-note" style="margin-top:12px">Что запомнить об этом дне<textarea id="m-note" data-note rows="2">${esc(day.note || '')}</textarea></label></section></div>`;
};
const pace = v => { const s = Math.round(v * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const unpace = v => { const m = /^(\d+)[:.,](\d{2})$/.exec(String(v).trim()); return m ? +m[1] + m[2] / 60 : num(v); };

function tasksCard() {
  const N = notion;
  const head = `<div class="head"><h2>Задачи из Notion</h2><span style="display:flex;gap:4px"><button class="icb" data-a="sync" aria-label="Обновить из Notion">${icon('refresh-cw', 18)}</button><button class="icb" data-a="newTask" aria-label="Новая задача в Notion">${icon('plus', 20)}</button></span></div>`;
  if (!N.tasks) return `<section class="card">${head}<p class="soft">${N.err ? esc(N.err) : mcp || !ready ? 'Загружаем…' : 'Здесь появятся задачи, когда страница открыта в Claude и Notion подключён.'}</p>${N.err ? '<button class="btn gh" data-a="sync" style="margin-top:10px">Попробовать снова</button>' : ''}</section>`;
  const T = today(), rows = N.tasks.slice(0, N.all ? 100 : 6);
  return `<section class="card">${head}<div class="q">${rows.map(t => `<div style="--k:${col(t.s)}"><button class="hit" data-a="task" data-id="${esc(t.id)}" aria-label="Выполнено: ${esc(t.name)}"><span class="o">${icon('check', 18)}</span><span class="t"><b>${esc(t.name)}</b><small>${t.due ? (t.due < T ? 'Срок был ' : 'До ') + say(t.due, { day: 'numeric', month: 'short' }) : 'Без срока'}</small></span><span class="xp">+${TASK}</span></button></div>`).join('') || '<p class="soft">Открытых задач нет.</p>'}</div>${N.tasks.length > 6 ? `<button class="btn gh" data-a="allTasks" style="margin-top:10px">${N.all ? 'Свернуть' : `Показать все: ${N.tasks.length}`}</button>` : ''}<p class="soft" style="margin-top:10px">${N.err ? esc(N.err) + ' ' : ''}Обновлено в ${N.at.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</p></section>`;
}

const goalVal = (g, v) => v == null ? 'не задано' : (g.pace ? pace(v) : fmt(v)) + (g.unit ? ' ' + g.unit : '');
const goalHtml = g => { const p = goalPart(g); return `<div class="goal" style="--k:${col(g.sphere)}"><div class="r"><b>${esc(g.name)}</b><button class="icb" data-a="editGoal" data-id="${esc(g.id)}" aria-label="Изменить: ${esc(g.name)}">${icon('pencil', 16)}</button></div><div class="track" role="img" aria-label="${Math.round(p * 100)} процентов"><i style="width:${p * 100}%"></i></div><div class="r"><span>${esc(goalVal(g, g.value))} <span class="soft">цель ${esc(goalVal(g, g.target))}</span></span><button class="btn gh" data-a="bump" data-id="${esc(g.id)}">Обновить</button></div></div>`; };
VIEWS.year = () => {
  const T = today(), xs = Object.entries(D.day).filter(([d]) => d >= Y0 && d <= Y1), max = Math.max(200, ...xs.map(x => x[1]));
  const months = Array.from({ length: 12 }, (_, m) => { const n = new Date(YEAR, m + 1, 0).getDate(); return `<span>${new Date(YEAR, m, 1).toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '').slice(0, 3)}</span>` + Array.from({ length: 31 }, (_, i) => { if (i >= n) return '<i class="no"></i>'; const d = `${YEAR}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, x = D.day[d] || 0; return `<i class="${d === T ? 'now' : ''}" style="--p:${x ? 20 + 80 * x / max : 0}%" data-tip="${say(d, { day: 'numeric', month: 'long' })}: ${x} XP"></i>`; }).join(''); }).join('');
  const s28 = {}; for (let i = 0; i < 28; i++) for (const [s, x] of Object.entries(D.sphDay[add(T, -i)] || {})) s28[s] = (s28[s] || 0) + x;
  const weak = cfg().spheres.slice().sort((a, b) => (s28[a.id] || 0) - (s28[b.id] || 0))[0], any = Object.keys(s28).length;
  return `<div class="stats">${[[D.live, plural(D.live, 'живой день', 'живых дня', 'живых дней')], [D.best, 'лучшая серия'], [D.chests, plural(D.chests, 'сундук', 'сундука', 'сундуков')], [fmt(D.km), 'км бега'], [D.tasks, plural(D.tasks, 'задача закрыта', 'задачи закрыто', 'задач закрыто')]].map(([a, b]) => `<div><div class="big">${a}</div>${b}</div>`).join('')}</div>
  <section class="card"><div class="head"><h2>Карта года</h2><span class="soft">Чем ярче клетка, тем больше XP за день</span></div><div class="heat">${months}</div></section>
  <div class="w7 col"><section class="card"><div class="head"><h2>Цели 2027</h2><button class="btn gh" data-a="editGoal">${icon('plus', 18)}Цель</button></div>${list('goals').map(goalHtml).join('')}</section></div>
  <div class="w5 col"><section class="card"><h2>Баланс за 28 дней</h2><p class="soft">${any ? `Больше всего внимания ждёт остров «${esc(weak.name)}».` : 'Заполнится после первых квестов.'}</p><svg class="ch" id="radar" role="img" aria-label="Баланс сфер за 28 дней"></svg></section>
  <section class="card"><h2>XP по неделям</h2><svg class="ch" id="weeks" role="img" aria-label="XP по неделям"></svg><details id="tblw"><summary>Таблицей</summary><table><tr><th>Неделя с</th><th>XP</th></tr>${weekly().map(w => `<tr><td>${say(w.w, { day: 'numeric', month: 'short' })}</td><td>${w.x}</td></tr>`).join('')}</table></details></section></div>
  ${[['sleep', 'Сон, часов'], ['steps', 'Шаги'], ['pace', 'Темп бега, мин/км'], ['energy', 'Энергия, 1–5'], ['kg', 'Вес, кг'], ['km', 'Бег, км']].map(([k, n]) => `<section class="card w4"><h3>${n}</h3><svg class="ch" data-line="${k}" role="img" aria-label="${n}, 60 дней"></svg></section>`).join('')}`;
};
function weekly() { const T = monday(today()); return Array.from({ length: 12 }, (_, i) => { const w = add(T, -7 * (11 - i)); let x = 0; for (let j = 0; j < 7; j++) x += D.day[add(w, j)] || 0; return { w, x }; }); }

VIEWS.boss = () => { const Q = quarter(today()); return D.boss.slice().sort((a, b) => (a.q !== Q) - (b.q !== Q) || a.q - b.q).map(b => `<section class="card boss ${b.won ? 'won' : ''}"><div class="pic">${ART.boss(b.q)}</div><div class="txt" style="--k:var(--c2)"><div class="head" style="margin:0"><h2>${esc(b.name)}</h2><button class="icb" data-a="editBoss" data-id="${esc(b.id)}" aria-label="Переименовать босса">${icon('pencil', 16)}</button></div><p class="soft">${b.q}-й квартал, ${say(b.from, { day: 'numeric', month: 'long' })} – ${say(b.to, { day: 'numeric', month: 'long' })}. ${b.won ? 'Побеждён!' : today() < b.from ? `Появится через ${diff(today(), b.from)} ${plural(diff(today(), b.from), 'день', 'дня', 'дней')}, шаги можно закрывать уже сейчас.` : today() > b.to ? 'Квартал прошёл, но добить ещё можно.' : `Осталось ${diff(today(), b.to)} ${plural(diff(today(), b.to), 'день', 'дня', 'дней')}.`}</p>
  <div class="hp"><div class="track" role="img" aria-label="Здоровье босса ${b.hp} из 100"><i style="width:${b.hp}%"></i></div><b>${b.hp} HP</b></div>
  ${b.st.map(s => `<div class="step ${s.done ? 'done' : ''}" style="--k:${col(s.sphere)}"><button class="hit" data-a="step" data-id="${esc(b.id)}" data-s="${esc(s.id)}" aria-pressed="${!!s.done}"><i class="box">${s.done ? icon('check', 16) : ''}</i><span>${esc(s.t)}</span></button><span class="xp">+${s.xp || 200}</span><button class="icb" data-a="editStep" data-id="${esc(b.id)}" data-s="${esc(s.id)}" aria-label="Изменить шаг">${icon('pencil', 16)}</button></div>`).join('')}
  <button class="btn gh" style="margin-top:12px" data-a="editStep" data-id="${esc(b.id)}">${icon('plus', 18)}Шаг</button><p class="soft" style="margin-top:10px">Шаги снимают 70 HP, ежедневные квесты квартала ещё 30.</p></div></section>`).join(''); };

VIEWS.shop = () => `<section class="card"><div class="head"><div><h2>Лавка наград</h2><p class="soft">У тебя ${fmt(D.coins, 0)} ${plural(D.coins, 'монета', 'монеты', 'монет')}. Каждые 5 XP приносят монету.</p></div><button class="btn gh" data-a="editReward">${icon('plus', 18)}Награда</button></div><div class="shop">${list('rewards').sort((a, b) => a.cost - b.cost).map(r => `<div><div class="head" style="margin:0;flex-wrap:nowrap"><b>${esc(r.name)}</b><button class="icb" data-a="editReward" data-id="${esc(r.id)}" aria-label="Изменить: ${esc(r.name)}">${icon('pencil', 16)}</button></div><div class="track" style="--k:var(--c4)"><i style="width:${clamp(100 * D.coins / r.cost, 0, 100)}%"></i></div><button class="btn sun" data-a="buy" data-id="${esc(r.id)}" ${D.coins < r.cost ? 'disabled' : ''}>${icon('coins', 18)}${r.cost}</button></div>`).join('')}</div>
  ${Object.keys(S.buys).length ? `<details id="buys" style="margin-top:12px"><summary>Уже получено: ${Object.keys(S.buys).length}</summary><table>${list('buys').sort((a, b) => b.at < a.at ? -1 : 1).map(b => `<tr><td>${esc(b.name)}</td><td>${say(b.at, { day: 'numeric', month: 'short' })}</td><td>${b.cost}</td></tr>`).join('')}</table></details>` : ''}</section>
  <section class="card"><div class="head"><h2>Медали</h2><span class="soft">${BADGES.filter(b => { const [a, n] = b[3](D); return a >= n; }).length} из ${BADGES.length}</span></div><div class="badges">${BADGES.map(([i, n, t, f]) => { const [a, m] = f(D), ok = a >= m; return `<div class="badge ${ok ? '' : 'off'}"><div class="medal">${icon(ok ? i : 'lock', 28)}</div><b>${n}</b><small>${t}${ok ? '' : `, ${fmt(Math.max(0, a))} из ${fmt(m)}`}</small></div>`; }).join('')}</div></section>`;

VIEWS.links = () => {
  const c = cfg().notion || {}, last = s => notion.last?.[s], row = (i, n, t, ok) => `<div class="src"><span class="${ok ? 'o' : 'soft'}">${icon(i, 26)}</span><div><b>${n}</b><p class="soft">${t}</p></div></div>`;
  const when = d => d ? `последняя запись ${say(d, { day: 'numeric', month: 'long' })}` : 'записей ещё нет';
  const body = JSON.stringify({ parent: { type: 'data_source_id', data_source_id: (c.log || 'collection://ID_БАЗЫ').replace('collection://', '') }, properties: { 'Запись': { title: [{ text: { content: 'Телефон' } }] }, 'Дата': { date: { start: 'ДАТА' } }, 'Источник': { select: { name: 'Телефон' } }, 'Шаги': { number: 0 }, 'Сон ч': { number: 0 }, 'Бег км': { number: 0 } } }, null, 2);
  return `<section class="card w6"><h2>Что подключено</h2><div style="margin-top:10px">${row('laptop', 'Телефон, планшет, компьютер', db ? 'Один прогресс на всех экранах, где открыта эта страница.' : 'Сейчас прогресс только в этом браузере.', db)}${row('check', 'Notion', notion.at ? `Задачи и проекты читаются, выполненное отмечается там же. Обновлено в ${notion.at.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}.` : esc(notion.err || 'Нет связи.'), notion.at)}${row('smartphone', 'Телефон: шаги и сон', when(last('Телефон')), last('Телефон'))}${row('watch', 'Часы и трекеры', when(last('Часы')), last('Часы'))}</div>
  <button class="btn" data-a="sync">${icon('refresh-cw', 18)}Обновить сейчас</button>${/^https:\/\//.test(c.logUrl || '') ? ` <a class="btn gh" href="${esc(c.logUrl)}" target="_blank" rel="noopener">База в Notion</a>` : ''}</section>
  <section class="card w6"><h2>iPhone и Apple Watch через «Команды»</h2><p class="soft">Настраивается один раз. Команда раз в день кладёт строку в базу «Трекер 2027», приложение её подхватывает.</p><ol><li>В Notion создай внутреннюю интеграцию (notion.so/my-integrations) и дай ей доступ к базе «Трекер 2027». Ключ храни только в самой команде.</li><li>В «Командах» создай команду: «Найти образцы здоровья» за вчера для шагов, сна и дистанции бега.</li><li>Добавь «Получить содержимое URL»: https://api.notion.com/v1/pages, метод POST, заголовки Authorization: Bearer КЛЮЧ и Notion-Version: 2025-09-03, тело JSON ниже.</li><li>Подставь переменные вместо нулей и ДАТА (вид 2027-01-05). В «Автоматизации» поставь запуск каждое утро.</li></ol><pre id="json">${esc(body)}</pre><button class="btn gh" data-a="copy">${icon('copy', 18)}Скопировать</button></section>`;
};

/* ---------- Графики ---------- */
function charts() {
  const r = $('#radar'); if (r) {
    const T = today(), sp = cfg().spheres, v = sp.map(s => { let x = 0; for (let i = 0; i < 28; i++) x += D.sphDay[add(T, -i)]?.[s.id] || 0; return x; }), mx = Math.max(1, ...v), W = r.clientWidth || 340, H = 280, R = Math.min(96, W / 2 - 78);
    const at = (i, k) => { const a = i / sp.length * 2 * Math.PI - Math.PI / 2; return [W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k]; }, poly = f => sp.map((_, i) => at(i, f(i)).map(n => n.toFixed(1)).join()).join(' ');
    r.setAttribute('viewBox', `0 0 ${W} ${H}`); r.innerHTML = [1, .66, .33].map(k => `<polygon points="${poly(() => R * k)}" fill="none" stroke="var(--line)"/>`).join('') + `<polygon points="${poly(i => R * Math.max(.04, v[i] / mx))}" fill="var(--c3)" fill-opacity=".3" stroke="var(--c3)" stroke-width="2"/>` + sp.map((s, i) => { const [x, y] = at(i, R * Math.max(.04, v[i] / mx)), [a, b] = at(i, R + 16); return `<circle cx="${x}" cy="${y}" r="5" fill="var(--c3)" stroke="var(--card)" stroke-width="2" data-tip="${esc(s.name)}: ${v[i]} XP"/><text x="${a}" y="${b + 4}" text-anchor="${Math.abs(a - W / 2) < 4 ? 'middle' : a < W / 2 ? 'end' : 'start'}">${esc(s.name)}</text>`; }).join('');
  }
  const w = $('#weeks'); if (w) {
    const d = weekly(), mx = Math.max(100, ...d.map(x => x.x)), W = w.clientWidth || 340, H = 170, bw = W / d.length;
    w.setAttribute('viewBox', `0 0 ${W} ${H}`); w.innerHTML = `<path d="M0 ${H - 22}h${W}" stroke="var(--line)"/>` + d.map((x, i) => { const h = (H - 50) * x.x / mx, X = i * bw + (bw - Math.min(24, bw - 2)) / 2, bb = Math.min(24, bw - 2), y = H - 22 - h, q = Math.min(4, h); return `<path d="M${X} ${H - 22}V${y + q}q0-${q} ${q}-${q}H${X + bb - q}q${q} 0 ${q} ${q}V${H - 22}z" fill="var(--c1)"/><rect x="${i * bw}" width="${bw}" height="${H}" fill="transparent" data-tip="Неделя с ${say(x.w, { day: 'numeric', month: 'short' })}: ${x.x} XP"/>` + (x.x && x.x === mx || (i === d.length - 1 && x.x) ? `<text x="${clamp(X + bb / 2, 16, W - 16)}" y="${y - 6}" text-anchor="middle">${x.x}</text>` : '') + (i === 0 || i === d.length - 1 ? `<text x="${i ? W : 0}" y="${H - 5}" text-anchor="${i ? 'end' : 'start'}">${say(x.w, { day: 'numeric', month: 'short' })}</text>` : ''); }).join('');
  }
  document.querySelectorAll('[data-line]').forEach(el => {
    const k = el.dataset.line, T = today(), W = el.clientWidth || 300, H = 130, f = v => k === 'pace' ? pace(v) : fmt(v), pts = Array.from({ length: 60 }, (_, i) => { const d = add(T, i - 59), v = num(metrics(d)[k]); return v == null ? null : { i, d, v }; }).filter(Boolean);
    el.setAttribute('viewBox', `0 0 ${W} ${H}`); if (!pts.length) { el.innerHTML = `<path d="M0 ${H - 24}h${W}" stroke="var(--line)"/><text x="0" y="${H / 2}">Появится после первой записи</text>`; return; }
    let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v)); if (lo === hi) { lo -= 1; hi += 1; }
    const x = p => 8 + p.i / 59 * (W - 16), y = p => 26 + (H - 62) * (k === 'pace' ? (p.v - lo) / (hi - lo) : 1 - (p.v - lo) / (hi - lo)), l = pts.at(-1);
    el.innerHTML = `<path d="M0 ${H - 24}h${W}" stroke="var(--line)"/><path d="M${pts.map(p => `${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join('L')}" fill="none" stroke="var(--c1)" stroke-width="2" stroke-linejoin="round"/>` + pts.map(p => `<circle cx="${x(p)}" cy="${y(p)}" r="${p === l ? 5 : 3}" fill="var(--c1)" stroke="var(--card)" stroke-width="${p === l ? 2 : 0}"/><circle cx="${x(p)}" cy="${y(p)}" r="12" fill="transparent" data-tip="${say(p.d, { day: 'numeric', month: 'short' })}: ${f(p.v)}"/>`).join('') + `<text x="${clamp(x(l), 24, W - 24)}" y="${y(l) - 11}" text-anchor="middle">${f(l.v)}</text><text x="0" y="${H - 6}">60 дней назад</text><text x="${W}" y="${H - 6}" text-anchor="end">сегодня</text>`;
  });
}
let rs; const ro = new ResizeObserver(() => { clearTimeout(rs); rs = setTimeout(charts, 120); }); ro.observe($('#main'));

/* ---------- Notion ---------- */
const NT = 'Notion', notion = { tasks: null, projects: {}, at: null, err: '', all: false, last: {} };
const WHY = { needs_reauth: 'Notion просит войти заново: настройки Claude, раздел коннекторов.', server_not_connected: 'Notion не подключён в Claude. Добавь его в настройках, раздел коннекторов.', selection_required: 'В Claude несколько коннекторов Notion, выбери один.', not_in_manifest: 'Для этой страницы доступ к Notion выключен.', approval_required: 'Нужно разрешить странице доступ к Notion.', blocked_by_policy: 'Это действие Notion сейчас недоступно.', rate_limited: 'Notion просит подождать минуту.', server_unavailable: 'Notion сейчас не отвечает.', cancelled: 'Запрос отменён.' };
const why = e => WHY[e?.code] || 'Notion ответил ошибкой.';
const call = async (tool, input) => { const r = await mcp.callTool(NT, tool, input, { cache: false }); let p = r.payload; if (typeof p === 'string') try { p = JSON.parse(p); } catch {} return p; };
async function read(data) {
  const out = []; let cursor;
  for (let i = 0; i < 12; i++) {
    const q = { data: { mode: 'rows', limit: 100, ...data, ...(cursor ? { start_cursor: cursor } : {}) } }; let p;
    try { p = await call('notion-query-data-sources', q); } catch (e) { if (!e?.retryable) throw e; await new Promise(r => setTimeout(r, Math.min(e.retryAfterMs || 1500, 20000) + Math.random() * 500)); p = await call('notion-query-data-sources', q); }
    if (!Array.isArray(p?.results)) throw { code: 'shape' };
    out.push(...p.results); if (!p.has_more || !p.next_cursor) break; cursor = p.next_cursor;
  }
  return out;
}
const pid = u => (String(u || '').replace(/-/g, '').match(/[0-9a-f]{32}/) || [])[0];
let busy = false, tried = 0;
async function pull() {
  const c = cfg().notion || {}; if (!mcp || busy || !c.tasks) return; busy = true; tried = Date.now();
  try {
    if (c.projects) for (const p of await read({ data_source_url: c.projects, filter_properties: ['Project', 'Area', 'Status', 'Next step', 'Deadline'] })) notion.projects[pid(p.url)] = { name: p.Project, area: p.Area, status: p.Status || '', next: p['Next step'] || '', url: p.url };
    const rows = await read({ data_source_url: c.tasks, filter_properties: ['Task', 'Status', 'Due', 'Project'], filter: { type: 'group', operator: 'and', filters: [{ type: 'property', property: 'Status', propertyType: 'status', operator: 'status_is_not', value: { type: 'is_option', value: 'Done' } }] } });
    notion.tasks = rows.filter(r => pid(r.url)).map(r => { const pr = notion.projects[pid(JSON.stringify(r.Project ?? ''))]; return { id: pid(r.url), url: r.url, name: r.Task || 'Без названия', due: (r['date:Due:start'] || '').slice(0, 10) || null, s: cfg().areaMap?.[pr?.area] || cfg().spheres[0]?.id, status: r.Status }; }).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
    if (c.log) await pullLog(c.log);
    notion.at = new Date(); notion.err = '';
  } catch (e) { console.error(e); notion.err = why(e); if (/^(needs_reauth|server_not_connected|blocked_by_policy|approval_required|not_in_manifest)$/.test(e?.code)) { notion.tasks = null; notion.at = null; } }
  busy = false; changed(); if (notion.at) pushDays();
}
const FIELDS = { sleep: 'Сон ч', steps: 'Шаги', km: 'Бег км', pace: 'Темп мин/км', kg: 'Вес кг', energy: 'Энергия' }; let logRows = {};
async function pullLog(src) {
  const dev = {}, own = {}, last = {};
  for (const r of await read({ data_source_url: src, sort: [{ property: 'Дата', direction: 'descending' }] })) {
    const d = (r['date:Дата:start'] || '').slice(0, 10), s = r['Источник']; if (!d) continue;
    if (s === 'Приложение') { own[d] ||= pid(r.url); continue; }
    if (!last[s] || d > last[s]) last[s] = d; const o = dev[d] ||= {};
    for (const [k, f] of Object.entries(FIELDS)) { const v = num(r[f]); if (v) o[k] = o[k] == null ? v : k === 'pace' ? Math.min(o[k], v) : Math.max(o[k], v); }
  }
  device = dev; logRows = own; notion.last = last;
}
// Итог дня уходит в Notion одной строкой. Подпись в n хранит, что уже отправлено.
const summary = d => { const m = metrics(d), names = list('quests').filter(q => isDone(q, d)).map(q => q.name); const p = { 'XP': D.day[d] || 0, 'Квесты': names.join(', ') + (S.days[d]?.adv ? `${names.length ? ', ' : ''}Приключение: ${advOf(d)}` : ''), 'Заметка': S.days[d]?.note || '' }; for (const [k, f] of Object.entries(FIELDS)) p[f] = num(m[k]); return p; };
const sig = o => { let h = 7; for (const c of JSON.stringify(o)) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
let pushT, pushing = false;
const later = () => { clearTimeout(pushT); pushT = setTimeout(pushDays, 9000); };
async function pushDays() {
  const src = cfg().notion?.log; if (!mcp || !src || pushing || !notion.at || !canSave) return; pushing = true;
  try {
    for (const d of Object.keys(S.days).filter(d => d <= today() && d >= add(today(), -14)).sort()) {
      const p = summary(d), h = sig(p); if (S.days[d].n === h || (!p.XP && !p['Заметка'] && !logRows[d])) continue;
      if (logRows[d]) await call('notion-update-page', { page_id: logRows[d], command: 'update_properties', properties: p });
      else { const r = await call('notion-create-pages', { allow_async: false, parent: { type: 'data_source_id', data_source_id: src.replace('collection://', '') }, pages: [{ properties: { ...Object.fromEntries(Object.entries(p).filter(([, v]) => v != null && v !== '')), 'Запись': say(d, { day: 'numeric', month: 'long', year: 'numeric' }), 'Источник': 'Приложение', 'date:Дата:start': d, 'date:Дата:is_datetime': 0 } }] }); const id = pid(JSON.stringify(r?.pages?.[0]?.url || r?.pages?.[0]?.id || '')); if (id) logRows[d] = id; }
      await save('days', d, { n: h });
    }
  } catch (e) { console.error(e); notion.err = 'Итог дня не дошёл до Notion. ' + why(e); notion.at && changed(); }
  pushing = false;
}
async function startNotion() { mcp = await claude.use('mcp').catch(() => null); if (!mcp) { notion.err = 'Notion недоступен в этом окне.'; changed(); return; } pull(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (seenToday !== today()) { if (cur === seenToday) cur = today(); seenToday = today(); changed(); } if (Date.now() - tried > 3e5) pull(); });

/* ---------- Окна ---------- */
const dlg = $('#dlg'); let onSave = null, onDel = null;
function modal(h) { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }
const opts = (a, v) => a.map(([k, n]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const sphOpts = v => opts(cfg().spheres.map(s => [s.id, s.name]), v);
function form(title, fields, save, del) {
  onSave = save; onDel = del;
  modal(`<h2>${esc(title)}</h2><form id="f">${fields.map(([k, l, v, t]) => `<label for="f-${k}">${esc(l)}${Array.isArray(t) ? `<select id="f-${k}" name="${k}">${opts(t, v)}</select>` : `<input id="f-${k}" name="${k}" value="${esc(v ?? '')}" ${t === 'num' ? 'inputmode="decimal"' : t === 'date' ? 'type="date"' : 'required maxlength="200"'} autocomplete="off">`}</label>`).join('')}<div class="acts"><button class="btn sun">Сохранить</button><button type="button" class="btn gh" data-a="close">Отмена</button>${del ? '<button type="button" class="btn gh" data-a="del" style="color:var(--bad)">Удалить</button>' : ''}</div></form>`);
}
dlg.addEventListener('submit', async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); if (onSave) { try { if (await onSave(v) !== false) dlg.close(); } catch {} } });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const sphChoices = () => cfg().spheres.map(s => [s.id, s.name]);

function sphereDlg(id) {
  const s = sphere(id), l = D.lv[id], x = D.sph[id] || 0, nx = 90 * l ** 2, pv = 90 * (l - 1) ** 2, qs = quests().filter(q => q.sphere === id), gs = list('goals').filter(g => g.sphere === id), pr = Object.values(notion.projects).filter(p => cfg().areaMap?.[p.area] === id && /Focus|Active/.test(p.status)).sort((a, b) => /Focus/.test(b.status) - /Focus/.test(a.status)).slice(0, 5);
  modal(`<svg viewBox="-150 -150 300 200" style="background:var(--sea);border-radius:18px;width:100%;max-height:230px">${ART.island(s.art, l)}</svg><div class="head" style="margin:16px 0 6px"><h2>${esc(s.name)}, уровень ${l}</h2><button class="icb" data-a="editSphere" data-id="${esc(id)}" aria-label="Изменить остров">${icon('pencil', 16)}</button></div><p>${esc(s.goal || '')}</p><div class="track" style="--k:${col(id)};margin:12px 0 6px"><i style="width:${l >= 10 ? 100 : 100 * (x - pv) / (nx - pv)}%"></i></div><p class="soft">${fmt(x, 0)} XP${l < 10 ? `, до новой постройки ${fmt(nx - x, 0)}` : ', остров достроен'}</p>
  ${gs.length ? `<h3 style="margin:18px 0 8px">Цели</h3>${gs.map(g => `<p>${esc(g.name)}: ${esc(goalVal(g, g.value))} <span class="soft">из ${esc(goalVal(g, g.target))}</span></p>`).join('')}` : ''}
  ${qs.length ? `<h3 style="margin:18px 0 8px">Что растит остров</h3>${qs.map(q => `<p>${esc(q.name)} <span class="soft">+${q.xp} XP, сделано ${D.cnt[q.id] || 0}</span></p>`).join('')}` : ''}
  ${pr.length ? `<h3 style="margin:18px 0 8px">Проекты в Notion</h3>${pr.map(p => `<p style="margin-bottom:8px"><b>${/^https:\/\//.test(p.url) ? `<a href="${esc(p.url)}" target="_blank" rel="noopener" style="color:inherit">${esc(p.name)}</a>` : esc(p.name)}</b> <span class="soft">${esc(p.next)}</span></p>`).join('')}` : ''}<button class="btn" data-a="close" style="margin-top:16px">Закрыть</button>`);
}

/* ---------- Действия ---------- */
const ICON_NAMES = { 'target': 'Мишень', 'book-open': 'Книга', 'footprints': 'Бег', 'dumbbell': 'Спорт', 'moon': 'Сон', 'heart': 'Сердце', 'users': 'Люди', 'mic': 'Микрофон', 'briefcase': 'Работа', 'coins': 'Деньги', 'candy-off': 'Без сладкого', 'pencil': 'Письмо', 'plane': 'Путешествие', 'sparkles': 'Новое', 'clipboard-check': 'Обзор', 'coffee': 'Кофе', 'car': 'Машина', 'trophy': 'Кубок' };
const patchDay = p => save('days', cur, p).then(later);
const A = {
  tab(id) { tab = id; render(); if (scrollY > $('#tabs').offsetTop || $('#main').getBoundingClientRect().top < 0) $('#main').scrollIntoView(); },
  day(n) { cur = add(cur, +n); if (cur > today()) cur = today(); render(); },
  quest(id) { const q = { ...S.quests[id], id }, on = !isDone(q, cur); patchDay({ q: { [id]: on ? 1 : q.auto ? -1 : 0 } }); },
  adv() { patchDay({ adv: !S.days[cur]?.adv }); },
  sphere: id => sphereDlg(id), close: () => dlg.close(), sync: () => { notion.err = ''; if (!mcp) return toast('Notion доступен, когда страница открыта в Claude.'); toast('Обновляем из Notion'); pull(); },
  allTasks() { notion.all = !notion.all; render(); },
  async del() { const b = dlg.querySelector('[data-a=del]'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно удалить?'; return; } try { await onDel(); dlg.close(); } catch {} },
  async seed() { for (const c of COLS) for (const [id, v] of Object.entries(DEFAULTS[c] || {})) await save(c, id, v, true).catch(() => {}); },
  editQuest(id) {
    const q = S.quests[id] || { xp: 25, per: 7, icon: 'target', sphere: cfg().spheres[0].id };
    form(id ? 'Изменить квест' : 'Новый квест', [['name', 'Название', q.name], ['sphere', 'Остров', q.sphere, sphChoices()], ['per', 'Как часто', q.per, [[7, 'Каждый день'], ...[1, 2, 3, 4, 5, 6].map(n => [n, `${n} ${plural(n, 'раз', 'раза', 'раз')} в неделю`])]], ['xp', 'Награда', q.xp, [10, 15, 20, 25, 30, 40, 60, 80, 100].map(n => [n, `${n} XP`])], ['icon', 'Значок', q.icon, Object.entries(ICON_NAMES)]],
      v => save('quests', id || newId(), { ...v, per: +v.per, xp: +v.xp, ...(id ? {} : { o: 50 }) }), id && (() => save('quests', id, { off: true })));
  },
  editGoal(id) {
    const g = S.goals[id] || { xp: 1000, start: 0, value: 0, target: 10, sphere: cfg().spheres[0].id }, r = v => v == null ? '' : g.pace ? pace(v) : v, u = v => g.pace ? unpace(v) : num(v);
    form(id ? 'Изменить цель' : 'Новая цель', [['name', 'Цель', g.name], ['sphere', 'Остров', g.sphere, sphChoices()], ['start', 'Было на старте', r(g.start), 'num'], ['value', 'Сейчас', r(g.value), 'num'], ['target', 'Хочу', r(g.target), 'num'], ['unit', 'Единица, например €', g.unit, 'num']],
      v => { if (u(v.target) == null) { toast('Впиши, к какому числу идёшь.'); return false; } return save('goals', id || newId(), { ...v, start: u(v.start), value: u(v.value), target: u(v.target), xp: g.xp || 1000 }); }, id && (() => drop('goals', id)));
  },
  bump(id) { const g = S.goals[id]; form(g.name, [['value', g.pace ? 'Сейчас, например 5:45' : 'Сейчас', g.value == null ? '' : g.pace ? pace(g.value) : g.value, 'num']], v => { const n = g.pace ? unpace(v.value) : num(v.value); if (n == null) { toast('Нужно число.'); return false; } return save('goals', id, { value: n, ...(g.start == null ? { start: n } : {}), hist: { [today()]: n } }); }); },
  editBoss(id) { form('Имя босса', [['name', 'Имя', S.bosses[id].name]], v => save('bosses', id, v)); },
  step(id, s) { const x = S.bosses[id].steps[s]; save('bosses', id, { steps: { [s]: { done: x.done ? '' : today() } } }).then(() => { if (!x.done) { toast(`Удар по боссу: +${x.xp || 200} XP`); party(); } }, () => {}); },
  editStep(id, s) { const x = S.bosses[id].steps?.[s] || { xp: 200, sphere: cfg().spheres[0].id }; form(s ? 'Изменить шаг' : 'Новый шаг', [['t', 'Что должно случиться', x.t], ['sphere', 'Остров', x.sphere, sphChoices()], ['xp', 'Награда', x.xp || 200, [100, 200, 300, 500, 800].map(n => [n, `${n} XP`])]], v => save('bosses', id, { steps: { [s || newId()]: { ...v, xp: +v.xp, ...(s ? {} : { o: 50 }) } } }), s && (() => save('bosses', id, { steps: { [s]: { gone: true } } }))); },
  editReward(id) { const r = S.rewards[id] || { cost: 200 }; form(id ? 'Изменить награду' : 'Новая награда', [['name', 'Чем себя порадовать', r.name], ['cost', 'Цена в монетах', r.cost, 'num']], v => { const c = Math.round(num(v.cost) || 0); if (c < 1) { toast('Цена должна быть больше нуля.'); return false; } return save('rewards', id || newId(), { name: v.name, cost: c }); }, id && (() => drop('rewards', id))); },
  buy(id) { const r = S.rewards[id], k = newId(); if (D.coins < r.cost) return; save('buys', k, { name: r.name, cost: r.cost, at: today() }, true).then(() => { party(); toast(`Твоё: ${r.name}`, 'Отменить', () => drop('buys', k)); }, () => {}); },
  editSphere(id) { const s = sphere(id); form('Остров', [['name', 'Название', s.name], ['goal', 'Куда растёт', s.goal]], v => save('config', 'main', { spheres: cfg().spheres.map(x => x.id === id ? { ...x, ...v } : x) })); },
  async task(id) {
    const t = notion.tasks.find(x => x.id === id), d = cur; if (!t || t.wait) return; t.wait = 1;
    try { await call('notion-update-page', { page_id: id, command: 'update_properties', properties: { Status: 'Done' } }); }
    catch (e) { t.wait = 0; toast(why(e) + ' Задача не отмечена.'); return; }
    notion.tasks = notion.tasks.filter(x => x.id !== id);
    save('days', d, { tasks: { [id]: { t: t.name, s: t.s, x: TASK } } }).then(later, () => {}); changed();
    toast(`Готово в Notion: +${TASK} XP`, 'Вернуть', async () => { try { await call('notion-update-page', { page_id: id, command: 'update_properties', properties: { Status: t.status || 'To do' } }); t.wait = 0; notion.tasks = [t, ...notion.tasks]; await save('days', d, { tasks: { [id]: { x: 0 } } }); } catch (e) { toast(why(e)); } });
  },
  newTask() {
    const src = cfg().notion?.tasks; if (!mcp || !src) return toast('Notion доступен, когда страница открыта в Claude.');
    form('Новая задача в Notion', [['name', 'Что сделать', ''], ['due', 'Срок', cur, 'date']], async v => { try { await call('notion-create-pages', { allow_async: false, parent: { type: 'data_source_id', data_source_id: src.replace('collection://', '') }, pages: [{ properties: { Task: v.name, Status: 'To do', ...(v.due ? { 'date:Due:start': v.due, 'date:Due:is_datetime': 0 } : {}) } }] }); toast('Задача добавлена в Notion'); pull(); } catch (e) { toast(why(e)); return false; } });
  },
  copy() { navigator.clipboard.writeText($('#json').textContent).then(() => toast('Скопировано'), () => toast('Выдели текст и скопируй вручную')); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) Promise.resolve(A[b.dataset.a]?.(b.dataset.id, b.dataset.s)).catch(() => {}); });
document.addEventListener('keydown', e => { const g = e.target.closest?.('.isl'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sphereDlg(g.dataset.id); } });
document.addEventListener('change', e => {
  const k = e.target.dataset?.m; if (k) { const v = k === 'pace' ? unpace(e.target.value) : num(e.target.value); if (v == null && e.target.value.trim()) return toast('Нужно число.'); patchDay({ m: { [k]: v } }).catch(() => {}); }
  else if (e.target.dataset?.note != null) patchDay({ note: e.target.value }).catch(() => {});
});
$('#main').addEventListener('focusout', () => setTimeout(() => { if (!typing()) changed(); }, 60));
const tip = $('#tip'); document.addEventListener('pointerover', e => { const t = e.target.closest?.('[data-tip]'); tip.hidden = !t; if (!t) return; tip.textContent = t.dataset.tip; const r = t.getBoundingClientRect(); tip.style.left = clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (r.top > 46 ? r.top - tip.offsetHeight - 6 : r.bottom + 6) + 'px'; });
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

window.claude?.hot?.snapshot?.(() => ({ tab, cur }));
const start = d => { if (d?.tab && VIEWS[d.tab]) tab = d.tab; if (d?.cur && d.cur <= today() && d.cur !== add(today(), -1)) cur = d.cur; boot(); };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
