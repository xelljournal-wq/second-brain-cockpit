/* ======================================================================
 * settings.js — раздел «Настройки»: всё реально применяется к приложению
 * ====================================================================== */
const SET_TABS = [['appearance', '🎨 Внешний вид'], ['layout', '📐 Раскладка'], ['behavior', '⚡ Поведение'], ['hotkeys', '⌨️ Горячие клавиши'], ['nav', '🧭 Навигация'], ['galaxy', '🌌 Галактика'], ['paths', '🗂 Структура хранилища'], ['data', '💾 Данные и сброс']];
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setP = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] = a[k] || {}), o); t[last] = v; };
function srow(label, hint, control) { return `<div class="srow"><div class="sl"><b>${esc(label)}</b>${hint ? `<span>${esc(hint)}</span>` : ''}</div><div class="sc">${control}</div></div>`; }
const sSeg = (path, opts) => `<div class="seg" style="margin:0">${opts.map(([v, l]) => `<button class="${String(getP(C, path)) === String(v) ? 'on' : ''}" data-act="setVal" data-p="${path}" data-v="${esc(v)}" data-t="${typeof v}">${esc(l)}</button>`).join('')}</div>`;
const sTog = (path) => `<label class="tog"><input type="checkbox" data-set="${path}" data-t="bool"${getP(C, path) ? ' checked' : ''}><span class="knob"></span></label>`;
const sRange = (path, min, max, step, unit) => `<input type="range" min="${min}" max="${max}" step="${step}" value="${getP(C, path)}" data-set="${path}" data-t="num"><span class="val" data-val="${path}">${getP(C, path)}${unit || ''}</span>`;
const sSel = (path, opts) => `<select class="sel" data-set="${path}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(getP(C, path)) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const sInp = (path, ph, w) => `<input class="inp" data-set="${path}" value="${esc(getP(C, path) || '')}" placeholder="${esc(ph || '')}" style="width:${w || 240}px">`;
const resetBtn = sec => `<button class="btn ghost sm" data-act="resetSection" data-s="${sec}">Сбросить раздел</button>`;

function settingsHTML() {
  const tab = ui.setTab || 'appearance';
  let body = '';
  const A = C.appearance;
  if (tab === 'appearance') {
    body += `<div class="setsec"><h3>Тема</h3><div class="sub">Цвет фона и панелей</div><div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button class="theme${A.theme === k ? ' on' : ''}" data-act="setVal" data-p="appearance.theme" data-v="${k}"><div class="pv" style="background:${t.bg}"><i style="background:${t.side}"></i><i style="background:${t.dark ? 'rgba(255,255,255,.08)' : '#fff'};flex:3"></i></div><b>${esc(t.name)}</b></button>`).join('')}</div></div>`;
    body += bgSettingsHTML();
    body += `<div class="setsec"><h3>Цвета</h3><div class="sub">Акцент — выделения, активные пункты, фокус. Палитра — цвета виджетов и планет.</div>
      ${srow('Акцентный цвет', '', `<div class="sw">${['#ff7a2f', '#ff5a5a', '#f472b6', '#a855f7', '#6366f1', '#4b8df8', '#22d3ee', '#2fe07a', '#fbbf24', '#e9e7e3'].map(c => `<button style="--c:${c}" class="${A.accent === c ? 'on' : ''}" data-act="setVal" data-p="appearance.accent" data-v="${c}"></button>`).join('')}<input type="color" value="${esc(A.accent)}" data-set="appearance.accent" style="width:30px;height:26px;border:0;background:none;padding:0;cursor:pointer" title="Свой цвет"></div>`)}
      ${srow('Палитра', 'Используется для цветов виджетов, статусов и планет', `<div class="seg" style="margin:0">${Object.entries(PALETTES).map(([k, p]) => `<button class="${A.palette === k ? 'on' : ''}" data-act="setVal" data-p="appearance.palette" data-v="${k}">${COLORS.slice(0, 5).map(c => `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${p.c[c]};margin-right:2px"></span>`).join('')} ${esc(p.name)}</button>`).join('')}</div>`)}
      ${srow('Свечение фона', 'Мягкое цветное свечение сверху (тёмные темы)', sTog('appearance.glow'))}</div>`;
    body += `<div class="setsec"><h3>Текст и форма</h3><div class="sub">Шрифт, размер, скругления и плотность интерфейса</div>
      ${srow('Шрифт', '', sSel('appearance.font', Object.entries(FONTS).map(([k, f]) => [k, f[0]])))}
      ${srow('Размер текста', '', sRange('appearance.fontSize', 11, 18, 0.5, 'px'))}
      ${srow('Скругления', '0 — строгие углы', sRange('appearance.radius', 0, 24, 1, 'px'))}
      ${srow('Плотность', 'Отступы внутри виджетов и между строками', sSeg('appearance.density', [['compact', 'Плотно'], ['normal', 'Обычно'], ['comfortable', 'Свободно']]))}
      ${srow('Анимации', '', sSeg('appearance.animations', [['full', 'Все'], ['reduced', 'Быстрые'], ['off', 'Выключены']]))}</div>`;
    body += `<div class="setsec"><h3>Что показывать</h3><div class="sub">Элементы Cockpit и меню</div>
      ${srow('Приветствие и дата', '', sTog('appearance.show.greeting'))}
      ${srow('Сводка-чипы', '«3 на сегодня», «2 во входящих»…', sTog('appearance.show.chips'))}
      ${srow('Подзаголовки виджетов', 'Серые подсказки под названием', sTog('appearance.show.subtitles'))}
      ${srow('Счётчики в меню', 'Число входящих, просроченных и т.п.', sTog('appearance.show.counts'))}
      <div style="margin-top:12px">${resetBtn('appearance')}</div></div>`;
  }
  if (tab === 'layout') {
    body += `<div class="setsec"><h3>Боковая панель</h3><div class="sub">Меню разделов</div>
      ${srow('Ширина', '', sRange('layout.sidebarWidth', 180, 360, 4, 'px'))}
      ${srow('Свёрнута', 'Только иконки · ' + hkLabel(C.behavior.hotkeys.sidebar), sTog('layout.sidebarCollapsed'))}
      ${srow('Расположение', '', sSeg('layout.sidebarSide', [['left', 'Слева'], ['right', 'Справа']]))}</div>
      <div class="setsec"><h3>Области</h3><div class="sub">Размеры основных частей</div>
      ${srow('Максимальная ширина страницы', 'На широком мониторе контент не растягивается бесконечно', sRange('layout.contentWidth', 900, 2600, 20, 'px'))}
      ${srow('Ширина панели заметки', 'Выезжающая справа панель', sRange('layout.drawerWidth', 420, 1200, 10, 'px'))}
      ${srow('Шаг сетки по высоте', 'Точность изменения высоты виджетов', sRange('layout.rowHeight', 6, 20, 1, 'px'))}</div>
      <div class="setsec"><h3>Дашборды</h3><div class="sub">Колонки и автоподтягивание настраиваются у каждого дашборда — в режиме «✎ Настроить» или через ⋯ у вкладки.</div>
      ${C.dashboards.map(d => srow(d.icon + ' ' + d.name, d.widgets.length + ' ' + plural(d.widgets.length, 'виджет', 'виджета', 'виджетов') + ' · ' + d.cols + ' колонок', `<button class="btn sec sm" data-act="dash" data-id="${esc(d.id)}">Открыть</button><button class="btn sec sm" data-act="dashMenu" data-id="${esc(d.id)}">⋯</button>`)).join('')}
      <div style="margin-top:10px"><button class="btn sec sm" data-act="dashNew">＋ Новый дашборд</button> ${resetBtn('layout')}</div></div>`;
  }
  if (tab === 'behavior') {
    body += `<div class="setsec"><h3>Заметки</h3><div class="sub">Как открываются и сохраняются</div>
      ${srow('Открывать заметки', 'Панель справа — не уходя из Cockpit', sSeg('behavior.noteOpen', [['drawer', 'Панель справа'], ['tab', 'Вкладка Obsidian']]))}
      ${srow('Автосохранение', 'Задержка после последнего нажатия клавиши', sRange('behavior.autosave', 200, 5000, 100, ' мс'))}
      ${srow('Папка для новых заметок', 'Пусто — «' + C.paths.notes + '»', sSel('behavior.newNoteFolder', folderOptions(true)))}</div>
      <div class="setsec"><h3>Задачи и быстрая запись</h3><div class="sub">Command Center и строка быстрой записи</div>
      ${srow('Enter в быстрой записи', 'Второе действие — по ⇧Enter', sSeg('behavior.captureEnter', [['task', 'Задача'], ['inbox', 'Во входящие']]))}
      ${srow('Понимать даты словами', '«завтра», «в пт», «через 3 дня», «05.12» → срок 📅; «!!» → важная', sTog('behavior.parseDates'))}
      ${srow('Файл для новых задач', 'Пусто — «' + C.paths.tasksFile + '»', `<input class="inp" data-set="behavior.newTaskFile" list="notesDL" value="${esc(C.behavior.newTaskFile || '')}" placeholder="${esc(C.paths.tasksFile)}" style="width:240px">`)}
      ${srow('Спрашивать перед удалением', 'Задачи, виджеты, записи входящих', sTog('behavior.confirmDelete'))}</div>
      <div class="setsec"><h3>Запуск</h3><div class="sub">Что происходит при открытии Obsidian</div>
      ${srow('Открывать «Второй мозг» при запуске', '', sTog('behavior.openOnStartup'))}
      ${srow('Стартовый экран', '', sSel('behavior.startView', [['last', 'Где остановился'], ['dashboard', 'Cockpit'], ['galaxy', 'Галактика'], ['inbox', 'Входящие'], ['tasks', 'Задачи']]))}
      <div style="margin-top:12px">${resetBtn('behavior')}</div></div>${noteDatalist()}`;
  }
  if (tab === 'hotkeys') {
    body += `<div class="setsec"><h3>Внутри приложения</h3><div class="sub">Нажми на сочетание, затем новые клавиши. Esc — отмена, ✕ — отключить.</div>
      ${Object.entries(HOTKEY_ACTIONS).map(([k, [l]]) => srow(l, '', `<button class="inp hk${recording === k ? ' rec' : ''}" data-act="hkRec" data-k="${k}">${recording === k ? 'нажми клавиши…' : esc(hkLabel(C.behavior.hotkeys[k]))}</button><button class="btn ghost sm" data-act="hkClear" data-k="${k}" title="Отключить">✕</button>`)).join('')}
      <div style="margin-top:12px"><button class="btn ghost sm" data-act="hkReset">Вернуть стандартные</button></div></div>
      <div class="setsec"><h3>Во всём Obsidian</h3><div class="sub">Эти команды работают из любого места — даже когда открыта обычная заметка. По умолчанию Command Center: ${hkLabel('Mod+Shift+K')}.</div>
      ${srow('Command Center, быстрая запись, быстрая задача, открыть входящие…', 'Назначаются в настройках Obsidian → Горячие клавиши', '<button class="btn sec sm" data-act="obsidianHotkeys">Открыть настройки клавиш</button>')}</div>`;
  }
  if (tab === 'nav') {
    body += `<div class="setsec navedit"><h3>Меню разделов</h3><div class="sub">Перетаскивай строки за ⠿, меняй иконки и названия. ★ — в избранное, 👁 — показать/скрыть.</div>
      <div id="navList">${C.nav.items.filter(x => x.id !== '__tmp').map((x, i) => `<div class="nrow" draggable="true" data-nav="${esc(x.id)}"><span class="grip">⠿</span><input class="inp ic" data-navf="icon" value="${esc(x.icon)}"><input class="inp lb" data-navf="label" value="${esc(x.label)}"><span class="ty">${esc(navTypeLabel(x))}</span><button class="ibtn${x.pinned ? ' on' : ''}" data-act="navPin" data-id="${esc(x.id)}" title="Избранное">${x.pinned ? '★' : '☆'}</button><button class="ibtn${x.hidden ? '' : ' on'}" data-act="navVis" data-id="${esc(x.id)}" title="${x.hidden ? 'Показать' : 'Скрыть'}">${x.hidden ? '🙈' : '👁'}</button><button class="ibtn" data-act="navUp" data-id="${esc(x.id)}" title="Выше">↑</button>${x.type !== 'view' && x.type !== 'action' ? `<button class="ibtn" data-act="navEdit" data-id="${esc(x.id)}" title="Изменить">✎</button><button class="ibtn" data-act="navDel" data-id="${esc(x.id)}" title="Удалить">🗑</button>` : ''}</div>`).join('')}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn sec sm" data-act="navAdd" data-t="folder">＋ Раздел-папка</button><button class="btn sec sm" data-act="navAdd" data-t="note">＋ Страница-заметка</button><button class="btn sec sm" data-act="navAdd" data-t="url">＋ Ссылка на сайт</button><button class="btn sec sm" data-act="navAdd" data-t="dashboard">＋ Дашборд в меню</button><span style="flex:1"></span>${resetBtn('nav')}</div></div>`;
  }
  if (tab === 'galaxy') {
    body += `<div class="setsec"><h3>Отображение</h3><div class="sub">Внешний вид карты</div>
      ${srow('Вращение орбит', 'Планеты медленно движутся по орбитам. Отключите для экономии батареи.', sTog('galaxy.settings.rotate'))}
      ${srow('Скорость вращения', '', sRange('galaxy.settings.speed', 0.2, 4, 0.1, '×'))}
      ${srow('Звёздная пыль', '', sTog('galaxy.settings.dust'))}
      ${srow('Заметки на уровнях', 'Маленькие «луны» вокруг центра папки', sTog('galaxy.settings.showNotes'))}
      ${srow('Максимум заметок на уровне', 'Остальные доступны через поиск — для скорости на больших хранилищах', sRange('galaxy.settings.maxNotes', 20, 600, 10, ''))}
      ${srow('Подписи заметок', '', sSeg('galaxy.settings.labels', [['auto', 'Авто'], ['all', 'Все'], ['hover', 'При наведении']]))}</div>
      <div class="setsec"><h3>Связи</h3><div class="sub">Ссылки между заметками и свои связи между объектами</div>
      ${srow('Показывать', '', sSeg('galaxy.settings.links', [['all', 'Все'], ['notes', 'Ссылки заметок'], ['custom', 'Только свои'], ['none', 'Нет']]))}
      ${srow('Яркость линий', '', sRange('galaxy.settings.linkOpacity', 0.1, 1.5, 0.1, ''))}
      ${srow('Изогнутые линии', '', sTog('galaxy.settings.curved'))}</div>
      <div class="setsec"><h3>Мышь</h3><div class="sub">Что делают клики по планетам</div>
      ${srow('Клик', '', sSeg('galaxy.settings.click', [['select', 'Выбрать и показать карточку'], ['open', 'Сразу открыть']]))}
      ${srow('Двойной клик', '', sSeg('galaxy.settings.dbl', [['enter', 'Войти внутрь'], ['open', 'Открыть']]))}</div>
      <div class="setsec"><h3>Объекты</h3><div class="sub">${Object.keys(C.galaxy.objects).length} настроенных объектов · ${C.galaxy.links.length} своих связей · скрыто ${Object.values(C.galaxy.objects).filter(o => o && o.hidden).length}</div>
      <button class="btn sec sm" data-act="gxUnhideAll">Показать все скрытые</button> <button class="btn ghost sm" data-act="gxResetLayout">Сбросить расположение всех планет</button> ${resetBtn('galaxy')}</div>`;
  }
  if (tab === 'paths') {
    const P = C.paths; const opts = folderOptions(false);
    const names = { inbox: ['Входящие', 'Быстрые записи и идеи'], projects: ['Проекты', 'Каждая заметка — проект со статусом'], spheres: ['Сферы жизни', 'Заметки сфер с разделом «🎯 Цели»'], notes: ['Заметки', 'Новые заметки по умолчанию'], resources: ['Ресурсы', 'Книги и курсы ищутся здесь (свойство «тип»)'], books: ['Книги', 'Куда добавлять новые книги'], daily: ['Дневник', 'Заметки дня YYYY-MM-DD'], reviews: ['Обзоры', ''], archive: ['Архив', 'Сюда уходят архивные проекты'], templates: ['Шаблоны', 'Шаблон заметки дня задаёт список привычек'] };
    body += `<div class="setsec"><h3>Папки</h3><div class="sub">Приложение не привязано к именам папок — укажи свои. Файлы не перемещаются, меняется только то, где приложение их ищет.</div>
      ${Object.entries(names).map(([k, [l, h]]) => srow(l, h, `<select class="sel" data-set="paths.${k}" data-refresh="1">${(opts.find(o => o[0] === P[k]) ? opts : [[P[k], P[k] + ' (не найдена)']].concat(opts)).map(([v, t]) => `<option value="${esc(v)}"${v === P[k] ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`)).join('')}
      ${srow('Файл задач', 'Куда попадают задачи из быстрой записи', `<input class="inp" data-set="paths.tasksFile" data-refresh="1" list="notesDL" value="${esc(P.tasksFile)}" style="width:240px">`)}
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec sm" data-act="setup">Создать недостающие папки и шаблоны</button>${resetBtn('paths')}</div></div>${noteDatalist()}`;
  }
  if (tab === 'data') {
    body += `<div class="setsec"><h3>Где хранятся настройки</h3><div class="sub">Все раскладки, дашборды, галактика и оформление — в файле плагина <code>.obsidian/plugins/second-brain-galaxy/data.json</code>. Он синхронизируется через iCloud вместе с хранилищем, поэтому Mac и iPhone видят одно и то же. Заметки остаются обычными Markdown-файлами.</div>
      ${srow('Экспорт настроек', 'JSON-файл со всеми настройками — для резервной копии или чтобы поделиться с другом', '<button class="btn sec sm" data-act="cfgExport">Скачать JSON</button>')}
      ${srow('Импорт настроек', 'Вставить JSON, полученный экспортом', '<button class="btn sec sm" data-act="cfgImport">Импортировать…</button>')}
      ${srow('Версия', 'Плагин «Второй мозг»', '<span class="sub">' + esc(S.meta.version) + '</span>')}</div>
      <div class="setsec"><h3>Сброс</h3><div class="sub">Заметки, задачи и файлы не затрагиваются — только настройки приложения.</div>
      ${SET_TABS.filter(t => !['data', 'hotkeys'].includes(t[0])).map(([k, l]) => srow(l, '', `<button class="btn ghost sm" data-act="resetSection" data-s="${k === 'nav' ? 'nav' : k}">Сбросить</button>`)).join('')}
      ${srow('Все дашборды', 'Вернуть стандартные Daily, Work, Trading, Personal', '<button class="btn ghost sm" data-act="resetSection" data-s="dashboards">Сбросить</button>')}
      ${srow('Всё сразу', 'Полный сброс настроек приложения', '<button class="btn danger sm" data-act="resetAll">Сбросить всё</button>')}</div>`;
  }
  return `<div class="phead"><div><h1>⚙️ Настройки</h1><div class="date nocap">Всё применяется сразу и сохраняется между запусками</div></div></div><div class="set"><nav class="setnav">${SET_TABS.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="setTab" data-k="${k}">${l}</button>`).join('')}</nav><div>${body}</div></div>`;
}
const navTypeLabel = x => ({ view: 'раздел', action: 'действие', folder: 'папка', note: 'страница', url: 'ссылка', dashboard: 'дашборд' }[x.type] || x.type);
ACT.setTab = (a) => { ui.setTab = a.dataset.k; recording = null; render(); };

/* ---------- запись значений ---------- */
function applySetting(path, v, refresh) {
  setP(C, path, v);
  saveCfg(refresh || path.startsWith('paths.'));
  if (path.startsWith('galaxy.')) GX.data();
  if (path.startsWith('appearance.') || path.startsWith('layout.')) { applyAppearance(); renderSide(); }
}
ACT.setVal = (a) => { let v = a.dataset.v; if (a.dataset.t === 'number') v = +v; applySetting(a.dataset.p, v); render(); };
document.addEventListener('input', e => {
  const p = e.target.dataset && e.target.dataset.set; if (!p) return;
  if (e.target.type === 'range') { const v = +e.target.value; const lab = document.querySelector(`[data-val="${p}"]`); if (lab) lab.textContent = v + (lab.textContent.replace(/^[\d.]+/, '')); setP(C, p, v); applyAppearance(); clearTimeout(ui._rt); ui._rt = setTimeout(() => { applySetting(p, v); renderSide(); }, 200); }
  if (e.target.type === 'color') { applySetting(p, e.target.value); }
});
document.addEventListener('change', e => {
  const p = e.target.dataset && e.target.dataset.set; if (!p) return;
  const t = e.target; let v = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value;
  if (t.tagName === 'INPUT' && t.type === 'text' || t.tagName === 'INPUT' && !t.type) v = String(v).trim();
  applySetting(p, v, !!t.dataset.refresh); if (t.type !== 'range') render();
});

/* ---------- горячие клавиши ---------- */
ACT.hkRec = (a) => { recording = a.dataset.k; render(); };
ACT.hkClear = (a) => { C.behavior.hotkeys[a.dataset.k] = ''; saveCfg(); render(); };
ACT.hkReset = () => { C.behavior.hotkeys = clone(S.defaults.behavior.hotkeys); saveCfg(); render(); toast('Стандартные клавиши'); };

/* ---------- навигация ---------- */
const navItem = id => C.nav.items.find(x => x.id === id);
ACT.navPin = (a) => { const x = navItem(a.dataset.id); x.pinned = !x.pinned; saveCfg(); render(); };
ACT.navVis = (a) => { const x = navItem(a.dataset.id); x.hidden = !x.hidden; saveCfg(); render(); };
ACT.navUp = (a) => { const i = C.nav.items.findIndex(x => x.id === a.dataset.id); if (i > 0) { const [x] = C.nav.items.splice(i, 1); C.nav.items.splice(i - 1, 0, x); saveCfg(); render(); } };
ACT.navDel = (a) => { C.nav.items = C.nav.items.filter(x => x.id !== a.dataset.id); saveCfg(); render(); toast('Пункт меню удалён'); };
ACT.navEdit = (a) => editNavItem(navItem(a.dataset.id));
ACT.navAdd = (a) => editNavItem({ id: uid('n'), type: a.dataset.t || 'folder', label: '', icon: '', target: '', hidden: false, pinned: false, _new: true });
document.addEventListener('change', e => {
  const f = e.target.dataset && e.target.dataset.navf; if (!f) return;
  const x = navItem(e.target.closest('[data-nav]').dataset.nav); if (!x) return; x[f] = e.target.value.trim() || x[f]; saveCfg(); renderSide();
});
let navDragId = null;
document.addEventListener('dragstart', e => { const r = e.target.closest && e.target.closest('[data-nav]'); if (!r) return; navDragId = r.dataset.nav; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', navDragId); } catch (err) {} });
document.addEventListener('dragover', e => { const r = e.target.closest && e.target.closest('[data-nav]'); if (!r || !navDragId) return; e.preventDefault(); $$('.nrow.over').forEach(x => x.classList.remove('over')); r.classList.add('over'); });
document.addEventListener('drop', e => { const r = e.target.closest && e.target.closest('[data-nav]'); if (!r || !navDragId) return; e.preventDefault(); const from = C.nav.items.findIndex(x => x.id === navDragId); const [it] = C.nav.items.splice(from, 1); const to = C.nav.items.findIndex(x => x.id === r.dataset.nav); C.nav.items.splice(to + (from <= to ? 1 : 0), 0, it); navDragId = null; saveCfg(); render(); });
document.addEventListener('dragend', () => { navDragId = null; $$('.nrow').forEach(x => x.classList.remove('drag', 'over')); });
function editNavItem(x) {
  if (!x) return;
  if (x.type === 'view' || x.type === 'action') {
    openModal({ title: 'Пункт меню', body: `<div class="frow">${F.text('label', 'Название', x.label)}${F.icon('icon', 'Иконка', x.icon)}</div>`, foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="navSaveOk">Сохранить</button>', onEnter: () => ACT.navSaveOk() });
    ACT.navSaveOk = () => { const v = readForm($('#modal')); x.label = v.label.trim() || x.label; x.icon = v.icon.trim() || x.icon; closeModal(); saveCfg(); render(); };
    return;
  }
  const types = [['folder', 'Раздел-папка — список заметок папки'], ['note', 'Страница — показывает заметку'], ['url', 'Ссылка на сайт'], ['dashboard', 'Дашборд Cockpit']];
  const tgt = x.type === 'folder' ? F.select('target', 'Папка', x.target, folderOptions(false)) : x.type === 'note' ? F.text('target', 'Заметка', x.target, { list: 'notesDL', ph: 'путь к заметке' }) : x.type === 'url' ? F.text('target', 'Адрес', x.target, { ph: 'https://…' }) : F.select('target', 'Дашборд', x.target, C.dashboards.map(d => [d.id, d.icon + ' ' + d.name]));
  openModal({ title: x._new ? 'Новый пункт меню' : 'Пункт меню', body: F.select('type', 'Тип', x.type, types) + `<div class="frow">${F.text('label', 'Название', x.label, { ph: 'Например: Trading' })}${F.icon('icon', 'Иконка', x.icon)}</div>` + tgt + F.toggle('pinned', 'В избранное (вверху меню)', x.pinned) + noteDatalist(),
    foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="navSaveOk">Сохранить</button>', onEnter: () => ACT.navSaveOk(),
    onMount: m => m.querySelector('[data-f=type]').addEventListener('change', ev => { const v = readForm(m); Object.assign(x, { type: ev.target.value, label: v.label, icon: v.icon, target: '' }); editNavItem(x); }) });
  ACT.navSaveOk = () => {
    const v = readForm($('#modal')); if (!v.target) return toast('Укажи, куда ведёт пункт');
    let target = v.target.trim(); if (x.type === 'note' && !/\.md$/.test(target)) target += '.md';
    const def = x.type === 'folder' ? target.split('/').pop() : x.type === 'note' ? target.split('/').pop().replace(/\.md$/, '') : x.type === 'dashboard' ? ((C.dashboards.find(d => d.id === target) || {}).name || 'Дашборд') : target.replace(/^https?:\/\//, '').split('/')[0];
    Object.assign(x, { type: v.type || x.type, label: v.label.trim() || def, icon: v.icon.trim() || ({ folder: '📁', note: '📄', url: '🌐', dashboard: '🧠' }[x.type]), target, pinned: !!v.pinned });
    const isNew = x._new; delete x._new;
    if (isNew) C.nav.items.push(x);
    closeModal(); saveCfg(x.type === 'note'); render(); toast(isNew ? 'Добавлено в меню' : 'Сохранено');
  };
}

/* ---------- данные и сброс ---------- */
ACT.resetSection = (a) => {
  const s = a.dataset.s; const name = (SET_TABS.find(t => t[0] === s) || [, s === 'dashboards' ? 'Дашборды' : s])[1];
  openModal({ title: 'Сбросить «' + name + '»?', body: '<p class="sub" style="font-size:13px">Настройки этого раздела вернутся к стандартным. Заметки не затрагиваются.</p>', foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn danger" data-act="resetSectionOk">Сбросить</button>' });
  ACT.resetSectionOk = () => {
    const def = clone(S.defaults);
    if (s === 'dashboards') { C.dashboards = def.dashboards; C.activeDashboard = def.activeDashboard; }
    else if (s === 'hotkeys') C.behavior.hotkeys = def.behavior.hotkeys;
    else if (s === 'galaxy') C.galaxy = def.galaxy;
    else C[s] = def[s];
    closeModal(); saveCfg(true); GX.data(); render(); toast('Сброшено');
  };
};
ACT.resetAll = () => {
  openModal({ title: 'Сбросить все настройки?', body: '<p class="sub" style="font-size:13px">Дашборды, галактика, меню, оформление — всё вернётся к стандартному виду. Заметки, задачи и файлы останутся на месте. Совет: сначала сделайте экспорт.</p>', foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn danger" data-act="resetAllOk">Сбросить всё</button>' });
  ACT.resetAllOk = () => { C = clone(S.defaults); S.config = C; closeModal(); saveCfg(true); GX.data(); render(); toast('Все настройки сброшены'); };
};
ACT.gxUnhideAll = () => { Object.values(C.galaxy.objects).forEach(o => { if (o) delete o.hidden; }); C.galaxy.hidden = { kinds: [], folders: [] }; saveCfg(); GX.data(); render(); toast('Все объекты снова видны'); };
ACT.gxResetLayout = () => { Object.values(C.galaxy.objects).forEach(o => { if (o) { delete o.x; delete o.y; } }); saveCfg(); GX.data(); render(); toast('Планеты вернулись на орбиты'); };
ACT.cfgExport = () => {
  const blob = new Blob([JSON.stringify({ app: 'second-brain', version: S.meta.version, exported: new Date().toISOString(), config: C }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'second-brain-settings-' + D.today + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Файл настроек сохранён');
};
ACT.cfgImport = () => {
  openModal({ title: 'Импорт настроек', body: '<div class="field"><label>Вставь содержимое JSON-файла</label><textarea class="inp" data-f="json" rows="10" style="font-family:var(--mono);font-size:11px"></textarea><span class="hint">Текущие настройки будут заменены. Заметки не затрагиваются.</span></div>', foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="cfgImportOk">Импортировать</button>' });
  ACT.cfgImportOk = () => { const j = readForm($('#modal')).json.trim(); if (!j) return; try { JSON.parse(j); } catch (e) { return toast('Это не похоже на JSON'); } closeModal(); firstState = true; send({ type: 'importConfig', json: j }); };
};
