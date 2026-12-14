/* ======================================================================
 * core.js — состояние, связь с плагином, оформление, навигация, окна
 * ====================================================================== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const m = n % 10; return n > 10 && n < 20 ? c : m > 1 && m < 5 ? b : m == 1 ? a : c; };
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const uid = p => (p || 'x') + '-' + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = o => JSON.parse(JSON.stringify(o));
const fmtD = t => { const d = new Date(t); return d.getDate() + ' ' + MON[d.getMonth()]; };
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const BOOT = window.SB_BOOT || {};

const send = m => parent.postMessage(Object.assign({ src: 'sb-app' }, m), '*');

/* ---------- состояние ---------- */
let S = null;          // { home, index, extras, config, defaults, presets, meta }
let C = null;          // конфиг (рабочая копия — меняется в приложении и сохраняется в плагин)
let D = null;          // S.home — задачи, привычки, проекты…
let pending = null;    // свежие данные, пришедшие во время редактирования
const ui = { route: { view: 'dashboard' }, edit: false, confirm: null, editing: null, w: {}, notePath: null, note: null, noteEdit: false, setTab: 'appearance' };
const wui = id => (ui.w[id] = ui.w[id] || {});
const ACT = {};        // обработчики data-act, их регистрируют модули

let saveT = null;
function saveCfg(refresh) {
  clearTimeout(saveT);
  saveT = setTimeout(() => send({ type: 'cfg', config: C, refresh: !!refresh }), refresh ? 0 : 250);
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1800); }
function confirmNeeded() { return C.behavior.confirmDelete !== false; }

