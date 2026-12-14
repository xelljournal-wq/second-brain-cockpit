/* ======================================================================
 * grid.js — Cockpit: дашборды, сетка виджетов, режим редактирования
 * ====================================================================== */
const ROWH = () => (C.layout.rowHeight || 10);
const GAPPX = () => (DENSITY[C.appearance.density] || DENSITY.normal).gap;
const COLLAPSED_ROWS = () => Math.ceil((parseInt((DENSITY[C.appearance.density] || DENSITY.normal).pad) * 2 + 24 + GAPPX()) / ROWH());
const effH = w => w.collapsed ? COLLAPSED_ROWS() : w.h;
let gridDrag = null;

function dashboardHTML() {
  const d = curDash(), A = C.appearance;
  const h = new Date().getHours();
  const hello = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  const dateStr = pd(D.today).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const open = D.tasks.filter(t => !t.done);
  const over = open.filter(t => t.due && t.due < D.today).length;
  const todayN = open.filter(t => t.due === D.today || (t.daily && t.dailyDate === D.today)).length + over;
  const inWork = D.projects.filter(p => p.status === 'в работе').length;
  const habOn = D.habits.keys.filter(k => D.habits.today[k]).length;
  const evToday = D.cal && D.cal.events ? D.cal.events.filter(e => ymd(new Date(e.start)) === D.today).length : 0;
  let html = '';
  html += `<div class="phead">${A.show.greeting ? `<div><h1>${hello}.</h1><div class="date ucf">${dateStr}</div></div>` : ''}<div class="r"><button class="btn sec sm" data-act="daily">${document.body.classList.contains('fog') ? '' : '🗓 '}Заметка дня</button><button class="btn ${ui.edit ? 'pri' : 'sec'} sm" data-act="editMode" title="${hkLabel(C.behavior.hotkeys.edit)}">${ui.edit ? '✓ Готово' : (document.body.classList.contains('fog') ? '' : '✎ ') + 'Настроить'}</button></div></div>`;
  if (A.show.chips) html += `<div class="chips"><span class="chip" style="--c:var(--orange)" data-act="goView" data-v="tasks"><i></i><b>${todayN}</b> на сегодня</span>${over ? `<span class="chip" style="--c:var(--red)" data-act="goView" data-v="tasks"><i></i><b>${over}</b> просрочено</span>` : ''}${D.cal && D.cal.status === 'ok' ? `<span class="chip" style="--c:var(--cyan)" data-act="goView" data-v="calendar"><i></i><b>${evToday}</b> ${plural(evToday, 'событие', 'события', 'событий')} сегодня</span>` : ''}${D.habits.keys.length ? `<span class="chip" style="--c:var(--green)" data-act="goView" data-v="habits"><i></i>привычки <b>${habOn}/${D.habits.keys.length}</b></span>` : ''}<span class="chip" style="--c:var(--blue)" data-act="goView" data-v="projects"><i></i><b>${inWork}</b> в работе</span><span class="chip" style="--c:var(--violet)" data-act="goView" data-v="inbox"><i></i><b>${D.inbox.length}</b> во входящих</span></div>`;
  // вкладки дашбордов
  html += `<div class="dtabs">${C.dashboards.map(x => `<div class="dtab${x.id === d.id ? ' on' : ''}" data-act="dash" data-id="${esc(x.id)}" data-dctx="${esc(x.id)}"><span>${esc(x.icon)}</span><span>${esc(x.name)}</span><span class="more" data-act="dashMenu" data-id="${esc(x.id)}" title="Действия">⋯</span></div>`).join('')}<button class="dtab" data-act="dashNew" title="Новый дашборд">＋</button><span class="sp"></span></div>`;
  // панель редактирования
  const hidden = d.widgets.filter(w => w.hidden);
  html += `<div class="tray"><button class="btn acc sm" data-act="wLibrary">＋ Виджет</button>${hidden.map(w => `<button class="add" data-act="wUnhide" data-id="${esc(w.id)}" title="Показать снова">👁 ${esc(w.title || (WT[w.type] || {}).name || w.type)}</button>`).join('')}<span class="sub">Тащи за любое место · ◢ — размер · ⚙ — настройки</span><span class="r"><label class="sub" style="display:flex;gap:6px;align-items:center">Колонок <select class="sel" data-act-change="dashCols" style="padding:4px 6px">${[6, 8, 10, 12, 16, 24].map(n => `<option${n === d.cols ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="tog sub" title="Блоки сами подтягиваются вверх, без пустот"><input type="checkbox" data-act-change="dashAuto"${d.autoCompact ? ' checked' : ''}><span class="knob"></span>Без пустот</label><button class="btn sec sm" data-act="gridCompact">⇡ Подтянуть</button><button class="btn sec sm" data-act="dashReset">Сбросить</button><button class="btn pri sm" data-act="editMode">Готово</button></span></div>`;
  html += `<div class="grid" id="grid">`;
  const vis = d.widgets.filter(w => !w.hidden);
  if (!vis.length) html += `<div class="empty" style="text-align:center;padding:60px 0">Дашборд пуст. <button class="btn pri sm" data-act="wLibrary">＋ Добавить виджет</button></div>`;
  vis.forEach(w => { html += cardHTML(w); });
  html += '</div>';
  return html;
}
ACT.goView = (a) => go({ view: a.dataset.v });
ACT.daily = () => send({ type: 'daily' });
ACT.editMode = () => { ui.edit = !ui.edit; ui.confirm = null; render(); };

/* ---------- геометрия ---------- */
const ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + effH(b) && b.y < a.y + effH(a);
function gridGeom() { const g = $('#grid'); const W = g.clientWidth; const cols = curDash().cols; const GAP = GAPPX(); return { g, W, cols, GAP, cw: (W + GAP) / cols }; }
function findSpot(it, others, cols) { for (let y = 0; y < 5000; y++) for (let x = 0; x + it.w <= cols; x++) { const t = { x, y, w: it.w, h: effH(it) || 10, collapsed: false }; if (!others.some(o => ov(t, o))) return { x, y }; } return { x: 0, y: 0 }; }
function gridResolve(fixedId) {
  const vis = curDash().widgets.filter(x => !x.hidden && x.x != null && x.y != null && effH(x) != null);
  let guard = 0, ch = true;
  while (ch && guard++ < 800) {
    ch = false; const srt = vis.slice().sort((a, b) => a.y - b.y || a.x - b.x);
    for (const a of srt) for (const b of srt) {
      if (a === b || !ov(a, b)) continue; let m, o;
      if (a.id === fixedId) { m = b; o = a; } else if (b.id === fixedId) { m = a; o = b; } else if (a.y < b.y || (a.y === b.y && a.x <= b.x)) { m = b; o = a; } else { m = a; o = b; }
      m.y = o.y + effH(o); ch = true;
    }
  }
}
function gridCompact() {
  const vis = curDash().widgets.filter(x => !x.hidden && x.y != null && effH(x) != null).sort((a, b) => a.y - b.y || a.x - b.x); const placed = [];
  vis.forEach(x => { while (x.y > 0 && !placed.some(o => ov(Object.assign({}, x, { y: x.y - 1 }), o))) x.y--; placed.push(x); });
}
function gridPlace() {
  const g = $('#grid'); if (!g) return;
  const d = curDash(); const { W, cw, cols, GAP } = gridGeom(); const ROW = ROWH();
  const stack = W < 700; g.classList.toggle('stack', stack);
  const vis = d.widgets.filter(x => !x.hidden); const cards = {}; g.querySelectorAll('.card[data-id]').forEach(c => cards[c.dataset.id] = c);
  if (stack) { vis.slice().sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0)).forEach((x, i) => { if (cards[x.id]) cards[x.id].style.order = i; }); return; }
  let changed = false; const fitted = [];
  vis.forEach(x => {
    x.w = clamp(x.w || 4, 1, cols);
    if (x.h == null && !x.collapsed) { const c = cards[x.id]; if (!c) return; c.style.transition = 'none'; c.style.width = (x.w * cw - GAP) + 'px'; c.style.height = 'auto'; x.h = clamp(Math.ceil((c.offsetHeight + GAP) / ROW), 4, 90); changed = true; if (x._fit) { fitted.push(x.id); delete x._fit; } }
  });
  vis.forEach(x => { if (x.x == null || x.y == null) { const p = findSpot(x, vis.filter(o => o !== x && o.x != null && o.y != null), cols); x.x = p.x; x.y = p.y; changed = true; } });
  vis.forEach(x => { if (x.x + x.w > cols) { x.x = Math.max(0, cols - x.w); changed = true; } });
  const sig = () => vis.map(x => x.x + ',' + x.y).join(';'); const before = sig();
  if (changed) gridResolve(fitted[0] || null);
  if (d.autoCompact) gridCompact();
  if (changed || sig() !== before) saveCfg();
  let bottom = 0;
  vis.forEach(x => { const c = cards[x.id]; if (!c) return; Object.assign(c.style, { left: (x.x * cw) + 'px', top: (x.y * ROW) + 'px', width: (x.w * cw - GAP) + 'px', height: (effH(x) * ROW - GAP) + 'px' }); bottom = Math.max(bottom, x.y + effH(x)); });
  g.style.height = (bottom * ROW + (ui.edit ? 160 : 0)) + 'px';
  requestAnimationFrame(() => vis.forEach(x => { if (cards[x.id]) cards[x.id].style.transition = ''; }));
}
function afterLayoutChange(fixedId) { gridResolve(fixedId); if (curDash().autoCompact) gridCompact(); saveCfg(); render(); }

/* ---------- перетаскивание и изменение размера ---------- */
document.addEventListener('pointerdown', e => {
  if (!ui.edit || e.button !== 0 || ui.route.view !== 'dashboard') return; const c = e.target.closest('#grid .card'); if (!c) return;
  const { g, cw } = gridGeom(); if (g.classList.contains('stack')) return;
  const rz = e.target.closest('.rz'); if (!rz && e.target.closest('.ctl button:not(.grip),select,input')) return;
  e.preventDefault(); const it = curDash().widgets.find(x => x.id === c.dataset.id); if (!it) return;
  const ph = document.createElement('div'); ph.className = 'ph'; g.appendChild(ph);
  const h0 = effH(it);
  gridDrag = { it, c, ph, g, cw, mode: rz ? 'rz' : 'mv', sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y, ow: it.w, oh: h0, nx: it.x, ny: it.y, nw: it.w, nh: h0, sy0: scrollY };
  c.classList.add('drag'); c.setPointerCapture(e.pointerId); movePh();
});
function movePh() { const d = gridDrag, ROW = ROWH(), GAP = GAPPX(); Object.assign(d.ph.style, { left: (d.nx * d.cw) + 'px', top: (d.ny * ROW) + 'px', width: (d.nw * d.cw - GAP) + 'px', height: (d.nh * ROW - GAP) + 'px' }); const need = (d.ny + d.nh) * ROW + 200; if (parseFloat(d.g.style.height) < need) d.g.style.height = need + 'px'; }
document.addEventListener('pointermove', e => {
  if (!gridDrag) return; const d = gridDrag, ROW = ROWH(), GAP = GAPPX(), cols = curDash().cols; const dx = e.clientX - d.sx, dy = e.clientY - d.sy + (scrollY - d.sy0);
  if (d.mode === 'mv') { d.nx = clamp(Math.round(d.ox + dx / d.cw), 0, cols - d.it.w); d.ny = Math.max(0, Math.round(d.oy + dy / ROW)); d.c.style.transform = `translate(${dx}px,${dy}px)`; }
  else { d.nw = clamp(Math.round(d.ow + dx / d.cw), 1, cols - d.it.x); d.nh = Math.max(4, Math.round(d.oh + dy / ROW)); d.c.style.width = Math.max(80, d.ow * d.cw - GAP + dx) + 'px'; d.c.style.height = Math.max(40, d.oh * ROW - GAP + dy) + 'px'; }
  movePh();
  if (e.clientY > innerHeight - 50) scrollBy(0, 18); else if (e.clientY < 50) scrollBy(0, -18);
});
function endGridDrag() {
  if (!gridDrag) return; const d = gridDrag; gridDrag = null; d.ph.remove(); d.c.classList.remove('drag'); d.c.style.transform = '';
  if (d.mode === 'mv') { d.it.x = d.nx; d.it.y = d.ny; } else { d.it.w = d.nw; if (d.it.collapsed) d.it.collapsed = false; d.it.h = d.nh; }
  afterLayoutChange(d.it.id);
}
document.addEventListener('pointerup', endGridDrag); document.addEventListener('pointercancel', endGridDrag);
addEventListener('resize', () => { if (S && !gridDrag && ui.route.view === 'dashboard') gridPlace(); });

/* ---------- действия с виджетами ---------- */
const wById = id => findWidget(id);
ACT.wCollapse = (a) => { const w = wById(a.dataset.id); if (!w) return; w.collapsed = !w.collapsed; if (!w.collapsed && w.h == null) w._fit = true; afterLayoutChange(w.id); };
ACT.wFit = (a) => { const w = wById(a.dataset.id); if (!w) return; w.h = null; w.collapsed = false; w._fit = true; render(); };
ACT.wHide = (a) => { const w = wById(a.dataset.id); if (!w) return; w.hidden = true; afterLayoutChange(); toast('Виджет скрыт — вернуть можно в панели сверху'); };
ACT.wUnhide = (a) => { const w = wById(a.dataset.id); if (!w) return; w.hidden = false; w.x = w.y = null; w.h = null; saveCfg(); render(); };
ACT.wDel = (a) => { const d = curDash(); d.widgets = d.widgets.filter(x => x.id !== a.dataset.id); ui.confirm = null; afterLayoutChange(); toast('Виджет удалён'); };
ACT.wMove = (a) => {
  const d = curDash(); const vis = d.widgets.filter(x => !x.hidden).sort((p, q) => (p.y ?? 0) - (q.y ?? 0) || (p.x ?? 0) - (q.x ?? 0));
  const i = vis.findIndex(x => x.id === a.dataset.id), j = i + (+a.dataset.d); if (i < 0 || j < 0 || j >= vis.length) return;
  const A = vis[i], B = vis[j]; [A.x, B.x] = [B.x, A.x]; [A.y, B.y] = [B.y, A.y]; afterLayoutChange(A.id);
};
ACT.gridCompact = () => { gridCompact(); saveCfg(); render(); };
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.actChange; if (!k) return;
  const d = curDash();
  if (k === 'dashCols') { const old = d.cols, n = +e.target.value; d.widgets.forEach(w => { w.x = w.x == null ? null : Math.round(w.x * n / old); w.w = clamp(Math.round(w.w * n / old), 1, n); }); d.cols = n; afterLayoutChange(); }
  if (k === 'dashAuto') { d.autoCompact = e.target.checked; if (d.autoCompact) gridCompact(); saveCfg(); render(); }
});

/* ---------- библиотека виджетов ---------- */
ACT.wLibrary = () => {
  const cats = WCATS.map(cat => { const items = Object.entries(WT).filter(([, d]) => d.cat === cat); if (!items.length) return ''; return `<div class="libcat">${esc(cat)}</div><div class="lib">${items.map(([t, d]) => `<button class="libi" style="--c:${colorVar(d.color)}" data-act="wAdd" data-t="${t}"><span class="ic">${d.icon}</span><span><b>${esc(d.name)}</b><span>${esc(d.desc || '')}</span></span></button>`).join('')}</div>`; }).join('');
  openModal({ title: 'Добавить виджет', wide: true, body: cats, foot: '<span class="sub l">Один тип можно добавить несколько раз — с разными настройками</span><button class="btn sec" data-act="modalClose">Закрыть</button>' });
};
ACT.wAdd = (a) => {
  const t = a.dataset.t, def = WT[t], d = curDash();
  const w = { id: uid(t), type: t, title: '', icon: '', color: '', x: null, y: null, w: Math.min(def.w || 4, d.cols), h: null, hidden: false, collapsed: false, s: {} };
  const vis = d.widgets.filter(x => !x.hidden && x.y != null);
  const p = findSpot(Object.assign({}, w, { h: 20 }), vis, d.cols); w.x = p.x; w.y = p.y;
  d.widgets.push(w); closeModal(); ui.edit = true; saveCfg(def.refreshOn ? true : false); render(); toast('Виджет «' + def.name + '» добавлен');
  if (def.fields && def.fields.some(f => ['note', 'folder'].includes(f[2])) && !Object.keys(def.s).every(k => def.s[k])) setTimeout(() => ACT.wSettings({ dataset: { id: w.id } }), 150);
};

/* ---------- настройки виджета ---------- */
function fieldHTML(f, val) {
  const [k, label, type, opts, hint] = f, key = 's.' + k, o = hint ? { hint } : {};
  if (type === 'select') return F.select(key, label, val, opts, o);
  if (type === 'toggle') return F.toggle(key, label, !!val && val !== '0', o);
  if (type === 'number') return F.text(key, label, val, Object.assign({ type: 'number' }, o));
  if (type === 'textarea') return `<div class="field"><label>${esc(label)}</label><textarea class="inp" data-f="${key}" rows="5" style="resize:vertical;font-family:var(--mono)">${esc(val || '')}</textarea>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
  if (type === 'note') return F.text(key, label, val, Object.assign({ list: 'notesDL', ph: 'начни печатать название…' }, o));
  if (type === 'folder') return F.select(key, label, val, folderOptions(true), o);
  if (type === 'project') return F.select(key, label, val, [['', '— все проекты —']].concat(D.projects.map(p => [rel(p.path), p.name])), o);
  if (type === 'sphere') return F.select(key, label, val, [['', '— все —']].concat(D.spheres.map(s => [s.name, s.name])), o);
  return F.text(key, label, val, o);
}
ACT.wSettings = (a) => {
  const w = wById(a.dataset.id); if (!w) return; const def = WT[w.type]; if (!def) return;
  const s = wSettings(w), isPage = w.id.startsWith('page-'), d = curDash();
  let body = `<div class="frow">${F.text('title', 'Название', w.title, { ph: def.name })}${F.icon('icon', 'Иконка (вместо точки)', w.icon)}</div>${F.color('color', 'Цвет', w.color, true)}`;
  if (!isPage) body += `<div class="field"><label>Ширина</label><div class="seg">${[[Math.round(d.cols / 4), '¼'], [Math.round(d.cols / 3), '⅓'], [Math.round(d.cols / 2), '½'], [Math.round(d.cols * 2 / 3), '⅔'], [d.cols, 'вся']].map(([v, l]) => `<button type="button" class="${w.w === v ? 'on' : ''}" data-act="wWidth" data-id="${esc(w.id)}" data-v="${v}">${l}</button>`).join('')}<button type="button" data-act="wFitM" data-id="${esc(w.id)}">↕ высота по содержимому</button></div></div>`;
  if (def.fields.length) body += `<div class="libcat" style="margin-top:6px">Содержимое</div>` + def.fields.map(f => fieldHTML(f, s[f[0]])).join('');
  body += noteDatalist();
  openModal({
    title: 'Виджет: ' + (w.title || def.name), body,
    left: '<button class="btn ghost sm" data-act="wResetS">Сбросить настройки</button>',
    foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="wSaveS">Сохранить</button>',
    onEnter: () => ACT.wSaveS()
  });
  ACT.wSaveS = () => {
    const v = readForm($('#modal')); const before = JSON.stringify(w.s || {});
    w.title = (v.title || '').trim(); w.icon = (v.icon || '').trim(); w.color = v.color || '';
    w.s = Object.assign({}, w.s);
    def.fields.forEach(f => { const k = f[0]; let x = v['s.' + k]; if (x === undefined) return; if (f[2] === 'number') x = x === '' ? def.s[k] : +x; if (f[2] === 'toggle') x = !!x; if (f[2] === 'select' && typeof def.s[k] === 'number') x = +x; w.s[k] = x; });
    const needRefresh = (def.refreshOn || []).some(k => JSON.stringify((JSON.parse(before) || {})[k]) !== JSON.stringify(w.s[k]));
    if (w.h != null && !isPage) { w.h = null; w._fit = true; }
    closeModal(); saveCfg(needRefresh); render(); toast('Сохранено');
  };
  ACT.wResetS = () => { w.s = {}; w.title = ''; w.icon = ''; w.color = ''; closeModal(); saveCfg(true); render(); toast('Настройки виджета сброшены'); };
};
ACT.wWidth = (a) => { const w = wById(a.dataset.id); if (!w) return; w.w = clamp(+a.dataset.v, 1, curDash().cols); a.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === a)); afterLayoutChange(w.id); };
ACT.wFitM = (a) => { const w = wById(a.dataset.id); if (!w) return; w.h = null; w._fit = true; w.collapsed = false; render(); toast('Высота подогнана'); };

