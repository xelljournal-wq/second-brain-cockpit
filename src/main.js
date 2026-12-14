/* Второй мозг — плагин v3
 * Одно приложение (Cockpit + Галактика + разделы) во фрейме, данные — Markdown-файлы хранилища.
 * Настройки и раскладки хранятся в data.json плагина (поле config, schema v3).
 */
const { addIcon, Plugin, ItemView, Modal, TFile, TFolder, debounce, Notice, moment, normalizePath, MarkdownRenderer, Platform } = require('obsidian');
const HOME = 'second-brain-home';
const VIEW = 'second-brain-galaxy'; // старый тип вкладки «Галактика» — теперь открывает приложение сразу на галактике
const VERSION = '3.0.0';

/* ====================================================================== */
/* Конфигурация по умолчанию                                               */
/* ====================================================================== */
const DEFAULT_PATHS = {
  inbox: '00 Входящие', tasksFile: '01 Задачи/Задачи.md', projects: '02 Проекты', spheres: '03 Сферы',
  notes: '04 Заметки', resources: '05 Ресурсы', books: '05 Ресурсы/Книги', daily: '06 Дневник',
  reviews: '07 Обзоры', archive: '08 Архив', templates: '09 Шаблоны'
};
const DEFAULT_NAV = [
  { id: 'dashboard', type: 'view', view: 'dashboard', label: 'Cockpit', icon: '🧠' },
  { id: 'galaxy', type: 'view', view: 'galaxy', label: 'Галактика', icon: '🌌' },
  { id: 'inbox', type: 'view', view: 'inbox', label: 'Входящие', icon: '📥' },
  { id: 'tasks', type: 'view', view: 'tasks', label: 'Задачи', icon: '✅' },
  { id: 'projects', type: 'view', view: 'projects', label: 'Проекты', icon: '🚀' },
  { id: 'calendar', type: 'view', view: 'calendar', label: 'Календарь', icon: '📅' },
  { id: 'habits', type: 'view', view: 'habits', label: 'Привычки', icon: '🔥' },
  { id: 'focus', type: 'view', view: 'focus', label: 'Фокус', icon: '🎯' },
  { id: 'notes', type: 'view', view: 'notes', label: 'Заметки', icon: '📝' },
  { id: 'library', type: 'view', view: 'library', label: 'Книги и курсы', icon: '📚' },
  { id: 'daily', type: 'action', action: 'daily', label: 'Заметка дня', icon: '🗓' }
];
const W = (type, x, y, w, h, s, extra) => Object.assign({ id: type + '-' + Math.random().toString(36).slice(2, 7), type, x, y, w, h, hidden: false, collapsed: false, s: s || {} }, extra || {});
const PRESETS = {
  daily: { name: 'Daily', icon: '☀️', widgets: () => [W('capture', 0, 0, 12, 7), W('today', 0, 7, 5, null), W('habits', 5, 7, 7, null), W('calendar', 0, 50, 4, null, { days: 1 }), W('tasks', 4, 50, 4, null, { mode: 'week' }), W('inbox', 8, 50, 4, null)] },
  work: { name: 'Work', icon: '💼', widgets: () => [W('capture', 0, 0, 12, 7), W('projects', 0, 7, 4, null), W('projectTasks', 4, 7, 8, null), W('tasks', 0, 60, 4, null, { mode: 'nodue' }), W('calendar', 4, 60, 4, null, { days: 3 }), W('stats', 8, 60, 4, null), W('notes', 0, 120, 12, null)] },
  trading: { name: 'Trading', icon: '📈', widgets: () => [W('trading', 0, 0, 8, null), W('habits', 8, 0, 4, null, { days: 7, mood: false, stats: false }), W('projectTasks', 0, 60, 6, null, { project: DEFAULT_PATHS.projects + '/TRADING.md' }), W('finance', 6, 60, 6, null), W('calendar', 8, 30, 4, null, { days: 1, compact: 1 })] },
  personal: { name: 'Personal', icon: '🌿', widgets: () => [W('habits', 0, 0, 8, null), W('goals', 8, 0, 4, null), W('books', 0, 50, 4, null), W('spheres', 4, 50, 8, null), W('finance', 0, 100, 6, null, { note: DEFAULT_PATHS.resources + '/Подписки.md' }), W('recent', 6, 100, 6, null)] },
  empty: { name: 'Новый', icon: '✦', widgets: () => [W('capture', 0, 0, 12, 7)] }
};
const mkDash = (key, id) => { const p = PRESETS[key] || PRESETS.empty; return { id: id || 'd-' + Math.random().toString(36).slice(2, 8), name: p.name, icon: p.icon, cols: 12, autoCompact: true, preset: key, widgets: p.widgets() }; };

const DEFAULT_CONFIG = () => ({
  version: 3,
  appearance: { theme: 'fog', accent: '#e8e8e8', palette: 'neon', font: 'system', fontSize: 12.5, radius: 16, density: 'normal', animations: 'full', glow: true,
    show: { greeting: true, chips: true, counts: true, subtitles: true } },
  layout: { sidebarWidth: 236, sidebarCollapsed: false, sidebarSide: 'left', contentWidth: 1360, drawerWidth: 760, rowHeight: 10, gap: 14 },
  behavior: { noteOpen: 'drawer', autosave: 900, captureEnter: 'task', confirmDelete: true, openOnStartup: true, startView: 'last',
    parseDates: true, newNoteFolder: '', newTaskFile: '',
    hotkeys: { palette: 'Mod+K', capture: 'Mod+J', sidebar: 'Mod+\\', edit: 'Mod+E', galaxy: 'Mod+G', dashboard: 'Mod+1' } },
  paths: Object.assign({}, DEFAULT_PATHS),
  nav: { items: DEFAULT_NAV.map(x => Object.assign({ hidden: false, pinned: false }, x)) },
  dashboards: [mkDash('daily', 'main'), mkDash('work'), mkDash('trading'), mkDash('personal')],
  activeDashboard: 'main',
  pages: {},
  galaxy: {
    settings: { rotate: true, speed: 1, labels: 'auto', links: 'all', linkOpacity: 0.5, dust: true, showNotes: true, maxNotes: 160, click: 'select', dbl: 'enter', curved: true },
    objects: {}, links: [], hidden: { kinds: [], folders: [] }
  },
  last: { view: 'dashboard' }
});

/* старые блоки v2 → типы виджетов v3 */
const LEGACY_MAP = {
  today: ['today'], habits: ['habits'], calendar: ['calendar'], week: ['tasks', { mode: 'week' }], projects: ['projects'], inbox: ['inbox'],
  nodue: ['tasks', { mode: 'nodue' }], ptasks: ['projectTasks'], books: ['books'], spheres: ['spheres'], recent: ['recent'], notes: ['notes']
};
function migrateLegacyLayout(layout) {
  const widgets = [];
  for (const b of layout || []) {
    const m = LEGACY_MAP[b && b.id]; if (!m) continue;
    const s = Object.assign({}, m[1] || {});
    if (b.id === 'calendar') { if (b.days) s.days = b.days; if (b.past) s.past = 1; if (b.compact) s.compact = 1; }
    widgets.push({ id: b.id, type: m[0], x: num(b.x, null), y: num(b.y, null), w: num(b.w, 4), h: num(b.h, null), hidden: !!b.hidden, collapsed: false, s });
  }
  return widgets;
}

/* ---------- валидация: конфиг никогда не ломает приложение ---------- */
function num(v, d) { const n = Number(v); return v === null || v === undefined || v === '' || !isFinite(n) ? d : n; }
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function mergeDefaults(def, val) {
  if (!isObj(def)) return val === undefined ? def : val;
  const out = {};
  const src = isObj(val) ? val : {};
  for (const k of Object.keys(def)) {
    if (isObj(def[k])) out[k] = mergeDefaults(def[k], src[k]);
    else if (Array.isArray(def[k])) out[k] = Array.isArray(src[k]) ? src[k] : def[k];
    else out[k] = src[k] === undefined || (typeof def[k] !== typeof src[k] && def[k] !== null && def[k] !== '') ? def[k] : src[k];
  }
  for (const k of Object.keys(src)) if (!(k in out)) out[k] = src[k];
  return out;
}
function validateConfig(raw) {
  const def = DEFAULT_CONFIG();
  const c = mergeDefaults(def, isObj(raw) ? raw : {});
  // dashboards
  if (!Array.isArray(c.dashboards) || !c.dashboards.length) c.dashboards = def.dashboards;
  const ids = new Set();
  c.dashboards = c.dashboards.filter(isObj).map((d, i) => {
    let id = String(d.id || 'd-' + i); while (ids.has(id)) id += '_'; ids.add(id);
    const wids = new Set();
    const widgets = (Array.isArray(d.widgets) ? d.widgets : []).filter(w => isObj(w) && typeof w.type === 'string').map((w, j) => {
      let wid = String(w.id || w.type + '-' + j); while (wids.has(wid)) wid += '_'; wids.add(wid);
      return { id: wid, type: w.type, title: typeof w.title === 'string' ? w.title : '', icon: typeof w.icon === 'string' ? w.icon : '', color: typeof w.color === 'string' ? w.color : '',
        x: num(w.x, null), y: num(w.y, null), w: Math.max(1, Math.min(24, num(w.w, 4))), h: w.h == null ? null : Math.max(3, Math.min(400, num(w.h, 20))),
        hidden: !!w.hidden, collapsed: !!w.collapsed, s: isObj(w.s) ? w.s : {} };
    });
    return { id, name: String(d.name || 'Дашборд'), icon: String(d.icon || '✦'), cols: Math.max(4, Math.min(24, num(d.cols, 12))), autoCompact: d.autoCompact !== false, preset: typeof d.preset === 'string' ? d.preset : '', widgets };
  });
  if (!c.dashboards.length) c.dashboards = def.dashboards;
  if (!c.dashboards.find(d => d.id === c.activeDashboard)) c.activeDashboard = c.dashboards[0].id;
  // nav
  const navItems = Array.isArray(c.nav.items) ? c.nav.items.filter(x => isObj(x) && x.id) : [];
  for (const d of DEFAULT_NAV) if (!navItems.find(x => x.id === d.id)) navItems.push(Object.assign({ hidden: false, pinned: false }, d));
  c.nav.items = navItems.map(x => Object.assign({}, x, { label: String(x.label || x.id), icon: String(x.icon || '•'), hidden: !!x.hidden, pinned: !!x.pinned }));
  // galaxy
  if (!isObj(c.galaxy.objects)) c.galaxy.objects = {};
  if (!Array.isArray(c.galaxy.links)) c.galaxy.links = [];
  c.galaxy.links = c.galaxy.links.filter(l => isObj(l) && l.a && l.b);
  if (!isObj(c.galaxy.hidden)) c.galaxy.hidden = { kinds: [], folders: [] };
  if (!Array.isArray(c.galaxy.hidden.kinds)) c.galaxy.hidden.kinds = [];
  if (!Array.isArray(c.galaxy.hidden.folders)) c.galaxy.hidden.folders = [];
  // paths: пустое значение → по умолчанию
  for (const k of Object.keys(DEFAULT_PATHS)) if (typeof c.paths[k] !== 'string' || !c.paths[k].trim()) c.paths[k] = DEFAULT_PATHS[k];
  c.appearance.fontSize = Math.max(11, Math.min(18, num(c.appearance.fontSize, 13)));
  c.appearance.radius = Math.max(0, Math.min(24, num(c.appearance.radius, 14)));
  c.layout.sidebarWidth = Math.max(180, Math.min(360, num(c.layout.sidebarWidth, 236)));
  c.layout.contentWidth = Math.max(900, Math.min(4000, num(c.layout.contentWidth, 1360)));
  c.layout.drawerWidth = Math.max(420, Math.min(1200, num(c.layout.drawerWidth, 760)));
  c.behavior.autosave = Math.max(200, Math.min(10000, num(c.behavior.autosave, 900)));
  if (!isObj(c.pages)) c.pages = {};
  c.version = 3;
  return c;
}