/* ---------- оформление ---------- */
const THEMES = {
  space: { name: 'Космос', bg: '#060607', bg2: '#0b0b0e', side: '#08080a', card: 'rgba(255,255,255,.028)', solid: '#111114', pop: '#141418', dark: true },
  graphite: { name: 'Графит', bg: '#111214', bg2: '#16171a', side: '#0e0f11', card: 'rgba(255,255,255,.035)', solid: '#1a1b1e', pop: '#1d1e22', dark: true },
  oled: { name: 'OLED чёрная', bg: '#000', bg2: '#050505', side: '#000', card: 'rgba(255,255,255,.04)', solid: '#0b0b0b', pop: '#111', dark: true },
  midnight: { name: 'Полночь', bg: '#070a12', bg2: '#0b1020', side: '#060914', card: 'rgba(140,170,255,.04)', solid: '#0f1526', pop: '#121a2e', dark: true },
  fog: { name: 'Обсидиан · туман', bg: '#050505', bg2: '#0a0a0a', side: 'rgba(5,5,5,.35)', card: 'transparent', solid: '#0e0e0e', pop: '#121212', dark: true, sky: true },
  light: { name: 'Светлая', bg: '#f4f3ef', bg2: '#fbfaf7', side: '#ecebe6', card: '#ffffff', solid: '#ffffff', pop: '#ffffff', dark: false }
};
const PALETTES = {
  neon: { name: 'Неон', c: { orange: '#ff7a2f', green: '#2fe07a', blue: '#4b8df8', violet: '#a855f7', pink: '#f472b6', yellow: '#fbbf24', red: '#ff5a5a', cyan: '#22d3ee' } },
  soft: { name: 'Пастель', c: { orange: '#f6a77a', green: '#7fd6a4', blue: '#8fb3f5', violet: '#bfa3f2', pink: '#f3a8cb', yellow: '#f2d17d', red: '#f28b8b', cyan: '#86d9e6' } },
  nature: { name: 'Природа', c: { orange: '#e0904a', green: '#68b36b', blue: '#4f8fa8', violet: '#8c7bb8', pink: '#c9809b', yellow: '#d4b45a', red: '#c95f4f', cyan: '#5fb3a8' } },
  mono: { name: 'Монохром', c: { orange: '#d9d6d0', green: '#bdbab4', blue: '#a3a09a', violet: '#8c8983', pink: '#c9c6c0', yellow: '#e6e3dd', red: '#ff6b6b', cyan: '#b0ada7' } }
};
const COLORS = ['orange', 'green', 'blue', 'violet', 'pink', 'yellow', 'red', 'cyan'];
const COLOR_NAMES = { orange: 'Оранжевый', green: 'Зелёный', blue: 'Синий', violet: 'Фиолетовый', pink: 'Розовый', yellow: 'Жёлтый', red: 'Красный', cyan: 'Бирюзовый' };
const FONTS = {
  system: ['Системный', '-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif'],
  inter: ['Inter', '"Inter","SF Pro Text",-apple-system,"Segoe UI",sans-serif'],
  rounded: ['Скруглённый', 'ui-rounded,"SF Pro Rounded","Nunito",-apple-system,sans-serif'],
  serif: ['С засечками', '"Iowan Old Style","Charter","Georgia",serif'],
  geist: ['Geist — тонкий', '"Geist",-apple-system,"Inter",sans-serif'],
  mono: ['Моноширинный', 'ui-monospace,"SF Mono","JetBrains Mono",Menlo,monospace']
};
const DENSITY = { compact: { pad: '11px', rowp: '3px', gap: 10 }, normal: { pad: '16px', rowp: '6px', gap: 14 }, comfortable: { pad: '20px', rowp: '9px', gap: 18 } };
const colorVar = c => !c ? 'var(--acc)' : COLORS.includes(c) ? 'var(--' + c + ')' : c;
const inkFor = hex => { const m = String(hex).replace('#', ''); if (m.length < 6) return '#111'; const [r, g, b] = [0, 2, 4].map(i => parseInt(m.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111' : '#fff'; };

function applyAppearance() {
  const A = C.appearance, L = C.layout, r = document.documentElement.style, b = document.body;
  const th = THEMES[A.theme] || THEMES.space;
  const pal = (PALETTES[A.palette] || PALETTES.neon).c;
  const dark = th.dark;
  const set = (k, v) => r.setProperty(k, v);
  set('--bg', th.bg); set('--bg2', th.bg2); set('--side', th.side); set('--card', th.card); set('--card-solid', th.solid); set('--pop', th.pop);
  set('--line', dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'); set('--line2', dark ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.18)');
  set('--f1', dark ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.025)'); set('--f2', dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'); set('--f3', dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.085)');
  set('--txt', dark ? '#e9e9e9' : '#1c1c1c'); set('--ink', dark ? '#fff' : '#000'); set('--mut', dark ? '#8b8b8b' : '#6b6965'); set('--dim', dark ? '#5d5d5d' : '#a3a09b');
  set('--inv', dark ? '#efefef' : '#1c1c1c'); set('--inv-ink', dark ? '#111' : '#fff');
  set('--shadow', dark ? '0 20px 60px rgba(0,0,0,.55)' : '0 16px 50px rgba(0,0,0,.14)');
  for (const k of COLORS) set('--' + k, pal[k]);
  set('--acc', A.accent || '#ff7a2f'); set('--acc-ink', inkFor(A.accent || '#ff7a2f'));
  set('--font', (FONTS[A.font] || FONTS.system)[1]);
  set('--fs', A.fontSize + 'px');
  set('--mono', A.font === 'geist' ? '"Geist Mono",ui-monospace,Menlo,monospace' : 'ui-monospace,SFMono-Regular,Menlo,monospace');
  if (th.sky) { set('--txt', '#e6e6e6'); set('--ink', '#f0f0f0'); set('--mut', 'rgba(230,230,230,.62)'); set('--dim', 'rgba(230,230,230,.4)'); set('--line', 'rgba(230,230,230,.12)'); set('--line2', 'rgba(230,230,230,.24)'); set('--inv', '#e8e8e8'); set('--inv-ink', '#0b0b0b');
    /* туман: строго ч/б — все цвета палитры и акцент превращаем в оттенки серого */
    const GR = { orange: '#e6e6e6', green: '#cfcfcf', blue: '#b5b5b5', violet: '#9c9c9c', pink: '#c2c2c2', yellow: '#dadada', red: '#ffffff', cyan: '#a8a8a8' };
    for (const k of COLORS) set('--' + k, GR[k]); set('--acc', '#ffffff'); set('--acc-ink', '#0b0b0b'); }
  set('--r', A.radius + 'px'); set('--rs', Math.max(0, Math.round(A.radius * 0.65)) + 'px');
  const dn = DENSITY[A.density] || DENSITY.normal; set('--pad', dn.pad); set('--rowp', dn.rowp); set('--gap', dn.gap + 'px');
  set('--side-w', L.sidebarWidth + 'px'); set('--content-w', L.contentWidth + 'px'); set('--drawer-w', L.drawerWidth + 'px');
  b.classList.toggle('light', !dark);
  b.classList.toggle('glow', !!A.glow && dark);
  b.classList.toggle('anim-off', A.animations === 'off');
  b.classList.toggle('anim-reduced', A.animations === 'reduced');
  b.classList.toggle('side-collapsed', !!L.sidebarCollapsed);
  b.classList.toggle('side-right', L.sidebarSide === 'right');
  b.classList.toggle('no-sub', !A.show.subtitles);
  b.classList.toggle('fog', !!th.sky);
  try { b.classList.toggle('is-mobile', !!(S && S.meta && S.meta.mobile) || /iPhone|iPad|Android/i.test(navigator.userAgent)); } catch (e) { }
  try { SKY.sync(); } catch (e) { }
}

/* ---------- горячие клавиши ---------- */
function keyName(e) {
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  const map = { Backslash: '\\', Slash: '/', Period: '.', Comma: ',', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Minus: '-', Equal: '=', Space: 'Space', Enter: 'Enter', Escape: 'Esc', Backquote: '`' };
  return map[e.code] || (e.key && e.key.length === 1 ? e.key.toUpperCase() : e.key);
}
function hotkeyOf(e) {
  const k = keyName(e); if (!k || ['Meta', 'Control', 'Shift', 'Alt'].includes(e.key)) return null;
  const parts = []; if (IS_MAC ? e.metaKey : e.ctrlKey) parts.push('Mod'); if (IS_MAC && e.ctrlKey) parts.push('Ctrl'); if (e.altKey) parts.push('Alt'); if (e.shiftKey) parts.push('Shift');
  parts.push(k); return parts.join('+');
}
const hkLabel = s => !s ? '—' : String(s).split('+').map(p => p === 'Mod' ? (IS_MAC ? '⌘' : 'Ctrl') : p === 'Shift' ? '⇧' : p === 'Alt' ? (IS_MAC ? '⌥' : 'Alt') : p === 'Ctrl' ? '⌃' : p).join(IS_MAC ? '' : '+');
const HOTKEY_ACTIONS = {
  palette: ['Command Center (поиск и команды)', () => send({ type: 'palette' })],
  capture: ['Быстрая запись во входящие', () => send({ type: 'palette', text: '! ' })],
  sidebar: ['Свернуть / развернуть боковую панель', () => { C.layout.sidebarCollapsed = !C.layout.sidebarCollapsed; saveCfg(); applyAppearance(); renderSide(); if (GX.active) GX.resize(); }],
  edit: ['Режим редактирования (дашборд / галактика)', () => { if (ui.route.view === 'galaxy') GX.toggleEdit(); else if (ui.route.view === 'dashboard') { ui.edit = !ui.edit; render(); } }],
  galaxy: ['Открыть галактику', () => go({ view: 'galaxy' })],
  dashboard: ['Открыть Cockpit', () => go({ view: 'dashboard' })]
};

/* ---------- навигация ---------- */
const VIEW_META = { dashboard: ['Cockpit', '🧠'], galaxy: ['Галактика', '🌌'], inbox: ['Входящие', '📥'], tasks: ['Задачи', '✅'], projects: ['Проекты', '🚀'], calendar: ['Календарь', '📅'], habits: ['Привычки', '🔥'], notes: ['Заметки', '📝'], library: ['Книги и курсы', '📚'], settings: ['Настройки', '⚙️'], folder: ['Папка', '📁'], page: ['Страница', '📄'] };
function go(route, opts) {
  opts = opts || {};
  if (ui.edit && route.view !== ui.route.view) ui.edit = false;
  ui.route = Object.assign({}, route);
  if (route.view === 'dashboard' && route.id && C.dashboards.find(d => d.id === route.id)) { C.activeDashboard = route.id; }
  if (route.view !== 'settings') { C.last = { view: route.view, id: route.id || null, path: route.path || null }; saveCfg(); }
  document.body.classList.remove('side-open');
  render();
  if (!opts.keepScroll) window.scrollTo(0, 0);
}
function navCount(x) {
  if (!D || !C.appearance.show.counts) return '';
  const v = x.view || x.type;
  if (v === 'inbox') return D.inbox.length ? `<span class="cnt hot">${D.inbox.length}</span>` : '';
  if (v === 'tasks') { const n = D.tasks.filter(t => !t.done && t.due && t.due <= D.today).length; return n ? `<span class="cnt hot">${n}</span>` : ''; }
  if (v === 'projects') { const n = D.projects.filter(p => p.status === 'в работе').length; return n ? `<span class="cnt">${n}</span>` : ''; }
  if (v === 'habits') { const k = D.habits.keys; return k.length ? `<span class="cnt">${k.filter(x => D.habits.today[x]).length}/${k.length}</span>` : ''; }
  return '';
}
function isActive(x) {
  const r = ui.route;
  if (x.type === 'view') return r.view === x.view && !(r.view === 'dashboard' && false);
  if (x.type === 'folder' || x.type === 'note') return (r.view === 'folder' || r.view === 'page') && r.id === x.id;
  if (x.type === 'dashboard') return r.view === 'dashboard' && C.activeDashboard === x.target && r.id === x.target;
  return false;
}
function navRow(x, opt) {
  opt = opt || {};
  return `<div class="ni-row${isActive(x) ? ' on' : ''}" data-act="nav" data-id="${esc(x.id)}" title="${esc(x.label)}" ${opt.ctx ? 'data-ctx="nav"' : ''}><span class="ic">${navIcon(x)}</span><span class="lbl">${esc(x.label)}</span>${navCount(x)}</div>`;
}
function renderSide() {
  const items = C.nav.items.filter(x => !x.hidden);
  const pinned = items.filter(x => x.pinned);
  const rest = items.filter(x => !x.pinned);
  const name = S && S.meta ? S.meta.vault : '';
  let h = `<div class="brand"><span class="logo">${document.body.classList.contains('fog') ? '<svg viewBox="0 0 100 100" width="22" height="22" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M47 14c-9-6-22-3-26 7-9 1-14 10-11 18-6 5-6 15 0 20-3 9 3 18 12 19 4 9 15 12 25 7"/><path d="M53 14c9-6 22-3 26 7 9 1 14 10 11 18 6 5 6 15 0 20 3 9-3 18-12 19-4 9-15 12-25 7"/><circle cx="50" cy="50" r="11" fill="#000"/><path d="M20 50h19M61 50h19" stroke-width="3.5"/></svg>' : '🧠'}</span><span class="nm"><b>${esc(name && name !== 'Второй мозг' ? name : 'Второй мозг')}</b><span>${S && S.meta ? (S.index.notes.length + ' ' + plural(S.index.notes.length, 'заметка', 'заметки', 'заметок')) : ''}</span></span><button class="ibtn" data-act="toggleSide" title="Свернуть панель (${hkLabel(C.behavior.hotkeys.sidebar)})">${C.layout.sidebarCollapsed ? '»' : '«'}</button></div>`;
  h += `<div class="side-actions"><button class="sbtn" data-act="palette" title="Command Center"><span>⌕</span><span class="lbl">Поиск и команды</span><span class="kbd">${hkLabel(C.behavior.hotkeys.palette)}</span></button><button class="sbtn" data-act="quickCapture" title="Быстрая запись"><span>＋</span><span class="lbl">Быстрая запись</span><span class="kbd">${hkLabel(C.behavior.hotkeys.capture)}</span></button></div>`;
  h += '<nav class="snav">';
  if (pinned.length) h += `<div class="sgrp">Избранное</div>` + pinned.map(x => navRow(x, { ctx: 1 })).join('');
  h += `<div class="sgrp">Разделы<button data-act="navAdd" title="Добавить раздел или ссылку">＋</button></div>`;
  rest.forEach(x => {
    h += navRow(x, { ctx: 1 });
    if (x.type === 'view' && x.view === 'dashboard' && C.dashboards.length > 1 && !C.layout.sidebarCollapsed) {
      h += '<div class="ni-sub">' + C.dashboards.map(d => `<div class="ni-row${ui.route.view === 'dashboard' && C.activeDashboard === d.id ? ' on' : ''}" data-act="dash" data-id="${esc(d.id)}"><span class="ic">${esc(d.icon)}</span><span class="lbl">${esc(d.name)}</span></div>`).join('') + '</div>';
    }
  });
  h += '</nav>';
  h += `<div class="side-foot">${navRow({ id: '__settings', type: 'view', view: 'settings', label: 'Настройки', icon: '⚙️' })}<button class="ibtn${S && S.meta && S.meta.appMode ? ' on' : ''}" data-act="appMode" title="Режим приложения: спрятать панели Obsidian">⛶</button></div>`;
  $('#side').innerHTML = h;
  const r = ui.route, vm = VIEW_META[r.view] || ['', ''];
  let title = vm[0];
  if (r.view === 'dashboard') { const d = curDash(); if (d) title = d.name; }
  if ((r.view === 'folder' || r.view === 'page') && r.id) { const it = C.nav.items.find(x => x.id === r.id); if (it) title = it.label; }
  $('#topbar').innerHTML = `<button class="ibtn" data-act="sideOpen">☰</button><b>${esc(title)}</b><button class="ibtn" data-act="palette">⌕</button>`;
}
ACT.nav = (a) => {
  const id = a.dataset.id;
  if (id === '__settings') return go({ view: 'settings' });
  const x = C.nav.items.find(i => i.id === id); if (!x) return;
  if (x.type === 'url') return send({ type: 'openUrl', href: x.target });
  if (x.type === 'action') { if (x.action === 'daily') return send({ type: 'daily' }); return; }
  if (x.type === 'note') return go({ view: 'page', id: x.id });
  if (x.type === 'folder') return go({ view: 'folder', id: x.id });
  if (x.type === 'dashboard') return go({ view: 'dashboard', id: x.target });
  return go({ view: x.view });
};
ACT.dash = (a) => go({ view: 'dashboard', id: a.dataset.id });
ACT.toggleSide = () => HOTKEY_ACTIONS.sidebar[1]();
ACT.sideOpen = () => document.body.classList.toggle('side-open');
ACT.palette = () => send({ type: 'palette' });
ACT.quickCapture = () => send({ type: 'palette', text: '! ' });
ACT.appMode = () => { if (S && S.meta) S.meta.appMode = !S.meta.appMode; send({ type: 'appMode' }); renderSide(); };

/* ---------- модальные окна ---------- */
let modalState = null;
function openModal(o) {
  modalState = o;
  const m = $('#modal');
  m.innerHTML = `<div class="mbox${o.wide ? ' wide' : ''}" role="dialog"><div class="mh"><h2>${esc(o.title || '')}</h2><button class="ibtn" data-act="modalClose" title="Закрыть (Esc)">✕</button></div><div class="mb">${o.body || ''}</div>${o.foot === false ? '' : `<div class="mf">${o.left ? `<span class="l">${o.left}</span>` : ''}${o.foot || ''}</div>`}</div>`;
  m.classList.add('on');
  if (o.onMount) o.onMount(m);
  const f = m.querySelector('[autofocus]') || m.querySelector('.mb input,.mb select,.mb textarea'); if (f && !BOOT.mobile) setTimeout(() => f.focus(), 20);
}
function closeModal() { const m = $('#modal'); m.classList.remove('on'); m.innerHTML = ''; const o = modalState; modalState = null; if (o && o.onClose) o.onClose(); }
ACT.modalClose = () => closeModal();
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });

/* поля форм для модалок/настроек */
const F = {
  text: (k, label, val, o) => `<div class="field"><label>${esc(label)}</label><input class="inp" type="${(o && o.type) || 'text'}" data-f="${k}" value="${esc(val ?? '')}" placeholder="${esc((o && o.ph) || '')}" ${(o && o.list) ? `list="${o.list}"` : ''}>${o && o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</div>`,
  select: (k, label, val, opts, o) => `<div class="field"><label>${esc(label)}</label><select class="sel" data-f="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${o && o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</div>`,
  toggle: (k, label, val, o) => `<label class="tog field" style="flex-direction:row"><input type="checkbox" data-f="${k}"${val ? ' checked' : ''}><span class="knob"></span><span>${esc(label)}${o && o.hint ? `<br><span class="hint">${esc(o.hint)}</span>` : ''}</span></label>`,
  icon: (k, label, val) => `<div class="field"><label>${esc(label)}</label><input class="inp" data-f="${k}" value="${esc(val || '')}" placeholder="эмодзи или символ" style="width:120px"><div class="emo">${EMOJI.map(e => `<button type="button" data-act="pickEmoji" data-k="${k}" data-v="${e}">${e}</button>`).join('')}</div></div>`,
  color: (k, label, val, allowNone) => `<div class="field"><label>${esc(label)}</label><div class="sw" data-swatch="${k}">${allowNone ? `<button type="button" class="none${!val ? ' on' : ''}" data-act="pickColor" data-k="${k}" data-v="" title="По умолчанию">∅</button>` : ''}${COLORS.map(c => `<button type="button" style="--c:var(--${c})" class="${val === c ? 'on' : ''}" data-act="pickColor" data-k="${k}" data-v="${c}" title="${COLOR_NAMES[c]}"></button>`).join('')}</div><input type="hidden" data-f="${k}" value="${esc(val || '')}"></div>`
};
const EMOJI = ['🧠', '🌌', '🚀', '📈', '💼', '💰', '📚', '🎓', '💪', '❤️', '🏡', '👤', '💡', '📝', '✅', '📅', '🔥', '⭐', '🎯', '🌿', '🧭', '🛠', '🎨', '🎧', '✈️', '🌍', '🪐', '☀️', '🌙', '⚡', '📥', '🗂', '🔗', '📊', '🏆', '🧘'];
ACT.pickEmoji = (a) => { const i = a.closest('.field').querySelector(`[data-f="${a.dataset.k}"]`); if (i) { i.value = a.dataset.v; i.dispatchEvent(new Event('input', { bubbles: true })); } };
ACT.pickColor = (a) => { const f = a.closest('.field'); f.querySelectorAll('.sw button').forEach(b => b.classList.toggle('on', b === a)); const i = f.querySelector(`[data-f="${a.dataset.k}"]`); i.value = a.dataset.v; i.dispatchEvent(new Event('input', { bubbles: true })); };
function readForm(root) {
  const o = {};
  root.querySelectorAll('[data-f]').forEach(i => { const k = i.dataset.f; o[k] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value; });
  return o;
}
function folderOptions(withEmpty) {
  const R = (S && S.meta && S.meta.root) || '';
  const list = (S ? S.index.folders : []).map(f => f.path.slice(R.length)).sort((a, b) => a.localeCompare(b));
  return (withEmpty ? [['', '— не выбрано —']] : []).concat(list.map(p => [p, p]));
}
function noteDatalist() {
  const R = (S && S.meta && S.meta.root) || '';
  return `<datalist id="notesDL">${(S ? S.index.notes : []).filter(n => !n.tpl).slice(0, 2000).map(n => `<option value="${esc(n.p.slice(R.length))}">`).join('')}</datalist>`;
}
const rel = p => { const R = (S && S.meta && S.meta.root) || ''; return p && p.startsWith(R) ? p.slice(R.length) : p; };
const full = p => { const R = (S && S.meta && S.meta.root) || ''; return !p ? p : p.startsWith(R) ? p : R + p; };