/* ---------- управление дашбордами ---------- */
ACT.dashMenu = (a, e) => {
  const d = C.dashboards.find(x => x.id === a.dataset.id); if (!d) return; const i = C.dashboards.indexOf(d);
  const r = a.getBoundingClientRect();
  openMenu(r.left, r.bottom + 4, [
    { icon: '✎', label: 'Название, иконка, колонки…', run: () => dashEdit(d) },
    { icon: '⧉', label: 'Дублировать', run: () => { const c = clone(d); c.id = uid('d'); c.name = d.name + ' (копия)'; c.widgets.forEach(w => w.id = uid(w.type)); C.dashboards.splice(i + 1, 0, c); saveCfg(); go({ view: 'dashboard', id: c.id }); } },
    { icon: '←', label: 'Сдвинуть влево', run: () => { if (i > 0) { C.dashboards.splice(i, 1); C.dashboards.splice(i - 1, 0, d); saveCfg(); render(); } } },
    { icon: '→', label: 'Сдвинуть вправо', run: () => { if (i < C.dashboards.length - 1) { C.dashboards.splice(i, 1); C.dashboards.splice(i + 1, 0, d); saveCfg(); render(); } } },
    { icon: '★', label: 'Добавить в боковое меню', run: () => { C.nav.items.push({ id: uid('n'), type: 'dashboard', target: d.id, label: d.name, icon: d.icon, hidden: false, pinned: true }); saveCfg(); renderSide(); toast('Добавлено в избранное'); } },
    { icon: '↺', label: 'Сбросить к стандартному', run: () => dashResetConfirm(d) },
    '-',
    { icon: '🗑', label: 'Удалить дашборд', danger: true, run: () => {
      if (C.dashboards.length < 2) return toast('Нельзя удалить последний дашборд');
      openModal({ title: 'Удалить дашборд «' + d.name + '»?', body: '<p class="sub" style="font-size:13px">Удалится только раскладка виджетов. Заметки, задачи и файлы останутся на месте.</p>', foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn danger" data-act="dashDelOk">Удалить</button>' });
      ACT.dashDelOk = () => { C.dashboards = C.dashboards.filter(x => x !== d); C.nav.items = C.nav.items.filter(x => !(x.type === 'dashboard' && x.target === d.id)); if (C.activeDashboard === d.id) C.activeDashboard = C.dashboards[0].id; closeModal(); saveCfg(); render(); toast('Дашборд удалён'); };
    } }
  ]);
};
document.addEventListener('contextmenu', e => { const t = e.target.closest('[data-dctx]'); if (!t) return; e.preventDefault(); ACT.dashMenu({ dataset: { id: t.dataset.dctx }, getBoundingClientRect: () => ({ left: e.clientX, bottom: e.clientY }) }); });
function dashEdit(d) {
  openModal({ title: 'Дашборд', body: `<div class="frow">${F.text('name', 'Название', d.name)}${F.icon('icon', 'Иконка', d.icon)}</div>${F.select('cols', 'Колонок в сетке', d.cols, [6, 8, 10, 12, 16, 24].map(n => [n, n + (n === 12 ? ' (стандарт)' : '')]))}${F.toggle('auto', 'Без пустот — блоки сами подтягиваются вверх', d.autoCompact)}`, foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="dashEditOk">Сохранить</button>', onEnter: () => ACT.dashEditOk() });
  ACT.dashEditOk = () => {
    const v = readForm($('#modal')); d.name = v.name.trim() || d.name; d.icon = v.icon.trim() || d.icon;
    const n = +v.cols; if (n !== d.cols) { const old = d.cols; d.widgets.forEach(w => { w.x = w.x == null ? null : Math.round(w.x * n / old); w.w = clamp(Math.round(w.w * n / old), 1, n); }); d.cols = n; }
    d.autoCompact = !!v.auto; if (d.autoCompact) gridCompact();
    C.nav.items.forEach(x => { if (x.type === 'dashboard' && x.target === d.id) { x.label = d.name; x.icon = d.icon; } });
    closeModal(); saveCfg(); render();
  };
}
ACT.dashNew = () => {
  const P = S.presets || {};
  openModal({ title: 'Новый дашборд', wide: true, body: `${F.text('name', 'Название', '', { ph: 'Например: Учёба' })}<div class="libcat">Начать с шаблона</div><div class="lib">${Object.entries(P).map(([k, p]) => `<button class="libi" style="--c:var(--acc)" data-act="dashNewOk" data-k="${k}"><span class="ic">${esc(p.icon)}</span><span><b>${esc(p.name)}</b><span>${p.widgets.map(w => (WT[w.type] || {}).name).filter(Boolean).join(', ')}</span></span></button>`).join('')}<button class="libi" style="--c:var(--blue)" data-act="dashNewOk" data-k="__copy"><span class="ic">⧉</span><span><b>Копия текущего</b><span>${esc(curDash().name)}</span></span></button></div>`, foot: '<button class="btn sec" data-act="modalClose">Отмена</button>' });
};
ACT.dashNewOk = (a) => {
  const name = readForm($('#modal')).name.trim(); const k = a.dataset.k; let d;
  if (k === '__copy') { d = clone(curDash()); d.widgets.forEach(w => w.id = uid(w.type)); d.name = name || d.name + ' (копия)'; }
  else { const p = S.presets[k]; d = { name: name || p.name, icon: p.icon, cols: 12, autoCompact: true, preset: k, widgets: clone(p.widgets).map(w => Object.assign(w, { id: uid(w.type) })) }; }
  d.id = uid('d'); C.dashboards.push(d); closeModal(); saveCfg(true); go({ view: 'dashboard', id: d.id }); toast('Дашборд «' + d.name + '» создан');
};
function dashResetConfirm(d) {
  openModal({ title: 'Сбросить «' + d.name + '»?', body: '<p class="sub" style="font-size:13px">Раскладка и настройки виджетов этого дашборда вернутся к стандартным. Данные не затрагиваются.</p>', foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn danger" data-act="dashResetOk">Сбросить</button>' });
  ACT.dashResetOk = () => {
    const def = (S.defaults.dashboards || []).find(x => x.id === d.id);
    const p = S.presets[d.preset] || (def ? null : S.presets.daily);
    d.widgets = clone(def && !d.preset ? def.widgets : p.widgets).map(w => Object.assign(w, { id: uid(w.type) }));
    d.cols = 12; d.autoCompact = true; closeModal(); saveCfg(true); render(); toast('Дашборд сброшен');
  };
}
ACT.dashReset = () => dashResetConfirm(curDash());