/* ====================================================================== */
const TEMPLATES = {
  'Ежедневная заметка': '---\nспорт: false\nчтение: false\nвода: false\nсон: false\nбез_соцсетей: false\nнастроение:\n---\n# 📅 {{date:dddd, D MMMM}}\n\n## 🎯 3 главные задачи\n- [ ] \n- [ ] \n- [ ] \n\n## 🗓 Расписание на день\n- \n\n## 📝 Заметки дня\n- \n\n## 🌙 Итог дня\n**Что получилось:** \n**Что улучшить завтра:** \n',
  'Проект': '---\nстатус: в работе\nсфера: "[[Работа]]"\nдедлайн:\n---\n## 🎯 Результат\nЧто должно получиться в итоге?\n\n## ✅ Задачи\n- [ ] Первый шаг 📅 {{date}}\n\n## 📝 Заметки\n- \n',
  'Книга': '---\nтип: книга\nавтор:\nстатус: хочу прочитать\nоценка:\nначал:\nзакончил:\nсфера: "[[Учёба и саморазвитие]]"\n---\n## 💡 Главные идеи\n- \n\n## ✍️ Мысли и цитаты\n- \n\n## 🛠 Что применю в жизни\n- \n',
  'Курс': '---\nтип: курс\nавтор:\nстатус: хочу прочитать\nоценка:\nначал:\nзакончил:\nсфера: "[[Учёба и саморазвитие]]"\n---\n## Ссылка / где проходить\n- \n\n## 📝 Конспект\n- \n\n## 🛠 Что применю\n- \n',
  'Заметка': '---\nсфера:\n---\n# {{title}}\n\n',
  'Обзор недели': '---\nтип: обзор\nдата: {{date}}\n---\n# 🔄 Обзор недели — {{date:D MMMM}}\n\n## 1. Разгрузить голову\n- [ ] Разобрать 📥 Входящие до нуля\n- [ ] Выписать всё, что крутится в голове, и разнести по местам\n\n## 2. Посмотреть назад\n- [ ] Пролистать дневник за неделю\n- [ ] Посмотреть привычки за 30 дней в кокпите\n**Что получилось на этой неделе:** \n**Что не получилось и почему:** \n\n## 3. Навести порядок\n- [ ] Просроченные задачи — перенести срок или удалить\n- [ ] Готовые проекты — в архив (🗃 в кокпите)\n- [ ] Пройтись по сферам: какую я забросил?\n\n## 4. Спланировать неделю\n**3 главные цели на неделю:**\n1. \n2. \n3. \n'
};
const SPHERES = [['Здоровье', '💪'], ['Учёба и саморазвитие', '🎓'], ['Работа', '💼'], ['Личное', '👤'], ['Финансы', '💰'], ['Отношения и семья', '❤️'], ['Быт и дом', '🏡']];
const WELCOME = '# 🧠 Как пользоваться Вторым мозгом\n\nВсё в одном приложении — значок 🧠 слева или ⌘P → «Открыть кокпит».\n\n- **⌘K** (или ⌘⇧K в любом месте Obsidian) — Command Center: поиск, переходы, быстрая запись. «завтра», «пт», «05.12» в тексте задачи становятся сроком.\n- **Cockpit** — дашборды из виджетов. «Настроить» — перетаскивание, размеры, добавление и настройка виджетов. Дашбордов может быть сколько угодно.\n- **Галактика** — карта хранилища: планеты — это папки и заметки. Двойной клик — войти внутрь, правая кнопка — меню.\n- **Настройки** — тема, цвета, шрифт, меню, пути к папкам, горячие клавиши.\n\n## Папки\n- **00 Входящие** — всё новое падает сюда, разбирай раз в неделю.\n- **01 Задачи** — отдельные дела.\n- **02 Проекты** — то, что имеет результат и срок.\n- **03 Сферы** — области жизни.\n- **04 Заметки**, **05 Ресурсы** — знания, книги, курсы.\n- **06 Дневник** — заметки дня (создаются сами).\n- **07 Обзоры**, **08 Архив**, **09 Шаблоны**.\n';

const TASK_RE = /^(\s*)[-*+] \[(.)\] (.*)$/;
const DATE_RE = (e) => new RegExp(e + '\\uFE0F?\\s*(\\d{4}-\\d{2}-\\d{2})', 'u');
const META_STRIP = (body) => body.replace(/[📅⏳🛫✅➕❌]️?\s*\d{4}-\d{2}-\d{2}/gu, '').replace(/🔁[^📅⏳🛫✅⏫🔼🔽🔺]*/u, '').replace(/[⏫🔼🔽🔺⏬]/gu, '').replace(/\s+/g, ' ').trim();

/* ---------- распознавание дат в быстрой записи ---------- */
const WDN = { 'пн': 1, 'понедельник': 1, 'вт': 2, 'вторник': 2, 'ср': 3, 'среда': 3, 'среду': 3, 'чт': 4, 'четверг': 4, 'пт': 5, 'пятница': 5, 'пятницу': 5, 'сб': 6, 'суббота': 6, 'субботу': 6, 'вс': 0, 'воскресенье': 0 };
function parseDue(input) {
  let text = ' ' + String(input || '') + ' ', due = null, prio = false;
  const today = moment().startOf('day');
  const take = (re, fn) => { if (due) return; const m = text.match(re); if (!m) return; const d = fn(m); if (d && d.isValid()) { due = d.format('YYYY-MM-DD'); text = text.replace(m[0], ' '); } };
  if (/(^|\s)!!(\s|$)/.test(text)) { prio = true; text = text.replace(/(^|\s)!!(?=\s|$)/, ' '); }
  take(/\s📅\s*(\d{4}-\d{2}-\d{2})(?=\s)/u, m => moment(m[1], 'YYYY-MM-DD'));
  take(/\s(?:на |к )?послезавтра(?=[\s,.!])/i, () => today.clone().add(2, 'day'));
  take(/\s(?:на |к )?завтра(?=[\s,.!])/i, () => today.clone().add(1, 'day'));
  take(/\s(?:на |к )?сегодня(?=[\s,.!])/i, () => today.clone());
  take(/\sчерез (\d{1,3}) (?:день|дня|дней)(?=[\s,.!])/i, m => today.clone().add(+m[1], 'day'));
  take(/\sчерез неделю(?=[\s,.!])/i, () => today.clone().add(7, 'day'));
  take(/\s(\d{4}-\d{2}-\d{2})(?=[\s,.!])/, m => moment(m[1], 'YYYY-MM-DD'));
  take(/\s(?:к |до |на )?(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?=[\s,!])/, m => {
    let y = m[3] ? +m[3] : today.year(); if (y < 100) y += 2000;
    let d = moment({ y, M: +m[2] - 1, d: +m[1] }); if (!m[3] && d.isBefore(today)) d.add(1, 'year'); return d;
  });
  take(/\s(?:в |во |к |до |на )?(пн|вт|ср|чт|пт|сб|вс|понедельник|вторник|среду?|четверг|пятницу?|субботу?|воскресенье)(?=[\s,.!])/i, m => {
    const t = WDN[m[1].toLowerCase()]; if (t === undefined) return null;
    let diff = (t - today.day() + 7) % 7; return today.clone().add(diff, 'day');
  });
  return { text: text.replace(/\s+/g, ' ').trim(), due, prio };
}

/* ---------- календарь: разворачивание повторяющихся событий ---------- */
const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
function tzOffset(ts, tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ts)).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ts;
  } catch (e) { return -new Date(ts).getTimezoneOffset() * 60000; }
}
function wall(dateStr, timeStr, tz) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
  if (!tz || tz === LOCAL_TZ || tz === 'local') return new Date(y, m - 1, d, hh || 0, mm || 0).getTime();
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  return guess - tzOffset(guess - tzOffset(guess, tz), tz);
}
const DOW = { U: 0, M: 1, T: 2, W: 3, R: 4, F: 5, S: 6, SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const ds = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
function occ(ev, day) {
  if (ev.allDay) { const s = wall(day, '00:00'); return { start: s, end: s + 864e5 - 1 }; }
  const s = wall(day, ev.startTime, ev.timezone);
  let e = ev.endTime ? wall(day, ev.endTime, ev.timezone) : s + 36e5;
  if (e <= s) e += 864e5;
  return { start: s, end: e };
}
function parseRRule(str) {
  const line = String(str || '').split(/\r?\n/).map(l => l.replace(/^RRULE:/i, '')).find(l => /FREQ=/i.test(l)) || '';
  const r = {}; line.split(';').forEach(kv => { const [k, v] = kv.split('='); if (k && v) r[k.toUpperCase()] = v; });
  const dt = String(str || '').match(/DTSTART[^:]*:(\d{8})/i);
  if (dt) r.DTSTART = dt[1].slice(0, 4) + '-' + dt[1].slice(4, 6) + '-' + dt[1].slice(6, 8);
  return r;
}
function expandEvent(ev, from, to) {
  const out = [];
  const inRange = (o) => o.end >= from && o.start < to;
  if (ev.type === 'single') {
    if (!ev.date) return out;
    const o = occ(ev, ev.date);
    if (ev.endDate && ev.endDate !== ev.date) { o.end = ev.allDay ? wall(ev.endDate, '00:00') + 864e5 - 1 : wall(ev.endDate, ev.endTime || ev.startTime, ev.timezone); }
    if (inRange(o)) out.push(o);
    return out;
  }
  const skip = new Set((ev.skipDates || []).map(String));
  const fromD = new Date(from); fromD.setHours(0, 0, 0, 0);
  if (ev.type === 'recurring') {
    const days = new Set((ev.daysOfWeek || []).map(x => DOW[x] ?? x));
    for (let d = new Date(fromD); d.getTime() < to; d.setDate(d.getDate() + 1)) {
      const k = ds(d);
      if (ev.startRecur && k < ev.startRecur) continue;
      if (ev.endRecur && k > ev.endRecur) continue;
      if (days.size && !days.has(d.getDay())) continue;
      if (!days.size && ev.dayOfMonth && d.getDate() !== +ev.dayOfMonth) continue;
      if (skip.has(k)) continue;
      const o = occ(ev, k); if (inRange(o)) out.push(o);
    }
    return out;
  }
  if (ev.type === 'rrule') {
    const R = parseRRule(ev.rrule);
    const start = ev.startDate || R.DTSTART; if (!start || !R.FREQ) return out;
    const s0 = new Date(start + 'T00:00:00');
    const interval = +(R.INTERVAL || 1), count = R.COUNT ? +R.COUNT : null;
    const until = R.UNTIL ? R.UNTIL.slice(0, 4) + '-' + R.UNTIL.slice(4, 6) + '-' + R.UNTIL.slice(6, 8) : null;
    const byday = R.BYDAY ? R.BYDAY.split(',').map(x => { const m = x.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/); return m ? { n: m[1] ? +m[1] : null, d: DOW[m[2]] } : null; }).filter(Boolean) : [];
    const bymd = R.BYMONTHDAY ? R.BYMONTHDAY.split(',').map(Number) : [];
    const bymonth = R.BYMONTH ? R.BYMONTH.split(',').map(Number) : [];
    const monday = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; };
    const w0 = monday(s0);
    const nthMatch = (d, b) => { if (b.d !== d.getDay()) return false; if (b.n == null) return true; const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const idx = Math.ceil(d.getDate() / 7); const ridx = -Math.ceil((dim - d.getDate() + 1) / 7); return b.n === idx || b.n === ridx; };
    let n = 0; let guard = 0;
    for (let d = new Date(s0); d.getTime() < to && guard < 20000; d.setDate(d.getDate() + 1), guard++) {
      const k = ds(d);
      if (until && k > until) break;
      let ok = false;
      if (R.FREQ === 'DAILY') ok = Math.round((d - s0) / 864e5) % interval === 0 && (!byday.length || byday.some(b => b.d === d.getDay()));
      else if (R.FREQ === 'WEEKLY') { const wk = Math.round((monday(d) - w0) / (7 * 864e5)); ok = wk % interval === 0 && (byday.length ? byday.some(b => b.d === d.getDay()) : d.getDay() === s0.getDay()); }
      else if (R.FREQ === 'MONTHLY') { const mo = (d.getFullYear() - s0.getFullYear()) * 12 + d.getMonth() - s0.getMonth(); ok = mo % interval === 0 && (bymd.length ? bymd.includes(d.getDate()) : byday.length ? byday.some(b => nthMatch(d, b)) : d.getDate() === s0.getDate()); }
      else if (R.FREQ === 'YEARLY') { const yr = d.getFullYear() - s0.getFullYear(); ok = yr % interval === 0 && (bymonth.length ? bymonth.includes(d.getMonth() + 1) : d.getMonth() === s0.getMonth()) && (bymd.length ? bymd.includes(d.getDate()) : byday.length ? byday.some(b => nthMatch(d, b)) : d.getDate() === s0.getDate()); }
      if (!ok) continue;
      n++;
      if (count && n > count) break;
      if (skip.has(k)) continue;
      if (d.getTime() + 864e5 < from) continue;
      const o = occ(ev, k); if (inRange(o)) out.push(o);
    }
    return out;
  }
  return out;
}

/* ---------- деньги: «— 510 ₽», «150k», «24 $», «1.5кк» ---------- */
const MONEY_RE = /(?:^|[\s—–:-])([+-]?\d[\d\s]*(?:[.,]\d+)?)\s*(кк|к|k|m|млн|тыс)?\s*(₽|руб\.?|р\.|\$|usd|€|eur|₸|₴)?(?=\s|$|[,.;)])/i;
function parseMoney(text) {
  const m = String(text).match(MONEY_RE); if (!m) return null;
  let v = parseFloat(m[1].replace(/\s/g, '').replace(',', '.')); if (!isFinite(v)) return null;
  const mul = (m[2] || '').toLowerCase(); if (mul === 'к' || mul === 'k' || mul === 'тыс') v *= 1e3; else if (mul === 'кк' || mul === 'm' || mul === 'млн') v *= 1e6;
  let cur = (m[3] || '').toLowerCase(); cur = /\$|usd/.test(cur) ? '$' : /€|eur/.test(cur) ? '€' : /₸/.test(cur) ? '₸' : /₴/.test(cur) ? '₴' : '₽';
  return { v, cur };
}