/* ---------- контекстное меню ---------- */
let menuItems = null;
function openMenu(x, y, items) {
  menuItems = items.filter(Boolean);
  const m = $('#menu');
  m.innerHTML = menuItems.map((it, i) => it === '-' ? '<hr>' : it.label && it.head ? `<div class="mlabel">${esc(it.label)}</div>` : `<button data-mi="${i}" class="${it.danger ? 'danger' : ''}"><span class="ic">${it.icon || ''}</span><span>${esc(it.label)}</span>${it.k ? `<span class="k">${esc(it.k)}</span>` : ''}</button>`).join('');
  m.classList.add('on');
  const r = m.getBoundingClientRect();
  m.style.left = clamp(x, 6, innerWidth - r.width - 6) + 'px';
  m.style.top = clamp(y, 6, innerHeight - r.height - 6) + 'px';
}
function closeMenu() { $('#menu').classList.remove('on'); menuItems = null; }
$('#menu').addEventListener('click', e => { const b = e.target.closest('[data-mi]'); if (!b || !menuItems) return; const it = menuItems[+b.dataset.mi]; closeMenu(); if (it && it.run) it.run(); });
addEventListener('pointerdown', e => { if (menuItems && !e.target.closest('#menu')) closeMenu(); }, true);

/* контекстное меню пунктов навигации */
document.addEventListener('contextmenu', e => {
  const n = e.target.closest('[data-ctx="nav"]'); if (!n) return;
  e.preventDefault();
  const x = C.nav.items.find(i => i.id === n.dataset.id); if (!x) return;
  openMenu(e.clientX, e.clientY, [
    { icon: x.pinned ? '☆' : '★', label: x.pinned ? 'Убрать из избранного' : 'В избранное', run: () => { x.pinned = !x.pinned; saveCfg(); renderSide(); } },
    { icon: '✎', label: 'Изменить…', run: () => editNavItem(x) },
    { icon: '👁', label: 'Скрыть из меню', run: () => { x.hidden = true; saveCfg(); renderSide(); toast('Вернуть можно в Настройках → Навигация'); } },
    '-',
    { icon: '⚙️', label: 'Настроить меню…', run: () => { ui.setTab = 'nav'; go({ view: 'settings' }); } }
  ]);
});

