/* ======================================================================
 * galaxy.js — интерактивная карта Второго мозга
 * Уровни: корень → папки → подпапки/заметки; у заметки — её связи.
 * Планеты = реальные папки и заметки + свои группы и ссылки (только в галактике).
 * Перерисовка только когда что-то меняется (или включено вращение).
 * ====================================================================== */
const GX = (() => {
  const G = { active: false };
  let host, cv, ctx, W = 0, H = 0, DPR = 1, inited = false;
  let level = 'root', nodes = [], byId = {}, edges = [], center = null, capNote = '';
  let sel = null, hover = null, edit = false, linkFrom = null, dragNode = null, forceShow = null;
  let T = 0, last = 0, running = false, dirty = true, starsCv = null, dust = [];
  const cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 };
  const P = {}; // id → [sx, sy, sr]
  const FOG = () => document.body.classList.contains('fog');
  const CC = {}; let lastPaint = 0;
  const GS = () => C.galaxy.settings;
  const OBJ = () => C.galaxy.objects;
  const root = () => (S.meta.root || '').replace(/\/$/, '');
  const ICONS = [[/входящ|inbox/i, '📥'], [/задач|task/i, '✅'], [/проект|project/i, '🚀'], [/сфер|area/i, '🧭'], [/заметк|note/i, '📝'], [/ресурс|resource/i, '📚'], [/книг|book/i, '📕'], [/курс|course/i, '🎧'], [/дневник|journal|daily/i, '📅'], [/обзор|review/i, '🔄'], [/архив|archive/i, '🗃'], [/шаблон|template/i, '🧩'], [/trad|трейд|торг/i, '📈'], [/финанс|financ|money|деньг/i, '💰'], [/work|работ/i, '💼'], [/learn|учёб|учеб/i, '🎓'], [/idea|иде/i, '💡'], [/personal|личн/i, '👤'], [/migrat|переезд/i, '✈️'], [/здоров|health/i, '💪'], [/семь|отношен/i, '❤️'], [/дом|быт/i, '🏡']];
  const PCOL = ['orange', 'blue', 'green', 'violet', 'pink', 'yellow', 'cyan'];
  const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const seedRnd = s => { let h = hash(s) || 1; return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; };
  const cssColor = name => { if (!name) return '#ffffff'; if (name.startsWith('#')) return name; const v = getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim(); return v || '#ffffff'; };
  const rgba = (hex, a) => { const m = String(hex).replace('#', ''); const n = m.length === 3 ? m.split('').map(c => c + c).join('') : m; const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16); return `rgba(${r || 255},${g || 255},${b || 255},${a})`; };

  /* ------------------------------------------------------------------ DOM */
  function init() {
    if (inited) return; inited = true;
    host = $('#gx');
    host.innerHTML = `<canvas id="gxc"></canvas>
      <div class="gx-bar" id="gxCrumb"><div class="gx-pill" id="gxCrumbs"></div></div>
      <div class="gx-bar" id="gxTop"><div class="gx-pill"><span style="padding-left:8px;color:#888">⌕</span><input id="gxSearch" placeholder="Найти в галактике…" autocomplete="off" spellcheck="false"></div><div class="gx-pill"><button data-gx="edit" id="gxEditBtn">✎ Редактировать</button></div></div>
      <div id="gxRes"></div>
      <div class="gx-bar" id="gxTools"><div class="gx-pill"><button data-gx="zout" title="Отдалить">−</button><button data-gx="zin" title="Приблизить">+</button><button data-gx="fit" title="Центрировать — показать всё">⌖</button><button data-gx="home" title="К главному объекту">⌂</button><button data-gx="up" title="На уровень выше">↑</button><button data-gx="pause" id="gxPause" title="Вращение">⏸</button><button data-gx="to3d" title="3D-вселенная (тема «Обсидиан · туман»)">3D</button></div></div>
      <div class="gx-bar" id="gxFilters"><div class="gx-pill"><button data-gx="filters">◐ Вид и фильтры</button></div></div>
      <div id="gxFilterPop"></div>
      <div class="gx-bar" id="gxEditBar"><div class="gx-pill"><button data-gx="newPlanet">＋ Планета</button><button data-gx="linkMode" id="gxLinkBtn">⟷ Связать</button><button data-gx="relayout" title="Вернуть автоматическое расположение на этом уровне">↺ Авто-раскладка</button><button data-gx="edit" class="acc">Готово</button></div></div>
      <div id="gxInfo"></div><div id="gxTip"></div><div id="gxHint"></div>`;
    cv = $('#gxc'); ctx = cv.getContext('2d');
    host.addEventListener('click', onUiClick);
    host.addEventListener('input', e => { if (e.target.id === 'gxSearch') doSearch(); if (e.target.dataset.gxf) onInfoInput(e); });
    host.addEventListener('change', e => { if (e.target.dataset.gxfilter) onFilter(e); if (e.target.dataset.gxf) onInfoInput(e, true); });
    host.addEventListener('keydown', e => { if (e.target.id === 'gxSearch') { if (e.key === 'Enter') { const b = $('#gxRes button'); if (b) b.click(); } if (e.key === 'Escape') { e.target.value = ''; doSearch(); e.target.blur(); } } });
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerleave', () => { hover = null; $('#gxTip').style.display = 'none'; kick(); });
    cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener('dblclick', onDbl);
    cv.addEventListener('contextmenu', onCtx);
    addEventListener('resize', () => { if (G.active) resize(); });
  }
  function resize() {
    const r = host.getBoundingClientRect(); DPR = Math.min(FOG() ? 1.5 : 2, devicePixelRatio || 1); W = r.width; H = r.height;
    cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    buildStars(); dirty = true; kick();
  }
  G.resize = () => { U3.resize(); if (inited && G.active) resize(); };
  const use3 = () => FOG() && GS().mode !== '2d';
  G.show = () => {
    init();
    if (use3()) { G.active = true; running = false; host.classList.add('u3on'); U3.show(host); return; }
    host.classList.remove('u3on'); U3.hide();
    const first = !G.active; G.active = true;
    if (first) { resize(); if (!nodes.length || G._stale) build(); updateUi(); }
    kick();
  };
  G.hide = () => { G.active = false; running = false; U3.hide(); };
  G.data = () => { U3.data(); if (!inited) return; G._stale = true; if (G.active) { build(true); updateUi(); kick(); } };
  G.onEsc = () => {
    if (U3.active) return U3.esc();
    if (linkFrom || G.linkMode) { linkFrom = null; G.linkMode = false; hint(''); updateUi(); return true; }
    if ($('#gxRes').classList.contains('on')) { $('#gxRes').classList.remove('on'); return true; }
    if ($('#gxFilterPop').classList.contains('on')) { $('#gxFilterPop').classList.remove('on'); return true; }
    if (sel) { sel = null; showInfo(); kick(); return true; }
    if (edit) { G.toggleEdit(); return true; }
    if (level !== 'root') { goUp(); return true; }
    return false;
  };
  G.toggleEdit = () => { edit = !edit; G.linkMode = false; linkFrom = null; host.classList.toggle('edit', edit); hint(edit ? 'Режим редактирования: перетаскивай планеты, правая кнопка — меню, «Связать» — соединить объекты' : ''); updateUi(); showInfo(); kick(); if (!edit) setTimeout(() => hint(''), 0); };
  G.reveal = (id, enter) => { if (U3.active && String(id).startsWith('n:')) return U3.reveal(String(id).slice(2)); return reveal(id, enter); };

  /* --------------------------------------------------------- модель уровня */
  function noteIdx() { const m = {}; S.index.notes.forEach(n => m[n.p] = n); return m; }
  function folderIdx() { const m = {}; S.index.folders.forEach(f => m[f.path] = f); return m; }
  function hiddenFolder(path) { const R = root(); const top = (R ? path.slice(R.length + 1) : path).split('/')[0]; return C.galaxy.hidden.folders.includes(top); }
  function kindHidden(k) { return C.galaxy.hidden.kinds.includes(k); }
  function defIcon(name, kind) { if (kind === 'note') return ''; const m = ICONS.find(([re]) => re.test(name)); return m ? m[1] : kind === 'group' ? '✦' : '🪐'; }
  function levelInfo(id) {
    if (id === 'root') return { kind: 'root', label: S.meta.vault || 'Второй мозг', path: root() };
    const o = OBJ()[id] || {};
    if (id.startsWith('f:')) return { kind: 'folder', path: id.slice(2), label: o.label || id.slice(2).split('/').pop() };
    if (id.startsWith('n:')) return { kind: 'note', path: id.slice(2), label: o.label || id.slice(2).split('/').pop().replace(/\.md$/, '') };
    if (o.kind === 'link') return { kind: 'link', ref: o.ref, refKind: o.refKind, label: o.label };
    return { kind: 'group', label: o.label || 'Группа' };
  }
  function mkNode(id, kind, base) {
    const o = OBJ()[id] || {};
    const n = Object.assign({ id, kind, ref: null, label: '', count: 0, deg: 0, m: 0 }, base);
    n.label = o.label || n.label;
    n.icon = o.icon != null && o.icon !== '' ? o.icon : defIcon(n.label, kind === 'link' ? (o.refKind || 'folder') : kind);
    n.color = o.color || (kind === 'note' ? '' : PCOL[hash(n.label) % PCOL.length]);
    n.size = o.size || 1;
    n.fx = o.x; n.fy = o.y; n.hidden = !!o.hidden; n.custom = id.startsWith('c:');
    return n;
  }
  function build(keepCam) {
    G._stale = false;
    const NI = noteIdx(), FI = folderIdx(), R = root();
    const s = GS();
    let L = levelInfo(level);
    if ((L.kind === 'folder' && !FI[L.path]) || (L.kind === 'note' && !NI[L.path]) || ((L.kind === 'group' || L.kind === 'link') && !OBJ()[level])) { level = 'root'; L = levelInfo('root'); }
    const list = [];
    const customs = Object.entries(OBJ()).filter(([id, o]) => id.startsWith('c:') && o && o.parent === level);
    if (L.kind === 'root' || L.kind === 'folder') {
      const dir = L.kind === 'root' ? R : L.path;
      if (!kindHidden('folder')) S.index.folders.filter(f => f.parent === dir && !hiddenFolder(f.path)).forEach(f => {
        // размер содержимого всего поддерева
        let cnt = 0; for (const n of S.index.notes) if (n.f === f.path || n.f.startsWith(f.path + '/')) cnt++;
        list.push(mkNode('f:' + f.path, 'folder', { ref: f.path, label: f.name, count: cnt, sub: f.sub }));
      });
      if (!kindHidden('note') && s.showNotes) {
        let notes = S.index.notes.filter(n => n.f === dir && !n.tpl);
        const total = notes.length;
        notes = notes.slice().sort((a, b) => (b.l.length + b.in) - (a.l.length + a.in) || b.m - a.m);
        const cap = +s.maxNotes || 160;
        let shown = notes.slice(0, cap);
        if (forceShow && forceShow.startsWith('n:') && !shown.find(n => 'n:' + n.p === forceShow)) { const f = notes.find(n => 'n:' + n.p === forceShow); if (f) shown.push(f); }
        capNote = total > shown.length ? `показаны ${shown.length} из ${total} заметок — остальные через поиск` : '';
        shown.forEach(n => list.push(mkNode('n:' + n.p, 'note', { ref: n.p, label: n.t, deg: n.l.length + n.in, m: n.m })));
      } else capNote = '';
    } else if (L.kind === 'note') {
      capNote = '';
      const me = NI[L.path]; const nb = new Set(me ? me.l : []);
      S.index.notes.forEach(n => { if (n.l.includes(L.path)) nb.add(n.p); });
      if (!kindHidden('note')) [...nb].filter(p => NI[p] && !hiddenFolder(NI[p].f)).forEach(p => { const n = NI[p]; list.push(mkNode('n:' + p, 'note', { ref: p, label: n.t, deg: n.l.length + n.in, m: n.m, linkOut: me && me.l.includes(p) })); });
    } else capNote = '';
    if (!kindHidden('group')) customs.forEach(([id, o]) => {
      let cnt = 0; if (o.kind === 'link' && o.ref) { if (o.refKind === 'folder') S.index.notes.forEach(n => { if (n.f === o.ref || n.f.startsWith(o.ref + '/')) cnt++; }); }
      else cnt = Object.values(OBJ()).filter(x => x && x.parent === id).length;
      list.push(mkNode(id, o.kind === 'link' ? 'link' : 'group', { ref: o.ref || null, label: o.label || 'Без названия', count: cnt }));
    });
    nodes = list.filter(n => !n.hidden);
    byId = {}; nodes.forEach(n => byId[n.id] = n);
    // центр уровня
    const lo = OBJ()[level] || {};
    center = { id: level, kind: L.kind, label: lo.label || L.label, icon: lo.icon || (L.kind === 'root' ? '' : defIcon(L.label, L.kind === 'note' ? 'note' : 'folder')), color: lo.color || (L.kind === 'root' ? 'orange' : PCOL[hash(L.label) % PCOL.length]), path: L.path };
    layout();
    buildEdges(NI);
    if (sel && !byId[sel] && sel !== level) sel = null;
    if (!keepCam) fit(true);
    dirty = true;
  }
  /* автоматическая раскладка по орбитам */
  function layout() {
    const planets = nodes.filter(n => n.kind !== 'note'), moons = nodes.filter(n => n.kind === 'note');
    planets.sort((a, b) => a.custom - b.custom || a.label.localeCompare(b.label, 'ru'));
    let ring = 0, idx = 0;
    const per = r => Math.max(6, Math.floor(2 * Math.PI * r / 150));
    let r0 = 250;
    planets.forEach(n => {
      const cap = per(r0); if (idx >= cap) { ring++; idx = 0; r0 += 150; }
      const cnt = Math.min(per(r0), planets.length - planets.indexOf(n) + idx);
      const a = (idx / Math.max(1, cnt)) * Math.PI * 2 + ring * 0.4 - Math.PI / 2;
      n.ax = Math.cos(a) * r0; n.ay = Math.sin(a) * r0; idx++;
    });
    const rStart = (planets.length ? r0 + 160 : 190);
    let rr = rStart, i0 = 0;
    while (i0 < moons.length) {
      const cap = Math.max(10, Math.floor(2 * Math.PI * rr / 46));
      const cnt = Math.min(cap, moons.length - i0);
      for (let k = 0; k < cnt; k++) {
        const n = moons[i0 + k], rnd = seedRnd(n.id);
        const a = (k / cnt) * Math.PI * 2 + (rr - rStart) / 64 * 0.37 + rnd() * 0.08 - Math.PI / 2;
        const r = rr + (rnd() - 0.5) * (cnt > 12 ? 22 : 8);
        n.ax = Math.cos(a) * r; n.ay = Math.sin(a) * r;
      }
      i0 += cnt; rr += 64;
    }
    nodes.forEach(n => { n.bx = n.fx != null ? n.fx : n.ax; n.by = n.fy != null ? n.fy : n.ay; n.r0 = Math.hypot(n.bx, n.by) || 1; });
  }
  function buildEdges(NI) {
    edges = [];
    const s = GS(); const L = levelInfo(level);
    const keyOf = {}; // путь заметки → id узла уровня
    if (L.kind === 'root' || L.kind === 'folder') {
      const dir = L.kind === 'root' ? root() : L.path;
      for (const n of S.index.notes) {
        if (byId['n:' + n.p]) { keyOf[n.p] = 'n:' + n.p; continue; }
        if (!(n.f === dir || n.f.startsWith(dir ? dir + '/' : ''))) continue;
        const restP = dir ? n.f.slice(dir.length + 1) : n.f; if (!restP) continue;
        const id = 'f:' + (dir ? dir + '/' : '') + restP.split('/')[0];
        if (byId[id]) keyOf[n.p] = id;
      }
      // связи через ссылки-планеты на папки
      if (s.links === 'all' || s.links === 'notes') {
        const agg = {};
        for (const n of S.index.notes) { const a = keyOf[n.p]; if (!a) continue; for (const q of n.l) { const b = keyOf[q]; if (!b || a === b) continue; const k = a < b ? a + '|' + b : b + '|' + a; agg[k] = (agg[k] || 0) + 1; } }
        for (const k in agg) { const [a, b] = k.split('|'); edges.push({ a, b, w: agg[k], kind: 'note' }); }
      }
    } else if (L.kind === 'note' && (s.links === 'all' || s.links === 'notes')) {
      nodes.forEach(n => { if (n.kind === 'note') edges.push({ a: level, b: n.id, w: 1, kind: 'note', center: true }); });
      for (const n of nodes) { const x = NI[n.ref]; if (!x) continue; for (const q of x.l) if (byId['n:' + q] && n.id < 'n:' + q) edges.push({ a: n.id, b: 'n:' + q, w: 1, kind: 'note' }); }
    }
    if (s.links === 'all' || s.links === 'custom') for (const l of C.galaxy.links) { if ((byId[l.a] || l.a === level) && (byId[l.b] || l.b === level)) edges.push({ a: l.a, b: l.b, w: 2, kind: 'custom', label: l.label || '' }); }
    nodes.forEach(n => { n.nb = new Set(); });
    edges.forEach(e => { if (byId[e.a]) byId[e.a].nb.add(e.b); if (byId[e.b]) byId[e.b].nb.add(e.a); });
  }

  /* ------------------------------------------------------- координаты */
  const base = () => Math.min(W, H) / 1150;
  const omega = r => 0.03 * (+GS().speed || 1) / Math.sqrt(Math.max(r, 60) / 100);
  function worldPos(n) { const a = T * omega(n.r0); if (!a) return [n.bx, n.by]; const c = Math.cos(a), s = Math.sin(a); return [n.bx * c - n.by * s, n.bx * s + n.by * c]; }
  const toScreen = (x, y) => { const s = base() * cam.z; return [W / 2 + (x - cam.x) * s, H / 2 + (y - cam.y) * s]; };
  const toWorld = (sx, sy) => { const s = base() * cam.z; return [cam.x + (sx - W / 2) / s, cam.y + (sy - H / 2) / s]; };
  function radiusOf(n) {
    if (n.kind === 'note') return (4 + Math.min(9, Math.sqrt(n.deg) * 1.7)) * n.size;
    return (20 + Math.min(16, Math.sqrt(n.count || 0) * 2.6)) * n.size;
  }
  function fit(instant) {
    let mx = 300; nodes.forEach(n => { mx = Math.max(mx, Math.hypot(n.bx, n.by) + radiusOf(n) + (n.kind === 'note' ? 110 : 60)); });
    cam.tx = 0; cam.ty = 0; cam.tz = clamp(1150 / (2 * mx) * 0.98, 0.25, 2.2);
    if (instant) { cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz * 0.85; }
    kick();
  }
  function zoomAt(mx, my, f) { const [wx, wy] = toWorld(mx, my); const nz = clamp(cam.tz * f, 0.2, 10); cam.tz = nz; cam.z = nz; const s = base() * nz; cam.tx = cam.x = wx - (mx - W / 2) / s; cam.ty = cam.y = wy - (my - H / 2) / s; dirty = true; kick(); }

  /* ------------------------------------------------------------ рисование */
  function buildStars() {
    starsCv = document.createElement('canvas'); starsCv.width = Math.max(1, W * DPR); starsCv.height = Math.max(1, H * DPR);
    const c = starsCv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, starsCv.width, starsCv.height);
    const rnd = seedRnd('stars'); for (let k = 0; k < 320; k++) { c.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; const s = rnd() * 1.2 * DPR; c.fillRect(rnd() * starsCv.width, rnd() * starsCv.height, s, s); }
    const rd = seedRnd('dust'); dust = []; for (let k = 0; k < 1800; k++) { const r = 70 + Math.pow(rd(), 0.8) * 760; dust.push({ r, th: rd() * 6.283, a: rd() * 0.5 + 0.1, s: rd() < 0.04 ? 1.4 : 0.6 }); }
  }
  function kick() { dirty = true; if (!running && G.active) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function frame(ts) {
    if (!G.active) { running = false; return; }
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    const rot = GS().rotate && !edit && !G.paused && !dragNode;
    if (rot) T += dt;
    const moving = Math.abs(cam.tx - cam.x) + Math.abs(cam.ty - cam.y) > 0.05 || Math.abs(cam.tz - cam.z) > 0.0005;
    if (moving) { cam.x += (cam.tx - cam.x) * 0.12; cam.y += (cam.ty - cam.y) * 0.12; cam.z += (cam.tz - cam.z) * 0.12; }
    if ((rot || moving || dirty) && (!FOG() || dirty || moving || dragNode || ts - lastPaint > 40)) { draw(); dirty = false; lastPaint = ts; }
    if (rot || moving || dragNode) requestAnimationFrame(frame); else running = false;
  }
  function drawHole(cx, cy, s, t) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.1); ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 190); g.addColorStop(0, 'rgba(255,214,160,.32)'); g.addColorStop(0.18, 'rgba(255,150,70,.12)'); g.addColorStop(0.5, 'rgba(120,60,20,.04)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-s * 200, -s * 200, s * 400, s * 400);
    const disk = front => { ctx.save(); ctx.beginPath(); front ? ctx.rect(-s * 400, 0, s * 800, s * 200) : ctx.rect(-s * 400, -s * 200, s * 800, s * 200); ctx.clip();
      for (let k = 0; k < 18; k++) { const rx = s * (40 + k * 5), ry = rx * 0.13, f = 1 - k / 18; const lg = ctx.createLinearGradient(-rx, 0, rx, 0); const fl = 0.85 + 0.15 * Math.sin(t * 2 + k);
        lg.addColorStop(0, `rgba(255,245,225,${0.9 * f * f * fl})`); lg.addColorStop(0.5, `rgba(255,190,120,${0.55 * f * f})`); lg.addColorStop(1, `rgba(255,120,50,${0.35 * f * f * fl})`);
        ctx.strokeStyle = lg; ctx.lineWidth = s * (k < 4 ? 3 : 2.2); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore(); };
    disk(false);
    ctx.save(); ctx.shadowColor = 'rgba(255,200,140,.9)'; ctx.shadowBlur = s * 14;
    for (let k = 0; k < 5; k++) { ctx.strokeStyle = `rgba(255,${220 - k * 20},${170 - k * 25},${0.55 - k * 0.09})`; ctx.lineWidth = s * (2.6 - k * 0.3); ctx.beginPath(); ctx.ellipse(0, s * 2, s * (41 + k * 3), s * (39 + k * 3.2), 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, s * 34, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,236,205,.85)'; ctx.lineWidth = s * 1.1; ctx.beginPath(); ctx.arc(0, 0, s * 35.2, 0, Math.PI * 2); ctx.stroke();
    disk(true); ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }
  function drawHoleMono(cx, cy, s, t) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.08);
    ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 200); g.addColorStop(0, 'rgba(232,232,232,.26)'); g.addColorStop(0.2, 'rgba(232,232,232,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-s * 200, -s * 200, s * 400, s * 400);
    const disk = front => { ctx.save(); ctx.beginPath(); front ? ctx.rect(-s * 400, 0, s * 800, s * 200) : ctx.rect(-s * 400, -s * 200, s * 800, s * 200); ctx.clip();
      for (let k = 0; k < 14; k++) { const rx = s * (40 + k * 6), ry = rx * 0.11, f = 1 - k / 14, fl = 0.85 + 0.15 * Math.sin(t * 2 + k);
        ctx.strokeStyle = `rgba(236,236,236,${0.75 * f * f * fl})`; ctx.lineWidth = s * (k < 4 ? 2.6 : 1.8); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore(); };
    disk(false);
    for (let k = 0; k < 5; k++) { ctx.strokeStyle = `rgba(236,236,236,${0.5 - k * 0.09})`; ctx.lineWidth = s * (2.4 - k * 0.3) + k * 2; ctx.beginPath(); ctx.ellipse(0, s * 2, s * (41 + k * 3), s * (39 + k * 3.2), 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, s * 34, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(247,247,247,.9)'; ctx.lineWidth = s * 1.1; ctx.beginPath(); ctx.arc(0, 0, s * 35.2, 0, Math.PI * 2); ctx.stroke();
    disk(true);
    const st = ctx.createLinearGradient(-s * 300, 0, s * 300, 0); st.addColorStop(0, 'rgba(255,255,255,0)'); st.addColorStop(0.5, 'rgba(255,255,255,.9)'); st.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = st; ctx.fillRect(-s * 300, -s * 0.8, s * 600, s * 1.6);
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }
  function drawCoreMono(cx, cy, s) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 120); g.addColorStop(0, 'rgba(232,232,232,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(cx - s * 120, cy - s * 120, s * 240, s * 240);
    ctx.restore(); ctx.fillStyle = '#f0f0f0'; ctx.beginPath(); ctx.arc(cx, cy, s * 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,240,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, s * 18, 0, Math.PI * 2); ctx.stroke();
  }
  function constellation(n, x, y, R, dim, hi) {
    const K = clamp(Math.round(8 + Math.sqrt(n.count || 1) * 4), 8, 46);
    let c = CC[n.id];
    if (!c || c.K !== K) {
      const rnd = seedRnd('c' + n.id), pts = [];
      for (let k = 0; k < K; k++) { const a = rnd() * 6.283, d = Math.pow(rnd(), 0.65); pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.85, rnd() < 0.16 ? 2.2 : 1.1, 0.45 + rnd() * 0.55, rnd() * 6.28]); }
      const ed = []; pts.forEach((p, i) => { pts.map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2]).filter(e => e[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(e => { if (i < e[0] && e[1] < 0.25) ed.push([i, e[0]]); }); });
      c = CC[n.id] = { K, pts, ed };
    }
    ctx.globalAlpha = dim; ctx.strokeStyle = `rgba(232,232,232,${hi ? 0.32 : 0.14})`; ctx.lineWidth = 0.8; ctx.beginPath();
    for (const [a, b] of c.ed) { ctx.moveTo(x + c.pts[a][0] * R, y + c.pts[a][1] * R); ctx.lineTo(x + c.pts[b][0] * R, y + c.pts[b][1] * R); }
    ctx.stroke(); ctx.fillStyle = '#f0f0f0';
    for (const p of c.pts) { const sz = p[2] * (hi ? 1.25 : 1); ctx.globalAlpha = dim * p[3] * (0.75 + 0.25 * Math.sin(T * 1.5 + p[4])) * (hi ? 1 : 0.85); ctx.fillRect(x + p[0] * R - sz / 2, y + p[1] * R - sz / 2, sz, sz); if (p[2] > 2) { ctx.globalAlpha *= 0.22; ctx.beginPath(); ctx.arc(x + p[0] * R, y + p[1] * R, sz * 2.4, 0, Math.PI * 2); ctx.fill(); } }
    ctx.globalAlpha = dim;
  }
  function drawStar(cx, cy, s, col, icon) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 150); g.addColorStop(0, rgba(col, 0.38)); g.addColorStop(0.25, rgba(col, 0.12)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - s * 150, cy - s * 150, s * 300, s * 300); ctx.restore();
    const g2 = ctx.createRadialGradient(cx - s * 12, cy - s * 14, s * 4, cx, cy, s * 46); g2.addColorStop(0, '#fff'); g2.addColorStop(0.35, rgba(col, 1)); g2.addColorStop(1, rgba(col, 0.35));
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(cx, cy, s * 44, 0, Math.PI * 2); ctx.fill();
    if (icon) { ctx.font = `${Math.round(s * 34)}px -apple-system,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.filter = 'grayscale(1)'; ctx.fillText(icon, cx, cy + s * 2); ctx.filter = 'none'; ctx.textBaseline = 'alphabetic'; }
  }
  function draw() {
    const s = base() * cam.z;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const fog = FOG();
    if (fog) ctx.clearRect(0, 0, cv.width, cv.height); else if (starsCv) ctx.drawImage(starsCv, 0, 0); else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const [hx, hy] = toScreen(0, 0);
    const haze = ctx.createRadialGradient(hx, hy, 0, hx, hy, s * 800); haze.addColorStop(0, fog ? 'rgba(0,0,0,.55)' : 'rgba(60,50,45,.2)'); haze.addColorStop(0.6, fog ? 'rgba(0,0,0,.3)' : 'rgba(25,22,22,.1)'); haze.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = haze; ctx.fillRect(0, 0, W, H);
    if (GS().dust) { for (const d of dust) { const a = d.th + T * omega(d.r); const x = W / 2 + (Math.cos(a) * d.r - cam.x) * s, y = H / 2 + (Math.sin(a) * d.r - cam.y) * s; if (x < 0 || y < 0 || x > W || y > H) continue; ctx.fillStyle = `rgba(230,225,215,${d.a})`; ctx.fillRect(x, y, d.s, d.s); } }
    // орбиты планет — едва заметные
    ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.lineWidth = 1;
    const rings = [...new Set(nodes.filter(n => n.kind !== 'note' && n.fx == null).map(n => Math.round(n.r0)))];
    rings.forEach(r => { ctx.beginPath(); ctx.arc(hx, hy, r * s, 0, Math.PI * 2); ctx.stroke(); });
    // позиции
    for (const k in P) delete P[k];
    P[level] = [hx, hy, (center.kind === 'root' ? 50 : 44) * s * 1.1];
    nodes.forEach(n => { const [x, y] = worldPos(n); const [sx, sy] = toScreen(x, y); P[n.id] = [sx, sy, radiusOf(n) * s * (fog && n.kind !== 'note' ? 1.6 : 1)]; });
    const focus = sel || hover;
    const fset = focus ? new Set([focus, ...((byId[focus] && byId[focus].nb) || [])]) : null;
    if (focus === level) nodes.forEach(n => fset.add(n.id));
    // связи
    const lo = +GS().linkOpacity || 0.5, curved = GS().curved;
    for (const e of edges) {
      const A = P[e.a], B = P[e.b]; if (!A || !B) continue;
      const hi = fset && (e.a === focus || e.b === focus);
      const alpha = (e.kind === 'custom' ? 0.55 : Math.min(0.5, 0.08 + 0.05 * e.w)) * lo * (fset ? (hi ? 2.2 : 0.25) : 1);
      ctx.strokeStyle = e.kind === 'custom' ? `rgba(${hi ? '255,200,140' : '160,200,255'},${Math.min(1, alpha)})` : `rgba(255,${hi ? '200,150' : '255,255'},${Math.min(1, alpha)})`;
      ctx.lineWidth = e.kind === 'custom' ? 1.6 : Math.min(3, 0.6 + Math.log2(1 + e.w) * 0.5);
      if (e.kind === 'custom') ctx.setLineDash([5, 4]); else ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]);
      if (curved) { const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, dx = B[0] - A[0], dy = B[1] - A[1]; ctx.quadraticCurveTo(mx - dy * 0.12, my + dx * 0.12, B[0], B[1]); } else ctx.lineTo(B[0], B[1]);
      ctx.stroke();
      if (e.label && (hi || cam.z > 1.4)) { ctx.setLineDash([]); ctx.font = '10px -apple-system,sans-serif'; ctx.fillStyle = 'rgba(200,210,230,.8)'; ctx.textAlign = 'center'; ctx.fillText(e.label, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 4); }
    }
    ctx.setLineDash([]);
    if (linkFrom && P[linkFrom] && G.mouse) { ctx.strokeStyle = 'rgba(255,200,140,.8)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(P[linkFrom][0], P[linkFrom][1]); ctx.lineTo(G.mouse[0], G.mouse[1]); ctx.stroke(); ctx.setLineDash([]); }
    // центр
    if (center.kind === 'root') (fog ? drawHoleMono : drawHole)(hx, hy, s * 1.35, T); else if (fog) drawCoreMono(hx, hy, s); else drawStar(hx, hy, s, cssColor(center.color), center.icon);
    ctx.textAlign = 'center'; ctx.font = '500 12px -apple-system,Inter,sans-serif';
    const cl = center.label; const lw = ctx.measureText(cl).width + 22; const ly = hy + (center.kind === 'root' ? 70 : 56) * s;
    ctx.fillStyle = fog ? 'rgba(20,20,20,.86)' : 'rgba(28,28,32,.8)'; rr(hx - lw / 2, ly, lw, 22, 9); ctx.fill(); ctx.fillStyle = sel === level ? '#fff' : '#ddd'; ctx.fillText(cl, hx, ly + 15);
    // планеты и заметки
    const now = Date.now(), lbl = GS().labels;
    nodes.forEach(n => {
      const [x, y, r] = P[n.id]; if (x < -80 || y < -80 || x > W + 80 || y > H + 80) return;
      const dim = fset && !fset.has(n.id) ? 0.28 : 1;
      const col = fog ? (now - n.m < 7 * 864e5 ? '#ffffff' : '#d4d4d4') : n.color ? cssColor(n.color) : (now - n.m < 7 * 864e5 ? '#ffd7b0' : '#eef0f7');
      ctx.globalAlpha = dim;
      if (n.kind === 'note') {
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(x, y, 0, x, y, r * 4); gg.addColorStop(0, rgba(col, 0.35)); gg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gg; ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, r * 0.62), 0, Math.PI * 2); ctx.fill();
        if (n.icon && !fog) { ctx.font = `${Math.max(10, r * 1.3)}px -apple-system,"Apple Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.filter = 'grayscale(1)'; ctx.fillText(n.icon, x, y); ctx.filter = 'none'; ctx.textBaseline = 'alphabetic'; }
      } else if (fog) {
        constellation(n, x, y, r, dim, n.id === focus || n.id === sel);
      } else {
        ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4); gl.addColorStop(0, rgba(col, 0.28)); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.55, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0.18));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = 1.2; ctx.stroke();
        if (n.kind === 'folder' || n.kind === 'group') { ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, r * 1.45, r * 0.42, -0.35, 0, Math.PI * 2); ctx.stroke(); }
        if (n.kind === 'link') { ctx.setLineDash([3, 3]); ctx.strokeStyle = rgba(col, 0.9); ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
        if (n.icon) { ctx.font = `${Math.round(r * 0.95)}px -apple-system,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.filter = 'grayscale(1)'; ctx.fillText(n.icon, x, y + 1); ctx.filter = 'none'; ctx.textBaseline = 'alphabetic'; }
      }
      if (edit && n.kind !== 'note') { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      if ((n.id === sel && !(fog && n.kind !== 'note')) || n.id === linkFrom) { ctx.strokeStyle = n.id === linkFrom ? 'rgba(255,200,140,.95)' : 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke(); }
      // подписи
      const showL = n.kind !== 'note' || lbl === 'all' || n.id === focus || (fset && fset.has(n.id) && focus) || (lbl === 'auto' && (cam.z > 1.7 || n.deg >= (cam.z > 1.2 ? 4 : 8)));
      if (showL && lbl !== 'none' || (lbl === 'hover' && n.id === focus)) {
        ctx.textAlign = 'center';
        if (n.kind === 'note') { ctx.font = '10.5px -apple-system,Inter,sans-serif'; ctx.fillStyle = 'rgba(223,223,223,.85)'; ctx.fillText(n.label.length > 30 ? n.label.slice(0, 29) + '…' : n.label, x, y + r + 12); }
        else { ctx.font = fog ? '500 11.5px -apple-system,Inter,sans-serif' : '600 12px -apple-system,Inter,sans-serif'; ctx.fillStyle = 'rgba(243,243,243,.95)'; ctx.fillText(n.label, x, y + r + 17); ctx.font = '10px -apple-system,Inter,sans-serif'; ctx.fillStyle = 'rgba(158,158,158,.85)'; const sub = n.kind === 'group' ? (n.count ? n.count + ' ' + plural(n.count, 'объект', 'объекта', 'объектов') : 'группа') : n.kind === 'link' ? '↗ ссылка' : n.count + ' ' + plural(n.count, 'заметка', 'заметки', 'заметок'); ctx.fillText(sub, x, y + r + 30); }
      }
      ctx.globalAlpha = 1;
    });
    if (capNote) { ctx.textAlign = 'center'; ctx.font = '11px -apple-system,sans-serif'; ctx.fillStyle = 'rgba(158,158,158,.7)'; ctx.fillText(capNote, W / 2, H - 66); }
    if (!nodes.length) { ctx.textAlign = 'center'; ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = 'rgba(198,198,198,.8)'; ctx.fillText(level === 'root' ? 'Хранилище пустое' : 'Здесь пока пусто — правая кнопка мыши → «Новая планета»', W / 2, H / 2 + 120); }
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  /* --------------------------------------------------------- взаимодействие */
  function pick(mx, my) { let best = null, bd = Infinity; for (const id in P) { const [x, y, r] = P[id]; const d = Math.hypot(x - mx, y - my); if (d < Math.max(r, 7) + 6 && d < bd) { bd = d; best = id; } } return best; }
  const pointers = new Map(); let down = null, pinch = null;
  function onDown(e) {
    cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.tz }; down = null; return; }
    if (e.button === 2) return;
    const id = pick(e.offsetX, e.offsetY);
    down = { x: e.offsetX, y: e.offsetY, cx: cam.tx, cy: cam.ty, id, moved: false, t: Date.now() };
    if (edit && id && byId[id] && !G.linkMode) dragNode = byId[id];
  }
  function onMove(e) {
    G.mouse = [e.offsetX, e.offsetY];
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const f = d / pinch.d; cam.tz = cam.z = clamp(pinch.z * f, 0.2, 10); dirty = true; kick(); return; }
    if (down) {
      const dx = e.offsetX - down.x, dy = e.offsetY - down.y; if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
      if (dragNode && down.moved) {
        const [wx, wy] = toWorld(e.offsetX, e.offsetY); const a = -T * omega(dragNode.r0); const c = Math.cos(a), s = Math.sin(a);
        dragNode.bx = wx * c - wy * s; dragNode.by = wx * s + wy * c; dragNode.r0 = Math.hypot(dragNode.bx, dragNode.by) || 1; dirty = true; kick(); return;
      }
      if (down.moved) { const s = base() * cam.z; cam.tx = cam.x = down.cx - dx / s; cam.ty = cam.y = down.cy - dy / s; dirty = true; kick(); }
      return;
    }
    const h = pick(e.offsetX, e.offsetY);
    if (h !== hover) { hover = h; dirty = true; kick(); }
    const tip = $('#gxTip');
    if (h && (byId[h] || h === level)) {
      const n = byId[h] || center;
      const meta = n === center ? 'центр уровня' : n.kind === 'note' ? `${n.deg} ${plural(n.deg, 'связь', 'связи', 'связей')} · ${fmtD(n.m)}` : n.kind === 'link' ? 'ссылка → ' + esc(rel(n.ref || '')) : n.kind === 'group' ? 'группа' : `${n.count} ${plural(n.count, 'заметка', 'заметки', 'заметок')}`;
      tip.style.display = 'block'; tip.style.left = Math.min(W - 270, e.offsetX + 14) + 'px'; tip.style.top = e.offsetY + 12 + 'px';
      tip.innerHTML = `${esc(n.label)}<small>${meta}${n !== center && n.kind !== 'note' ? ' · двойной клик — внутрь' : ''}</small>`;
      cv.style.cursor = edit && n !== center ? 'move' : 'pointer';
    } else { tip.style.display = 'none'; cv.style.cursor = G.linkMode ? 'crosshair' : 'grab'; }
    if (linkFrom) { dirty = true; kick(); }
  }
  function onUp(e) {
    pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null;
    if (!down) return; const d = down; down = null;
    if (dragNode) { const n = dragNode; dragNode = null; if (d.moved) { const o = OBJ()[n.id] = OBJ()[n.id] || {}; o.x = Math.round(n.bx); o.y = Math.round(n.by); n.fx = o.x; n.fy = o.y; saveCfg(); kick(); return; } }
    if (d.moved) return;
    const id = d.id;
    if (G.linkMode) { if (!id) { linkFrom = null; hint('Выбери первый объект'); return kick(); } if (!linkFrom) { linkFrom = id; hint('Теперь выбери второй объект'); return kick(); } if (id !== linkFrom) toggleLink(linkFrom, id); linkFrom = null; hint('Связь сохранена — выбери следующий объект или нажми Esc'); return kick(); }
    if (!id) { sel = null; showInfo(); kick(); return; }
    if (id === level) { sel = level; showInfo(); kick(); return; }
    if (GS().click === 'open' && !edit) { openObj(byId[id]); return; }
    sel = id; showInfo(); kick();
  }
  function onDbl(e) {
    const id = pick(e.offsetX, e.offsetY);
    if (!id) return;
    if (id === level) return goUp();
    const n = byId[id]; if (!n) return;
    if (GS().dbl === 'open') return openObj(n);
    if (canEnter(n)) enter(n); else openObj(n);
  }
  function onCtx(e) {
    e.preventDefault();
    const id = pick(e.offsetX, e.offsetY); const r = cv.getBoundingClientRect(); const X = e.clientX, Y = e.clientY;
    const [wx, wy] = toWorld(e.offsetX, e.offsetY);
    if (!id) {
      const L = levelInfo(level);
      return openMenu(X, Y, [
        { icon: '🪐', label: 'Новая планета здесь…', run: () => newPlanetModal({ x: wx, y: wy }) },
        (L.kind === 'root' || L.kind === 'folder') && { icon: '📝', label: 'Новая заметка на этом уровне', run: () => send({ type: 'createNote', folder: L.kind === 'root' ? (root() || '/') : L.path, title: 'Новая заметка' }) },
        '-',
        { icon: '⌖', label: 'Центрировать', run: () => fit() },
        level !== 'root' && { icon: '↑', label: 'На уровень выше', run: () => goUp() },
        { icon: '⌂', label: 'К главному объекту', run: () => goLevel('root') },
        '-',
        { icon: '✎', label: edit ? 'Выйти из редактирования' : 'Режим редактирования', run: () => G.toggleEdit() },
        edit && { icon: '↺', label: 'Авто-раскладка уровня', run: () => relayout() }
      ]);
    }
    if (id === level) return openMenu(X, Y, centerMenu());
    sel = id; showInfo(); kick();
    openMenu(X, Y, nodeMenu(byId[id]));
  }
  function centerMenu() {
    const L = levelInfo(level);
    return [
      L.kind !== 'root' && L.kind !== 'group' && { icon: '↗', label: 'Открыть', run: () => openObj({ kind: L.kind, ref: L.path, id: level }) },
      { icon: '🪐', label: 'Новая планета внутри…', run: () => newPlanetModal({}) },
      { icon: '🎨', label: 'Иконка и цвет…', run: () => { sel = level; showInfo(); kick(); } },
      level !== 'root' && { icon: '↑', label: 'На уровень выше', run: () => goUp() }
    ];
  }
  function nodeMenu(n) {
    if (!n) return [];
    const it = [];
    it.push({ icon: '↗', label: n.kind === 'group' ? 'Показать группу' : 'Открыть', run: () => openObj(n) });
    if (canEnter(n)) it.push({ icon: '⤵', label: n.kind === 'note' ? 'Показать связи заметки' : 'Войти внутрь', k: 'двойной клик', run: () => enter(n) });
    it.push('-');
    if (n.kind === 'folder') {
      it.push({ icon: '📁', label: 'Создать подраздел (папку)…', run: () => newPlanetModal({ parentFolder: n.ref, type: 'folder' }) });
      it.push({ icon: '📝', label: 'Создать заметку внутри', run: () => send({ type: 'createNote', folder: n.ref, title: 'Новая заметка' }) });
    }
    if (n.kind === 'group') it.push({ icon: '🪐', label: 'Добавить объект внутрь…', run: () => newPlanetModal({ parent: n.id }) });
    it.push({ icon: '⟷', label: 'Соединить с…', run: () => { G.linkMode = true; linkFrom = n.id; if (!edit) G.toggleEdit(); hint('Выбери объект, с которым соединить «' + n.label + '»'); updateUi(); kick(); } });
    it.push({ icon: '✎', label: n.custom ? 'Переименовать…' : n.kind === 'folder' ? 'Переименовать папку…' : 'Переименовать заметку…', run: () => renameModal(n) });
    it.push({ icon: '🎨', label: 'Иконка, цвет, размер…', run: () => { sel = n.id; if (!edit) G.toggleEdit(); showInfo(); kick(); } });
    if (OBJ()[n.id] && (OBJ()[n.id].x != null)) it.push({ icon: '↺', label: 'Вернуть на орбиту', run: () => { delete OBJ()[n.id].x; delete OBJ()[n.id].y; saveCfg(); build(true); kick(); } });
    it.push('-');
    if (n.custom) it.push({ icon: '🗑', label: 'Удалить из галактики', danger: true, run: () => deleteCustom(n) });
    else it.push({ icon: '🙈', label: 'Скрыть из галактики (файлы останутся)', run: () => { (OBJ()[n.id] = OBJ()[n.id] || {}).hidden = true; saveCfg(); sel = null; showInfo(); build(true); updateUi(); kick(); toast('Скрыто — вернуть можно в «Вид и фильтры»'); } });
    return it;
  }
  const canEnter = n => n && (n.kind === 'folder' || n.kind === 'group' || n.kind === 'note' || (n.kind === 'link' && n.ref));
  function enter(n) {
    if (n.kind === 'link') { const id = (n.refKind || (OBJ()[n.id] || {}).refKind) === 'note' ? 'n:' + n.ref : 'f:' + n.ref; return goLevel(id); }
    goLevel(n.id);
  }
  function openObj(n) {
    if (!n) return;
    const kind = n.kind === 'link' ? ((OBJ()[n.id] || {}).refKind || 'folder') : n.kind;
    if (kind === 'note') return openNote(n.ref);
    if (kind === 'folder') return go({ view: 'folder', path: n.ref });
    if (n.kind === 'group') return enter(n);
  }
  function goLevel(id, focusId) {
    level = id; sel = focusId || null; hover = null; forceShow = focusId || null;
    build(false); updateUi(); showInfo();
    cam.z = cam.tz * 0.6; kick();
  }
  function goUp() {
    const L = levelInfo(level); let up = 'root';
    if (L.kind === 'folder') { const p = L.path.split('/').slice(0, -1).join('/'); up = p && p !== root() ? 'f:' + p : 'root'; }
    else if (L.kind === 'note') { const n = S.index.notes.find(x => x.p === L.path); up = n && n.f && n.f !== root() ? 'f:' + n.f : 'root'; }
    else if (L.kind === 'group') { up = (OBJ()[level] || {}).parent || 'root'; }
    const from = level; goLevel(up); if (byId[from]) { sel = from; showInfo(); }
  }
  function reveal(id, enterIt) {
    const NI = noteIdx();
    if (id.startsWith('f:')) { const p = id.slice(2); if (enterIt) return goLevel(id); const par = p.split('/').slice(0, -1).join('/'); goLevel(par && par !== root() ? 'f:' + par : 'root', id); }
    else if (id.startsWith('n:')) { const n = NI[id.slice(2)]; if (!n) return; goLevel(n.f && n.f !== root() ? 'f:' + n.f : 'root', id); }
    else if (id.startsWith('c:')) { const o = OBJ()[id]; if (!o) return; goLevel(o.parent || 'root', id); }
    const n = byId[id]; if (n) { const [x, y] = worldPos(n); cam.tx = x; cam.ty = y; cam.tz = Math.max(cam.tz, 1.6); showInfo(); kick(); }
  }
  function relayout() { nodes.forEach(n => { const o = OBJ()[n.id]; if (o) { delete o.x; delete o.y; } }); saveCfg(); build(true); kick(); toast('Расположение сброшено'); }
  function toggleLink(a, b) {
    const L = C.galaxy.links; const i = L.findIndex(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));
    if (i >= 0) { L.splice(i, 1); toast('Связь удалена'); } else { L.push({ id: uid('l'), a, b, label: '' }); toast('Связь создана ⟷'); }
    saveCfg(); build(true); showInfo(); kick();
  }
  function deleteCustom(n) {
    const o = OBJ()[n.id]; if (!o) return;
    Object.entries(OBJ()).forEach(([id, x]) => { if (x && x.parent === n.id) x.parent = o.parent || 'root'; });
    delete OBJ()[n.id]; C.galaxy.links = C.galaxy.links.filter(l => l.a !== n.id && l.b !== n.id);
    saveCfg(); sel = null; showInfo(); build(true); kick(); toast('Объект удалён из галактики');
  }

  /* ------------------------------------------------------------ окна */
  function newPlanetModal(o) {
    const L = levelInfo(o.parent || level);
    const parentFolder = o.parentFolder || (L.kind === 'folder' ? L.path : L.kind === 'root' ? root() : null);
    const types = [];
    if (parentFolder !== null && !o.parent) types.push(['folder', 'Новая папка в хранилище' + (parentFolder ? ' — в «' + parentFolder.split('/').pop() + '»' : ' — в корне')]);
    types.push(['group', 'Группа — только в галактике, для своих объектов']);
    types.push(['note', 'Ссылка на существующую заметку']);
    types.push(['folderLink', 'Ссылка на существующую папку']);
    const R = root();
    const body = F.select('type', 'Что создать', o.type || types[0][0], types) + `<div class="frow">${F.text('label', 'Название', '', { ph: 'Например: Trading' })}${F.icon('icon', 'Иконка', '')}</div>` + F.text('ref', 'Заметка (для ссылки)', '', { list: 'notesDL', ph: 'путь к заметке' }) + F.select('fref', 'Папка (для ссылки)', '', folderOptions(true)) + F.color('color', 'Цвет', '', true) + `<div class="field"><label>Размер</label><input type="range" min="0.5" max="2.5" step="0.1" value="1" data-f="size"></div>` + noteDatalist();
    openModal({ title: 'Новая планета', body, foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="gxCreateOk">Создать</button>', onEnter: () => ACT.gxCreateOk(),
      onMount: m => { const sync = () => { const t = m.querySelector('[data-f=type]').value; m.querySelector('[data-f=ref]').closest('.field').style.display = t === 'note' ? '' : 'none'; m.querySelector('[data-f=fref]').closest('.field').style.display = t === 'folderLink' ? '' : 'none'; }; m.querySelector('[data-f=type]').addEventListener('change', sync); sync(); } });
    ACT.gxCreateOk = () => {
      const v = readForm($('#modal')); const look = { icon: v.icon.trim(), color: v.color, size: +v.size || 1 };
      if (o.x != null) { look.x = Math.round(o.x); look.y = Math.round(o.y); }
      const parent = o.parent || level;
      if (v.type === 'folder') {
        const name = v.label.trim(); if (!name) return toast('Введи название');
        const key = uid('k'); createdCb[key] = path => { if (!path) return; OBJ()['f:' + path] = Object.assign({}, look); saveCfg(); };
        send({ type: 'createFolder', parent: parentFolder || R, name, key }); closeModal(); return;
      }
      if (v.type === 'group') { const name = v.label.trim() || 'Группа'; OBJ()['c:' + Math.random().toString(36).slice(2, 9)] = Object.assign({ kind: 'group', parent, label: name }, look); }
      if (v.type === 'note') { const ref = full((v.ref || '').trim()); const n = S.index.notes.find(x => x.p === ref || x.p === ref + '.md'); if (!n) return toast('Заметка не найдена'); OBJ()['c:' + Math.random().toString(36).slice(2, 9)] = Object.assign({ kind: 'link', refKind: 'note', ref: n.p, parent, label: v.label.trim() || n.t }, look); }
      if (v.type === 'folderLink') { if (!v.fref) return toast('Выбери папку'); const ref = full(v.fref); OBJ()['c:' + Math.random().toString(36).slice(2, 9)] = Object.assign({ kind: 'link', refKind: 'folder', ref, parent, label: v.label.trim() || ref.split('/').pop() }, look); }
      closeModal(); saveCfg(); build(true); updateUi(); kick(); toast('Планета создана 🪐');
    };
  }
  function renameModal(n) {
    const o = OBJ()[n.id] || {};
    const real = !n.custom;
    const body = F.text('name', real ? (n.kind === 'folder' ? 'Новое имя папки' : 'Новое имя заметки') : 'Название', n.label) + (real ? F.toggle('only', 'Только подпись в галактике (файл не переименовывать)', false, { hint: 'Иначе переименуется сам файл или папка — Obsidian обновит ссылки.' }) : '');
    openModal({ title: 'Переименовать', body, foot: '<button class="btn sec" data-act="modalClose">Отмена</button><button class="btn pri" data-act="gxRenameOk">Сохранить</button>', onEnter: () => ACT.gxRenameOk() });
    ACT.gxRenameOk = () => {
      const v = readForm($('#modal')); const name = v.name.trim(); if (!name) return;
      closeModal();
      if (!real || v.only) { (OBJ()[n.id] = OBJ()[n.id] || {}).label = name; saveCfg(); build(true); showInfo(); kick(); return; }
      if (o.label) { delete o.label; saveCfg(); }
      if (n.kind === 'folder') send({ type: 'renameFolder', path: n.ref, name });
      else send({ type: 'renameNote', path: n.ref, title: name });
    };
  }

  /* ---------------------------------------------------- панель объекта */
  function showInfo() {
    const box = $('#gxInfo'); if (!box) return;
    const id = sel; if (!id) { box.classList.remove('on'); box.innerHTML = ''; return; }
    const isCenter = id === level;
    const n = isCenter ? Object.assign({ id: level, kind: center.kind, ref: center.path, label: center.label, custom: level.startsWith('c:') }, center) : byId[id];
    if (!n) { box.classList.remove('on'); return; }
    const NI = noteIdx(), o = OBJ()[n.id] || {};
    let meta = '', pv = '', list = '';
    if (n.kind === 'note') { const x = NI[n.ref]; if (x) { meta = `${esc(rel(x.f) || 'корень')} · изменено ${fmtD(x.m)}`; pv = x.pv; const nb = new Set(x.l); S.index.notes.forEach(q => { if (q.l.includes(x.p)) nb.add(q.p); }); list = [...nb].filter(p => NI[p]).slice(0, 40).map(p => `<li data-gx="goNode" data-id="n:${esc(p)}">${x.l.includes(p) ? '→' : '←'} ${esc(NI[p].t)}</li>`).join(''); } }
    else if (n.kind === 'folder' || n.kind === 'root') { const dir = n.kind === 'root' ? root() : n.ref; const N = S.index.notes.filter(q => q.f === dir); meta = `${n.kind === 'root' ? S.index.notes.length + ' заметок во всём хранилище' : (n.count || N.length) + ' ' + plural(n.count || N.length, 'заметка', 'заметки', 'заметок')}`; list = N.slice(0, 30).map(q => `<li data-gx="goNode" data-id="n:${esc(q.p)}">📄 ${esc(q.t)}</li>`).join(''); }
    else if (n.kind === 'group') { meta = 'Группа в галактике'; list = Object.entries(OBJ()).filter(([, x]) => x && x.parent === n.id).map(([cid, x]) => `<li data-gx="goNode" data-id="${esc(cid)}">${esc(x.icon || '✦')} ${esc(x.label || '')}</li>`).join(''); }
    else if (n.kind === 'link') meta = 'Ссылка → ' + esc(rel(n.ref || ''));
    const custom = C.galaxy.links.filter(l => l.a === n.id || l.b === n.id);
    const nm = id => { const x = byId[id]; if (x) return x.label; if (id.startsWith('n:') || id.startsWith('f:')) return id.slice(2).split('/').pop().replace(/\.md$/, ''); return (OBJ()[id] || {}).label || id; };
    let h = `<button class="x" data-gx="closeInfo">✕</button><h3>${n.icon ? `<span>${esc(n.icon)}</span>` : ''}${esc(n.label)}</h3><div class="meta">${meta}</div>${pv ? `<div class="pv">${esc(pv)}</div>` : ''}`;
    h += `<div class="row">${n.kind !== 'group' && n.kind !== 'root' ? `<button class="btn pri sm" data-gx="open">↗ Открыть</button>` : ''}${!isCenter && canEnter(n) ? `<button class="btn sec sm" data-gx="enter">${n.kind === 'note' ? '⤵ Связи' : '⤵ Внутрь'}</button>` : ''}${isCenter && level !== 'root' ? '<button class="btn sec sm" data-gx="up">↑ Выше</button>' : ''}${!isCenter ? `<button class="btn sec sm" data-gx="menu">⋯</button>` : ''}</div>`;
    if (custom.length) h += `<div class="meta" style="margin-top:12px">Свои связи</div><ul>${custom.map(l => { const other = l.a === n.id ? l.b : l.a; return `<li>⟷ <span data-gx="goNode" data-id="${esc(other)}">${esc(nm(other))}</span> <button class="ibtn" style="height:20px;min-width:20px;color:#888" data-gx="unlink" data-l="${esc(l.id || '')}" data-a="${esc(l.a)}" data-b="${esc(l.b)}" title="Удалить связь">✕</button></li>`; }).join('')}</ul>`;
    if (list) h += `<div class="meta" style="margin-top:12px">${n.kind === 'note' ? 'Связи' : 'Содержимое'}</div><ul>${list}</ul>`;
    if (edit || isCenter) {
      h += `<div style="border-top:1px solid rgba(255,255,255,.08);margin-top:10px;padding-top:12px">`;
      h += `<div class="field"><label>Подпись в галактике</label><input class="inp" data-gxf="label" value="${esc(o.label || '')}" placeholder="${esc(n.label)}"></div>`;
      h += `<div class="field"><label>Иконка</label><input class="inp" data-gxf="icon" value="${esc(o.icon || '')}" placeholder="${esc(n.icon || 'эмодзи')}" style="width:110px"><div class="emo">${EMOJI.slice(0, 24).map(e => `<button type="button" data-gx="setIcon" data-v="${e}">${e}</button>`).join('')}<button type="button" data-gx="setIcon" data-v="" title="По умолчанию">∅</button></div></div>`;
      h += `<div class="field"><label>Цвет</label><div class="sw">${COLORS.map(c => `<button type="button" style="--c:var(--${c})" class="${(o.color || n.color) === c ? 'on' : ''}" data-gx="setColor" data-v="${c}"></button>`).join('')}<button type="button" class="none" data-gx="setColor" data-v="">∅</button></div></div>`;
      if (!isCenter) h += `<div class="field"><label>Размер · ${(o.size || 1).toFixed(1)}×</label><input type="range" min="0.5" max="2.5" step="0.1" value="${o.size || 1}" data-gxf="size"></div>`;
      if (!isCenter && o.x != null) h += `<button class="btn sec sm" data-gx="resetPos">↺ Вернуть на орбиту</button> `;
      h += '</div>';
    }
    box.innerHTML = h; box.classList.add('on');
  }
  function onInfoInput(e, final) {
    const k = e.target.dataset.gxf; const id = sel; if (!id) return;
    const o = OBJ()[id] = OBJ()[id] || {};
    if (k === 'size') { o.size = +e.target.value; e.target.previousElementSibling.textContent = 'Размер · ' + o.size.toFixed(1) + '×'; }
    else { const v = e.target.value.trim(); if (v) o[k] = v; else delete o[k]; }
    applyLook(id); if (final || k === 'size') saveCfg(); else { clearTimeout(G._lt); G._lt = setTimeout(saveCfg, 400); }
  }
  function applyLook(id) {
    const o = OBJ()[id] || {};
    if (id === level) { build(true); updateUi(); kick(); return; }
    const n = byId[id]; if (!n) return;
    if (o.label) n.label = o.label; if (o.icon !== undefined) n.icon = o.icon || defIcon(n.label, n.kind); if (o.color) n.color = o.color; n.size = o.size || 1;
    dirty = true; kick();
  }

  /* ---------------------------------------------------- верхние панели */
  function crumbs() {
    const chain = [];
    let L = levelInfo(level), id = level;
    const R = root();
    const pushFolders = p => { const parts = (R ? p.slice(R.length + 1) : p).split('/').filter(Boolean); let acc = R; parts.forEach(x => { acc = acc ? acc + '/' + x : x; chain.push(['f:' + acc, (OBJ()['f:' + acc] || {}).label || x]); }); };
    if (L.kind === 'folder') pushFolders(L.path);
    else if (L.kind === 'note') { const n = S.index.notes.find(x => x.p === L.path); if (n && n.f && n.f !== R) pushFolders(n.f); chain.push([level, L.label]); }
    else if (L.kind === 'group' || L.kind === 'link') { const g = []; while (id && id !== 'root' && OBJ()[id] && g.length < 20) { g.unshift([id, OBJ()[id].label || '…']); id = OBJ()[id].parent; } chain.push(...g); }
    return [['root', '🌌 ' + (S.meta.vault || 'Галактика')], ...chain];
  }
  function updateUi() {
    if (!inited) return;
    const cr = crumbs();
    $('#gxCrumbs').innerHTML = cr.map(([id, l], i) => `${i ? '<span class="sep">›</span>' : ''}<button data-gx="crumb" data-id="${esc(id)}">${esc(l)}</button>`).join('');
    $('#gxEditBtn').classList.toggle('on', edit); $('#gxEditBtn').textContent = edit ? '✓ Готово' : '✎ Редактировать';
    $('#gxLinkBtn').classList.toggle('on', !!G.linkMode);
    $('#gxPause').textContent = GS().rotate && !G.paused ? '⏸' : '▶'; $('#gxPause').title = GS().rotate && !G.paused ? 'Остановить вращение' : 'Запустить вращение';
    if ($('#gxFilterPop').classList.contains('on')) renderFilters();
  }
  function hint(t) { const h = $('#gxHint'); if (!h) return; h.textContent = t; h.classList.toggle('on', !!t); }
  function doSearch() {
    const q = $('#gxSearch').value.trim().toLowerCase(); const box = $('#gxRes');
    if (!q) { box.classList.remove('on'); box.innerHTML = ''; return; }
    const res = [];
    S.index.folders.forEach(f => { const l = ((OBJ()['f:' + f.path] || {}).label || f.name).toLowerCase(); if (l.includes(q)) res.push(['f:' + f.path, '📁', (OBJ()['f:' + f.path] || {}).label || f.name, rel(f.parent) || 'корень', l.startsWith(q) ? 3 : 2]); });
    Object.entries(OBJ()).forEach(([id, o]) => { if (id.startsWith('c:') && o && (o.label || '').toLowerCase().includes(q)) res.push([id, o.icon || '✦', o.label, 'в галактике', 3]); });
    S.index.notes.forEach(n => { if (n.tpl) return; const t = n.t.toLowerCase(); if (t.includes(q)) res.push(['n:' + n.p, '📄', n.t, rel(n.f) || 'корень', t.startsWith(q) ? 2 : 1]); });
    res.sort((a, b) => b[4] - a[4] || a[2].localeCompare(b[2]));
    box.innerHTML = res.slice(0, 40).map(([id, ic, l, sub]) => `<button data-gx="goNode" data-id="${esc(id)}"><span>${esc(ic)}</span><span>${esc(l)}</span><small>${esc(sub)}</small></button>`).join('') || '<div style="padding:10px;color:#888;font-size:12px">Ничего не найдено</div>';
    box.classList.add('on');
  }
  function renderFilters() {
    const s = GS(), h = C.galaxy.hidden, R = root();
    const tops = S.index.folders.filter(f => f.parent === R);
    const hiddenObjs = Object.entries(OBJ()).filter(([, o]) => o && o.hidden);
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(s[k]) === String(v) ? 'on' : ''}" data-gx="set" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    $('#gxFilterPop').innerHTML = `<h5>Показывать</h5>${[['folder', 'Папки'], ['note', 'Заметки'], ['group', 'Группы и ссылки']].map(([k, l]) => `<label><input type="checkbox" data-gxfilter="kind" data-k="${k}"${h.kinds.includes(k) ? '' : ' checked'}> ${l}</label>`).join('')}
      <h5>Разделы</h5>${tops.map(f => `<label><input type="checkbox" data-gxfilter="folder" data-k="${esc(f.name)}"${h.folders.includes(f.name) ? '' : ' checked'}> ${esc(f.name)}</label>`).join('')}
      <h5>Связи</h5>${seg('links', [['all', 'все'], ['notes', 'ссылки'], ['custom', 'свои'], ['none', 'нет']])}
      <label>Прозрачность <input type="range" min="0.1" max="1.5" step="0.1" value="${s.linkOpacity}" data-gxfilter="linkOpacity" style="flex:1"></label>
      <label><input type="checkbox" data-gxfilter="curved"${s.curved ? ' checked' : ''}> Изогнутые линии</label>
      <h5>Подписи заметок</h5>${seg('labels', [['auto', 'авто'], ['all', 'все'], ['hover', 'при наведении']])}
      <h5>Анимация</h5><label><input type="checkbox" data-gxfilter="rotate"${s.rotate ? ' checked' : ''}> Вращение орбит</label><label><input type="checkbox" data-gxfilter="dust"${s.dust ? ' checked' : ''}> Звёздная пыль</label>
      ${hiddenObjs.length ? `<h5>Скрытые объекты</h5>${hiddenObjs.map(([id, o]) => `<label><button class="btn sec sm" data-gx="unhide" data-id="${esc(id)}">Вернуть</button> ${esc(o.label || id.slice(2).split('/').pop())}</label>`).join('')}` : ''}
      <h5></h5><button class="btn ghost sm" data-gx="moreSettings">Все настройки галактики →</button>`;
  }
  function onFilter(e) {
    const t = e.target, k = t.dataset.gxfilter, h = C.galaxy.hidden, s = GS();
    if (k === 'kind') { const v = t.dataset.k; h.kinds = h.kinds.filter(x => x !== v); if (!t.checked) h.kinds.push(v); }
    else if (k === 'folder') { const v = t.dataset.k; h.folders = h.folders.filter(x => x !== v); if (!t.checked) h.folders.push(v); }
    else if (k === 'linkOpacity') s.linkOpacity = +t.value;
    else s[k] = t.checked;
    saveCfg(); build(true); updateUi(); kick();
  }
  function onUiClick(e) {
    if (e.target.closest('[data-gx="to3d"]')) { if (!FOG()) return toast('3D-вселенная работает в теме «Обсидиан · туман»'); GS().mode = '3d'; saveCfg(); G.hide(); G.show(); return; }
    const b = e.target.closest('[data-gx]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.gx;
    const n = sel ? (byId[sel] || (sel === level ? Object.assign({ kind: center.kind, ref: center.path, id: level }, center) : null)) : null;
    switch (a) {
      case 'edit': return G.toggleEdit();
      case 'zin': return zoomAt(W / 2, H / 2, 1.4);
      case 'zout': return zoomAt(W / 2, H / 2, 1 / 1.4);
      case 'fit': return fit();
      case 'home': return goLevel('root');
      case 'up': return goUp();
      case 'pause': if (!GS().rotate) { GS().rotate = true; G.paused = false; saveCfg(); } else G.paused = !G.paused; updateUi(); return kick();
      case 'filters': { const p = $('#gxFilterPop'); p.classList.toggle('on'); if (p.classList.contains('on')) renderFilters(); return; }
      case 'set': GS()[b.dataset.k] = b.dataset.v; saveCfg(); build(true); updateUi(); return kick();
      case 'unhide': { const o = OBJ()[b.dataset.id]; if (o) delete o.hidden; saveCfg(); build(true); updateUi(); return kick(); }
      case 'moreSettings': ui.setTab = 'galaxy'; return go({ view: 'settings' });
      case 'newPlanet': return newPlanetModal({});
      case 'linkMode': G.linkMode = !G.linkMode; linkFrom = null; hint(G.linkMode ? 'Выбери первый объект, затем второй. Повторная связь удаляет её.' : ''); updateUi(); return kick();
      case 'relayout': return relayout();
      case 'crumb': return goLevel(b.dataset.id);
      case 'goNode': $('#gxRes').classList.remove('on'); $('#gxSearch').value = ''; return reveal(b.dataset.id);
      case 'closeInfo': sel = null; showInfo(); return kick();
      case 'open': return openObj(n);
      case 'enter': return enter(n);
      case 'menu': { const r = b.getBoundingClientRect(); return openMenu(r.left, r.bottom + 4, nodeMenu(byId[sel])); }
      case 'unlink': C.galaxy.links = C.galaxy.links.filter(l => !((l.a === b.dataset.a && l.b === b.dataset.b))); saveCfg(); build(true); showInfo(); return kick();
      case 'setIcon': { const o = OBJ()[sel] = OBJ()[sel] || {}; if (b.dataset.v) o.icon = b.dataset.v; else delete o.icon; saveCfg(); applyLook(sel); return showInfo(); }
      case 'setColor': { const o = OBJ()[sel] = OBJ()[sel] || {}; if (b.dataset.v) o.color = b.dataset.v; else delete o.color; saveCfg(); if (sel !== level && !b.dataset.v) build(true); applyLook(sel); return showInfo(); }
      case 'resetPos': { const o = OBJ()[sel]; if (o) { delete o.x; delete o.y; } saveCfg(); build(true); showInfo(); return kick(); }
    }
  }
  return G;
})();