/* ====================================================================== */
/* Вид Obsidian: фрейм с приложением                                       */
/* ====================================================================== */
class AppView extends ItemView {
  constructor(leaf, plugin, kind) { super(leaf); this.plugin = plugin; this.kind = kind; this.ready = false; }
  getViewType() { return this.kind === 'galaxy' ? VIEW : HOME; }
  getDisplayText() { return this.kind === 'galaxy' ? 'Галактика' : 'Второй мозг'; }
  getIcon() { return this.kind === 'galaxy' ? 'orbit' : 'sb-brain'; }
  async onOpen() {
    const el = this.contentEl; el.empty(); el.addClass('sbg-root');
    let html;
    try { html = await this.plugin.loadApp(); }
    catch (e) { console.error(e); el.createEl('div', { text: 'Второй мозг: не удалось загрузить приложение — ' + e.message, cls: 'sbg-error' }); return; }
    const boot = { route: this.kind === 'galaxy' ? { view: 'galaxy' } : (this.plugin.pendingRoute || null), mobile: !!(Platform && Platform.isMobile) };
    this.plugin.pendingRoute = null;
    this.frame = el.createEl('iframe', { cls: 'sbg-frame' });
    this.frame.setAttribute('srcdoc', html.replace('<script id="boot">', '<script id="boot">window.SB_BOOT=' + JSON.stringify(boot) + ';'));
    this.onMsg = (e) => {
      if (!this.frame || e.source !== this.frame.contentWindow) return;
      this.handle(e.data || {}).catch(err => { console.error(err); new Notice('Второй мозг: ' + err.message); this.reply({ type: 'sb-toast', text: 'Ошибка: ' + err.message }); });
    };
    window.addEventListener('message', this.onMsg);
  }
  async onClose() { window.removeEventListener('message', this.onMsg); this.frame = null; }
  reply(msg) { if (this.frame && this.frame.contentWindow) this.frame.contentWindow.postMessage(msg, '*'); }
  toast(text) { this.reply({ type: 'sb-toast', text }); }
  route(route) { this.reply({ type: 'sb-route', route }); }
  async push() {
    if (!this.ready || !this.frame) return;
    try { this.reply({ type: 'sb-state', state: await this.plugin.collectState() }); }
    catch (e) { console.error(e); this.toast('Не удалось собрать данные: ' + e.message); }
  }
  async handle(m) {
    const P = this.plugin, app = this.app;
    switch (m.type) {
      case 'ready': this.ready = true; return this.push();
      case 'cfg': return P.saveConfig(m.config, m.refresh);
      case 'resetConfig': P.data.config = validateConfig(m.section ? Object.assign({}, P.cfg, { [m.section]: DEFAULT_CONFIG()[m.section] }) : DEFAULT_CONFIG()); await P.persist(); return P.pushAll();
      case 'importConfig': { let c; try { c = JSON.parse(m.json); } catch (e) { return this.toast('Это не JSON'); } P.data.config = validateConfig(c.config || c); await P.persist(); this.toast('Настройки импортированы'); return P.pushAll(); }
      case 'palette': return P.openCommandCenter(m.text || '');
      case 'open': case 'openNative': return P.openPath(m.path);
      case 'setup': await P.setupVault(); new Notice('Второй мозг готов 🧠'); return P.pushAll();
      case 'daily': { const f = await P.ensureDaily(); if (P.cfg.behavior.noteOpen === 'tab') return app.workspace.getLeaf('tab').openFile(f); return this.reply({ type: 'sb-goto', arg: f.path }); }
      case 'getNote': return this.reply({ type: 'sb-note', note: await P.noteData(m.path, this) });
      case 'saveNote': { const f = P.file(m.path); if (f) await app.vault.modify(f, m.raw); return this.reply({ type: 'sb-note', note: await P.noteData(m.path, this), saved: true }); }
      case 'createNote': { const p = await P.createNote(m.folder, m.title, m.body, m.fm); if (m.silent) return; return this.reply({ type: 'sb-goto', arg: p, edit: m.edit !== false }); }
      case 'moveNote': await P.moveNote(m.path, m.folder); return this.toast(m.msg || 'Перемещено');
      case 'setFm': { const f = P.file(m.path); const set = m.set || { [m.key]: m.value }; if (f) await app.fileManager.processFrontMatter(f, fm => { for (const k in set) { if (set[k] === null || set[k] === '') delete fm[k]; else fm[k] = set[k]; } }); return; }
      case 'weekly': return P.weeklyReview(true);
      case 'engIcs': return P.englishIcs(true);
      case 'addTaskTo': return P.addTaskTo(m.path, m.text, m.due, m.parse);
      case 'toggleLine': { const f = P.file(m.path); if (!f) return; const L = (await app.vault.read(f)).split('\n'); if (L[m.line] !== undefined) await P.toggleTask(m.path, m.line, L[m.line]); return this.reply({ type: 'sb-note', note: await P.noteData(m.path, this) }); }
      case 'openLink': { const href = String(m.href).split('#')[0]; const dest = app.metadataCache.getFirstLinkpathDest(href, m.from || ''); if (dest) return this.reply({ type: 'sb-goto', arg: dest.path }); const p = await P.createNote(P.p(P.cfg.paths.inbox), href, ''); return this.reply({ type: 'sb-goto', arg: p, edit: true }); }
      case 'openUrl': window.open(m.href); return;
      case 'calRange': return this.reply({ type: 'sb-cal', key: m.key, events: P.calEvents(m.from, m.to) });
      case 'search': return this.reply({ type: 'sb-search', q: m.q, results: await P.search(m.q) });
      case 'render': return this.reply({ type: 'sb-render', key: m.key, html: await P.renderMd(m.md || '', m.path || '', this) });
      case 'appMode': P.data.appMode = m.value === undefined ? !P.data.appMode : !!m.value; await P.persist(); P.applyAppMode(); return P.pushAll();
      case 'renameNote': { const f = P.file(m.path); if (!f || !m.title) return; const np = normalizePath((f.parent && f.parent.path !== '/' ? f.parent.path + '/' : '') + P.safeName(m.title) + '.md'); if (np !== f.path && !app.vault.getAbstractFileByPath(np)) { await app.fileManager.renameFile(f, np); return this.reply({ type: 'sb-goto', arg: np, quiet: true }); } return this.toast('Такое имя уже занято'); }
      case 'renameFolder': return P.renameFolder(m.path, m.name).then(ok => this.toast(ok ? 'Папка переименована' : 'Не получилось переименовать'));
      case 'createFolder': { const path = await P.createFolder(m.parent, m.name); this.toast(path ? 'Папка создана' : 'Не получилось создать папку'); return this.reply({ type: 'sb-created', key: m.key, path }); }
      case 'trashNote': case 'trash': { const f = P.file(m.path); if (f) await app.vault.trash(f, true); return; }
      case 'toggle': return P.toggleTask(m.path, m.line, m.raw);
      case 'habit': return P.setHabit(m.key, m.date);
      case 'mood': return P.setMood(m.value);
      case 'status': case 'bookStatus': return P.setStatus(m.path, m.status);
      case 'capture': return P.capture(m.text, m.kind);
      case 'addTask': return P.addTask(m.text, m.due, m.parse, m.file);
      case 'addTop': return P.addTop(m.text);
      case 'focusLog': return P.focusLog(m);
      case 'newProject': return P.newProject(m.name, m.open !== false);
      case 'editTask': return P.editTask(m);
      case 'deleteTask': return P.deleteTask(m.path, m.line, m.raw);
      case 'inboxToTask': return P.inboxToTask(m.path);
      case 'inboxToProject': return P.inboxToProject(m.path);
      case 'addHabit': return P.addHabit(m.label);
      case 'removeHabit': return P.removeHabit(m.key);
      case 'archiveProject': return P.archive(m.path);
      case 'addBook': return P.addBook(m.title, m.kind);
      case 'addSphere': return P.addSphere(m.name);
      case 'addGoal': return P.addGoal(m.path, m.text);
      case 'appendLine': return P.appendLine(m.path, m.line, m.heading);
      case 'createTrade': { const p = await P.createTrade(m.folder, m.fields); this.toast(p ? 'Сделка записана 📈' : 'Не получилось'); return; }
      case 'calConnect': await P.calConnect(); return P.pushAll();
      case 'calCreate': { const ok = await P.calCreate(m); this.toast(ok ? 'Событие создано ✓' : 'Не получилось создать событие'); setTimeout(() => P.pushAll(), 1500); return; }
      case 'calRefresh': await P.calRefresh(); setTimeout(() => P.pushAll(), 2500); return;
      case 'calFull': { const api = P.calApi(); if (api) return api.openCalendar(); return; }
      case 'obsidianHotkeys': try { app.setting.open(); app.setting.openTabById('hotkeys'); const t = app.setting.activeTab; if (t && t.searchComponent) { t.searchComponent.setValue('Второй мозг'); t.updateHotkeyVisibility && t.updateHotkeyVisibility(); } } catch (e) { new Notice('Откройте Настройки → Горячие клавиши'); } return;
      case 'refresh': return this.push();
      case 'saveIcs': { const path = normalizePath(P.p(P.cfg.paths.resources) + '/Подписки — напоминания.ics'); const f = P.file(path); if (f) await app.vault.modify(f, m.text); else await app.vault.create(path, m.text);
        try { app.openWithDefaultApp(path); } catch (e) { try { app.showInFolder(path); } catch (e2) { } } return this.toast('Открываю Календарь — подтверди добавление'); }
      case 'bgList': { const ex = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'], dir = P.bgFolder(); await P.ensureFolder(dir);
        const all = app.vault.getFiles().filter(f => ex.includes(f.extension.toLowerCase()) && !f.path.startsWith(app.vault.configDir + '/'));
        const files = all.sort((a, b) => (b.path.startsWith(dir + '/') - a.path.startsWith(dir + '/')) || b.stat.mtime - a.stat.mtime).slice(0, 120).map(f => ({ p: f.path, n: f.basename, u: app.vault.getResourcePath(f), mine: f.path.startsWith(dir + '/') }));
        return this.reply({ type: 'sb-bglist', files, folder: dir }); }
      case 'bgUrl': { const f = P.file(m.path); return this.reply({ type: 'sb-bg', path: m.path, url: f ? app.vault.getResourcePath(f) : '' }); }
      case 'bgData': { const f = P.file(m.path); if (!f) return; const buf = new Uint8Array(await app.vault.readBinary(f)); let bin = ''; for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
        const ext = f.extension.toLowerCase(), mime = ext === 'jpg' ? 'image/jpeg' : 'image/' + ext; return this.reply({ type: 'sb-bg', path: m.path, url: 'data:' + mime + ';base64,' + btoa(bin), data: true }); }
      case 'bgSave': { const dir = P.bgFolder(); await P.ensureFolder(dir); const mm = String(m.name || 'фон.png').match(/^(.*?)(\.[a-z0-9]+)?$/i); const ext = (mm[2] || '.png').toLowerCase();
        let path = normalizePath(dir + '/' + P.safeName(mm[1] || 'фон') + ext), k = 2; while (app.vault.getAbstractFileByPath(path)) path = normalizePath(dir + '/' + P.safeName(mm[1] || 'фон') + ' ' + (k++) + ext);
        const b = atob(String(m.data).split(',')[1] || ''), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        await app.vault.createBinary(path, u.buffer); return this.reply({ type: 'sb-bgsaved', path }); }
      case 'bgFolder': { const dir = P.bgFolder(); await P.ensureFolder(dir); try { app.showInFolder(dir); } catch (e) { new Notice('Папка с фонами: ' + dir); } return; }
      default: console.warn('Второй мозг: неизвестное сообщение', m.type);
    }
  }
}