/* ---------- отрисовка ---------- */
function curDash() { return C.dashboards.find(d => d.id === C.activeDashboard) || C.dashboards[0]; }
function busy() {
  const a = document.activeElement;
  return gridDrag || ui.noteEdit || ui.editing || !!modalState || (a && a.id && /^(edT|edD|habIn|evT|evD|evS|evE|evC|ttl)$/.test(a.id)) || (a && ((a.tagName === 'INPUT' && !/^(checkbox|radio|button|range|color|file)$/.test(a.type)) || a.tagName === 'TEXTAREA') && a.closest('#page,#drawer,#modal'));
}
function render() {
  if (!S) return;
  applyAppearance();
  renderSide();
  const v = ui.route.view;
  document.body.classList.toggle('view-galaxy', v === 'galaxy');
  document.body.classList.toggle('edit', !!ui.edit && v === 'dashboard');
  if (v === 'galaxy') { GX.show(); return; }
  GX.hide();
  // сохраняем ввод, фокус и прокрутку
  const page = $('#page');
  const keepId = document.activeElement && document.activeElement.id; const vals = {};
  page.querySelectorAll('input[id],select[id],textarea[id]').forEach(i => vals[i.id] = i.type === 'checkbox' ? i.checked : i.value);
  const scr = {}; page.querySelectorAll('.card[data-id]>.body').forEach(b => { if (b.scrollTop) scr[b.parentNode.dataset.id] = b.scrollTop; });
  let html = '';
  try {
    if (D && D.setup === false && v !== 'settings') html = welcomeHTML();
    else if (v === 'dashboard') html = dashboardHTML();
    else if (v === 'settings') html = settingsHTML();
    else if (v === 'folder') html = folderPageHTML();
    else if (v === 'page') html = notePageHTML();
    else if (PAGE_VIEWS[v]) html = pageViewHTML(v);
    else html = dashboardHTML();
  } catch (e) { console.error(e); html = `<div class="empty">Ошибка отрисовки: ${esc(e.message)}</div>`; }
  page.innerHTML = html;
  for (const id in vals) { const i = document.getElementById(id); if (i && !['edT', 'edD'].includes(id)) { if (i.type === 'checkbox') i.checked = vals[id]; else if (vals[id] !== '' || (i.type !== 'date' && i.type !== 'time')) i.value = vals[id]; } }
  if (v === 'dashboard' && !(D && D.setup === false)) gridPlace();
  page.querySelectorAll('.card[data-id]>.body').forEach(b => { const s = scr[b.parentNode.dataset.id]; if (s) b.scrollTop = s; });
  afterRender.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  if (ui.editing && $('#edT')) $('#edT').focus();
  else if (keepId && document.getElementById(keepId) && !BOOT.mobile) document.getElementById(keepId).focus();
}
const afterRender = [];
function rerender() { if (pending) { applyState(pending); pending = null; } render(); }
function welcomeHTML() {
  return `<div style="max-width:620px;margin:60px auto;text-align:center"><div style="font-size:54px">🧠</div><h1 style="font-size:32px;font-weight:500;letter-spacing:-.02em;margin:10px 0">Второй мозг</h1><p style="color:var(--mut);margin-bottom:22px;font-size:14px">Одно приложение для задач, привычек, проектов, книг, календаря и карты всех заметок.</p><ul style="text-align:left;display:inline-block;color:var(--mut);margin:0 0 26px;line-height:1.9"><li>📥 папки: Входящие, Задачи, Проекты, Сферы, Заметки, Ресурсы, Дневник, Архив</li><li>🧩 шаблоны: заметка дня с привычками, проект, книга, курс, обзор недели</li><li>💪 7 сфер жизни и короткая инструкция</li></ul><br><button class="btn pri" style="padding:12px 22px;font-size:14px" data-act="setup">Создать мой Второй мозг</button><p style="margin-top:14px;font-size:12px;color:var(--mut)">Существующие заметки не тронутся — добавятся только недостающие папки и файлы.<br>Папки можно переименовать в Настройках → Структура.</p></div>`;
}
ACT.setup = () => send({ type: 'setup' });

