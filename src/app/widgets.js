/* ======================================================================
 * widgets.js — библиотека виджетов. Новый тип = одна запись defWidget().
 * ====================================================================== */
const WT = {};
const WCATS = ['Сегодня', 'Задачи и проекты', 'Жизнь', 'Знания', 'Деньги и трейдинг', 'Свои виджеты'];
function defWidget(type, def) { WT[type] = Object.assign({ cat: 'Свои виджеты', color: 'blue', icon: '✦', w: 4, s: {}, fields: [] }, def); }
const wSettings = w => Object.assign({}, (WT[w.type] || {}).s || {}, w.s || {});
function findWidget(id) {
  for (const d of C.dashboards) { const w = d.widgets.find(x => x.id === id); if (w) return w; }
  for (const k in C.pages) if (C.pages[k] && C.pages[k].widget && C.pages[k].widget.id === id) return C.pages[k].widget;
  return null;
}
const HAB = { 'спорт': ['🏃', 'Спорт'], 'чтение': ['📖', 'Чтение'], 'вода': ['💧', 'Вода'], 'сон': ['😴', 'Сон до 23:00'], 'без_соцсетей': ['📵', 'Без соцсетей'], 'медитация': ['🧘', 'Медитация'], 'английский': ['🇬🇧', 'Английский'], 'зарядка': ['🤸', 'Зарядка'], 'trade': ['📈', 'Trade'] };
const SPH = { 'Здоровье': '💪', 'Учёба и саморазвитие': '🎓', 'Работа': '💼', 'Личное': '👤', 'Финансы': '💰', 'Отношения и семья': '❤️', 'Быт и дом': '🏡' };
const MOODS = [[2, '😣'], [4, '😕'], [6, '😐'], [8, '🙂'], [10, '🤩']];
const STATUS = ['не начат', 'в работе', 'на паузе', 'готово'];
const BSTATUS = ['хочу прочитать', 'читаю', 'прочитано'];
const stCls = s => s === 'в работе' ? 'w' : s === 'на паузе' ? 'p' : s === 'готово' || s === 'завершён' ? 'd' : 'n';
function habMeta(k) { const m = (D.habits.meta || {})[k]; if (m) return [m.e || '✦', m.l || k]; return HAB[k] || ['✦', k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())]; }
const openT = () => D.tasks.filter(t => !t.done || t.justDone);
const money = (v, cur) => { const s = Math.round(v).toLocaleString('ru-RU'); return cur === '$' ? '$' + s : cur === '€' ? '€' + s : s + ' ' + (cur || '₽'); };

/* ---------- общие кусочки ---------- */
function dueLabel(due) {
  if (!due) return ''; const t = pd(D.today), d = pd(due), diff = Math.round((d - t) / 864e5);
  if (diff < 0) return `<span class="due over">просрочено ${-diff} ${plural(-diff, 'день', 'дня', 'дней')}</span>`;
  if (diff === 0) return '<span class="due today">сегодня</span>';
  if (diff === 1) return '<span class="due">завтра</span>';
  return `<span class="due">${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}</span>`;
}
function taskHTML(t, opt = {}) {
  if (ui.editing === t.k) return `<div class="task" data-k="${esc(t.k)}"><div class="ed"><input class="inp" type="text" id="edT" data-enter="saveTask" value="${esc(t.text)}"><input class="inp" type="date" id="edD" data-enter="saveTask" value="${t.due || ''}"><button class="btn pri sm" data-act="saveTask">Сохранить</button><button class="btn sec sm" data-act="cancelEdit">Отмена</button></div></div>`;
  return `<div class="task${t.done ? ' done' : ''}" data-k="${esc(t.k)}"><button class="cb" data-act="toggle" title="Отметить"></button><div class="t"><div class="tx">${t.prio ? '<span class="prio">⏫ </span>' : ''}${esc(t.text)}${t.recur ? ' <span style="color:var(--mut)">🔁</span>' : ''}</div><div class="meta">${opt.noDue ? '' : dueLabel(t.due)}${opt.noFile ? '' : `<a data-open="${esc(t.path)}">${esc(t.file)}</a>`}</div></div><div class="acts"><button data-act="editTask" title="Изменить текст и срок">✎</button><button data-act="prioTask" title="Важное">⏫</button>${delBtn('t:' + t.k, 'delTask')}</div></div>`;
}
const taskOf = a => { const el = a.closest('.task'); return el && D.tasks.find(x => x.k === el.dataset.k); };
ACT.toggle = (a) => { const task = taskOf(a); if (!task) return; a.closest('.task').classList.toggle('done'); send({ type: 'toggle', path: task.path, line: task.line, raw: task.raw }); if (!task.done) { task.justDone = true; task.done = true; toast('Готово ✓'); } else task.done = false; };
ACT.delTask = (a) => { const task = taskOf(a); if (!task) return; ui.confirm = null; D.tasks = D.tasks.filter(x => x !== task); send({ type: 'deleteTask', path: task.path, line: task.line, raw: task.raw }); toast('Задача удалена'); render(); };
ACT.editTask = (a) => { const task = taskOf(a); if (!task) return; ui.editing = task.k; render(); };
ACT.cancelEdit = () => { ui.editing = null; rerender(); };
ACT.saveTask = () => { const t = D.tasks.find(x => x.k === ui.editing); if (!t) return; const text = $('#edT').value.trim(), due = $('#edD').value || null; if (!text) return; send({ type: 'editTask', path: t.path, line: t.line, raw: t.raw, text, due }); t.text = text; t.due = due; ui.editing = null; toast('Сохранено'); rerender(); };
ENTER.saveTask = () => ACT.saveTask();
ACT.prioTask = (a) => { const task = taskOf(a); if (!task) return; task.prio = !task.prio; send({ type: 'editTask', path: task.path, line: task.line, raw: task.raw, prio: task.prio }); render(); };
/* поле «добавить» внутри виджета: data-enter="wAdd" data-w=id → WT[type].onAdd */
ENTER.wAdd = (inp) => { const w = findWidget(inp.dataset.w); const v = inp.value.trim(); if (!v || !w) return; const def = WT[w.type]; if (def && def.onAdd) { def.onAdd(w, v, inp); inp.value = ''; } };
ACT.wMore = (a) => { const st = wui(a.dataset.w); st[a.dataset.k || 'all'] = !st[a.dataset.k || 'all']; render(); };
ACT.wSet = (a) => { const w = findWidget(a.dataset.w); if (!w) return; w.s = w.s || {}; let v = a.dataset.v; if (v === 'true' || v === 'false') v = v === 'true'; else if (v !== '' && !isNaN(+v)) v = +v; w.s[a.dataset.k] = v; if (w.h != null && !ui.edit) { w.h = null; w._fit = true; } saveCfg(WT[w.type] && WT[w.type].refreshOn && WT[w.type].refreshOn.includes(a.dataset.k)); render(); };
ACT.wUi = (a) => { const st = wui(a.dataset.w); let v = a.dataset.v; st[a.dataset.k] = st[a.dataset.k] === v ? null : v; render(); };

/* ======================================================================
 * Сегодня
 * ====================================================================== */
defWidget('capture', {
  name: 'Быстрая запись', icon: '⚡', color: 'orange', cat: 'Сегодня', w: 12, desc: 'Строка для мыслей и задач: «завтра», «пт», «05.12» станут сроком',
  s: { box: false, enter: '', date: true, hint: true },
  fields: [['enter', 'Enter создаёт', 'select', [['', 'как в настройках'], ['task', 'задачу'], ['inbox', 'запись во входящие']]], ['date', 'Поле даты', 'toggle'], ['box', 'Показывать рамку и заголовок', 'toggle'], ['hint', 'Подсказка под строкой', 'toggle']],
  render(w) {
    const s = wSettings(w); const enter = s.enter || C.behavior.captureEnter;
    const ph = enter === 'inbox' ? 'Что в голове? Enter — во входящие, ⇧Enter — задача, «Проект: …» — новый проект' : 'Что в голове? Enter — задача, ⇧Enter — во входящие, «Проект: …» — новый проект';
    return { nobox: !s.box, body: `<div class="cap"><input type="text" id="cap-${w.id}" data-enter="capture" data-w="${w.id}" placeholder="${ph}">${s.date ? `<input type="date" id="capD-${w.id}" title="Срок задачи (необязательно)">` : ''}<button class="btn pri" data-act="capGo" data-w="${w.id}" data-k="task">+ Задача</button><button class="btn sec" data-act="capGo" data-w="${w.id}" data-k="inbox">→ Входящие</button><button class="btn sec" data-act="capGo" data-w="${w.id}" data-k="idea" title="Идея во входящие">💡</button></div>${s.hint ? `<div class="caphint">Даты понимаю словами: «завтра», «в пт», «через 3 дня», «05.12». «!!» — важная задача. ${hkLabel(C.behavior.hotkeys.palette)} — Command Center из любого места.</div>` : ''}` };
  }
});
function doCapture(wid, kind) {
  const inp = document.getElementById('cap-' + wid); if (!inp) return; const t = inp.value.trim(); if (!t) return inp.focus();
  const dueEl = document.getElementById('capD-' + wid); const due = dueEl ? dueEl.value : '';
  const m = t.match(/^проект:\s*(.+)$/i);
  if (m) { send({ type: 'newProject', name: m[1].trim(), open: false }); toast('Проект создан 🚀'); }
  else if (kind === 'inbox') { send({ type: 'capture', text: t }); toast('Во входящих 📥'); }
  else if (kind === 'idea') { send({ type: 'capture', text: t, kind: 'идея' }); toast('Идея записана 💡'); }
  else { send({ type: 'addTask', text: t, due: due || null, parse: true }); toast(due ? 'Задача со сроком добавлена' : 'Задача добавлена ✓'); }
  inp.value = ''; if (dueEl) dueEl.value = '';
}
ACT.capGo = (a) => doCapture(a.dataset.w, a.dataset.k);
ENTER.capture = (inp, e) => { const w = findWidget(inp.dataset.w); const s = w ? wSettings(w) : {}; const enter = s.enter || C.behavior.captureEnter; const main = enter === 'inbox' ? 'inbox' : 'task'; doCapture(inp.dataset.w, e.shiftKey ? (main === 'inbox' ? 'task' : 'inbox') : main); };