/* ====================================================================== */
/* Command Center — нативное окно, работает из любого места Obsidian       */
/* ====================================================================== */
class CommandCenter extends Modal {
  constructor(plugin, initial) { super(plugin.app); this.plugin = plugin; this.initial = initial || ''; this.sel = 0; this.items = []; }
  onOpen() {
    const { contentEl, modalEl } = this;
    modalEl.addClass('sbcc');
    const head = contentEl.createDiv('sbcc-head');
    head.createSpan({ cls: 'sbcc-logo', text: '🧠' });
    this.input = head.createEl('input', { type: 'text', cls: 'sbcc-input', attr: { placeholder: 'Найти или записать… «+» задача, «!» во входящие, «>» команды', spellcheck: 'false' } });
    this.input.value = this.initial;
    this.list = contentEl.createDiv('sbcc-list');
    const foot = contentEl.createDiv('sbcc-foot');
    foot.setText('↑↓ выбрать · Enter — выполнить · ⇧Enter — во входящие · ⌘Enter — задача · Esc — закрыть');
    this.input.addEventListener('input', () => { this.sel = 0; this.update(); });
    this.input.addEventListener('keydown', (e) => this.key(e));
    this.update();
    setTimeout(() => this.input.focus(), 10);
  }
  key(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); this.sel = Math.min(this.items.length - 1, this.sel + 1); this.paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.sel = Math.max(0, this.sel - 1); this.paint(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const t = this.input.value.trim();
      if (e.shiftKey && t) return this.run({ act: () => this.plugin.capture(t), msg: 'Во входящих 📥' });
      if ((e.metaKey || e.ctrlKey) && t) return this.run({ act: () => this.plugin.addTask(t, null, true), msg: 'Задача добавлена ✓' });
      const it = this.items[this.sel]; if (it) this.run(it);
    }
  }
  async run(it) {
    this.close();
    try { await it.act(); if (it.msg) new Notice(it.msg); } catch (err) { console.error(err); new Notice('Ошибка: ' + err.message); }
  }
  update() {
    const P = this.plugin, raw = this.input.value, q = raw.trim(), ql = q.toLowerCase();
    const items = [];
    const cap = q.replace(/^[+!>]\s*/, '');
    const parsed = cap ? parseDue(cap) : null;
    const dueTxt = parsed && parsed.due ? '📅 ' + moment(parsed.due).format('D MMM, dd') : '';
    const create = [];
    if (cap) {
      create.push({ icon: '✅', label: 'Задача: ' + (P.cfg.behavior.parseDates ? parsed.text : cap), hint: dueTxt || 'в «' + P.cfg.paths.tasksFile.split('/').pop().replace(/\.md$/, '') + '»', act: () => P.addTask(cap, null, true), msg: 'Задача добавлена ✓', k: 'task' });
      create.push({ icon: '📥', label: 'Во входящие: ' + cap, hint: 'разобрать потом', act: () => P.capture(cap), msg: 'Во входящих 📥', k: 'inbox' });
      create.push({ icon: '💡', label: 'Идея: ' + cap, hint: 'во входящие с пометкой «идея»', act: () => P.capture(cap, 'идея'), msg: 'Идея записана 💡', k: 'idea' });
      create.push({ icon: '📝', label: 'Новая заметка «' + cap + '»', hint: P.cfg.behavior.newNoteFolder || P.cfg.paths.notes, act: async () => { const p = await P.createNote(null, cap, null); P.openNote(p, true); }, k: 'note' });
      create.push({ icon: '🚀', label: 'Новый проект «' + cap + '»', hint: P.cfg.paths.projects, act: () => P.newProject(cap, true), msg: 'Проект создан 🚀', k: 'project' });
    }
    // разделы приложения и команды
    const nav = P.cfg.nav.items.filter(x => !x.hidden).map(x => ({ icon: x.icon, label: x.label, hint: 'раздел', act: () => P.openNavItem(x), score: 0, k: 'nav' }));
    const cmds = [
      { icon: '⚙️', label: 'Настройки «Второго мозга»', hint: 'раздел', act: () => P.openApp({ view: 'settings' }) },
      { icon: '🗓', label: 'Открыть заметку дня', hint: 'команда', act: async () => { const f = await P.ensureDaily(); P.openNote(f.path); } },
      { icon: '⛶', label: 'Режим приложения: спрятать панели Obsidian', hint: 'команда', act: async () => { P.data.appMode = !P.data.appMode; await P.persist(); P.applyAppMode(); P.pushAll(); } },
      ...P.cfg.dashboards.map(d => ({ icon: d.icon, label: 'Дашборд: ' + d.name, hint: 'Cockpit', act: () => P.openApp({ view: 'dashboard', id: d.id }) }))
    ];
    const results = [];
    const score = (title, extra) => { const t = title.toLowerCase(); if (!ql) return 0; if (t === ql) return 100; if (t.startsWith(ql)) return 80; if (t.includes(ql)) return 60; if (extra && extra.toLowerCase().includes(ql)) return 20; let i = 0; for (const ch of t) { if (ch === ql[i]) i++; if (i === ql.length) return 10; } return -1; };
    if (q.startsWith('>')) {
      const qq = cap.toLowerCase();
      [...nav, ...cmds].forEach(x => { if (!qq || x.label.toLowerCase().includes(qq)) results.push(x); });
      this.items = results.slice(0, 40); return this.paint();
    }
    if (q.startsWith('+') || q.startsWith('!')) { this.items = q.startsWith('+') ? create : [create[1], create[2], create[0]]; return this.paint(); }
    if (ql) {
      [...nav, ...cmds].forEach(x => { const s = score(x.label); if (s >= 10) results.push(Object.assign({}, x, { score: s + 5 })); });
      const R = P.root(), proj = P.p(P.cfg.paths.projects) + '/';
      for (const f of this.app.vault.getMarkdownFiles()) {
        if (!f.path.startsWith(R)) continue;
        const s = score(f.basename, f.path); if (s < 10) continue;
        const isP = f.path.startsWith(proj);
        results.push({ icon: isP ? '🚀' : '📄', label: f.basename, hint: (f.parent && f.parent.path !== '/' ? f.parent.path : 'корень'), score: s + (isP ? 3 : 0), act: () => P.openNote(f.path) });
      }
      for (const t of (P.lastHome && P.lastHome.tasks) || []) {
        if (t.done) continue;
        const s = score(t.text); if (s < 60) continue;
        results.push({ icon: '☐', label: t.text, hint: 'задача · ' + t.file + (t.due ? ' · ' + t.due : ''), score: s - 15, act: () => P.openNote(t.path) });
      }
      results.sort((a, b) => b.score - a.score);
    }
    let out;
    if (!ql) {
      const recent = this.app.vault.getMarkdownFiles().filter(f => f.path.startsWith(P.root()) && !f.path.includes(P.cfg.paths.templates + '/')).sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, 7)
        .map(f => ({ icon: '🕘', label: f.basename, hint: 'недавнее', act: () => P.openNote(f.path) }));
      out = [{ head: 'Разделы' }, ...nav.slice(0, 10), { head: 'Недавнее' }, ...recent];
    } else {
      const top = results.slice(0, 30);
      const strong = top.length && top[0].score >= 80;
      const def = P.cfg.behavior.captureEnter === 'inbox' ? [create[1], create[0], create[2], create[3], create[4]] : create;
      out = strong ? [{ head: 'Найдено' }, ...top, { head: 'Создать' }, ...def] : [{ head: 'Создать' }, ...def, ...(top.length ? [{ head: 'Найдено' }, ...top] : [])];
    }
    this.items = out.filter(x => x && !x.head);
    this.view = out.filter(Boolean);
    this.paint();
  }
  paint() {
    const L = this.list; L.empty();
    const view = this.view && this.view.filter(x => x.head || this.items.includes(x)).length ? this.view : this.items;
    let idx = -1;
    for (const it of view) {
      if (it.head) { L.createDiv({ cls: 'sbcc-h', text: it.head }); continue; }
      idx = this.items.indexOf(it); const i = idx;
      const row = L.createDiv({ cls: 'sbcc-it' + (i === this.sel ? ' on' : '') });
      row.createSpan({ cls: 'sbcc-ic', text: it.icon || '•' });
      row.createSpan({ cls: 'sbcc-l', text: it.label });
      if (it.hint) row.createSpan({ cls: 'sbcc-hint', text: it.hint });
      row.addEventListener('mouseenter', () => { this.sel = i; L.querySelectorAll('.sbcc-it').forEach(r => r.removeClass('on')); row.addClass('on'); });
      row.addEventListener('click', () => this.run(it));
      if (i === this.sel) setTimeout(() => row.scrollIntoView({ block: 'nearest' }), 0);
    }
    if (!this.items.length) L.createDiv({ cls: 'sbcc-empty', text: 'Начните печатать — найду заметку, задачу или раздел, а Enter сохранит мысль.' });
    this.view = null;
  }
  onClose() { this.contentEl.empty(); }
}