/* ---------- приём данных ---------- */
function applyState(st) {
  S = st; D = st.home;
  D.tasks.forEach(t => t.k = t.path + '#' + t.line);
}
let firstState = true;
addEventListener('message', e => {
  const m = e.data || {};
  if (m.type === 'sb-state') {
    if (firstState) {
      firstState = false; applyState(m.state); C = m.state.config;
      const r = BOOT.route || (C.behavior.startView === 'last' ? C.last : { view: C.behavior.startView || 'dashboard' }) || { view: 'dashboard' };
      ui.route = { view: r.view || 'dashboard', id: r.id || null, path: r.path || null };
      if (ui.route.view === 'dashboard' && ui.route.id && C.dashboards.find(d => d.id === ui.route.id)) C.activeDashboard = ui.route.id;
      render(); GX.data(); return;
    }
    // конфиг — источник правды в приложении; от плагина берём только данные
    const st = m.state; st.config = C;
    if (busy()) { pending = st; return; }
    applyState(st); render(); GX.data();
  }
  if (m.type === 'sb-toast') toast(m.text);
  if (m.type === 'sb-route' && m.route) go(m.route);
  if (m.type === 'sb-note') { if (m.note && m.note.path === ui.notePath) { if (ui.noteEdit && m.saved) { ui.note.html = m.note.html; ui.note.backlinks = m.note.backlinks; return; } ui.note = m.note; renderDrawer(); } }
  if (m.type === 'sb-goto' && m.arg) { if (m.quiet && ui.notePath) { ui.notePath = m.arg; send({ type: 'getNote', path: m.arg }); return; } openNote(m.arg, m.edit); }
  if (m.type === 'sb-search') { ui.sres = { q: m.q, results: m.results }; if (m.q === ui.nq) render(); }
  if (m.type === 'sb-render') { renderCache[m.key] = m.html; render(); }
  if (m.type === 'sb-created') { const cb = createdCb[m.key]; if (cb) { delete createdCb[m.key]; cb(m.path); } }
  if (m.type === 'sb-cal') { const cb = calCb[m.key]; if (cb) { delete calCb[m.key]; cb(m.events); } }
});
const renderCache = {}, createdCb = {}, calCb = {};

/* ---------- общий обработчик кликов ---------- */
document.addEventListener('click', e => {
  if (e.target.closest('#gx') && !e.target.closest('[data-act]')) return;
  const a = e.target.closest('[data-act]');
  if (a) {
    const act = a.dataset.act;
    e.stopPropagation(); e.preventDefault();
    if (act !== 'ask' && ui.confirm && !a.dataset.confirm) { ui.confirm = null; }
    const fn = ACT[act];
    if (fn) { try { fn(a, e); } catch (err) { console.error(err); toast('Ошибка: ' + err.message); } }
    else send({ type: act });
    return;
  }
  if (ui.confirm && !e.target.closest('.acts')) { ui.confirm = null; render(); }
  if (ui.edit) return;
  const o = e.target.closest('[data-open]'); if (o && o.dataset.open) openNote(o.dataset.open);
});
ACT.ask = (a) => { if (!confirmNeeded()) { const fn = ACT[a.dataset.then]; if (fn) { a.dataset.confirm = '1'; return fn(a); } } ui.confirm = a.dataset.key; render(); };
function delBtn(key, act, label, extra) {
  if (ui.confirm === key) return `<button class="warn" data-act="${act}" data-confirm="1" ${extra || ''}>${label || 'удалить?'}</button>`;
  return `<button data-act="ask" data-key="${esc(key)}" data-then="${act}" ${extra || ''} title="Удалить">🗑</button>`;
}

/* ---------- клавиатура ---------- */
let recording = null; // запись горячей клавиши в настройках
document.addEventListener('keydown', e => {
  if (recording) { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { recording = null; return render(); } const hk = hotkeyOf(e); if (!hk) return; C.behavior.hotkeys[recording] = hk; recording = null; saveCfg(); toast('Сохранено: ' + hkLabel(hk)); return render(); }
  const hk = hotkeyOf(e);
  if (hk) for (const [k, [, fn]] of Object.entries(HOTKEY_ACTIONS)) if (C && C.behavior.hotkeys[k] && C.behavior.hotkeys[k] === hk) { e.preventDefault(); fn(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 's' && ui.noteEdit) { e.preventDefault(); flushSave(); return; }
  if (e.key === 'Escape') {
    if (menuItems) return closeMenu();
    if (modalState) return closeModal();
    if (ui.route.view === 'galaxy' && GX.onEsc()) return;
    if (ui.notePath && !ui.editing) { if (ui.noteEdit) { ui.noteEdit = false; flushSave(); return renderDrawer(); } return closeNote(); }
    if (ui.edit) { ui.edit = false; return render(); }
    ui.editing = null; ui.confirm = null; Object.values(ui.w).forEach(w => { w.add = false; w.form = false; }); return rerender();
  }
  if (e.key === 'Enter' && modalState && modalState.onEnter && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); return modalState.onEnter(); }
  if (e.key !== 'Enter' && e.keyCode !== 13) return;
  const id = e.target.id, inp = e.target;
  if (inp.dataset && inp.dataset.enter) { e.preventDefault(); const fn = ENTER[inp.dataset.enter]; if (fn) fn(inp, e); return; }
  if (id === 'ttl') return inp.blur();
});
const ENTER = {};