defWidget('today', {
  name: 'Сегодня', icon: '☀️', color: 'orange', cat: 'Сегодня', w: 5, desc: 'Главное из заметки дня, просроченное, сроки и события на сегодня',
  s: { top: true, over: true, events: true, add: true },
  fields: [['top', 'Главные задачи из заметки дня', 'toggle'], ['over', 'Просроченные задачи', 'toggle'], ['events', 'События календаря', 'toggle'], ['add', 'Поле «главная задача»', 'toggle']],
  render(w) {
    const s = wSettings(w), d = D;
    const over = openT().filter(t => t.due && t.due < d.today);
    const dueToday = openT().filter(t => t.due === d.today && !(t.daily && t.dailyDate === d.today));
    const dailyT = d.tasks.filter(t => t.daily && t.dailyDate === d.today);
    let b = '';
    if (s.events && d.cal && d.cal.status === 'ok') { const now = Date.now(); const ev = d.cal.events.filter(e => ymd(new Date(e.start)) === d.today && (e.allDay || e.end > now)); if (ev.length) b += '<div class="grp">📅 События</div>' + ev.slice(0, 6).map(e => `<div class="ev c" style="--ec:${esc(e.color || '#888')}"><span class="bar"></span><span class="tm">${e.allDay ? 'день' : hm(e.start)}</span><span class="tt">${esc(e.title || 'Без названия')}</span></div>`).join(''); }
    if (s.top && dailyT.length) b += '<div class="grp">🎯 Главное из заметки дня</div>' + dailyT.map(t => taskHTML(t, { noDue: 1, noFile: 1 })).join('');
    if (s.over && over.length) b += '<div class="grp">Просрочено</div>' + over.sort((a, b) => a.due < b.due ? -1 : 1).map(t => taskHTML(t)).join('');
    if (dueToday.length) b += '<div class="grp">Срок сегодня</div>' + dueToday.map(t => taskHTML(t, { noDue: 1 })).join('');
    if (!b) b = `<div class="empty">На сегодня ничего не запланировано.</div>`;
    if (s.add) b += `<div class="addrow"><input class="inp" id="top-${w.id}" data-enter="wAdd" data-w="${w.id}" placeholder="+ главная задача на сегодня (в заметку дня)"></div>`;
    return { sub: new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }), n: over.length + dueToday.length + dailyT.filter(t => !t.done).length || null, body: b };
  },
  onAdd(w, v) { send({ type: 'addTop', text: v }); toast('В заметку дня 🎯'); }
});