/* ====================================================================== */
/* Плагин                                                                 */
/* ====================================================================== */
module.exports = class SecondBrain extends Plugin {
  async onload() {
    this.html = null; this._pv = new Map(); this._render = new Map();
    const raw = (await this.loadData()) || {};
    this.data = Object.assign({ layout: null, habitMeta: {}, fcToken: null }, raw);
    if (!this.data.config) {
      // первая загрузка v3: резервная копия старых настроек и миграция раскладки
      try { const bp = this.manifest.dir + '/data.v2-backup.json'; if (!(await this.app.vault.adapter.exists(bp))) await this.app.vault.adapter.write(bp, JSON.stringify(raw, null, 2)); } catch (e) { console.error(e); }
      const cfg = DEFAULT_CONFIG();
      const legacy = migrateLegacyLayout(this.data.layout);
      if (legacy.length) cfg.dashboards[0] = { id: 'main', name: 'Главный', icon: '🧠', cols: 12, autoCompact: true, preset: 'daily', widgets: [W('capture', 0, 0, 12, 7)].concat(legacy.map(w => Object.assign(w, { y: w.y == null ? null : w.y + 7 }))) };
      this.data.config = cfg;
    }
    this.data.config = validateConfig(this.data.config);
    await this.persist();

    this.registerView(HOME, (leaf) => new AppView(leaf, this, 'home'));
    this.registerView(VIEW, (leaf) => new AppView(leaf, this, 'galaxy'));
    addIcon('sb-brain', '<g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M47 14c-9-6-22-3-26 7-9 1-14 10-11 18-6 5-6 15 0 20-3 9 3 18 12 19 4 9 15 12 25 7"/><path d="M53 14c9-6 22-3 26 7 9 1 14 10 11 18 6 5 6 15 0 20 3 9-3 18-12 19-4 9-15 12-25 7"/><path d="M50 12v20M50 68v20" stroke-dasharray="2 8"/><circle cx="50" cy="50" r="11"/><path d="M22 50h17M61 50h17" stroke-width="4"/></g>');
    this.addRibbonIcon('sb-brain', 'Второй мозг', () => this.openApp({ view: 'dashboard' }));
    this.addRibbonIcon('orbit', 'Галактика', () => this.openApp({ view: 'galaxy' }));
    this.addCommand({ id: 'open-home', name: 'Открыть кокпит', callback: () => this.openApp({ view: 'dashboard' }) });
    this.addCommand({ id: 'open', name: 'Открыть галактику', callback: () => this.openApp({ view: 'galaxy' }) });
    this.addCommand({ id: 'command-center', name: 'Command Center — поиск и быстрая запись', hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'k' }], callback: () => this.openCommandCenter('') });
    this.addCommand({ id: 'quick-capture', name: 'Быстрая запись во входящие', callback: () => this.openCommandCenter('! ') });
    this.addCommand({ id: 'quick-task', name: 'Быстрая задача', callback: () => this.openCommandCenter('+ ') });
    this.addCommand({ id: 'open-inbox', name: 'Открыть входящие', callback: () => this.openApp({ view: 'inbox' }) });
    this.addCommand({ id: 'open-settings', name: 'Настройки приложения', callback: () => this.openApp({ view: 'settings' }) });
    this.addCommand({ id: 'weekly-review', name: 'Обзор недели — создать / открыть', callback: () => this.weeklyReview(true) });
    this.addCommand({ id: 'setup', name: 'Создать структуру папок и шаблонов', callback: async () => { await this.setupVault(); new Notice('Структура «Второго мозга» на месте'); } });

    if (Platform && Platform.isMobile) {
      const navSync = () => { const l = this.app.workspace.activeLeaf; const on = !!(l && l.view && [HOME, VIEW].includes(l.view.getViewType())); document.body.classList.toggle('sb-active', on); this.views().forEach(v => { try { v.reply({ type: 'sb-nonav', on }); } catch (e) {} }); };
      this.registerEvent(this.app.workspace.on('active-leaf-change', navSync));
      this.app.workspace.onLayoutReady(() => setTimeout(navSync, 1500));
      this.register(() => document.body.classList.remove('sb-active'));
    }
    const refresh = debounce(() => this.pushAll(), 700, true);
    this.registerEvent(this.app.metadataCache.on('changed', refresh));
    this.registerEvent(this.app.metadataCache.on('resolved', refresh));
    this.registerEvent(this.app.vault.on('delete', refresh));
    this.registerEvent(this.app.vault.on('rename', refresh));
    this.registerEvent(this.app.vault.on('create', refresh));
    this.registerInterval(window.setInterval(() => { if (this.data.fcToken) this.pushAll(); }, 90 * 1000));
    this.app.workspace.onLayoutReady(async () => {
      if (this.cfg.behavior.openOnStartup && !this.app.workspace.getLeavesOfType(HOME).length && !this.app.workspace.getLeavesOfType(VIEW).length) this.openApp(null);
      if (this.data.appMode) this.applyAppMode();
      window.setTimeout(async () => {
        try { if (!this.data.weeklyFrom) { this.data.weeklyFrom = moment().startOf('isoWeek').format('YYYY-MM-DD'); await this.persist(); } await this.weeklyReview(false); } catch (e) { console.error(e); }
      }, 8000);
      this.registerInterval(window.setInterval(() => { this.weeklyReview(false).catch(() => {}); }, 3 * 3600 * 1000));
      [4000, 12000, 30000, 60000].forEach((ms, i) => window.setTimeout(() => { if (i === 0) this.calRefresh(); this.pushAll(); }, ms));
    });
  }
  get cfg() { return this.data.config; }
  async persist() { await this.saveData(this.data); }
  async saveConfig(c, refresh) {
    const before = JSON.stringify(this.cfg.paths);
    this.data.config = validateConfig(c);
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => this.persist().catch(console.error), 300);
    if (refresh || JSON.stringify(this.cfg.paths) !== before) this.pushAll();
  }
  views() { return [HOME, VIEW].flatMap(t => this.app.workspace.getLeavesOfType(t)).map(l => l.view).filter(v => v instanceof AppView); }
  pushAll() { this.views().forEach(v => v.push()); }

  /* ---------- загрузка приложения: index.html + модули ---------- */
  async loadApp() { return APP_HTML; }
  async openApp(route) {
    const ws = this.app.workspace;
    const ex = ws.getLeavesOfType(HOME)[0] || ws.getLeavesOfType(VIEW)[0];
    if (ex) { ws.revealLeaf(ex); ws.setActiveLeaf(ex, { focus: true }); if (route && ex.view.route) ex.view.route(route); return ex.view; }
    this.pendingRoute = route;
    const leaf = ws.getLeaf('tab');
    await leaf.setViewState({ type: HOME, active: true });
    ws.revealLeaf(leaf);
    return leaf.view;
  }
  openNavItem(x) {
    if (x.type === 'url') return window.open(x.target);
    if (x.type === 'action' && x.action === 'daily') return this.ensureDaily().then(f => this.openNote(f.path));
    if (x.type === 'note') return this.openApp({ view: 'page', id: x.id });
    return this.openApp({ view: x.view || x.type, id: x.id });
  }
  async openNote(path, edit) {
    const f = this.file(path); if (!f) return;
    const v = this.views()[0];
    if (this.cfg.behavior.noteOpen === 'drawer') {
      const view = v || await this.openApp(null);
      const ws = this.app.workspace; const leaf = ws.getLeavesOfType(HOME)[0] || ws.getLeavesOfType(VIEW)[0]; if (leaf) ws.revealLeaf(leaf);
      const send = () => view.reply({ type: 'sb-goto', arg: path, edit: !!edit });
      if (view.ready) send(); else setTimeout(send, 900);
      return;
    }
    return this.app.workspace.getLeaf('tab').openFile(f);
  }
  openPath(path) {
    const f = this.app.vault.getAbstractFileByPath(path);
    if (f instanceof TFile) return this.app.workspace.getLeaf('tab').openFile(f);
  }
  openCommandCenter(text) { new CommandCenter(this, text).open(); }

  /* ---------- структура хранилища ---------- */
  root() {
    const name = (this.cfg.paths.projects || '02 Проекты').split('/').pop();
    const all = this.app.vault.getAllLoadedFiles();
    const proj = all.find(f => f instanceof TFolder && f.name === name) || all.find(f => f instanceof TFolder && /^0?2 Проекты$/.test(f.name));
    if (proj) { const rel = this.cfg.paths.projects.split('/').length; let base = proj; for (let i = 0; i < rel; i++) base = base.parent; if (base && base.path !== '/') return base.path + '/'; }
    return '';
  }
  p(rel) { return normalizePath(this.root() + rel); }
  file(path) { const f = this.app.vault.getAbstractFileByPath(path); return f instanceof TFile ? f : null; }
  async ensureFolder(path) {
    path = normalizePath(path);
    if (this.app.vault.getAbstractFileByPath(path)) return;
    const parts = path.split('/'); let cur = '';
    for (const part of parts) { cur = cur ? cur + '/' + part : part; if (!this.app.vault.getAbstractFileByPath(cur)) { try { await this.app.vault.createFolder(cur); } catch (e) {} } }
  }
  dailyPath(d) { return this.p(this.cfg.paths.daily + '/' + (d || moment()).format('YYYY-MM-DD') + '.md'); }
  templatePath(name) { return this.p(this.cfg.paths.templates + '/' + (name || 'Ежедневная заметка') + '.md'); }
  fillTpl(s, title, at) { const now = at || moment(); return s.replace(/\{\{date(?::([^}]+))?\}\}/g, (_, fmt) => now.format(fmt || 'YYYY-MM-DD')).replace(/\{\{time(?::([^}]+))?\}\}/g, (_, fmt) => now.format(fmt || 'HH:mm')).replace(/\{\{title\}\}/g, title == null ? now.format('YYYY-MM-DD') : title); }

  async focusLog(m) {
    const f = await this.ensureDaily(); const line = '- ' + m.at + ' · ' + m.min + ' мин' + (m.task ? ' — ' + m.task : '');
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n'), h = L.findIndex(l => /^##\s*🎯\s*Фокус/.test(l));
      if (h < 0) return data.replace(/\s*$/, '\n') + '\n## 🎯 Фокус\n' + line + '\n';
      let i = h + 1; while (i < L.length && !/^#{1,6}\s/.test(L[i])) i++;
      let j = i - 1; while (j > h && !L[j].trim()) j--; L.splice(j + 1, 0, line); return L.join('\n');
    });
    new Notice('🎯 Фокус ' + m.min + ' мин записан в заметку дня');
  }
  async ensureDaily(date) {
    const d = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? moment(date, 'YYYY-MM-DD') : moment();
    const path = this.dailyPath(d);
    const f = this.file(path); if (f) return f;
    await this.ensureFolder(this.p(this.cfg.paths.daily));
    const t = this.file(this.templatePath());
    return this.app.vault.create(path, this.fillTpl(t ? await this.app.vault.read(t) : '', d.format('YYYY-MM-DD'), d));
  }

  /* ====================================================================== */
  /* Сбор данных для приложения                                             */
  /* ====================================================================== */
  async collectState() {
    const home = await this.collectHome();
    this.lastHome = home;
    return { home, index: this.buildIndex(), extras: await this.collectExtras(home), config: this.cfg, defaults: DEFAULT_CONFIG(), presets: Object.fromEntries(Object.entries(PRESETS).map(([k, v]) => [k, { name: v.name, icon: v.icon, widgets: v.widgets() }])),
      meta: { vault: this.app.vault.getName(), version: VERSION, appMode: !!this.data.appMode, root: this.root(), mobile: !!(Platform && Platform.isMobile), fullCalendar: !!this.fc() } };
  }
  pathsFull() { const o = {}; for (const [k, v] of Object.entries(this.cfg.paths)) o[k] = this.p(v); return o; }
  async collectHome() {
    const R = this.root(), PF = this.pathsFull();
    const mc = this.app.metadataCache;
    const today = moment().format('YYYY-MM-DD');
    const files = this.app.vault.getMarkdownFiles().filter(f => f.path.startsWith(R));
    const skip = (p) => p.startsWith(PF.templates + '/') || p.startsWith(PF.archive + '/');
    const daily = PF.daily + '/', projDir = PF.projects + '/';
    const tasks = [], doneDays = {};
    const weekAgo = moment().subtract(30, 'days').format('YYYY-MM-DD');
    for (const f of files) {
      if (skip(f.path)) continue;
      const cache = mc.getFileCache(f);
      if (!cache || !cache.listItems || !cache.listItems.some(li => li.task !== undefined)) continue;
      const lines = (await this.app.vault.cachedRead(f)).split('\n');
      const isDaily = f.path.startsWith(daily);
      lines.forEach((l, i) => {
        const m = l.match(TASK_RE); if (!m) return;
        const body = m[3];
        const done = m[2] !== ' ';
        const due = (body.match(DATE_RE('📅')) || [])[1] || (body.match(DATE_RE('⏳')) || [])[1] || null;
        const doneDate = (body.match(DATE_RE('✅')) || [])[1] || null;
        if (done && doneDate && doneDate >= weekAgo) doneDays[doneDate] = (doneDays[doneDate] || 0) + 1;
        if (done && doneDate !== today) return;
        const text = META_STRIP(body);
        if (!text) return;
        tasks.push({ path: f.path, line: i, raw: l, text, done, due, prio: /[⏫🔺]/u.test(body), recur: /🔁/u.test(body),
          file: f.basename, daily: isDaily, dailyDate: isDaily ? f.basename : null, project: f.path.startsWith(projDir) });
      });
    }
    // привычки
    const tpl = this.file(this.templatePath());
    const tfm = (tpl && mc.getFileCache(tpl) && mc.getFileCache(tpl).frontmatter) || {};
    const keys = Object.keys(tfm).filter(k => typeof tfm[k] === 'boolean');
    const hasMood = 'настроение' in tfm;
    const hist = [];
    for (let i = 90; i >= 0; i--) {
      const d = moment().subtract(i, 'days');
      const f = this.file(this.dailyPath(d));
      const fm = (f && mc.getFileCache(f) && mc.getFileCache(f).frontmatter) || {};
      const vals = {}; keys.forEach(k => vals[k] = fm[k] === true);
      hist.push({ date: d.format('YYYY-MM-DD'), exists: !!f, vals, mood: fm['настроение'] });
    }
    const todayH = hist[hist.length - 1];
    const streak = {};
    keys.forEach(k => { let s = 0; for (let i = hist.length - 1; i >= 0; i--) { if (hist[i].vals[k]) s++; else if (i === hist.length - 1) continue; else break; } streak[k] = s; });
    // проекты
    const link = (v) => (Array.isArray(v) ? v[0] : v || '').toString().replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
    const projects = files.filter(f => f.path.startsWith(projDir)).map(f => {
      const fm = (mc.getFileCache(f) || {}).frontmatter || {};
      const t = ((mc.getFileCache(f) || {}).listItems || []).filter(li => li.task !== undefined);
      return { path: f.path, name: f.basename, status: (fm['статус'] || '').toString(), sphere: link(fm['сфера']), deadline: fm['дедлайн'] ? String(fm['дедлайн']) : '',
        open: t.filter(li => li.task === ' ').length, done: t.filter(li => li.task !== ' ').length, icon: fm['иконка'] ? String(fm['иконка']) : '' };
    });
    const resolved = mc.resolvedLinks || {};
    const spheres = files.filter(f => f.path.startsWith(PF.spheres + '/')).map(f => {
      let links = 0; for (const src in resolved) if (resolved[src][f.path]) links++;
      return { path: f.path, name: f.basename, projects: projects.filter(p => p.sphere === f.basename).length, links };
    });
    const books = files.filter(f => f.path.startsWith(PF.resources + '/')).map(f => {
      const fm = (mc.getFileCache(f) || {}).frontmatter || {};
      if (!/книга|курс/.test(fm['тип'] || '')) return null;
      return { path: f.path, title: f.basename, status: (fm['статус'] || '').toString(), kind: fm['тип'], author: fm['автор'] ? String(fm['автор']) : '', rating: fm['оценка'] || null };
    }).filter(Boolean);
    const when = (t) => { const m = moment(t); return m.isSame(moment(), 'day') ? m.format('HH:mm') : m.isSame(moment().subtract(1, 'day'), 'day') ? 'вчера' : m.format('D MMM'); };
    const inbox = files.filter(f => f.path.startsWith(PF.inbox + '/')).sort((a, b) => b.stat.ctime - a.stat.ctime).map(f => {
      const fm = (mc.getFileCache(f) || {}).frontmatter || {};
      return { path: f.path, title: f.basename, when: when(f.stat.ctime), kind: fm['тип'] ? String(fm['тип']) : '' };
    });
    const recent = files.filter(f => !skip(f.path)).sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, 30).map(f => ({ path: f.path, title: f.basename, when: when(f.stat.mtime), mtime: f.stat.mtime, folder: f.parent ? f.parent.path : '' }));
    return {
      today, week7: moment().add(7, 'days').format('YYYY-MM-DD'),
      tasks, doneDays, projects, spheres, books, inbox, recent, dailyExists: !!todayH.exists,
      habits: { keys, hasMood, hist, today: todayH.vals, mood: todayH.mood, streak, meta: this.data.habitMeta || {} },
      root: R, paths: PF, cal: this.calCollect(), goals: this.collectGoals(files),
      setup: !!this.app.vault.getAbstractFileByPath(PF.projects)
    };
  }
  /* лёгкий индекс для галактики, поиска и списков: без полного текста */
  buildIndex() {
    const R = this.root(), mc = this.app.metadataCache, resolved = mc.resolvedLinks || {};
    const PF = this.pathsFull();
    const cfgDir = this.app.vault.configDir;
    const folders = [];
    for (const f of this.app.vault.getAllLoadedFiles()) {
      if (!(f instanceof TFolder) || f.path === '/' || !f.path.startsWith(R) || f.path.startsWith(cfgDir) || f.name.startsWith('.')) continue;
      if (R && f.path + '/' === R) continue;
      folders.push({ path: f.path, name: f.name, parent: f.parent && f.parent.path !== '/' ? f.parent.path : '', count: f.children.filter(c => c instanceof TFile && c.extension === 'md').length, sub: f.children.filter(c => c instanceof TFolder).length });
    }
    const inbound = {};
    for (const src in resolved) for (const dst in resolved[src]) inbound[dst] = (inbound[dst] || 0) + 1;
    const notes = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (!f.path.startsWith(R)) continue;
      const c = mc.getFileCache(f) || {}, fm = c.frontmatter || {};
      const tags = (c.tags || []).map(t => t.tag).concat(Array.isArray(fm.tags) ? fm.tags.map(t => '#' + t) : fm.tags ? ['#' + fm.tags] : []);
      const sph = (Array.isArray(fm['сфера']) ? fm['сфера'][0] : fm['сфера'] || '').toString().replace(/^\[\[|\]\]$/g, '').split('|')[0];
      notes.push({ p: f.path, t: f.basename, f: f.parent && f.parent.path !== '/' ? f.parent.path : '', m: f.stat.mtime, c: f.stat.ctime, s: f.stat.size,
        type: fm['тип'] ? String(fm['тип']) : '', status: fm['статус'] ? String(fm['статус']) : '', sphere: sph, tags: [...new Set(tags)].slice(0, 12),
        l: Object.keys(resolved[f.path] || {}).filter(p => p.endsWith('.md') && p !== f.path), in: inbound[f.path] || 0, pv: this.previewOf(f), tpl: f.path.startsWith(PF.templates + '/') });
    }
    notes.sort((a, b) => b.m - a.m);
    return { folders, notes };
  }
  previewOf(f) {
    const c = this._pv.get(f.path);
    if (c && c.m === f.stat.mtime) return c.p;
    // превью досчитывается асинхронно, чтобы не блокировать сбор данных
    if (!this._pvQueue) this._pvQueue = new Set();
    if (!this._pvQueue.has(f.path)) {
      this._pvQueue.add(f.path);
      this.app.vault.cachedRead(f).then(t => { this._pv.set(f.path, { m: f.stat.mtime, p: this.preview(this.strip(t).body) }); }).catch(() => {}).finally(() => { this._pvQueue.delete(f.path); if (!this._pvQueue.size) { clearTimeout(this._pvT); this._pvT = setTimeout(() => this.pushAll(), 400); } });
    }
    return c ? c.p : '';
  }
  collectGoals(files) {
    const mc = this.app.metadataCache, PF = this.pathsFull(), out = [];
    for (const f of files) {
      const c = mc.getFileCache(f); if (!c) continue;
      const fm = c.frontmatter || {};
      if (/^цель$/i.test(String(fm['тип'] || ''))) { out.push({ kind: 'note', path: f.path, text: f.basename, done: /готов|достигнут/i.test(String(fm['статус'] || '')), status: String(fm['статус'] || ''), progress: fm['прогресс'] != null ? +fm['прогресс'] : null, sphere: f.basename }); continue; }
      if (!f.path.startsWith(PF.spheres + '/') || !c.headings) continue;
      const h = c.headings.find(x => /цел/i.test(x.heading)); if (!h) continue;
      const next = c.headings.find(x => x.position.start.line > h.position.start.line && x.level <= h.level);
      const from = h.position.start.line, to = next ? next.position.start.line : Infinity;
      for (const li of c.listItems || []) {
        const ln = li.position.start.line; if (ln <= from || ln >= to) continue;
        out.push({ kind: li.task !== undefined ? 'task' : 'item', path: f.path, line: ln, sphere: f.basename, done: li.task !== undefined && li.task !== ' ', task: li.task !== undefined });
      }
    }
    return out;
  }
  /* данные для виджетов, которым нужны конкретные файлы (финансы, трейдинг, заметки) */
  async collectExtras(home) {
    const c = this.cfg, ex = { lists: {}, trades: {}, notes: {}, goalsText: {} };
    const wl = [];
    c.dashboards.forEach(d => d.widgets.forEach(w => wl.push(w)));
    Object.values(c.pages || {}).forEach(p => p && p.widget && wl.push(p.widget));
    (c.nav.items || []).forEach(x => { if (x.type === 'note' && x.target) wl.push({ type: 'note', s: { note: x.target } }); });
    for (const w of wl) {
      const s = w.s || {};
      try {
        if (w.type === 'subs') { const path = this.p(s.note || this.cfg.paths.resources + '/Подписки.md'); if (!ex.lists[path]) ex.lists[path] = await this.parseList(path); }
        if (w.type === 'finance') { const path = this.p(s.note || this.cfg.paths.projects + '/MY Money.md'); if (!ex.lists[path]) ex.lists[path] = await this.parseList(path); }
        if (w.type === 'trading') {
          if (s.folder) { const dir = this.p(s.folder); if (!ex.trades[dir]) ex.trades[dir] = this.collectTrades(dir); }
        }
        if (w.type === 'note' && s.note) { const path = this.p(s.note); if (!ex.notes[path]) ex.notes[path] = await this.renderNoteCached(path); }
      } catch (e) { console.error('Второй мозг: виджет', w.type, e); }
    }
    // тексты строк целей (кэш metadataCache не хранит текст пунктов)
    const byFile = {};
    (home.goals || []).forEach(g => { if (g.line != null) (byFile[g.path] = byFile[g.path] || []).push(g); });
    for (const path in byFile) {
      const f = this.file(path); if (!f) continue;
      const L = (await this.app.vault.cachedRead(f)).split('\n');
      byFile[path].forEach(g => { const raw = L[g.line] || ''; g.raw = raw; g.text = raw.replace(/^\s*[-*+]\s*(\[.\]\s*)?/, '').trim(); });
    }
    home.goals = (home.goals || []).filter(g => g.kind === 'note' || g.text);
    return ex;
  }
  async parseList(path) {
    const f = this.file(path); if (!f) return { path, missing: true, items: [] };
    const L = (await this.app.vault.cachedRead(f)).split('\n');
    const items = [];
    let inFm = L[0] === '---';
    L.forEach((l, i) => {
      if (inFm) { if (i > 0 && l === '---') inFm = false; return; }
      const m = l.match(/^\s*[-*+]\s+(?:\[(.)\]\s*)?(.+)$/); if (!m) return;
      const text = m[2].trim(); const money = parseMoney(text); if (!money) return;
      items.push({ line: i, raw: l, text, task: m[1] !== undefined, done: m[1] !== undefined && m[1] !== ' ', v: money.v, cur: money.cur });
    });
    return { path, title: f.basename, items, mtime: f.stat.mtime };
  }
  collectTrades(dir) {
    const mc = this.app.metadataCache, out = [];
    const folder = this.app.vault.getAbstractFileByPath(dir);
    if (!(folder instanceof TFolder)) return { dir, missing: true, trades: [] };
    const walk = (fo) => fo.children.forEach(ch => { if (ch instanceof TFolder) walk(ch); else if (ch instanceof TFile && ch.extension === 'md') {
      const fm = (mc.getFileCache(ch) || {}).frontmatter || {};
      const r = fm['результат'] ?? fm['pnl'] ?? fm['r'] ?? null;
      out.push({ path: ch.path, title: ch.basename, date: String(fm['дата'] || fm['date'] || moment(ch.stat.ctime).format('YYYY-MM-DD')), symbol: String(fm['инструмент'] || fm['symbol'] || ''), side: String(fm['направление'] || fm['side'] || ''),
        result: r == null || r === '' ? null : parseFloat(String(r).replace(',', '.')), rr: fm['rr'] ?? null, setup: String(fm['сетап'] || fm['setup'] || ''), mtime: ch.stat.mtime });
    } });
    walk(folder);
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.mtime - b.mtime));
    return { dir, trades: out };
  }
  async renderNoteCached(path) {
    const f = this.file(path); if (!f) return { path, missing: true };
    const c = this._render.get(path);
    if (c && c.m === f.stat.mtime) return c.v;
    const raw = await this.app.vault.cachedRead(f);
    const html = await this.renderMd(this.strip(raw).body, path, this);
    const v = { path, title: f.basename, html };
    this._render.set(path, { m: f.stat.mtime, v });
    return v;
  }
  async renderMd(md, path, comp) {
    const el = document.createElement('div');
    try { await MarkdownRenderer.render(this.app, md, el, path || '', comp || this); } catch (e) { el.textContent = md; }
    await new Promise(r => setTimeout(r, 120));
    return el.innerHTML;
  }

  /* ====================================================================== */
  /* Действия                                                               */
  /* ====================================================================== */
  async toggleTask(path, line, raw) {
    const f = this.file(path); if (!f) return;
    const api = this.app.plugins && this.app.plugins.plugins['obsidian-tasks-plugin'] && this.app.plugins.plugins['obsidian-tasks-plugin'].apiV1;
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n');
      const i = L[line] === raw ? line : L.indexOf(raw);
      if (i < 0) return data;
      let out;
      if (api && api.executeToggleTaskDoneCommand) out = api.executeToggleTaskDoneCommand(L[i], path);
      else {
        const m = L[i].match(TASK_RE); if (!m) return data;
        if (m[2] === ' ') out = L[i].replace('[ ]', '[x]') + ' ✅ ' + moment().format('YYYY-MM-DD');
        else out = L[i].replace(/\[.\]/, '[ ]').replace(/\s*✅️?\s*\d{4}-\d{2}-\d{2}/u, '');
      }
      L.splice(i, 1, ...out.split('\n'));
      return L.join('\n');
    });
  }
  async setHabit(key, date) { const f = await this.ensureDaily(date); await this.app.fileManager.processFrontMatter(f, fm => { fm[key] = !(fm[key] === true); }); }
  async setMood(v) { const f = await this.ensureDaily(); await this.app.fileManager.processFrontMatter(f, fm => { fm['настроение'] = v; }); }
  async setStatus(path, status) { const f = this.file(path); if (!f) return; await this.app.fileManager.processFrontMatter(f, fm => { fm['статус'] = status; }); }
  bgFolder() { return this.p(this.cfg.paths.resources + '/Фоны'); }
  safeName(t) { return String(t).replace(/[\\/:*?"<>|#^\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || moment().format('YYYY-MM-DD HH-mm'); }
  async uniquePath(dir, name) {
    const pre = dir ? dir + '/' : '';
    let p = normalizePath(pre + name + '.md'), n = 2;
    while (this.app.vault.getAbstractFileByPath(p)) p = normalizePath(pre + name + ' ' + (n++) + '.md');
    return p;
  }
  async capture(text, kind) {
    const dir = this.p(this.cfg.paths.inbox); await this.ensureFolder(dir);
    const first = String(text).split('\n')[0];
    const path = await this.uniquePath(dir, this.safeName(first));
    await this.app.vault.create(path, (kind ? '---\nтип: ' + kind + '\n---\n' : '') + text + '\n');
    return path;
  }
  async addTask(text, due, parse, filePath) {
    let prio = false;
    if (parse && this.cfg.behavior.parseDates && !due) { const r = parseDue(text); text = r.text || text; due = r.due; prio = r.prio; }
    const path = filePath ? filePath : this.p(this.cfg.behavior.newTaskFile || this.cfg.paths.tasksFile);
    let f = this.file(path);
    if (!f) { await this.ensureFolder(path.split('/').slice(0, -1).join('/')); f = await this.app.vault.create(path, '# ✅ Задачи\n\n## Список\n'); }
    const line = '- [ ] ' + text + (prio ? ' ⏫' : '') + (due ? ' 📅 ' + due : '');
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n');
      const i = L.findIndex(l => /^##\s+(Список|Задачи)/i.test(l));
      if (i < 0) return data.replace(/\s*$/, '\n') + line + '\n';
      let j = i + 1;
      while (j < L.length && (L[j].trim() === '' || TASK_RE.test(L[j]))) j++;
      let k = i + 1; for (let x = i + 1; x < j; x++) if (TASK_RE.test(L[x])) k = x + 1;
      L.splice(k, 0, line);
      return L.join('\n');
    });
  }
  async addTop(text) {
    const f = await this.ensureDaily();
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n');
      const empty = L.findIndex(l => /^\s*- \[ \]\s*$/.test(l));
      if (empty >= 0) { L[empty] = '- [ ] ' + text; return L.join('\n'); }
      const h = L.findIndex(l => /главные задачи/i.test(l));
      if (h >= 0) { let k = h + 1; while (k < L.length && TASK_RE.test(L[k])) k++; L.splice(k, 0, '- [ ] ' + text); return L.join('\n'); }
      return data + '\n- [ ] ' + text + '\n';
    });
  }
  async newProject(name, open) {
    const dir = this.p(this.cfg.paths.projects); await this.ensureFolder(dir);
    const path = await this.uniquePath(dir, this.safeName(name));
    let body = '---\nстатус: в работе\nсфера:\nдедлайн:\n---\n## 🎯 Цель\n- \n\n## ✅ Задачи\n- [ ] \n';
    const t = this.file(this.templatePath('Проект'));
    if (t) body = this.fillTpl(await this.app.vault.read(t), name);
    await this.app.vault.create(path, body);
    if (open) this.openNote(path);
    return path;
  }

  /* ---------- первая настройка ---------- */
  async setupVault() {
    const V = this.app.vault, PF = this.pathsFull();
    const mk = async (path, body) => { path = normalizePath(path); if (!V.getAbstractFileByPath(path)) await V.create(path, body); };
    for (const k of ['inbox', 'projects', 'spheres', 'notes', 'resources', 'books', 'daily', 'reviews', 'archive', 'templates']) await this.ensureFolder(PF[k]);
    await this.ensureFolder(PF.tasksFile.split('/').slice(0, -1).join('/'));
    for (const [name, body] of Object.entries(TEMPLATES)) await mk(PF.templates + '/' + name + '.md', body);
    await mk(PF.tasksFile, '# ✅ Задачи\n\nОтдельные дела, которые не относятся к проекту. Срок: добавь `📅 2026-12-01` в конце задачи.\n\n## Список\n- [ ] Открыть кокпит и добавить первую задачу\n');
    for (const [name, e] of SPHERES) await mk(PF.spheres + '/' + name + '.md', '---\nтип: сфера\n---\n# ' + e + ' ' + name + '\n\n## 💭 Что для меня здесь важно\n- \n\n## 🎯 Цели на этот год\n- \n');
    await mk(PF.notes + '/Как пользоваться Вторым мозгом.md', WELCOME);
    await this.adoptSettings();
  }
  async adoptSettings() {
    const A = this.app.vault.adapter, dir = this.app.vault.configDir, PF = this.pathsFull();
    const put = async (file, obj) => { let cur = {}; try { cur = JSON.parse(await A.read(dir + '/' + file)); } catch (e) {} await A.write(dir + '/' + file, JSON.stringify(Object.assign(cur, obj), null, 2)); };
    await put('daily-notes.json', { folder: PF.daily, format: 'YYYY-MM-DD', template: PF.templates + '/Ежедневная заметка' });
    await put('templates.json', { folder: PF.templates, dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' });
  }

  /* ---------- редактирование ---------- */
  findLine(L, line, raw) { return L[line] === raw ? line : L.indexOf(raw); }
  async editTask(m) {
    const f = this.file(m.path); if (!f) return;
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n'); const i = this.findLine(L, m.line, m.raw); if (i < 0) return data;
      const t = L[i].match(TASK_RE); if (!t) return data;
      const META = /\s*(?:[📅⏳🛫✅➕❌]️?\s*\d{4}-\d{2}-\d{2}|🔁[^📅⏳🛫✅⏫🔼🔽🔺⏬]*|[⏫🔼🔽🔺⏬]️?)/gu;
      let meta = (t[3].match(META) || []).map(x => x.trim()).filter(Boolean);
      let text = t[3].replace(META, '').trim();
      if (m.text !== undefined) text = m.text;
      if (m.due !== undefined) { meta = meta.filter(x => !/^📅/u.test(x)); if (m.due) meta.push('📅 ' + m.due); }
      if (m.prio !== undefined) { meta = meta.filter(x => !/^[⏫🔼🔽🔺⏬]/u.test(x)); if (m.prio) meta.unshift('⏫'); }
      L[i] = t[1] + '- [' + t[2] + '] ' + [text, ...meta].join(' ');
      return L.join('\n');
    });
  }
  async deleteTask(path, line, raw) {
    const f = this.file(path); if (!f) return;
    await this.app.vault.process(f, (data) => { const L = data.split('\n'); const i = this.findLine(L, line, raw); if (i < 0) return data; L.splice(i, 1); return L.join('\n'); });
  }
  async inboxToTask(path) {
    const f = this.file(path); if (!f) return;
    const body = (await this.app.vault.read(f)).replace(/^---[\s\S]*?---\n?/, '').trim();
    const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
    let text = f.basename;
    if (lines.length === 1 && lines[0] !== f.basename && !lines[0].startsWith(f.basename) && lines[0].length < 160) text += ' — ' + lines[0];
    else if (lines.length === 1 && lines[0].startsWith(f.basename)) text = lines[0];
    await this.addTask(text, null, true);
    await this.app.vault.trash(f, true);
  }
  async inboxToProject(path) {
    const f = this.file(path); if (!f) return;
    const dir = this.p(this.cfg.paths.projects); await this.ensureFolder(dir);
    await this.app.fileManager.processFrontMatter(f, fm => { delete fm['тип']; if (!fm['статус']) fm['статус'] = 'в работе'; if (!('сфера' in fm)) fm['сфера'] = null; });
    await this.app.fileManager.renameFile(f, await this.uniquePath(dir, f.basename));
  }
  habitKey(label) {
    const name = label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
    const emoji = label.slice(0, label.length - label.replace(/^[^\p{L}\p{N}]+/u, '').length).trim();
    const key = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'привычка';
    const GUESS = [[/спорт|трен|зал|бег|gym/i, '🏃'], [/зарядк|растяж|йог/i, '🤸'], [/вод/i, '💧'], [/сон|спать/i, '😴'], [/чтен|книг|читат/i, '📖'], [/медит/i, '🧘'], [/англ|язык/i, '🇬🇧'], [/соцсет|телефон/i, '📵'], [/дневник|журнал/i, '✍️'], [/витамин|таблет/i, '💊'], [/прогул|шаг/i, '🚶'], [/trade|трейд|торг/i, '📈']];
    const g = GUESS.find(([re]) => re.test(name));
    return { key, emoji: emoji || (g ? g[1] : '✦'), name: name || label };
  }
  async addHabit(label) {
    const { key, emoji, name } = this.habitKey(label);
    const tpl = this.file(this.templatePath());
    if (tpl) await this.app.fileManager.processFrontMatter(tpl, fm => { if (fm[key] === undefined) fm[key] = false; });
    const today = this.file(this.dailyPath());
    if (today) await this.app.fileManager.processFrontMatter(today, fm => { if (fm[key] === undefined) fm[key] = false; });
    this.data.habitMeta[key] = { e: emoji, l: name }; await this.persist();
  }
  async removeHabit(key) {
    const tpl = this.file(this.templatePath());
    if (tpl) await this.app.fileManager.processFrontMatter(tpl, fm => { delete fm[key]; });
    delete this.data.habitMeta[key]; await this.persist();
  }
  async archive(path) {
    const f = this.file(path); if (!f) return;
    const dir = this.p(this.cfg.paths.archive); await this.ensureFolder(dir);
    await this.app.fileManager.processFrontMatter(f, fm => { fm['статус'] = 'архив'; });
    await this.app.fileManager.renameFile(f, await this.uniquePath(dir, f.basename));
  }
  async addBook(title, kind) {
    const isCourse = kind === 'курс';
    const dir = this.p(isCourse ? this.cfg.paths.resources + '/Курсы' : this.cfg.paths.books); await this.ensureFolder(dir);
    const path = await this.uniquePath(dir, this.safeName(title));
    let body = '---\nтип: ' + (isCourse ? 'курс' : 'книга') + '\nавтор: \nстатус: хочу прочитать\nоценка:\nначал:\nзакончил:\n---\n## 💡 Главные мысли\n- \n';
    const t = this.file(this.templatePath(isCourse ? 'Курс' : 'Книга'));
    if (t) body = this.fillTpl(await this.app.vault.read(t), title);
    const f = await this.app.vault.create(path, body);
    await this.app.fileManager.processFrontMatter(f, fm => { fm['тип'] = isCourse ? 'курс' : (fm['тип'] || 'книга'); fm['статус'] = 'хочу прочитать'; });
  }
  async addSphere(name) {
    const dir = this.p(this.cfg.paths.spheres); await this.ensureFolder(dir);
    const path = await this.uniquePath(dir, this.safeName(name));
    await this.app.vault.create(path, '---\nтип: сфера\n---\n# ' + name + '\n\n## 💭 Что для меня здесь важно\n- \n\n## 🎯 Цели на этот год\n- \n');
  }
  async addGoal(path, text) {
    const f = this.file(path); if (!f) return;
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n');
      const h = L.findIndex(l => /^#+\s.*цел/i.test(l));
      const line = '- [ ] ' + text;
      if (h < 0) return data.replace(/\s*$/, '\n\n') + '## 🎯 Цели\n' + line + '\n';
      let k = h + 1, last = -1;
      while (k < L.length && !/^#+\s/.test(L[k])) { if (/^\s*[-*+]\s/.test(L[k])) last = k; k++; }
      const empty = L.findIndex((l, i) => i > h && i < k && /^\s*[-*+]\s*(\[ \])?\s*$/.test(l));
      if (empty >= 0) { L[empty] = line; return L.join('\n'); }
      L.splice(last >= 0 ? last + 1 : h + 1, 0, line);
      return L.join('\n');
    });
  }
  async appendLine(path, line, heading) {
    const full = this.p(path.startsWith(this.root()) ? path.slice(this.root().length) : path);
    let f = this.file(full);
    if (!f) { await this.ensureFolder(full.split('/').slice(0, -1).join('/')); f = await this.app.vault.create(full, ''); }
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n');
      // после последнего пункта списка
      let last = -1; L.forEach((l, i) => { if (/^\s*[-*+]\s/.test(l)) last = i; });
      if (last < 0) return data.replace(/\s*$/, '\n') + line + '\n';
      L.splice(last + 1, 0, line); return L.join('\n');
    });
  }
  async createTrade(folder, fields) {
    const dir = this.p(folder); await this.ensureFolder(dir);
    const date = fields.date || moment().format('YYYY-MM-DD');
    const path = await this.uniquePath(dir, this.safeName(date + ' ' + (fields.symbol || 'сделка')));
    const fm = ['---', 'тип: сделка', 'дата: ' + date, 'инструмент: ' + (fields.symbol || ''), 'направление: ' + (fields.side || ''), 'результат: ' + (fields.result === '' || fields.result == null ? '' : fields.result), 'rr: ' + (fields.rr || ''), 'сетап: ' + (fields.setup || ''), '---'];
    await this.app.vault.create(path, fm.join('\n') + '\n## Почему вошёл\n- \n\n## Что получилось\n- \n\n## Вывод\n- \n');
    return path;
  }
  async createFolder(parent, name) {
    const base = parent ? normalizePath(parent) : this.root().replace(/\/$/, '');
    const path = normalizePath((base ? base + '/' : '') + this.safeName(name));
    if (this.app.vault.getAbstractFileByPath(path)) return path;
    try { await this.app.vault.createFolder(path); return path; } catch (e) { console.error(e); return null; }
  }
  async renameFolder(path, name) {
    const f = this.app.vault.getAbstractFileByPath(path); if (!(f instanceof TFolder)) return false;
    const np = normalizePath((f.parent && f.parent.path !== '/' ? f.parent.path + '/' : '') + this.safeName(name));
    if (np === f.path || this.app.vault.getAbstractFileByPath(np)) return false;
    await this.app.fileManager.renameFile(f, np);
    // перенести настройки планеты галактики на новый путь
    const objs = this.cfg.galaxy.objects;
    for (const id of Object.keys(objs)) {
      if (id === 'f:' + path) { objs['f:' + np] = objs[id]; delete objs[id]; }
      else if (objs[id] && objs[id].ref === path) objs[id].ref = np;
    }
    await this.persist();
    return true;
  }

  /* ---------- календарь (Full Calendar authorized API) ---------- */
  fc() { const p = this.app.plugins && this.app.plugins.plugins['full-calendar-remastered']; return p && p.api ? p : null; }
  calApi() {
    if (this._calApi) return this._calApi;
    const fc = this.fc(); if (!fc || !this.data.fcToken) return null;
    try { this._calApi = fc.api.withToken(this.data.fcToken); } catch (e) { this._calApi = null; }
    if (!this._calApi && fc.api && this.app.workspace.layoutReady) { this.data.fcToken = null; this.persist(); }
    return this._calApi;
  }
  async calConnect() {
    const fc = this.fc(); if (!fc) { new Notice('Full Calendar не найден'); return; }
    const token = await fc.api.requestAccess(this.manifest.id, 'Кокпит «Второй мозг»: показывать события календарей на неделю и создавать новые события', ['events:read', 'events:write', 'providers:read']);
    if (!token) { new Notice('Доступ к календарю не выдан'); return; }
    this.data.fcToken = token; this._calApi = null; await this.persist();
  }
  async calRefresh() {
    const api = this.calApi(); if (!api) return;
    try { (api.getCalendarSources() || []).forEach(s => { try { api.reloadProviderNow && api.reloadProviderNow(s.id); } catch (e) {} }); } catch (e) {}
    try { api.revalidateRemoteCalendars && api.revalidateRemoteCalendars(true); } catch (e) {}
  }
  async calCreate(m) {
    const api = this.calApi(); if (!api) return false;
    const ev = m.allDay ? { type: 'single', title: m.title, allDay: true, date: m.date, endDate: null } : { type: 'single', title: m.title, allDay: false, date: m.date, endDate: null, startTime: m.start, endTime: m.end || null };
    try { const r = await api.createEvent(m.calendarId, ev); return r !== false; } catch (e) { console.error(e); return false; }
  }
  calCollect() {
    const fc = this.fc();
    if (!fc) return { status: 'none' };
    if (!this.data.fcToken) return { status: 'need-auth' };
    const api = this.calApi();
    if (!api) return { status: 'need-auth' };
    try {
      const srcs = (api.getCalendarSources() || []).map(s => {
        let cap = null; try { cap = api.getProviderCapabilities(s.id); } catch (e) {}
        return { id: s.id, name: s.name || s.id, color: s.color || '#888', canCreate: !!(cap && cap.canCreate) };
      });
      this._srcs = srcs;
      const events = this.calEvents(moment().startOf('day').valueOf(), moment().startOf('day').add(31, 'days').valueOf());
      const def = srcs.find(s => s.canCreate && /routine/i.test(s.name)) || srcs.find(s => s.canCreate);
      return { status: 'ok', sources: srcs, events: events.slice(0, 900), defaultId: def ? def.id : null };
    } catch (e) { console.error(e); return { status: 'error', error: e.message }; }
  }
  calEvents(from, to) {
    const api = this.calApi(); if (!api) return [];
    let srcs = this._srcs;
    if (!srcs) { try { srcs = (api.getCalendarSources() || []).map(s => ({ id: s.id, name: s.name || s.id, color: s.color || '#888' })); } catch (e) { srcs = []; } }
    const byId = Object.fromEntries(srcs.map(s => [s.id, s]));
    const events = [];
    try {
      for (const cal of api.getAllEvents() || []) {
        const src = byId[cal.id] || { name: cal.id, color: '#888' };
        for (const item of cal.events || []) {
          const ev = item.event || item;
          if (!ev || ev.type === undefined) continue;
          for (const o of expandEvent(ev, from, to)) events.push({ id: item.id, title: ev.title, start: o.start, end: o.end, allDay: !!ev.allDay, color: src.color, calendar: src.name, recurring: ev.type !== 'single' });
        }
      }
    } catch (e) { console.error(e); }
    events.sort((a, b) => a.start - b.start);
    return events.slice(0, 1500);
  }

  /* ---------- заметки ---------- */
  strip(raw) { const m = raw.match(/^---\n[\s\S]*?\n---\n?/); return { body: m ? raw.slice(m[0].length) : raw, offset: m ? m[0].split('\n').length - 1 : 0 }; }
  preview(body) { return body.replace(/```[\s\S]*?```/g, ' ').replace(/!?\[\[([^\]|]+)(\|([^\]]+))?\]\]/g, (_, a, b, c) => c || a).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^#+\s*/gm, '').replace(/[*_`>#-]|\[.\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180); }
  async noteData(path, comp) {
    const f = this.file(path); if (!f) return { path, missing: true };
    const raw = await this.app.vault.read(f);
    const { body, offset } = this.strip(raw);
    const el = document.createElement('div');
    try { await MarkdownRenderer.render(this.app, body, el, path, comp); } catch (e) { el.textContent = body; }
    await new Promise(r => setTimeout(r, 350));
    el.querySelectorAll('[data-line]').forEach(x => x.setAttribute('data-line', String(+x.getAttribute('data-line') + offset)));
    const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
    const resolved = this.app.metadataCache.resolvedLinks || {};
    const back = Object.keys(resolved).filter(src => resolved[src][path] && src !== path).map(p => ({ path: p, title: p.split('/').pop().replace(/\.md$/, '') }));
    return { path, title: f.basename, raw, html: el.innerHTML, fm: JSON.parse(JSON.stringify(fm)), backlinks: back, folder: f.parent ? f.parent.path : '', mtime: f.stat.mtime };
  }
  // ── Еженедельный обзор: создаётся сам (в воскресенье — за текущую неделю, иначе — за прошлую, если её нет)
  async weeklyReview(force) {
    const mc = this.app.vault && this.app.metadataCache, R = this.root(), PF = this.pathsFull();
    const now = moment();
    const ws = (now.isoWeekday() === 7 ? now.clone() : now.clone().subtract(1, 'week')).startOf('isoWeek');
    const we = ws.clone().endOf('isoWeek');
    const name = 'Неделя ' + ws.isoWeek() + ' · ' + ws.isoWeekYear();
    const dir = normalizePath(PF.reviews), path = normalizePath(dir + '/' + name + '.md');
    if (this.file(path)) { if (force) this.openNote(path); return path; }
    if (!force && this.data.weeklyFrom && ws.format('YYYY-MM-DD') < this.data.weeklyFrom) return null;
    const a = ws.format('YYYY-MM-DD'), b = we.format('YYYY-MM-DD');
    const inW = (d) => d && d >= a && d <= b;
    const files = this.app.vault.getMarkdownFiles().filter(f => f.path.startsWith(R) && !f.path.startsWith(PF.templates + '/') && !f.path.startsWith(dir + '/'));
    // задачи
    const done = [], open = [];
    for (const f of files) {
      const c = mc.getFileCache(f); if (!c || !c.listItems || !c.listItems.some(li => li.task !== undefined)) continue;
      (await this.app.vault.cachedRead(f)).split('\n').forEach(l => {
        const m = l.match(TASK_RE); if (!m) return;
        const dd = (m[3].match(DATE_RE('✅')) || [])[1];
        if (m[2] !== ' ' && inW(dd)) done.push(META_STRIP(m[3]));
        if (m[2] === ' ') { const due = (m[3].match(DATE_RE('📅')) || [])[1]; if (due && due <= b) open.push(META_STRIP(m[3]) + ' · ' + moment(due).format('D MMM')); }
      });
    }
    // привычки и настроение
    const tpl = this.file(this.templatePath()); const tfm = (tpl && mc.getFileCache(tpl) && mc.getFileCache(tpl).frontmatter) || {};
    const keys = Object.keys(tfm).filter(k => typeof tfm[k] === 'boolean'); const meta = this.data.habitMeta || {};
    const cnt = {}; keys.forEach(k => cnt[k] = 0); const moods = []; let days = 0;
    for (let d = ws.clone(); d.isSameOrBefore(we, 'day'); d.add(1, 'day')) {
      const f = this.file(this.dailyPath(d)); if (!f) continue; days++;
      const fm = (mc.getFileCache(f) || {}).frontmatter || {};
      keys.forEach(k => { if (fm[k] === true) cnt[k]++; });
      const mv = parseFloat(fm['настроение']); if (!isNaN(mv)) moods.push(mv);
    }
    const bar = (n) => '■'.repeat(n) + '□'.repeat(7 - n);
    // английский
    const eng = files.filter(f => /\/Курсы\/English\/Уроки\//.test(f.path));
    const engFm = eng.map(f => (mc.getFileCache(f) || {}).frontmatter || {});
    const engDone = engFm.filter(fm => fm['статус'] === 'пройден');
    const engWeek = engFm.filter(fm => inW(String(fm['пройден'] || '')));
    // подписки
    const subs = [];
    const sf = this.file(normalizePath(PF.resources + '/Подписки.md'));
    if (sf) (await this.app.vault.cachedRead(sf)).split('\n').forEach(l => {
      const t = l.replace(/^\s*[-*]\s*/, ''); const sum = t.match(/(\d[\d\s]*)\s*₽/); if (!sum) return;
      const nm = t.split(/\s[—-]\s|\s\d/)[0].trim(), v = +sum[1].replace(/\s/g, '');
      const md = t.match(/каждый месяц\s+(\d{1,2})/i); const until = t.match(/до\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/i);
      if (md) subs.push({ nm, v, monthly: true, next: (() => { let d = moment().date(+md[1]); if (d.isBefore(moment(), 'day')) d.add(1, 'month'); return d; })() });
      else if (until) subs.push({ nm, v, monthly: false, next: moment(`${until[3]}-${until[2].padStart(2, '0')}-${until[1].padStart(2, '0')}`) });
    });
    const perMonth = subs.filter(s => s.monthly).reduce((s, x) => s + x.v, 0);
    const soon = subs.filter(s => s.next.diff(moment().startOf('day'), 'days') <= 7);
    const created = files.filter(f => inW(moment(f.stat.ctime).format('YYYY-MM-DD')) && !f.path.startsWith(PF.daily + '/')).length;
    const L = [];
    L.push('---', 'тип: обзор', 'неделя: ' + ws.isoWeek(), 'с: ' + a, 'по: ' + b, 'задач_сделано: ' + done.length, '---');
    L.push('# 🔄 ' + name + ' — ' + ws.format('D MMM') + ' – ' + we.format('D MMM'), '');
    L.push('## 📊 Цифры недели', '');
    L.push('| | |', '|---|---|');
    L.push('| Задач сделано | **' + done.length + '** |');
    L.push('| Дней в дневнике | **' + days + ' / 7** |');
    if (moods.length) L.push('| Настроение (среднее) | **' + (moods.reduce((s, x) => s + x, 0) / moods.length).toFixed(1) + '** |');
    if (eng.length) L.push('| English | **' + (engWeek.length ? '+' + engWeek.length + ' за неделю · ' : '') + engDone.length + ' / ' + eng.length + '** уроков |');
    L.push('| Новых заметок | **' + created + '** |');
    if (subs.length) L.push('| Подписки | **' + perMonth.toLocaleString('ru-RU') + ' ₽ / мес** |');
    L.push('');
    if (keys.length) { L.push('## 🔥 Привычки', ''); keys.forEach(k => L.push('- ' + ((meta[k] && meta[k].e) ? meta[k].e + ' ' : '') + ((meta[k] && meta[k].l) || k) + ' `' + bar(cnt[k]) + '` ' + cnt[k] + '/7')); L.push(''); }
    L.push('## ✅ Сделано', ''); if (done.length) done.slice(0, 25).forEach(t => L.push('- ' + t)); else L.push('- —'); if (done.length > 25) L.push('- … и ещё ' + (done.length - 25)); L.push('');
    if (open.length) { L.push('## ⏳ Хвосты (срок прошёл или на этой неделе)', ''); open.slice(0, 20).forEach(t => L.push('- ' + t)); L.push(''); }
    if (soon.length) { L.push('## 💳 Оплаты в ближайшие 7 дней', ''); soon.forEach(s => L.push('- ' + s.nm + ' — ' + s.v.toLocaleString('ru-RU') + ' ₽ · ' + s.next.format('D MMM'))); L.push(''); }
    L.push('## 🧠 Рефлексия', '', '**Что получилось:** ', '', '**Что не получилось и почему:** ', '', '**Чему научился:** ', '');
    L.push('## 🎯 3 цели на следующую неделю', '', '1. ', '2. ', '3. ', '');
    L.push('## 🧹 Ритуал (15 минут)', '', '- Разобрать 📥 Входящие до нуля', '- Хвосты — перенести срок или удалить', '- Готовые проекты — в 🗃 архив', '- Какую сферу я забросил?', '');
    await this.ensureFolder(dir);
    await this.app.vault.create(path, L.join('\n'));
    new Notice('🔄 Обзор недели готов: ' + name);
    if (force) this.openNote(path);
    return path;
  }
  // ── Утреннее напоминание об английском (.ics → Календарь)
  async englishIcs(open) {
    const p = (n) => String(n).padStart(2, '0');
    const t = this.data.engTime || '08:00'; const [hh, mm] = t.split(':');
    const d = moment().add(1, 'day'); const st = d.format('YYYYMMDD') + 'T' + p(hh) + p(mm) + '00';
    const en = moment(st, 'YYYYMMDDTHHmmss').add(1, 'hour').format('YYYYMMDDTHHmmss');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Второй мозг//RU', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:english-daily-' + d.format('YYYYMMDD') + '@second-brain', 'DTSTAMP:' + moment.utc().format('YYYYMMDDTHHmmss') + 'Z',
      'DTSTART:' + st, 'DTEND:' + en, 'RRULE:FREQ=DAILY;COUNT=90', 'SUMMARY:🇬🇧 English — урок дня (1 час)',
      'DESCRIPTION:Открой кокпит → блок «День» → English. После урока нажми «✓ пройден».',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:English — пора заниматься', 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const path = normalizePath(this.p(this.cfg.paths.resources) + '/Курсы/English/English — напоминание.ics');
    await this.ensureFolder(path.split('/').slice(0, -1).join('/'));
    const f = this.file(path); if (f) await this.app.vault.modify(f, ics); else await this.app.vault.create(path, ics);
    if (open) { try { await this.app.openWithDefaultApp(path); } catch (e) { new Notice('Файл напоминания: ' + path); } }
    return path;
  }
  async createNote(folder, title, body, fmObj) {
    const dir = folder === '/' ? '' : normalizePath(folder || this.p(this.cfg.behavior.newNoteFolder || this.cfg.paths.notes)); if (dir) await this.ensureFolder(dir);
    const path = await this.uniquePath(dir, this.safeName(title || 'Без названия'));
    let content = body;
    if (content == null) { const t = this.file(this.templatePath('Заметка')); content = t ? this.fillTpl(await this.app.vault.read(t), title) : '# ' + title + '\n\n'; }
    const f = await this.app.vault.create(path, content);
    if (fmObj && typeof fmObj === 'object') await this.app.fileManager.processFrontMatter(f, fm => Object.assign(fm, fmObj));
    return path;
  }
  async moveNote(path, folder) {
    const f = this.file(path); if (!f) return;
    const dir = normalizePath(folder); await this.ensureFolder(dir);
    await this.app.fileManager.renameFile(f, await this.uniquePath(dir, f.basename));
  }
  async addTaskTo(path, text, due, parse) {
    const f = this.file(path); if (!f) return this.addTask(text, due, parse);
    let prio = false;
    if (parse && this.cfg.behavior.parseDates && !due) { const r = parseDue(text); text = r.text || text; due = r.due; prio = r.prio; }
    const line = '- [ ] ' + text + (prio ? ' ⏫' : '') + (due ? ' 📅 ' + due : '');
    await this.app.vault.process(f, (data) => {
      const L = data.split('\n');
      const h = L.findIndex(l => /^#+\s.*(Задачи|Список)/i.test(l));
      if (h < 0) return data.replace(/\s*$/, '\n\n') + line + '\n';
      let k = h + 1, last = -1;
      while (k < L.length && !/^#+\s/.test(L[k])) { if (TASK_RE.test(L[k])) last = k; k++; }
      const emptyIdx = L.findIndex((l, i) => i > h && i < k && /^\s*- \[ \]\s*$/.test(l));
      if (emptyIdx >= 0) { L[emptyIdx] = line; return L.join('\n'); }
      L.splice(last >= 0 ? last + 1 : h + 1, 0, line);
      return L.join('\n');
    });
  }
  async search(q) {
    q = String(q || '').toLowerCase().trim(); if (!q) return [];
    const out = [], R = this.root(), tpl = this.p(this.cfg.paths.templates) + '/';
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (!f.path.startsWith(R) || f.path.startsWith(tpl)) continue;
      const t = await this.app.vault.cachedRead(f); const lt = t.toLowerCase();
      const inTitle = f.basename.toLowerCase().includes(q); const i = lt.indexOf(q);
      if (!inTitle && i < 0) continue;
      out.push({ path: f.path, title: f.basename, score: (inTitle ? 2 : 0) + (i >= 0 ? 1 : 0), snippet: i >= 0 ? t.slice(Math.max(0, i - 50), i + 90).replace(/\s+/g, ' ') : '' });
      if (out.length > 120) break;
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 60);
  }
  applyAppMode() {
    const on = !!this.data.appMode, ws = this.app.workspace;
    document.body.classList.toggle('sb-app-mode', on);
    try { if (on) { ws.leftSplit && ws.leftSplit.collapse(); ws.rightSplit && ws.rightSplit.collapse(); } else { ws.leftSplit && ws.leftSplit.expand(); } } catch (e) {}
  }
  onunload() { document.body.classList.remove('sb-app-mode'); }
};
module.exports.__test = { parseDue, parseMoney, validateConfig, migrateLegacyLayout, DEFAULT_CONFIG, mergeDefaults };