/* ======================================================================
 * Просмотр и редактирование заметки (выезжающая панель)
 * ====================================================================== */
let saveNoteT = null, dirty = false;
function openNote(path, edit) {
  if (!path) return;
  if (C && C.behavior.noteOpen === 'tab') return send({ type: 'open', path });
  if (ui.noteEdit && dirty) flushSave();
  ui.notePath = path; ui.note = null; ui.noteEdit = !!edit; ui.confirm = null;
  send({ type: 'getNote', path }); renderDrawer();
}
function closeNote() { if (dirty) flushSave(); ui.notePath = null; ui.note = null; ui.noteEdit = false; renderDrawer(); }
function flushSave() { clearTimeout(saveNoteT); const t = $('#ned'); if (!dirty || !t || !ui.note) return; dirty = false; ui.note.raw = t.value; send({ type: 'saveNote', path: ui.note.path, raw: t.value }); const s = $('#savedL'); if (s) s.textContent = 'Сохранено ✓'; }
const SELF = (key, val, opts) => `<select data-fm="${key}">${['', ...opts].map(o => `<option${o == val ? ' selected' : ''} value="${esc(o)}">${o || '—'}</option>`).join('')}</select>`;
function renderDrawer() {
  const dr = $('#drawer'), sc = $('#scrim'); if (!dr) return;
  const open = !!ui.notePath; dr.classList.toggle('on', open); sc.classList.toggle('on', open && innerWidth < 1100);
  if (!open) { dr.innerHTML = ''; return; }
  const n = ui.note;
  if (!n) { dr.innerHTML = `<div class="dh"><span class="crumb">${esc(rel(ui.notePath))}</span><span class="sp"></span><button data-act="closeNote">✕</button></div><div class="db"><div class="empty">Открываю…</div></div>`; return; }
  if (n.missing) { dr.innerHTML = `<div class="dh"><span class="sp"></span><button data-act="closeNote">✕</button></div><div class="db"><div class="empty">Заметка не найдена — возможно, её переименовали или удалили.</div></div>`; return; }
  const P = D.paths || {};
  const fm = n.fm || {}, isProj = P.projects && n.path.startsWith(P.projects + '/'), isBook = /книга|курс/.test(fm['тип'] || ''), isSph = fm['тип'] === 'сфера';
  const sph = (D.spheres || []).map(x => x.name); const sv = String(Array.isArray(fm['сфера']) ? fm['сфера'][0] : fm['сфера'] || '').replace(/^\[\[|\]\]$/g, '').split('|')[0];
  let props = '';
  if (isProj) props = `<span class="prop">Статус ${SELF('статус', fm['статус'] || '', ['не начат', 'в работе', 'на паузе', 'готово'])}</span><span class="prop">Сфера ${SELF('сфера', sv, sph)}</span><span class="prop">Дедлайн <input type="date" data-fm="дедлайн" value="${esc(fm['дедлайн'] || '')}"></span>`;
  else if (isBook) props = `<span class="prop">Статус ${SELF('статус', fm['статус'] || '', ['хочу прочитать', 'читаю', 'прочитано'])}</span><span class="prop">Автор <input data-fm="автор" value="${esc(fm['автор'] || '')}" placeholder="—" style="width:130px"></span><span class="prop">Оценка ${SELF('оценка', fm['оценка'] || '', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])}</span><span class="prop">Сфера ${SELF('сфера', sv, sph)}</span>`;
  else if (!isSph && !(P.daily && n.path.startsWith(P.daily + '/'))) props = `<span class="prop">Сфера ${SELF('сфера', sv, sph)}</span>`;
  const tasks = (D.tasks || []).filter(t => t.path === n.path);
  let tsec = '';
  if (isProj || tasks.length) tsec = `<div class="dsec"><h4>Задачи · ${tasks.filter(t => !t.done).length}</h4>${tasks.map(t => taskHTML(t, { noFile: 1 })).join('') || '<div class="empty" style="padding:4px 0">Задач пока нет.</div>'}<div class="addrow"><input class="inp" id="ntAdd" data-enter="ntAdd" placeholder="+ задача в эту заметку (Enter) — «завтра», «пт» станут сроком"><input class="inp" type="date" id="ntDue" title="Срок"></div></div>`;
  let extra = '';
  if (isSph) { const ps = (D.projects || []).filter(p => p.sphere === n.title); if (ps.length) extra += `<div class="dsec"><h4>Проекты в сфере</h4><div class="bl">${ps.map(p => `<button data-act="goNote" data-p="${esc(p.path)}">🚀 ${esc(p.name)} · ${esc(p.status || '')}</button>`).join('')}</div></div>`; }
  const back = (n.backlinks || []).length ? `<div class="dsec"><h4>Ссылаются сюда · ${n.backlinks.length}</h4><div class="bl">${n.backlinks.map(b => `<button data-act="goNote" data-p="${esc(b.path)}">↩ ${esc(b.title)}</button>`).join('')}</div></div>` : '';
  const body = ui.noteEdit ? `<textarea class="ned" id="ned" spellcheck="false">${esc(n.raw)}</textarea><div class="saved" id="savedL" style="margin-top:6px">Сохраняется само · ${hkLabel('Mod+S')} — сразу · Esc — просмотр</div>` : `<div class="md" id="mdv">${n.html || '<p style="color:var(--mut)">Пустая заметка — нажми ✎, чтобы написать.</p>'}</div>`;
  dr.innerHTML = `<div class="dh"><span class="crumb">${esc(rel(n.folder) || 'Хранилище')}</span><span class="sp"></span><button data-act="noteEdit" class="${ui.noteEdit ? 'on' : ''}" title="Редактировать / просмотр">${ui.noteEdit ? '👁 Просмотр' : '✎ Править'}</button><button data-act="noteGalaxy" title="Показать в галактике">🌌</button><button data-act="noteNative" title="Открыть в редакторе Obsidian">↗</button><button data-act="noteArchive" title="В архив">🗃</button><button data-act="noteTrash" class="${ui.confirm === 'note' ? 'warn' : ''}" title="Удалить">${ui.confirm === 'note' ? 'удалить?' : '🗑'}</button><button data-act="closeNote" title="Закрыть (Esc)">✕</button></div>
  <div class="db"><input class="ttl" id="ttl" value="${esc(n.title)}" spellcheck="false">${props ? `<div class="props">${props}</div>` : ''}${ui.noteEdit ? '' : tsec + extra}${body}${ui.noteEdit ? '' : back}</div>`;
}
ACT.closeNote = () => closeNote();
$('#scrim').addEventListener('click', () => closeNote());
$('#sideScrim').addEventListener('click', () => document.body.classList.remove('side-open'));
ACT.noteEdit = () => { ui.noteEdit = !ui.noteEdit; if (!ui.noteEdit) flushSave(); renderDrawer(); if (ui.noteEdit) { const t = $('#ned'); t && t.focus(); } };
ACT.noteNative = () => send({ type: 'open', path: ui.notePath });
ACT.noteGalaxy = () => { const p = ui.notePath; closeNote(); go({ view: 'galaxy' }); setTimeout(() => GX.reveal('n:' + p), 60); };
ACT.noteArchive = () => { send({ type: 'moveNote', path: ui.notePath, folder: D.paths.archive, msg: 'В архиве 🗃' }); closeNote(); };
ACT.noteTrash = () => { if (confirmNeeded() && ui.confirm !== 'note') { ui.confirm = 'note'; return renderDrawer(); } ui.confirm = null; send({ type: 'trashNote', path: ui.notePath }); toast('Удалено в корзину'); closeNote(); };
ACT.goNote = (a) => openNote(a.dataset.p);
ENTER.ntAdd = (inp) => { const v = inp.value.trim(); if (!v) return; send({ type: 'addTaskTo', path: ui.notePath, text: v, due: ($('#ntDue') && $('#ntDue').value) || null, parse: true }); inp.value = ''; toast('Задача добавлена'); };
document.addEventListener('input', e => {
  if (e.target.id === 'ned') { dirty = true; const s = $('#savedL'); if (s) s.textContent = '…'; clearTimeout(saveNoteT); saveNoteT = setTimeout(flushSave, C.behavior.autosave || 900); }
});
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.fm;
  if (k && ui.note) {
    let v = e.target.value; if (k === 'сфера' && v) v = '[[' + v + ']]'; if (k === 'оценка' && v) v = +v;
    send({ type: 'setFm', path: ui.note.path, key: k, value: v || null }); ui.note.fm[k] = v; toast('Сохранено');
    const p = (D.projects || []).find(x => x.path === ui.note.path); if (p && k === 'статус') p.status = v; if (p && k === 'сфера') p.sphere = e.target.value;
    const b = (D.books || []).find(x => x.path === ui.note.path); if (b && k === 'статус') b.status = v; render();
  }
  if (e.target.id === 'ttl' && ui.note) { const v = e.target.value.trim(); if (v && v !== ui.note.title) send({ type: 'renameNote', path: ui.note.path, title: v }); }
});
document.addEventListener('click', e => {
  const md = e.target.closest('#mdv,.md-embed'); if (!md) return;
  const path = md.id === 'mdv' ? ui.note && ui.note.path : md.dataset.path;
  const cb = e.target.closest('input.task-list-item-checkbox');
  if (cb && path) { e.preventDefault(); const li = cb.closest('[data-line]'); const ln = +(cb.dataset.line || (li && li.dataset.line)); if (!isNaN(ln) && md.id === 'mdv') send({ type: 'toggleLine', path, line: ln }); return; }
  const a = e.target.closest('a'); if (!a) return; e.preventDefault(); e.stopPropagation();
  if (a.classList.contains('internal-link')) return send({ type: 'openLink', href: a.dataset.href || a.getAttribute('href'), from: path || '' });
  const h = a.getAttribute('href'); if (h && /^(https?:|mailto:|obsidian:)/.test(h)) send({ type: 'openUrl', href: h });
}, true);