defWidget('calendar', {
  name: 'Календарь', icon: '📅', color: 'cyan', cat: 'Сегодня', w: 4, desc: 'События из Full Calendar (Apple, Google) и создание новых',
  s: { days: 3, past: 0, compact: 0 }, page: { days: 14 },
  fields: [['days', 'Период', 'select', [[1, 'Сегодня'], [3, '3 дня'], [7, 'Неделя'], [14, '2 недели'], [30, 'Месяц']]], ['compact', 'Компактно — одна строка на событие', 'toggle'], ['past', 'Показывать прошедшие', 'toggle']],
  render(w) {
    const s = wSettings(w), Cc = D.cal || { status: 'none' }; let b = '';
    const days = +s.days || 3, showPast = !!s.past, compact = !!s.compact; let shown = [];
    if (Cc.status === 'none') b = '<div class="empty">Чтобы видеть тут календарь Apple или Google, установи плагин <b>Full Calendar Remastered</b> (Настройки Obsidian → Сторонние плагины) и подключи в нём календари.</div>';
    else if (Cc.status === 'need-auth') b = `<div class="empty">Календари уже подключены в Full Calendar. Разреши показывать их здесь — Obsidian спросит подтверждение.</div><button class="btn pri" data-act="calConnect">Подключить календарь</button>`;
    else if (Cc.status === 'error') b = `<div class="empty">Не получилось прочитать календарь: ${esc(Cc.error)}</div><button class="btn sec sm" data-act="calConnect">Подключить заново</button>`;
    else {
      const now = Date.now(), end = pd(D.today).getTime() + days * 864e5;
      shown = Cc.events.filter(e => e.start < end && (showPast || e.allDay || e.end > now));
      b = `<div class="seg">${[[1, 'Сегодня'], [3, '3 дня'], [7, 'Неделя'], [14, '2 недели']].map(([v, l]) => `<button class="${days === v ? 'on' : ''}" data-act="wSet" data-w="${w.id}" data-k="days" data-v="${v}">${l}</button>`).join('')}<span class="sp"></span><button class="tg${showPast ? ' on' : ''}" data-act="wSet" data-w="${w.id}" data-k="past" data-v="${showPast ? 0 : 1}" title="Показывать прошедшие">прошедшие</button><button class="tg${compact ? ' on' : ''}" data-act="wSet" data-w="${w.id}" data-k="compact" data-v="${compact ? 0 : 1}" title="Одна строка на событие">компактно</button></div>`;
      const dd = {}; shown.forEach(e => { const k = ymd(new Date(Math.max(e.start, pd(D.today).getTime()))); (dd[k] = dd[k] || []).push(e); });
      const keys = Object.keys(dd).sort();
      if (!Cc.events.length) b += `<div class="empty">Full Calendar пока не отдал ни одного события — iCloud загружается с задержкой. Подожди минуту или нажми ⟳.</div>`;
      else if (!keys.length) b += `<div class="empty">${days === 1 ? 'На сегодня больше событий нет.' : 'В этом периоде событий нет.'}</div>`;
      keys.forEach(k => {
        const D0 = pd(k), diff = Math.round((D0 - pd(D.today)) / 864e5);
        b += `<div class="grp">${diff === 0 ? 'Сегодня' : diff === 1 ? 'Завтра' : WD[D0.getDay()] + ', ' + D0.getDate() + ' ' + MON[D0.getMonth()]}</div>`;
        b += dd[k].sort((a, b) => (b.allDay - a.allDay) || a.start - b.start).map(e => `<div class="ev${compact ? ' c' : ''}${!e.allDay && e.start <= now && e.end > now ? ' now' : ''}${!e.allDay && e.end < now ? ' past' : ''}" style="--ec:${esc(e.color || '#888')}" title="${esc(e.title)} · ${esc(e.calendar || '')}"><span class="bar"></span><span class="tm">${e.allDay ? (compact ? 'день' : 'весь день') : hm(e.start)}</span><span class="tt">${esc(e.title || 'Без названия')}<small>${e.allDay ? '' : hm(e.start) + '–' + hm(e.end) + ' · '}${esc(e.calendar || '')}${e.recurring ? ' · 🔁' : ''}</small></span></div>`).join('');
      });
      const ws = Cc.sources.filter(x => x.canCreate), st = wui(w.id);
      if (st.form) b += `<div class="calform"><div class="row"><input class="inp" type="text" id="evT" data-enter="calCreate" data-w="${w.id}" placeholder="Название события"></div><div class="row"><input class="inp" type="date" id="evD" value="${D.today}"><input class="inp" type="time" id="evS" value="${String(Math.min(23, new Date().getHours() + 1)).padStart(2, '0')}:00"><span style="color:var(--mut)">–</span><input class="inp" type="time" id="evE" value="${String(Math.min(23, new Date().getHours() + 2)).padStart(2, '0')}:00"><label><input type="checkbox" id="evA"> весь день</label></div><div class="row"><select class="sel" id="evC">${ws.map(x => `<option value="${esc(x.id)}"${x.id === Cc.defaultId ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select><button class="btn pri sm" data-act="calCreate" data-w="${w.id}">Создать в календаре</button><button class="btn sec sm" data-act="wUi" data-w="${w.id}" data-k="form" data-v="1">Отмена</button></div></div>`;
      else b += `<div class="addrow">${ws.length ? `<button class="btn sec sm" data-act="calOpenForm" data-w="${w.id}">+ событие</button>` : ''}<button class="btn sec sm" data-act="calFull">Открыть календарь</button><button class="btn sec sm" data-act="calRefresh" title="Синхронизировать сейчас">⟳</button></div>`;
    }
    return { n: Cc.status === 'ok' ? shown.length : null, sub: 'Твои календари из Full Calendar', body: b };
  }
});
ACT.calOpenForm = (a) => { wui(a.dataset.w).form = '1'; render(); const t = $('#evT'); t && t.focus(); };
ACT.calCreate = (a) => { const title = $('#evT').value.trim(); if (!title) return $('#evT').focus(); send({ type: 'calCreate', calendarId: $('#evC').value, title, date: $('#evD').value, start: $('#evS').value, end: $('#evE').value, allDay: $('#evA').checked }); wui(a.dataset.w).form = null; toast('Создаю событие…'); rerender(); };
ENTER.calCreate = (inp) => ACT.calCreate(inp);
ACT.calRefresh = () => { toast('Синхронизирую…'); send({ type: 'calRefresh' }); };

defWidget('habits', {
  name: 'Привычки', icon: '🔥', color: 'green', cat: 'Сегодня', w: 7, desc: 'Отметки за сегодня, сетка за 7–30 дней, серии и настроение',
  s: { days: 14, mood: true, stats: true }, page: { days: 30 },
  fields: [['days', 'Сетка за', 'select', [[7, '7 дней'], [14, '14 дней'], [30, '30 дней'], [0, 'не показывать']]], ['mood', 'Настроение дня', 'toggle'], ['stats', 'Статистика за 30 дней', 'toggle']],
  render(w) {
    const s = wSettings(w), d = D, hk = d.habits.keys, st = wui(w.id); let b = '<div class="habits">' + hk.map(k => {
      const [e, l] = habMeta(k); const on = !!d.habits.today[k]; const sr = d.habits.streak[k] || 0;
      const x = ui.confirm === 'h:' + k ? `<span class="x" style="display:grid;width:auto;padding:0 6px;background:color-mix(in srgb,var(--red) 20%,transparent);color:var(--red)" data-act="delHabit" data-confirm="1" data-k="${esc(k)}">убрать?</span>` : `<span class="x" data-act="ask" data-then="delHabit" data-key="h:${esc(k)}" data-k="${esc(k)}" title="Убрать привычку">✕</span>`;
      return `<button class="hab${on ? ' on' : ''}" data-act="habit" data-k="${esc(k)}">${x}<div class="e">${e}</div><div class="l">${esc(l)}</div><div class="s">${on ? '✓ сегодня' : 'нажми, когда сделал'}${sr > 1 ? ` · 🔥 ${sr}` : ''}</div></button>`;
    }).join('');
    b += st.add ? `<div class="hab new" style="padding:8px"><div class="ed" style="flex-direction:column;width:100%"><input class="inp" type="text" id="habIn" data-enter="saveHabit" data-w="${w.id}" placeholder="🧘 Медитация" style="width:100%"><button class="btn pri sm" data-act="saveHabit" data-w="${w.id}">Добавить</button></div></div>` : `<button class="hab new" data-act="newHabit" data-w="${w.id}">+ привычка</button>`;
    b += '</div>';
    const n = +s.days, H = d.habits.hist.slice(-(n || 1)), H30 = d.habits.hist.slice(-30);
    if (hk.length && n) {
      const R = H.slice().reverse();
      b += `<div class="hgrid" style="grid-template-columns:22px repeat(${R.length},1fr)"><span></span>${R.map((x, i) => `<span style="text-align:center">${i === 0 ? 'сег' : pd(x.date).getDate()}</span>`).join('')}`;
      hk.forEach(k => { const [e] = habMeta(k); b += `<span>${e}</span>` + R.map((x, i) => `<i class="d${x.vals[k] ? ' on' : x.exists ? '' : ' miss'}${i === 0 ? ' td' : ''}" style="cursor:pointer" data-act="habit" data-k="${esc(k)}" data-d="${x.date}" title="${x.date} — нажми, чтобы отметить"></i>`).join(''); });
      b += '</div>';
    }
    if (hk.length && s.stats) { const rec = H30.filter(x => x.exists).length; b += `<div class="hstat"><span>За 30 дней</span>${hk.map(k => { const [e, l] = habMeta(k); const c = H30.filter(x => x.vals[k]).length; return `<b title="${esc(l)}">${e} ${c}</b>`; }).join('')}${(() => { const m = H30.map(x => +x.mood).filter(v => v > 0); return m.length ? `<b title="Среднее настроение">🙂 ${(m.reduce((a, c) => a + c, 0) / m.length).toFixed(1)}</b>` : ''; })()}<span style="margin-left:auto">${rec} ${plural(rec, 'день', 'дня', 'дней')} записано</span></div>`; }
    if (s.mood && d.habits.hasMood) b += `<div class="mood"><span>Настроение сегодня</span>${MOODS.map(([v, e]) => `<button class="${d.habits.mood == v ? 'on' : ''}" data-act="mood" data-v="${v}">${e}</button>`).join('')}</div>`;
    const on = hk.filter(k => d.habits.today[k]).length;
    return { n: `${on}/${hk.length}`, sub: 'Отметки пишутся в заметку дня · наведи, чтобы убрать', body: b };
  }
});
ACT.habit = (a) => {
  const k = a.dataset.k, H = D.habits.hist || [], last = H[H.length - 1], dt = a.dataset.d || (last && last.date);
  const h = H.find(x => x.date === dt), isToday = !last || dt === last.date;
  const nv = !(h ? h.vals[k] : D.habits.today[k]);
  if (h) { h.vals[k] = nv; h.exists = true; }
  if (isToday) D.habits.today[k] = nv;
  // серия: считаем заново от сегодняшнего дня назад
  let sr = 0; for (let i = H.length - 1; i >= 0; i--) { if (H[i].vals[k]) sr++; else if (i === H.length - 1) continue; else break; } D.habits.streak[k] = sr;
  send({ type: 'habit', key: k, date: isToday ? undefined : dt }); render();
};
ACT.mood = (a) => { D.habits.mood = +a.dataset.v; send({ type: 'mood', value: +a.dataset.v }); render(); };
ACT.newHabit = (a) => { wui(a.dataset.w).add = true; render(); const i = $('#habIn'); i && i.focus(); };
ACT.saveHabit = (a) => { const v = $('#habIn').value.trim(); wui(a.dataset.w).add = false; if (!v) return rerender(); send({ type: 'addHabit', label: v }); toast('Привычка добавлена'); rerender(); };
ENTER.saveHabit = (inp) => ACT.saveHabit(inp);
ACT.delHabit = (a) => { ui.confirm = null; D.habits.keys = D.habits.keys.filter(k => k !== a.dataset.k); send({ type: 'removeHabit', key: a.dataset.k }); toast('Привычка убрана'); render(); };

/* ======================================================================
 * Задачи и проекты
 * ====================================================================== */
const TASK_MODES = [['all', 'Все открытые'], ['today', 'Сегодня и просрочено'], ['week', 'Ближайшие 7 дней'], ['overdue', 'Просроченные'], ['nodue', 'Без срока'], ['file', 'Из одной заметки']];
defWidget('tasks', {
  name: 'Задачи', icon: '✅', color: 'pink', cat: 'Задачи и проекты', w: 4, desc: 'Гибкий список задач: сегодня, неделя, без срока, из заметки',
  s: { mode: 'nodue', projects: false, file: '', limit: 8, tabs: false, group: 'auto' }, page: { mode: 'today', tabs: true, projects: true, limit: 200 },
  fields: [['mode', 'Какие задачи', 'select', TASK_MODES], ['file', 'Заметка (для режима «Из одной заметки»)', 'note'], ['projects', 'Включать задачи из проектов', 'toggle'], ['group', 'Группировать', 'select', [['auto', 'автоматически'], ['date', 'по дате'], ['file', 'по заметке'], ['none', 'без групп']]], ['limit', 'Сколько показывать', 'number'], ['tabs', 'Переключатель режимов в виджете', 'toggle']],
  render(w, ctx) {
    const s = wSettings(w), st = wui(w.id), d = D;
    const mode = st.mode || s.mode;
    let list = openT();
    if (mode !== 'file' && !s.projects && mode === 'nodue') list = list.filter(t => !t.project);
    if (mode === 'today') list = list.filter(t => t.due && t.due <= d.today || (t.daily && t.dailyDate === d.today));
    if (mode === 'week') list = list.filter(t => t.due && t.due > d.today && t.due <= d.week7);
    if (mode === 'overdue') list = list.filter(t => t.due && t.due < d.today);
    if (mode === 'nodue') list = list.filter(t => !t.due && !t.daily);
    if (mode === 'all') list = list.filter(t => !(t.daily && t.dailyDate !== d.today));
    if (mode === 'file') list = s.file ? list.filter(t => t.path === full(s.file)) : [];
    if (!s.projects && mode !== 'file' && mode !== 'nodue') list = list.filter(t => !t.project || t.due);
    const group = s.group === 'auto' ? (mode === 'nodue' || mode === 'file' ? (mode === 'file' ? 'none' : 'file') : 'date') : s.group;
    const lim = st.all ? 9999 : (+s.limit || 8);
    let b = '';
    if (s.tabs || ctx.page) b += `<div class="seg">${TASK_MODES.filter(m => m[0] !== 'file').map(([v, l]) => `<button class="${mode === v ? 'on' : ''}" data-act="wUi" data-w="${w.id}" data-k="mode" data-v="${v}">${l}</button>`).join('')}</div>`;
    if (mode === 'file' && !s.file) b += '<div class="empty">Выбери заметку в настройках виджета (⚙).</div>';
    const sorted = list.slice().sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : (b.prio - a.prio));
    const shown = sorted.slice(0, lim);
    if (group === 'none') b += shown.map(t => taskHTML(t, { noFile: mode === 'file' })).join('');
    else if (group === 'file') { const g = {}; shown.forEach(t => (g[t.file] = g[t.file] || []).push(t)); b += Object.entries(g).map(([f, v]) => `<div class="grp">${esc(f)}</div>` + v.map(t => taskHTML(t, { noFile: 1 })).join('')).join(''); }
    else { const g = {}; shown.forEach(t => { const k = !t.due ? 'Без срока' : t.due < d.today ? 'Просрочено' : t.due; (g[k] = g[k] || []).push(t); }); b += Object.entries(g).map(([k, v]) => { let lbl = k; if (/^\d{4}/.test(k)) { const dd = pd(k); const diff = Math.round((dd - pd(d.today)) / 864e5); lbl = diff === 0 ? 'Сегодня' : diff === 1 ? 'Завтра' : `${WD[dd.getDay()]}, ${dd.getDate()} ${MON[dd.getMonth()]}`; } return `<div class="grp">${esc(lbl)}</div>` + v.map(t => taskHTML(t, { noDue: /^\d{4}/.test(k) })).join(''); }).join(''); }
    if (!list.length && !(mode === 'file' && !s.file)) b += `<div class="empty">${mode === 'nodue' ? 'Нет задач без срока.' : mode === 'week' ? 'На ближайшую неделю сроков нет.' : mode === 'overdue' ? 'Ничего не просрочено 👌' : 'Задач нет.'}</div>`;
    if (list.length > shown.length) b += `<button class="lnk" data-act="wMore" data-w="${w.id}">показать все ${list.length} →</button>`;
    b += `<div class="addrow"><input class="inp" id="add-${w.id}" data-enter="wAdd" data-w="${w.id}" placeholder="+ задача (Enter) — «завтра», «пт», «05.12» станут сроком"></div>`;
    const lbl = (TASK_MODES.find(m => m[0] === mode) || [, ''])[1];
    return { n: list.length, sub: mode === 'file' && s.file ? 'Из «' + esc(s.file.split('/').pop().replace(/\.md$/, '')) + '»' : lbl, body: b };
  },
  onAdd(w, v) { const s = wSettings(w); if (s.mode === 'file' && s.file) send({ type: 'addTaskTo', path: full(s.file), text: v, parse: true }); else send({ type: 'addTask', text: v, parse: true }); toast('Задача добавлена ✓'); }
});

defWidget('projectTasks', {
  name: 'Задачи проектов', icon: '📌', color: 'blue', cat: 'Задачи и проекты', w: 8, desc: 'Открытые задачи из заметок проектов — все или одного проекта',
  s: { project: '', withDue: false, limit: 5 },
  fields: [['project', 'Проект', 'project'], ['withDue', 'Включать задачи со сроком', 'toggle'], ['limit', 'Задач на проект', 'number']],
  render(w) {
    const s = wSettings(w), st = wui(w.id);
    let pt = openT().filter(t => t.project && (s.withDue || !t.due));
    if (s.project) pt = pt.filter(t => t.path === full(s.project));
    const g = {}; pt.forEach(t => (g[t.path] = g[t.path] || []).push(t));
    const lim = +s.limit || 5;
    let b = Object.entries(g).map(([p, v]) => `${s.project ? '' : `<div class="grp"><a data-open="${esc(p)}" style="cursor:pointer">${esc(v[0].file)}</a></div>`}` + v.slice(0, st['p:' + p] || s.project ? 999 : lim).map(t => taskHTML(t, { noFile: 1 })).join('') + (v.length > lim && !st['p:' + p] && !s.project ? `<button class="lnk" data-act="wMore" data-w="${w.id}" data-k="p:${esc(p)}">ещё ${v.length - lim} →</button>` : '')).join('') || '<div class="empty">В проектах нет открытых задач' + (s.withDue ? '' : ' без срока') + '.</div>';
    if (s.project) b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ задача в проект (Enter)"></div>`;
    return { n: pt.length, sub: s.project ? 'Проект «' + esc(s.project.split('/').pop().replace(/\.md$/, '')) + '»' : (s.withDue ? 'Все открытые' : 'Без срока') + ', из заметок проектов', body: b };
  },
  onAdd(w, v) { const s = wSettings(w); send({ type: 'addTaskTo', path: full(s.project), text: v, parse: true }); toast('Задача добавлена ✓'); }
});

defWidget('projects', {
  name: 'Проекты', icon: '🚀', color: 'blue', cat: 'Задачи и проекты', w: 4, desc: 'Статусы, прогресс по задачам, сферы и дедлайны',
  s: { show: 'active', sphere: '' },
  fields: [['show', 'Показывать', 'select', [['active', 'активные + завершённые внизу'], ['work', 'только «в работе»'], ['all', 'все одним списком']]], ['sphere', 'Только сфера', 'sphere']],
  render(w) {
    const s = wSettings(w), order = { 'в работе': 0, 'на паузе': 1, 'не начат': 2 };
    let P = D.projects.slice(); if (s.sphere) P = P.filter(p => p.sphere === s.sphere);
    const isDone = p => p.status === 'готово' || p.status === 'завершён';
    let act = P.filter(p => !isDone(p)); if (s.show === 'work') act = act.filter(p => p.status === 'в работе');
    act.sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || a.name.localeCompare(b.name));
    const doneP = s.show === 'work' ? [] : P.filter(isDone);
    let b = act.map(projHTML).join('') || '<div class="empty">Проектов пока нет.</div>';
    if (doneP.length) b += `<div class="grp">Завершённые</div>` + doneP.map(projHTML).join('');
    b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ новый проект (Enter)"></div>`;
    return { n: act.length, sub: 'Статус — клик по плашке · 🗃 — в архив', body: b };
  },
  onAdd(w, v) { send({ type: 'newProject', name: v, open: false }); toast('Проект создан 🚀'); }
});
function projHTML(p) {
  const tot = p.open + p.done;
  return `<div class="proj" data-open="${esc(p.path)}"><div class="r">${p.icon ? `<span>${esc(p.icon)}</span>` : ''}<span class="nm">${esc(p.name)}</span><span class="acts">${ui.confirm === 'p:' + p.path ? `<button class="warn" data-act="archive" data-confirm="1" data-p="${esc(p.path)}">в архив?</button>` : `<button data-act="ask" data-then="archive" data-key="p:${esc(p.path)}" data-p="${esc(p.path)}" title="Убрать в архив">🗃</button>`}</span><span class="st ${stCls(p.status)}" data-act="status" data-p="${esc(p.path)}" data-s="${esc(p.status)}" title="Нажми, чтобы сменить статус">${esc(p.status || 'без статуса')}</span></div><div class="m">${p.sphere ? `<span>${SPH[p.sphere] || '◦'} ${esc(p.sphere)}</span>` : ''}${p.deadline ? `<span>⏳ ${esc(p.deadline)}</span>` : ''}<span>${p.open} ${plural(p.open, 'задача', 'задачи', 'задач')}</span></div>${tot ? `<div class="pbar"><i style="width:${p.done / tot * 100}%"></i></div>` : ''}</div>`;
}
ACT.status = (a) => { const nx = STATUS[(STATUS.indexOf(a.dataset.s) + 1) % STATUS.length]; const p = D.projects.find(x => x.path === a.dataset.p); if (p) p.status = nx; send({ type: 'status', path: a.dataset.p, status: nx }); toast('Статус: ' + nx); render(); };
ACT.archive = (a) => { ui.confirm = null; D.projects = D.projects.filter(p => p.path !== a.dataset.p); send({ type: 'archiveProject', path: a.dataset.p }); toast('Проект в архиве 🗃'); render(); };

defWidget('inbox', {
  name: 'Входящие', icon: '📥', color: 'violet', cat: 'Задачи и проекты', w: 4, desc: 'Всё записанное «на потом»: превратить в задачу, проект, перенести или удалить',
  s: { add: true },
  fields: [['add', 'Поле быстрой записи', 'toggle']],
  render(w, ctx) {
    let b = D.inbox.length ? D.inbox.map(n => `<div class="inbox-it" data-open="${esc(n.path)}"><span class="li" style="padding:0;min-height:0;pointer-events:none"><span class="ic">${n.kind === 'идея' ? '💡' : '📥'}</span></span><span class="nm">${esc(n.title)}</span><small>${esc(n.when)}</small><span class="acts"><button data-act="inboxTask" data-p="${esc(n.path)}" title="Сделать задачей">✓</button><button data-act="inboxProject" data-p="${esc(n.path)}" title="Сделать проектом">🚀</button><button data-act="inboxMove" data-p="${esc(n.path)}" title="Перенести в папку…">📁</button>${ui.confirm === 'i:' + n.path ? `<button class="warn" data-act="trash" data-confirm="1" data-p="${esc(n.path)}">удалить?</button>` : `<button data-act="ask" data-then="trash" data-key="i:${esc(n.path)}" data-p="${esc(n.path)}" title="Удалить">🗑</button>`}</span></div>`).join('') : '<div class="empty">Пусто — всё разобрано 👌</div>';
    if (wSettings(w).add || ctx.page) b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ мысль во входящие (Enter)"></div>`;
    return { n: D.inbox.length, sub: '✓ задача · 🚀 проект · 📁 перенести · 🗑 удалить', body: b };
  },
  onAdd(w, v) { send({ type: 'capture', text: v }); toast('Во входящих 📥'); }
});
ACT.inboxTask = (a) => { D.inbox = D.inbox.filter(n => n.path !== a.dataset.p); send({ type: 'inboxToTask', path: a.dataset.p }); toast('Стало задачей ✓'); render(); };
ACT.inboxProject = (a) => { D.inbox = D.inbox.filter(n => n.path !== a.dataset.p); send({ type: 'inboxToProject', path: a.dataset.p }); toast('Стало проектом 🚀'); render(); };
ACT.trash = (a) => { ui.confirm = null; D.inbox = D.inbox.filter(n => n.path !== a.dataset.p); send({ type: 'trash', path: a.dataset.p }); toast('Удалено в корзину'); render(); };
ACT.inboxMove = (a, e) => {
  const p = a.dataset.p, R = S.meta.root;
  const main = ['notes', 'resources', 'projects', 'spheres', 'archive'].map(k => C.paths[k]);
  const r = a.getBoundingClientRect();
  openMenu(r.left, r.bottom + 4, [{ head: 1, label: 'Перенести в' }, ...main.map(f => ({ icon: '📁', label: f, run: () => { D.inbox = D.inbox.filter(n => n.path !== p); send({ type: 'moveNote', path: p, folder: R + f, msg: 'Перенесено в «' + f + '»' }); render(); } })), '-', { icon: '…', label: 'Другая папка…', run: () => pickFolder('Перенести в папку', f => { D.inbox = D.inbox.filter(n => n.path !== p); send({ type: 'moveNote', path: p, folder: R + f }); render(); }) }]);
};
function pickFolder(title, cb) {
  openModal({ title, body: F.select('folder', 'Папка', '', folderOptions(false)), foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="pickFolderOk">Выбрать</button>', onEnter: () => ACT.pickFolderOk() });
  ACT.pickFolderOk = () => { const v = readForm($('#modal')).folder; closeModal(); if (v) cb(v); };
}

/* ======================================================================
 * Жизнь
 * ====================================================================== */
defWidget('goals', {
  name: 'Цели', icon: '🎯', color: 'yellow', cat: 'Жизнь', w: 4, desc: 'Цели из раздела «🎯 Цели» в заметках сфер и заметки с «тип: цель»',
  s: { done: false, sphere: '' },
  fields: [['sphere', 'Только сфера', 'sphere'], ['done', 'Показывать достигнутые', 'toggle']],
  render(w) {
    const s = wSettings(w);
    let G = (D.goals || []).filter(g => g.text && (s.done || !g.done)); if (s.sphere) G = G.filter(g => g.sphere === s.sphere);
    const by = {}; G.forEach(g => (by[g.sphere] = by[g.sphere] || []).push(g));
    let b = Object.entries(by).map(([sp, arr]) => `<div class="grp">${SPH[sp] || '◦'} ${esc(sp)}</div>` + arr.map(g => g.kind === 'note' ? `<div class="li" data-open="${esc(g.path)}"><span class="ic">🎯</span><span class="nm">${esc(g.text)}</span>${g.progress != null ? `<small>${g.progress}%</small>` : `<small>${esc(g.status)}</small>`}</div>` : g.task ? `<div class="task${g.done ? ' done' : ''}" data-goal="${esc(g.path)}#${g.line}"><button class="cb" data-act="goalToggle" data-p="${esc(g.path)}" data-l="${g.line}" title="Отметить"></button><div class="t"><div class="tx">${esc(g.text)}</div></div></div>` : `<div class="li" data-open="${esc(g.path)}"><span class="ic">◦</span><span class="nm">${esc(g.text)}</span></div>`).join('')).join('');
    if (!b) b = '<div class="empty">Целей пока нет. Добавь первую — она попадёт в раздел «🎯 Цели» заметки сферы.</div>';
    const sph = D.spheres.map(x => x.name);
    if (sph.length) b += `<div class="addrow"><select class="sel" id="gs-${w.id}" style="flex:0 0 40%">${sph.map(n => `<option${n === s.sphere ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ цель (Enter)"></div>`;
    return { n: G.filter(g => !g.done).length, sub: 'Из заметок сфер · можно отмечать', body: b };
  },
  onAdd(w, v) { const sel = document.getElementById('gs-' + w.id); const sp = D.spheres.find(x => x.name === (sel && sel.value)); if (!sp) return toast('Сначала создай сферу'); send({ type: 'addGoal', path: sp.path, text: v }); toast('Цель добавлена 🎯'); }
});
ACT.goalToggle = (a) => { const g = (D.goals || []).find(x => x.path === a.dataset.p && x.line === +a.dataset.l); if (!g) return; send({ type: 'toggle', path: g.path, line: g.line, raw: g.raw }); g.done = !g.done; toast(g.done ? 'Цель достигнута 🏆' : 'Снова в работе'); render(); };

defWidget('spheres', {
  name: 'Сферы жизни', icon: '🧭', color: 'violet', cat: 'Жизнь', w: 8, desc: 'Области жизни с числом проектов и связей',
  render(w) {
    return { sub: 'Проекты и связи по сферам', body: '<div class="spheres">' + D.spheres.map(s => `<button class="sph" data-open="${esc(s.path)}"><div class="e">${SPH[s.name] || '◦'}</div><div class="l">${esc(s.name)}</div><div class="s">${s.projects} ${plural(s.projects, 'проект', 'проекта', 'проектов')} · ${s.links} ${plural(s.links, 'связь', 'связи', 'связей')}</div></button>`).join('') + `</div><div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ новая сфера (Enter)"></div>` };
  },
  onAdd(w, v) { send({ type: 'addSphere', name: v }); toast('Сфера добавлена'); }
});

defWidget('stats', {
  name: 'Статистика', icon: '📊', color: 'violet', cat: 'Жизнь', w: 4, desc: 'Заметки, связи, выполненные задачи, привычки — с графиком',
  s: { chart: 'done' },
  fields: [['chart', 'График', 'select', [['done', 'выполненные задачи за 14 дней'], ['edits', 'изменённые заметки за 14 дней'], ['none', 'без графика']]]],
  render(w) {
    const s = wSettings(w), I = S.index, notes = I.notes.filter(n => !n.tpl);
    const links = notes.reduce((a, n) => a + n.l.length, 0);
    const open = D.tasks.filter(t => !t.done), over = open.filter(t => t.due && t.due < D.today).length;
    const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(ymd(d)); }
    const done7 = days.slice(-7).reduce((a, k) => a + (D.doneDays[k] || 0), 0);
    const H30 = D.habits.hist.slice(-30), hk = D.habits.keys;
    const habPct = hk.length ? Math.round(H30.reduce((a, x) => a + hk.filter(k => x.vals[k]).length, 0) / (hk.length * 30) * 100) : null;
    let b = `<div class="kpis"><div class="kpi"><b>${notes.length}</b><span>заметок</span></div><div class="kpi"><b>${links}</b><span>связей</span></div><div class="kpi"><b>${open.length}</b><span>открытых задач${over ? ` · <span style="color:var(--red)">${over} просрочено</span>` : ''}</span></div><div class="kpi pos"><b>${done7}</b><span>сделано за 7 дней</span></div>${habPct != null ? `<div class="kpi"><b>${habPct}%</b><span>привычки за 30 дней</span></div>` : ''}<div class="kpi"><b>${D.inbox.length}</b><span>во входящих</span></div></div>`;
    if (s.chart !== 'none') {
      const vals = s.chart === 'edits' ? days.map(k => notes.filter(n => ymd(new Date(n.m)) === k).length) : days.map(k => D.doneDays[k] || 0);
      const m = Math.max(1, ...vals);
      b += `<div class="sub" style="margin:4px 0 6px">${s.chart === 'edits' ? 'Изменённые заметки' : 'Выполненные задачи'} · 14 дней</div><div class="bars" style="--c:var(--${s.chart === 'edits' ? 'violet' : 'green'})">${vals.map((v, i) => `<i style="height:${v / m * 100}%" title="${fmtD(pd(days[i]))}: ${v}"></i>`).join('')}</div><div class="axis"><span>${fmtD(pd(days[0]))}</span><span>сегодня</span></div>`;
    }
    return { sub: 'Пульс хранилища', body: b };
  }
});

/* ======================================================================
 * Знания
 * ====================================================================== */
defWidget('books', {
  name: 'Книги и курсы', icon: '📚', color: 'orange', cat: 'Знания', w: 4, desc: 'Библиотека: читаю, в планах, прочитано',
  s: { kind: 'all' },
  fields: [['kind', 'Показывать', 'select', [['all', 'книги и курсы'], ['книга', 'только книги'], ['курс', 'только курсы']]]],
  render(w, ctx) {
    const s = wSettings(w), st = wui(w.id);
    const B = D.books.filter(x => s.kind === 'all' || x.kind === s.kind);
    const reading = B.filter(b => /читаю|прохожу/.test(b.status)), want = B.filter(b => /хочу|в планах|не начат/.test(b.status)), read = B.filter(b => /прочитано|пройдено|готово/.test(b.status));
    let b = `<div class="bstat"><div><b>${reading.length}</b>читаю</div><div><b>${read.length}</b>прочитано</div><div><b>${want.length}</b>в планах</div><div><b>${B.length}</b>всего</div></div>`;
    const show = st.all || ctx.page ? B.slice().sort((a, b) => (/читаю/.test(b.status) - /читаю/.test(a.status)) || a.title.localeCompare(b.title)) : [...reading, ...want];
    b += show.map(x => `<div class="li" data-open="${esc(x.path)}"><span class="ic">${x.kind === 'курс' ? '🎧' : '📕'}</span><span class="nm">${esc(x.title)}${x.author ? ` <small>· ${esc(x.author)}</small>` : ''}</span><span class="st ${/читаю|прохожу/.test(x.status) ? 'w' : /прочитано/.test(x.status) ? 'd' : 'n'}" data-act="bookStatus" data-p="${esc(x.path)}" data-s="${esc(x.status)}" title="Сменить статус">${esc(x.status || '—')}</span></div>`).join('');
    if (!ctx.page) b += `<button class="lnk" data-act="wMore" data-w="${w.id}">${st.all ? 'скрыть прочитанные' : 'вся библиотека (' + B.length + ') →'}</button>`;
    b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ ${s.kind === 'курс' ? 'курс' : 'книга'}, которую хочу пройти (Enter)"></div>`;
    return { n: reading.length || null, sub: 'Статус меняется кликом: хочу → читаю → прочитано', body: b };
  },
  onAdd(w, v) { send({ type: 'addBook', title: v, kind: wSettings(w).kind === 'курс' ? 'курс' : 'книга' }); toast('Добавлено в библиотеку 📕'); }
});
ACT.bookStatus = (a) => { const nx = BSTATUS[(BSTATUS.indexOf(a.dataset.s) + 1) % BSTATUS.length]; const b = D.books.find(x => x.path === a.dataset.p); if (b) b.status = nx; send({ type: 'bookStatus', path: a.dataset.p, status: nx }); toast(nx); render(); };

defWidget('notes', {
  name: 'Заметки', icon: '📝', color: 'violet', cat: 'Знания', w: 8, desc: 'Все заметки с фильтром по папкам и полнотекстовым поиском',
  s: { limit: 48, folders: true },
  fields: [['folders', 'Фильтр по папкам', 'toggle'], ['limit', 'Сколько показывать', 'number']],
  render(w) {
    const s = wSettings(w), st = wui(w.id), R = S.meta.root;
    const N = S.index.notes.filter(n => !n.tpl).map(n => Object.assign({}, n, { folder: rel(n.f).split('/')[0] || '' }));
    const Fd = st.folder || '';
    let b = `<div class="nsearch"><input class="inp" id="nq-${w.id}" data-nq="${w.id}" placeholder="🔍 Поиск по всем заметкам — название и текст" value="${esc(st.q || '')}"><button class="btn sec sm" data-act="newNote" data-w="${w.id}">+ Заметка</button></div>`;
    if (st.q) {
      const Rr = ui.sres && ui.sres.q === st.q ? ui.sres.results : null; const q = st.q.toLowerCase();
      const hl = t => esc(t).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`);
      b += Rr ? (Rr.length ? `<div class="nl">${Rr.map(r => `<div class="nic${ui.notePath === r.path ? ' on' : ''}" data-open="${esc(r.path)}"><div class="t">${hl(r.title)}</div><div class="p">${r.snippet ? hl(r.snippet) : ''}</div><div class="m">${esc(rel(r.path).split('/').slice(-2, -1)[0] || '')}</div></div>`).join('')}</div>` : '<div class="empty">Ничего не нашлось.</div>') : '<div class="empty">Ищу…</div>';
      return { n: Rr ? Rr.length : null, sub: 'Результаты поиска', body: b };
    }
    if (s.folders) { const FOLD = [['', 'Все'], ...[...new Set(N.map(n => n.folder))].sort().map(x => [x, x ? x.replace(/^\d+\s*/, '') : 'Корень'])]; b += `<div class="nf">${FOLD.map(([k, l]) => `<button class="${Fd === k ? 'on' : ''}" data-act="wUi" data-w="${w.id}" data-k="folder" data-v="${esc(k)}">${esc(l)}<b>${k === '' ? N.length : N.filter(n => n.folder === k).length}</b></button>`).join('')}</div>`; }
    const list = N.filter(n => Fd === '' || n.folder === Fd); const lim = st.all ? 99999 : (+s.limit || 48);
    b += list.length ? `<div class="nl">${list.slice(0, lim).map(noteCard).join('')}</div>` : '<div class="empty">В этой папке пусто.</div>';
    if (list.length > lim) b += `<button class="lnk" data-act="wMore" data-w="${w.id}">показать все ${list.length} →</button>`;
    return { n: list.length, sub: 'Нажми — откроется справа', body: b };
  }
});
const noteCard = n => `<div class="nic${ui.notePath === n.p ? ' on' : ''}" data-open="${esc(n.p)}"><div class="t">${esc(n.t)}</div><div class="p">${esc(n.pv || '')}</div><div class="m"><span>${esc(rel(n.f).replace(/^\d+\s*/, ''))}</span><span>${fmtD(n.m)}</span>${n.status ? `<span>· ${esc(n.status)}</span>` : ''}</div></div>`;
document.addEventListener('input', e => {
  const wid = e.target.dataset && e.target.dataset.nq; if (!wid) return;
  const st = wui(wid); st.q = e.target.value.trim(); ui.nq = st.q; clearTimeout(st._t);
  st._t = setTimeout(() => { if (st.q) send({ type: 'search', q: st.q }); render(); }, 250);
});
ACT.newNote = (a) => { const st = wui(a.dataset.w); const fold = st.folder ? S.meta.root + st.folder : null; send({ type: 'createNote', folder: fold, title: 'Новая заметка ' + new Date().toLocaleDateString('ru-RU') }); };

defWidget('recent', {
  name: 'Недавняя активность', icon: '🕘', color: 'blue', cat: 'Знания', w: 4, desc: 'Что ты недавно менял или создавал',
  s: { mode: 'modified', limit: 8 },
  fields: [['mode', 'Показывать', 'select', [['modified', 'недавно изменённые'], ['created', 'недавно созданные']]], ['limit', 'Сколько', 'number']],
  render(w) {
    const s = wSettings(w); const lim = +s.limit || 8;
    const N = S.index.notes.filter(n => !n.tpl).slice().sort((a, b) => s.mode === 'created' ? b.c - a.c : b.m - a.m).slice(0, lim);
    const when = t => { const d = new Date(t), now = new Date(); return ymd(d) === ymd(now) ? hm(t) : fmtD(t); };
    return { sub: s.mode === 'created' ? 'Новые заметки' : 'Что ты открывал и менял', body: N.map(n => `<div class="li" data-open="${esc(n.p)}"><span class="ic">📄</span><span class="nm">${esc(n.t)}</span><small>${when(s.mode === 'created' ? n.c : n.m)}</small></div>`).join('') || '<div class="empty">Пока пусто.</div>' };
  }
});

/* ======================================================================
 * Деньги и трейдинг
 * ====================================================================== */
defWidget('finance', {
  name: 'Финансы', icon: '💰', color: 'green', cat: 'Деньги и трейдинг', w: 4, desc: 'Суммы из списка в заметке: подписки, покупки, цели накоплений',
  s: { note: '', showDone: true }, refreshOn: ['note'],
  fields: [['note', 'Заметка со списком сумм', 'note', null, 'Строки вида «- телефон — 510 ₽», «- [ ] 150k принтер»'], ['showDone', 'Показывать отмеченные (оплачено)', 'toggle']],
  render(w) {
    const s = wSettings(w); const path = full(s.note || C.paths.projects + '/MY Money.md');
    const L = S.extras.lists && S.extras.lists[path];
    if (!L) return { sub: rel(path), body: '<div class="empty">Загружаю…</div>' };
    if (L.missing) return { sub: rel(path), body: `<div class="empty">Заметка «${esc(rel(path))}» не найдена. Выбери другую в настройках (⚙).</div>` };
    const items = L.items.filter(i => s.showDone || !i.done);
    const tot = {}, open = {}; L.items.forEach(i => { tot[i.cur] = (tot[i.cur] || 0) + i.v; if (!i.done) open[i.cur] = (open[i.cur] || 0) + i.v; });
    const curs = Object.keys(tot);
    let b = `<div class="kpis">${curs.map(c => `<div class="kpi"><b>${money(tot[c], c)}</b><span>всего</span></div>${L.items.some(i => i.task) ? `<div class="kpi"><b>${money(open[c] || 0, c)}</b><span>осталось</span></div>` : ''}`).join('') || '<div class="kpi"><b>0</b><span>сумм не найдено</span></div>'}</div>`;
    b += items.map(i => i.task ? `<div class="task${i.done ? ' done' : ''}"><button class="cb" data-act="finToggle" data-w="${w.id}" data-l="${i.line}" title="Отметить"></button><div class="t"><div class="tx">${esc(i.text)}</div></div></div>` : `<div class="li" data-open="${esc(path)}"><span class="nm">${esc(i.text)}</span><small>${money(i.v, i.cur)}</small></div>`).join('');
    b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ строка: «наушники — 25k» (Enter)"></div>`;
    return { n: items.length, sub: `Из «${esc(L.title)}»`, body: b };
  },
  onAdd(w, v) { const s = wSettings(w); const path = full(s.note || C.paths.projects + '/MY Money.md'); const L = S.extras.lists[path]; const task = L && L.items.some(i => i.task); send({ type: 'appendLine', path, line: (task ? '- [ ] ' : '- ') + v }); toast('Добавлено'); }
});
ACT.finToggle = (a) => { const w = findWidget(a.dataset.w); const s = wSettings(w); const path = full(s.note || C.paths.projects + '/MY Money.md'); const L = S.extras.lists[path]; const it = L && L.items.find(i => i.line === +a.dataset.l); if (!it) return; send({ type: 'toggle', path, line: it.line, raw: it.raw }); it.done = !it.done; render(); };

defWidget('trading', {
  name: 'Трейдинг', icon: '📈', color: 'green', cat: 'Деньги и трейдинг', w: 8, desc: 'Журнал сделок из заметок: винрейт, результат, кривая, быстрая запись сделки',
  s: { folder: '', unit: 'R', project: '', last: 6 }, refreshOn: ['folder'],
  fields: [['folder', 'Папка со сделками', 'folder', null, 'Каждая сделка — заметка со свойствами: дата, инструмент, направление, результат, rr, сетап. Папка создастся при первой сделке.'], ['unit', 'Единица результата', 'select', [['R', 'R (риск)'], ['$', '$'], ['₽', '₽'], ['%', '%']]], ['project', 'Задачи из проекта', 'project'], ['last', 'Последних сделок в списке', 'number']],
  render(w) {
    const s = wSettings(w), st = wui(w.id);
    const dir = s.folder ? full(s.folder) : '';
    const T = dir && S.extras.trades && S.extras.trades[dir];
    const trades = T && T.trades ? T.trades : [];
    const fmt = v => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : '') + (Math.round(v * 100) / 100).toLocaleString('ru-RU') + (s.unit === '%' ? '%' : s.unit === 'R' ? 'R' : ' ' + s.unit);
    let b = '';
    if (!s.folder) b += `<div class="empty">Укажи в настройках (⚙) папку, где будут храниться сделки — например «${esc(C.paths.projects)}/Трейдинг/Сделки».</div>`;
    const res = trades.filter(t => t.result != null && !isNaN(t.result));
    const wins = res.filter(t => t.result > 0).length, sum = res.reduce((a, t) => a + t.result, 0);
    const monthKey = D.today.slice(0, 7), month = res.filter(t => t.date.startsWith(monthKey)).reduce((a, t) => a + t.result, 0);
    if (s.folder) {
      b += `<div class="kpis"><div class="kpi"><b>${trades.length}</b><span>сделок</span></div><div class="kpi"><b>${res.length ? Math.round(wins / res.length * 100) + '%' : '—'}</b><span>винрейт</span></div><div class="kpi ${sum >= 0 ? 'pos' : 'neg'}"><b>${fmt(sum)}</b><span>итого</span></div><div class="kpi ${month >= 0 ? 'pos' : 'neg'}"><b>${fmt(month)}</b><span>за месяц</span></div></div>`;
      if (res.length > 1) { let acc = 0; const pts = res.map(t => (acc += t.result)); const mn = Math.min(0, ...pts), mx = Math.max(0, ...pts), rg = mx - mn || 1; const W = 300, H = 60; const path = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * W).toFixed(1)},${(H - (v - mn) / rg * H).toFixed(1)}`).join(' '); const z = (H - (0 - mn) / rg * H).toFixed(1); b += `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${z}" y2="${z}" stroke="var(--line2)" stroke-dasharray="3 3"/><path d="${path}" fill="none" stroke="var(--${sum >= 0 ? 'green' : 'red'})" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="axis"><span>кривая результата</span><span>${res.length} сделок</span></div>`; }
      const last = trades.slice(-(+s.last || 6)).reverse();
      if (last.length) b += '<div class="grp" style="margin-top:10px">Последние</div>' + last.map(t => `<div class="li" data-open="${esc(t.path)}"><span class="ic">${/short|шорт|sell/i.test(t.side) ? '🔻' : /long|лонг|buy/i.test(t.side) ? '🔺' : '•'}</span><span class="nm">${esc(t.symbol || t.title)} <small>${esc(t.setup)}</small></span><small>${esc(t.date)}</small><small style="color:var(--${t.result > 0 ? 'green' : t.result < 0 ? 'red' : 'mut'});min-width:54px;text-align:right">${fmt(t.result)}</small></div>`).join('');
      else if (T && !T.missing) b += '<div class="empty">Сделок пока нет — запиши первую.</div>';
      if (st.form) b += `<div class="calform"><div class="row"><input class="inp" id="trS" placeholder="Инструмент (NQ, BTC…)" style="flex:1"><select class="sel" id="trD"><option value="long">Long</option><option value="short">Short</option></select><input class="inp" id="trR" type="number" step="0.01" placeholder="Результат, ${esc(s.unit)}" style="width:120px"></div><div class="row"><input class="inp" id="trRR" placeholder="RR" style="width:80px"><input class="inp" id="trSe" placeholder="Сетап / модель входа" style="flex:1"><input class="inp" type="date" id="trDt" value="${D.today}"></div><div class="row"><button class="btn pri sm" data-act="tradeSave" data-w="${w.id}">Записать сделку</button><button class="btn sec sm" data-act="wUi" data-w="${w.id}" data-k="form" data-v="1">Отмена</button></div></div>`;
      else b += `<div class="addrow"><button class="btn sec sm" data-act="wUi" data-w="${w.id}" data-k="form" data-v="1">+ сделка</button></div>`;
    }
    if (s.project) { const pt = openT().filter(t => t.path === full(s.project)); if (pt.length) b += `<div class="grp" style="margin-top:12px">Задачи · ${esc(s.project.split('/').pop().replace(/\.md$/, ''))}</div>` + pt.slice(0, 6).map(t => taskHTML(t, { noFile: 1 })).join(''); }
    return { n: trades.length || null, sub: s.folder ? 'Журнал: ' + esc(s.folder) : 'Журнал сделок', body: b };
  }
});
ACT.tradeSave = (a) => { const w = findWidget(a.dataset.w); const s = wSettings(w); const fields = { symbol: $('#trS').value.trim(), side: $('#trD').value, result: $('#trR').value, rr: $('#trRR').value.trim(), setup: $('#trSe').value.trim(), date: $('#trDt').value }; if (!fields.symbol) return $('#trS').focus(); send({ type: 'createTrade', folder: s.folder, fields }); wui(w.id).form = null; render(); };

/* ======================================================================
 * Свои виджеты
 * ====================================================================== */
defWidget('note', {
  name: 'Заметка', icon: '📄', color: 'blue', cat: 'Свои виджеты', w: 4, desc: 'Показывает любую заметку прямо на дашборде', s: { note: '' }, refreshOn: ['note'],
  fields: [['note', 'Заметка', 'note']],
  render(w) {
    const s = wSettings(w); if (!s.note) return { body: '<div class="empty">Выбери заметку в настройках (⚙).</div>' };
    const path = full(s.note), N = S.extras.notes && S.extras.notes[path];
    if (!N) return { body: '<div class="empty">Загружаю…</div>' };
    if (N.missing) return { body: `<div class="empty">Заметка «${esc(s.note)}» не найдена.</div>` };
    return { sub: `<a data-open="${esc(path)}" style="cursor:pointer">${esc(N.title)} ↗</a>`, body: `<div class="md md-embed" data-path="${esc(path)}">${N.html || '<p class="empty">Пустая заметка</p>'}</div>` };
  }
});
defWidget('links', {
  name: 'Быстрые ссылки', icon: '🔗', color: 'cyan', cat: 'Свои виджеты', w: 4, desc: 'Ссылки на сайты и заметки одним кликом', s: { items: 'Notion | https://notion.so\nЗадачи | ' + DEFAULT_TASKS_NOTE() },
  fields: [['items', 'Ссылки — по одной в строке: «Название | адрес или путь к заметке»', 'textarea']],
  render(w) {
    const s = wSettings(w);
    const rows = String(s.items || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(r => r[0]);
    return { body: '<div class="links">' + (rows.map(([l, t]) => { const url = /^(https?:|mailto:|obsidian:)/.test(t || ''); return `<div class="li" ${url ? `data-act="openUrl" data-href="${esc(t)}"` : `data-open="${esc(full(t || l).replace(/(\.md)?$/, '.md'))}"`}><span class="ic">${url ? '🌐' : '📄'}</span><span class="nm">${esc(l)}</span><small>${esc(url ? t.replace(/^https?:\/\//, '').split('/')[0] : '')}</small></div>`; }).join('') || '<div class="empty">Добавь ссылки в настройках (⚙).</div>') + '</div>' };
  }
});
function DEFAULT_TASKS_NOTE() { return '01 Задачи/Задачи.md'; }
ACT.openUrl = (a) => send({ type: 'openUrl', href: a.dataset.href });
const strHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const requested = new Set();
defWidget('text', {
  name: 'Текст', icon: '✍️', color: 'yellow', cat: 'Свои виджеты', w: 4, desc: 'Свой текст в Markdown: цитата, правила, напоминание', s: { text: '> Дисциплина — это мост между целями и результатом.' },
  fields: [['text', 'Текст (Markdown)', 'textarea']],
  render(w) {
    const s = wSettings(w), key = 'md:' + strHash(s.text || '');
    if (renderCache[key] === undefined) { if (!requested.has(key)) { requested.add(key); send({ type: 'render', key, md: s.text || '' }); } return { body: `<div class="md md-embed">${esc(s.text || '')}</div>` }; }
    return { body: `<div class="md md-embed">${renderCache[key]}</div>` };
  }
});
defWidget('list', {
  name: 'Список заметок', icon: '🗂', color: 'blue', cat: 'Свои виджеты', w: 4, desc: 'Заметки по фильтру: папка, тип, статус, тег',
  s: { folder: '', type: '', status: '', tag: '', sort: 'modified', limit: 10, view: 'list' },
  fields: [['folder', 'Папка', 'folder'], ['type', 'Свойство «тип» (например: книга, идея, цель)', 'text'], ['status', 'Свойство «статус»', 'text'], ['tag', 'Тег (#тег)', 'text'], ['sort', 'Сортировка', 'select', [['modified', 'по изменению'], ['created', 'по созданию'], ['title', 'по названию']]], ['view', 'Вид', 'select', [['list', 'список'], ['cards', 'карточки']]], ['limit', 'Сколько показывать', 'number']],
  render(w) {
    const s = wSettings(w), st = wui(w.id);
    let N = S.index.notes.filter(n => !n.tpl);
    if (s.folder) { const f = full(s.folder); N = N.filter(n => n.f === f || n.f.startsWith(f + '/')); }
    if (s.type) N = N.filter(n => n.type.toLowerCase() === s.type.toLowerCase());
    if (s.status) N = N.filter(n => n.status.toLowerCase() === s.status.toLowerCase());
    if (s.tag) { const t = s.tag.startsWith('#') ? s.tag : '#' + s.tag; N = N.filter(n => n.tags.includes(t)); }
    N = N.slice().sort((a, b) => s.sort === 'title' ? a.t.localeCompare(b.t) : s.sort === 'created' ? b.c - a.c : b.m - a.m);
    const lim = st.all ? 99999 : +s.limit || 10;
    const body = s.view === 'cards' ? `<div class="nl">${N.slice(0, lim).map(noteCard).join('')}</div>` : N.slice(0, lim).map(n => `<div class="li" data-open="${esc(n.p)}"><span class="ic">📄</span><span class="nm">${esc(n.t)}</span><small>${n.status ? esc(n.status) + ' · ' : ''}${fmtD(n.m)}</small></div>`).join('');
    const desc = [s.folder && '📁 ' + s.folder, s.type && 'тип: ' + s.type, s.status && 'статус: ' + s.status, s.tag && s.tag].filter(Boolean).join(' · ') || 'все заметки';
    return { n: N.length, sub: esc(desc), body: (body || '<div class="empty">Ничего не подходит под фильтр.</div>') + (N.length > lim ? `<button class="lnk" data-act="wMore" data-w="${w.id}">показать все ${N.length} →</button>` : '') };
  }
});

/* ======================================================================
 * Карточка виджета
 * ====================================================================== */
function cardHTML(w, opt) {
  opt = opt || {};
  const def = WT[w.type];
  if (!def) return `<section class="card" data-id="${esc(w.id)}" style="--c:var(--red)"><div class="chead"><h3><span class="dot"></span><span class="t">Неизвестный виджет «${esc(w.type)}»</span></h3><div class="ctl"><button data-act="wDel" data-id="${esc(w.id)}" title="Удалить">🗑</button></div></div><div class="body"><div class="empty">Этот тип виджета не найден — можно удалить.</div></div></section>`;
  let r;
  try { r = def.render(w, { page: !!opt.page }) || {}; } catch (e) { console.error(e); r = { body: '<div class="empty">Ошибка виджета: ' + esc(e.message) + '</div>' }; }
  const color = colorVar(w.color || def.color), icon = w.icon || '', title = w.title || def.name;
  const head = `<h3>${icon ? `<span class="ico">${esc(icon)}</span>` : '<span class="dot"></span>'}<span class="t">${esc(title)}</span>${r.n != null && r.n !== '' ? `<span class="n">${r.n}</span>` : ''}</h3>`;
  const hb = opt.page ? `<button class="hb" style="opacity:1" data-act="wSettings" data-id="${esc(w.id)}" title="Настроить">⚙</button>` : `<button class="hb" data-act="wCollapse" data-id="${esc(w.id)}" title="${w.collapsed ? 'Развернуть' : 'Свернуть'}">${w.collapsed ? '▸' : '▾'}</button><button class="hb" data-act="wSettings" data-id="${esc(w.id)}" title="Настроить виджет">⚙</button>`;
  const ctl = opt.page ? '' : `<div class="ctl"><button class="grip" title="Перетащить">⠿</button><button class="mv" data-act="wMove" data-id="${esc(w.id)}" data-d="-1" title="Выше">↑</button><button class="mv" data-act="wMove" data-id="${esc(w.id)}" data-d="1" title="Ниже">↓</button><button data-act="wSettings" data-id="${esc(w.id)}" title="Настройки">⚙</button><button data-act="wCollapse" data-id="${esc(w.id)}" title="Свернуть">${w.collapsed ? '▸' : '▾'}</button><button data-act="wFit" data-id="${esc(w.id)}" title="Высота по содержимому">⤢</button><button data-act="wHide" data-id="${esc(w.id)}" title="Скрыть">👁</button>${ui.confirm === 'w:' + w.id ? `<button class="warn" data-act="wDel" data-confirm="1" data-id="${esc(w.id)}">удалить?</button>` : `<button data-act="ask" data-then="wDel" data-key="w:${esc(w.id)}" data-id="${esc(w.id)}" title="Удалить виджет">🗑</button>`}</div>`;
  const cls = ['card']; if (opt.page) cls.push('pagecard'); if (w.collapsed && !opt.page) cls.push('collapsed'); if (r.nobox) cls.push('nobox');
  return `<section class="${cls.join(' ')}" style="--c:${color}" data-id="${esc(w.id)}">${opt.page ? '' : '<span class="rz" title="Изменить размер"></span>'}<div class="chead">${head}${hb}${ctl}</div>${r.sub && C.appearance.show.subtitles ? `<div class="sub">${r.sub}</div>` : ''}<div class="body">${r.body || ''}</div></section>`;
}

/* ======================================================================
 * Страницы-разделы (Входящие, Задачи…) — один большой виджет
 * ====================================================================== */
const PAGE_VIEWS = { inbox: 'inbox', tasks: 'tasks', projects: 'projects', calendar: 'calendar', habits: 'habits', notes: 'notes', library: 'books' };
function pageWidget(view) {
  const type = PAGE_VIEWS[view]; const def = WT[type];
  C.pages[view] = C.pages[view] || {};
  if (!C.pages[view].widget || C.pages[view].widget.type !== type) C.pages[view].widget = { id: 'page-' + view, type, title: '', icon: '', color: '', s: Object.assign({}, def.page || {}) };
  return C.pages[view].widget;
}
function pageViewHTML(view) {
  const w = pageWidget(view); const [t, ic] = VIEW_META[view] || [view, ''];
  const nav = C.nav.items.find(x => x.view === view);
  let extra = '';
  if (view === 'projects') extra = `<div style="margin-top:var(--gap)">${cardHTML(pageWidget('__ptasks'), { page: true })}</div>`;
  return `<div class="phead"><div><h1>${esc(nav ? nav.icon : ic)} ${esc(nav ? nav.label : t)}</h1></div><div class="r"><button class="btn sec sm" data-act="palette">⌕ Найти</button></div></div>${cardHTML(w, { page: true })}${extra}`;
}
PAGE_VIEWS.__ptasks = 'projectTasks';
function folderPageHTML() {
  let it = ui.route.path ? { icon: '📁', label: ui.route.path.split('/').pop(), target: rel(ui.route.path) } : C.nav.items.find(x => x.id === ui.route.id);
  if (!it) return '<div class="empty">Раздел не найден.</div>';
  const dir = full(it.target || '').replace(/\/$/, '');
  const subs = S.index.folders.filter(f => f.parent === dir);
  const N = S.index.notes.filter(n => n.f === dir && !n.tpl);
  const up = dir.includes('/') ? dir.split('/').slice(0, -1).join('/') : '';
  return `<div class="phead"><div><h1>${esc(it.icon)} ${esc(it.label)}</h1><div class="date">${ui.route.path && up ? `<a class="lnk" style="margin:0" data-act="folderOpen" data-p="${esc(up)}">← ${esc(up.split('/').pop())}</a> · ` : ''}${esc(rel(dir) || 'корень хранилища')}</div></div><div class="r"><button class="btn sec sm" data-act="folderGalaxy" data-p="${esc(dir)}">🌌 В галактике</button><button class="btn sec sm" data-act="folderNewSub" data-p="${esc(dir)}">+ Подпапка</button><button class="btn pri sm" data-act="folderNewNote" data-p="${esc(dir)}">+ Заметка</button></div></div>
  ${subs.length ? `<div class="grp">Папки</div><div class="spheres" style="margin-bottom:16px">${subs.map(f => `<button class="sph" data-act="folderOpen" data-p="${esc(f.path)}"><div class="e">📁</div><div class="l">${esc(f.name)}</div><div class="s">${f.count} ${plural(f.count, 'заметка', 'заметки', 'заметок')}${f.sub ? ' · ' + f.sub + ' ' + plural(f.sub, 'папка', 'папки', 'папок') : ''}</div></button>`).join('')}</div>` : ''}
  <div class="grp">Заметки · ${N.length}</div>${N.length ? `<div class="nl">${N.map(noteCard).join('')}</div>` : '<div class="empty">В этой папке пока нет заметок.</div>'}`;
}
ACT.folderOpen = (a) => go({ view: 'folder', path: a.dataset.p });
ACT.folderGalaxy = (a) => { go({ view: 'galaxy' }); setTimeout(() => GX.reveal('f:' + a.dataset.p, true), 60); };
ACT.folderNewNote = (a) => send({ type: 'createNote', folder: a.dataset.p || null, title: 'Новая заметка ' + new Date().toLocaleDateString('ru-RU') });
ACT.folderNewSub = (a) => { openModal({ title: 'Новая папка', body: F.text('name', 'Название', '', { ph: 'Например: Исследования' }), foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="folderNewSubOk">Создать</button>', onEnter: () => ACT.folderNewSubOk() }); ACT.folderNewSubOk = () => { const n = readForm($('#modal')).name.trim(); if (!n) return; closeModal(); send({ type: 'createFolder', parent: a.dataset.p, name: n }); }; };
function notePageHTML() {
  const it = C.nav.items.find(x => x.id === ui.route.id); if (!it) return '<div class="empty">Раздел не найден.</div>';
  const path = full(it.target || ''), N = S.extras.notes && S.extras.notes[path];
  const body = !N ? '<div class="empty">Загружаю…</div>' : N.missing ? `<div class="empty">Заметка «${esc(it.target)}» не найдена. Измени раздел в Настройках → Навигация.</div>` : `<div class="md md-embed" data-path="${esc(path)}">${N.html}</div>`;
  return `<div class="phead"><div><h1>${esc(it.icon)} ${esc(it.label)}</h1></div><div class="r"><button class="btn sec sm" data-open="${esc(path)}">✎ Править</button></div></div><div class="setsec">${body}</div>`;
}