/* ---------- iPhone: не перерисовывать под пальцами + кнопка «+» вместо Enter ---------- */
document.addEventListener('focusout', () => { setTimeout(() => { if (pending && !busy()) rerender(); }, 450); });
afterRender.push(() => {
  document.querySelectorAll('#page input[data-enter]').forEach(inp => {
    inp.setAttribute('enterkeyhint', 'done');
    const row = inp.parentElement; if (!row || row.querySelector('.addgo') || !/addrow|cap/.test(row.className)) return;
    if (row.querySelector('[data-act="capBtn"]')) return;
    const b = document.createElement('button'); b.className = 'addgo'; b.type = 'button'; b.dataset.act = 'addGo'; b.textContent = '+'; b.title = 'Добавить'; row.appendChild(b);
  });
});
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.addgo,[data-act="capBtn"]')) e.preventDefault(); }, true);
ACT.addGo = (a) => { const inp = a.parentElement.querySelector('input[data-enter]'); if (!inp) return; if (!inp.value.trim()) { inp.focus(); return; } const fn = ENTER[inp.dataset.enter]; if (fn) fn(inp, {}); inp.blur(); };

/* iPhone: отступ сверху только если окно реально у самого верха экрана */
(function fitTop() {
  try { const fr = window.frameElement; if (fr) { const top = fr.getBoundingClientRect().top; document.documentElement.style.setProperty('--sat', top > 12 ? '0px' : 'env(safe-area-inset-top)'); } } catch (e) {}
  addEventListener('resize', () => setTimeout(fitTop, 60), { once: true });
})();
addEventListener('message', e => { const m = e.data || {}; if (m.type === 'sb-nonav') document.body.classList.toggle('nonav', !!m.on); });
