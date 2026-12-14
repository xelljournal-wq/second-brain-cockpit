/* ======================================================================
 * sky.js — живой фон темы «Обсидиан · туман» и виджет «Пульс дня».
 * Экономный режим: фон рисуется в половинном разрешении, не чаще 20 кадров/с,
 * статичные слои (небо, море, виньетка, зерно) готовятся один раз,
 * когда окно не в фокусе — 2 кадра/с, когда вкладка скрыта — ничего.
 * ====================================================================== */
const SKY = (() => {
  const TAU = 6.2832, COL = '230,230,230';
  const MOB = !!BOOT.mobile || window.matchMedia('(max-width: 700px)').matches;
  let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const mouse = { x: -9999, y: -9999 };
  window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener('pointerdown', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener('pointerup', e => { if (e.pointerType === 'touch') mouse.x = mouse.y = -9999; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });

  const SCALE = 0.5;
  let cv = null, x = null, grainEl = null, imgEl = null, drawOn = false, bgUrl = {}, W = 0, H = 0, HZ = 0, sk = null, on = false, raf = 0, lastDraw = 0, last = 0, bw = 0, bh = 0;
  const pulses = document.getElementsByClassName('pulse-cv');
  const pstate = {};
  const mk = (w, h) => { const k = document.createElement('canvas'); k.width = Math.max(1, w); k.height = Math.max(1, h); return k; };
  const mode = () => document.body.classList.contains('anim-off') ? 'off' : document.body.classList.contains('anim-reduced') ? 'reduced' : 'full';

  function build() {
    W = window.innerWidth; H = window.innerHeight; HZ = Math.round(H * 0.8); bw = W; bh = H;
    cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
    x = cv.getContext('2d'); x.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    seed = 7;
    const sx = W / 1440, sy = HZ / 690;
    const bg = mk(cv.width, cv.height), b = bg.getContext('2d'); b.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    let g = b.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#040404'); g.addColorStop(0.7, '#0b0b0b'); g.addColorStop(1, '#212121'); b.fillStyle = g; b.fillRect(0, 0, W, HZ);
    g = b.createLinearGradient(0, HZ, 0, H); g.addColorStop(0, '#1a1a1a'); g.addColorStop(1, '#060606'); b.fillStyle = g; b.fillRect(0, HZ, W, H - HZ);
    g = b.createLinearGradient(0, HZ - 60, 0, HZ + 4); g.addColorStop(0, 'rgba(' + COL + ',0)'); g.addColorStop(1, 'rgba(' + COL + ',.16)'); b.fillStyle = g; b.fillRect(0, HZ - 60, W, 64);
    const ray = mk(16, 128), rg = ray.getContext('2d');
    let v = rg.createLinearGradient(0, 128, 0, 0); v.addColorStop(0, 'rgba(' + COL + ',1)'); v.addColorStop(0.25, 'rgba(' + COL + ',.55)'); v.addColorStop(1, 'rgba(' + COL + ',0)');
    rg.fillStyle = v; rg.fillRect(0, 0, 16, 128); rg.globalCompositeOperation = 'destination-in';
    v = rg.createLinearGradient(0, 0, 16, 0); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)'); rg.fillStyle = v; rg.fillRect(0, 0, 16, 128);
    const stars = []; const ns = Math.min(MOB ? 160 : 320, W * HZ / 3000); for (let i = 0; i < ns; i++) stars.push({ x: R() * W, y: R() * (HZ - 30), s: R() < 0.9 ? 1.6 : 2.6, a: 0.2 + R() * 0.6, ph: R() * TAU, tw: 0.0006 + R() * 0.002 });
    const bands = [
      { p: [[90, 640], [230, 430], [330, 200], [430, 0]], h: 330, ph: 0 },
      { p: [[260, 560], [360, 360], [470, 140], [560, -20]], h: 250, ph: 2 },
      { p: [[700, 600], [920, 520], [1180, 400], [1440, 300]], h: 200, ph: 4 },
    ].map(q => ({ p: q.p.map(([a, c]) => [a * sx, c * sy]), h: q.h * sy, ph: q.ph }));
    sk = { bg, ray, stars, bands, rw: Math.max(14, 40 * sx), sx, step: MOB ? 0.016 : 0.009 };
    if (!grainEl) {
      const gc = mk(220, 220), gx = gc.getContext('2d'), id = gx.createImageData(220, 220);
      for (let i = 0; i < id.data.length; i += 4) { const n = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = n; id.data[i + 3] = Math.random() < 0.5 ? 255 : 0; }
      gx.putImageData(id, 0, 0);
      grainEl = document.createElement('div'); grainEl.id = 'skyGrain'; grainEl.style.backgroundImage = 'url(' + gc.toDataURL() + ')'; cv.after(grainEl);
    }
  }
  const bez = (p, s) => { const u = 1 - s; return [u * u * u * p[0][0] + 3 * u * u * s * p[1][0] + 3 * u * s * s * p[2][0] + s * s * s * p[3][0], u * u * u * p[0][1] + 3 * u * u * s * p[1][1] + 3 * u * s * s * p[2][1] + s * s * s * p[3][1]]; };

  function drawSky(t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(sk.bg, 0, 0);
    x.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    x.fillStyle = '#fff';
    for (const s of sk.stars) { x.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(t * s.tw + s.ph)); x.fillRect(s.x, s.y, s.s, s.s); }
    x.globalCompositeOperation = 'lighter';
    for (const q of sk.bands) for (let s = 0; s <= 1; s += sk.step) {
      const [px, py] = bez(q.p, s), n = 0.5 + 0.5 * Math.sin(s * 14 + t * 0.00028 + q.ph) * Math.sin(s * 5.3 - t * 0.00016 + q.ph * 1.7);
      const hh = q.h * (0.45 + 0.55 * n) * (0.6 + 0.4 * Math.sin(s * 3.1 + q.ph));
      x.globalAlpha = (0.05 + n * 0.13) * (MOB ? 1.4 : 1); x.drawImage(sk.ray, px - sk.rw / 2, py - hh, sk.rw, hh);
    }
    x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgb(' + COL + ')';
    for (let i = 0; i < 26; i++) { const w = (40 + 260 * Math.abs(Math.sin(i * 1.7 + t * 0.0005))) * Math.max(0.4, sk.sx); x.globalAlpha = 0.06 * (1 - i / 26); x.fillRect(W / 2 - w / 2 + Math.sin(i + t * 0.0008) * 20 * sk.sx, HZ + 10 + i * 6.5, w, 2); }
    x.globalAlpha = 1;
  }

  function pulse(el, t, dt) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > window.innerHeight) return;
    const w = Math.round(r.width), h = Math.round(r.height), key = el.dataset.w || 'p';
    let p = pstate[key];
    if (!p || p.w !== w || p.h !== h) {
      const S = Math.min(w, h) / 2 / 240, n = Math.round((MOB ? 1500 : 2800) * clamp(S * 1.2, 0.35, 1)); seed = 11;
      const parts = []; for (let i = 0; i < n; i++) { const a = R() * TAU, rr = 48 + Math.pow(R(), 0.75) * 150, band = 0.5 + 0.5 * Math.sin(rr * 0.11 + Math.sin(a * 3) * 1.4) * Math.cos(a * 5 + rr * 0.02), edge = rr > 150 ? 1 + (rr - 150) / 40 : 1;
        parts.push({ a, r: rr * S, ring: rr < 100 ? 0 : rr < 150 ? 1 : 2, b: Math.min(1, (0.2 + band * 0.75) * edge * (0.6 + R() * 0.4)), ph: R() * TAU, ox: 0, oy: 0 }); }
      const spikes = []; for (let i = 0; i < 140; i++) spikes.push({ a: R() * TAU, l: (6 + R() * 40) * S, ph: R() * TAU });
      p = pstate[key] = { w, h, S, parts, spikes, rot: (p && p.rot) || [0, 0, 0], e: 0 };
    }
    if (el._pw !== w || el._ph !== h) { const dpr = Math.min(1.5, window.devicePixelRatio || 1); el.width = w * dpr; el.height = h * dpr; el._pw = w; el._ph = h; el._dpr = dpr; }
    const c = el.getContext('2d'); c.setTransform(el._dpr, 0, 0, el._dpr, 0, 0);
    const S = p.S, IX = w / 2, IY = h / 2, mx = mouse.x - r.left, my = mouse.y - r.top, RR = 120 * S, R2 = RR * RR;
    const dc = Math.hypot(mx - IX, my - IY), target = dc < 280 * S ? 1 - dc / (280 * S) * 0.5 : 0;
    p.e += (target - p.e) * 0.1; const E = p.e, spd = [0.00006, -0.00004, 0.00003];
    for (let k = 0; k < 3; k++) p.rot[k] += spd[k] * dt * (1 + E * 6);
    c.clearRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = 'rgb(' + COL + ')'; c.lineWidth = 1;
    for (const q of p.parts) {
      const a = q.a + p.rot[q.ring], bx = IX + Math.cos(a) * q.r, by = IY + Math.sin(a) * q.r;
      let tx = 0, ty = 0; const dx = bx - mx, dy = by - my, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d / RR) ** 2; tx = (dx / d * 46 - dy / d * 60) * f * S; ty = (dy / d * 46 + dx / d * 60) * f * S; }
      q.ox += (tx - q.ox) * 0.15; q.oy += (ty - q.oy) * 0.15;
      c.globalAlpha = Math.min(1, q.b * (1 + E * 0.5)); c.fillRect(bx + q.ox, by + q.oy, 1.2, 1.2);
    }
    const R0 = 196 * S; c.globalAlpha = 0.25 + E * 0.2; c.beginPath();
    for (const q of p.spikes) { const a = q.a + p.rot[2], l = q.l * (1 + E * 1.5); c.moveTo(IX + Math.cos(a) * R0, IY + Math.sin(a) * R0); c.lineTo(IX + Math.cos(a) * (R0 + l), IY + Math.sin(a) * (R0 + l)); }
    c.stroke();
    c.globalAlpha = 0.5; c.setLineDash([2, 7, 30, 9]); c.lineDashOffset = -t * 0.01 * (1 + E * 4); c.beginPath(); c.arc(IX, IY, (224 + E * 8) * S, 0, TAU); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    const m = mode();
    const interval = m === 'off' ? 2000 : !document.hasFocus() ? 1000 : m === 'reduced' ? 125 : 66;
    if (t - lastDraw < interval) return;
    const dt = Math.min(120, t - (last || t)); last = t; lastDraw = t;
    if (drawOn) { if (window.innerWidth !== bw || window.innerHeight !== bh) build(); drawSky(m === 'off' ? 0 : t); }
    for (const el of pulses) pulse(el, m === 'off' ? 0 : t, m === 'off' ? 0 : dt);
    if (!drawOn && !pulses.length) { cancelAnimationFrame(raf); raf = 0; }
  }

  function migrate() {
    if (migrate.done || !C || !C.dashboards) return; migrate.done = true; let ch = false;
    for (const d of C.dashboards) for (const w of d.widgets) {
      if (w.type === 'pulse' && w.s && +w.s.size === 340) { w.type = 'day'; w.s = {}; w.h = null; ch = true; }
      if (w.type === 'habits' && !(w.s && w.s.view)) { w.s = Object.assign({}, w.s, { view: 'rows' }); ch = true; }
    }
    const A = C.appearance;
    if (A && A.theme === 'fog' && A.font === 'geist' && A.radius === 0) { A.font = 'system'; A.fontSize = 12.5; A.radius = 16; ch = true; setTimeout(() => { applyAppearance(); renderSide(); render(); }, 0); }
    if (!C.dashboards.some(d => d.widgets.some(w => w.type === 'subs'))) { const d0 = C.dashboards[0]; d0.widgets.push({ id: 'subs-' + Math.random().toString(36).slice(2, 7), type: 'subs', title: '', icon: '', color: '', x: 0, y: 400, w: 6, h: null, hidden: false, collapsed: false, s: { note: '05 Ресурсы/Подписки.md' } }); ch = true; }
    if (!C._focus1) { C._focus1 = 1; if (!C.dashboards.some(d => d.widgets.some(w => w.type === 'focus'))) { const d0 = C.dashboards[0]; d0.widgets.push({ id: 'focus-' + Math.random().toString(36).slice(2, 7), type: 'focus', title: '', icon: '', color: '', x: 8, y: 1, w: 4, h: null, hidden: false, collapsed: false, s: {} }); } ch = true; }
    if (A && !A.bg) { A.bg = { kind: 'aurora', path: '', dim: 0.35, blur: 0, grain: true, glass: true }; ch = true; }
    if (ch) saveCfg();
  }

  function sync() {
    try { migrate(); } catch (e) { }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'sky'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv); build(); }
    if (!imgEl) { imgEl = document.createElement('div'); imgEl.id = 'skyImg'; imgEl.setAttribute('aria-hidden', 'true'); cv.before(imgEl); }
    on = document.body.classList.contains('fog');
    const B = (C && C.appearance && C.appearance.bg) || {}, kind = B.kind || 'aurora';
    const img = on && kind === 'image' && B.path;
    drawOn = on && kind === 'aurora';
    cv.style.display = drawOn ? 'block' : 'none';
    document.body.classList.toggle('glass', on && !!B.glass);
    document.body.classList.toggle('sky-live', drawOn);
    if (grainEl) grainEl.style.display = on && B.grain !== false ? 'block' : 'none';
    imgEl.style.display = img ? 'block' : 'none';
    if (img) {
      const u = bgUrl[B.path];
      if (u === undefined) { bgUrl[B.path] = null; send({ type: 'bgUrl', path: B.path }); }
      else if (u) { const css = 'url("' + u.replace(/"/g, '%22') + '")'; if (imgEl.style.backgroundImage !== css) imgEl.style.backgroundImage = css; }
      const blur = +B.blur || 0, dim = B.dim == null ? 0.35 : +B.dim;
      imgEl.style.filter = (blur ? 'blur(' + blur + 'px) ' : '') + 'brightness(' + (1 - dim).toFixed(2) + ')';
      imgEl.style.transform = blur ? 'scale(1.06)' : '';
    }
    try { MTAB.sync(); } catch (e) { }
    lastDraw = 0;
    if (!raf && (drawOn || pulses.length)) raf = requestAnimationFrame(loop);
  }
  addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'sb-bg') {
      if (!m.url) { toast('Картинка не найдена'); return; }
      if (m.data) { bgUrl[m.path] = m.url; return sync(); }
      const t = new Image(); t.onload = () => { bgUrl[m.path] = m.url; sync(); }; t.onerror = () => send({ type: 'bgData', path: m.path }); t.src = m.url;
    }
    if (m.type === 'sb-bglist') { BG.list = m.files; BG.folder = m.folder; if (ui.route.view === 'settings') render(); }
    if (m.type === 'sb-bgsaved') { BG.list = null; const A = C.appearance; A.bg = Object.assign({}, A.bg, { kind: 'image', path: m.path }); saveCfg(); toast('Фон добавлен ✓'); render(); }
  });
  return { sync, kick() { if (!raf) raf = requestAnimationFrame(loop); } };
})();

defWidget('pulse', {
  name: 'Пульс дня', icon: '◎', color: 'blue', cat: 'Сегодня', w: 5, desc: 'Живой «зрачок» из частиц: реагирует на курсор',
  s: { size: 320 },
  fields: [['size', 'Высота', 'select', [[240, 'Маленький'], [320, 'Средний'], [440, 'Большой']]]],
  render(w) {
    const s = wSettings(w); setTimeout(SKY.kick, 0);
    return { n: '', body: `<div class="pulse" style="height:${+s.size || 320}px"><canvas class="pulse-cv" data-w="${esc(w.id)}"></canvas></div>` };
  }
});

/* ---------- «День»: дата, шкала дня с событиями и «сейчас», сводка ---------- */
const WD_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MON_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
defWidget('day', {
  name: 'День', icon: '◷', color: 'blue', cat: 'Сегодня', w: 12, desc: 'Дата, шкала дня с событиями календаря и линией «сейчас», сводка и урок английского',
  s: { from: 7, to: 24, engStart: '2026-11-26' },
  fields: [['from', 'Шкала с', 'select', [[0, '00:00'], [6, '06:00'], [7, '07:00'], [8, '08:00'], [9, '09:00']]], ['to', 'Шкала до', 'select', [[20, '20:00'], [22, '22:00'], [24, '24:00']]]],
  render(w) {
    const s = wSettings(w), from = +s.from, to = +s.to, now = new Date(), today = pd(D.today);
    const pct = t => { const d = new Date(t); const h = ymd(d) === D.today ? d.getHours() + d.getMinutes() / 60 : (d < today ? from : to); return clamp((h - from) / (to - from) * 100, 0, 100); };
    const Cc = D.cal || {}, evs = Cc.status === 'ok' ? (Cc.events || []).filter(e => !e.allDay && e.start < today.getTime() + 864e5 && e.end > today.getTime()) : [];
    const allDay = Cc.status === 'ok' ? (Cc.events || []).filter(e => e.allDay && ymd(new Date(e.start)) <= D.today && ymd(new Date(e.end - 1)) >= D.today) : [];
    const tk = (D.tasks || []).filter(t => t.due && t.due <= D.today), tdone = tk.filter(t => t.done).length;
    const hk = (D.habits && D.habits.keys) || [], hon = hk.filter(k => D.habits.today[k]).length;
    const lessons = S && S.index ? S.index.notes.filter(n => /^Day \d+ — /.test(n.t)).sort((a, b) => a.t.localeCompare(b.t)) : [];
    const en = lessons.find(n => !/пройден/i.test(n.status || '')), doneL = lessons.filter(n => /пройден/i.test(n.status || '')).length, ed = lessons.length;
    let ticks = ''; for (let h = from; h <= to; h += (to - from > 12 ? 3 : 2)) ticks += `<span class="dtk" style="left:${(h - from) / (to - from) * 100}%">${String(h % 24).padStart(2, '0')}</span>`;
    const rowsEnd = [-99, -99, -99], seen = new Set(), t0 = today.getTime() + from * 36e5;
    const bars = evs.filter(e => e.start >= t0 && !seen.has(e.title + e.start) && seen.add(e.title + e.start)).sort((a, b) => a.start - b.start).map(e => {
      const a = pct(e.start), past = e.end < now, cur = e.start <= now && e.end > now;
      let row = rowsEnd.findIndex(x => a - x > 9); const lbl = row >= 0; if (lbl) rowsEnd[row] = a; else row = 0;
      const tt = esc(hm(e.start) + '–' + hm(e.end) + ' · ' + (e.title || ''));
      return `<span class="dtk2${past ? ' past' : ''}${cur ? ' cur' : ''}" style="left:${a}%" title="${tt}"><span class="dst" style="height:${14 + row * 17}px"></span>${lbl ? `<i style="bottom:${16 + row * 17}px"><b>${hm(e.start)}</b> ${esc(e.title || '')}</i>` : ''}</span>`;
    }).join('');
    const nowP = clamp((now.getHours() + now.getMinutes() / 60 - from) / (to - from) * 100, 0, 100);
    const nxt = evs.filter(e => e.start > now).sort((a, b) => a.start - b.start)[0];
    const b = `<div class="day">
<div class="day-top"><div class="day-date">${WD_FULL[now.getDay()].replace(/^./, c => c.toUpperCase())}, ${now.getDate()} ${MON_G[now.getMonth()]}</div><div class="day-meta">${nxt ? 'дальше · ' + hm(nxt.start) + ' ' + esc(nxt.title || '') : evs.length ? 'событий больше нет' : ''}</div></div>
<div class="cap day-cap"><input type="text" id="cap-${w.id}" data-enter="capture" data-w="${w.id}" placeholder="Быстрая запись — Enter: задача, ⇧Enter: во входящие, «завтра», «пт» станут сроком"><button class="btn pri sm" data-act="capBtn" data-w="${w.id}">Записать</button></div>
<div class="day-line" data-from="${from}" data-to="${to}">${ticks}${bars}<span class="dnow" style="left:${nowP}%"><b>${hm(now)}</b></span></div>
<div class="day-sum"><span>Задачи <b>${tdone}/${tk.length}</b></span><span>Привычки <b>${hon}/${hk.length}</b></span><span>События <b>${evs.length + allDay.length}</b></span>${en ? `<span class="day-eng-w"><a class="day-eng" data-open="${esc(en.p)}">English ${doneL}/${ed} · ${esc(en.t)} →</a><button class="day-done" data-act="engDone" data-p="${esc(en.p)}" title="Отметить урок пройденным">✓ пройден</button></span>` : ed ? `<span class="day-eng-w">English · все ${ed} уроков пройдены</span>` : ''}</div>
</div>`;
    return { n: '', body: b };
  }
});
setInterval(() => { for (const el of document.querySelectorAll('.day-line')) { const f = +el.dataset.from, t = +el.dataset.to, n = new Date(), m = el.querySelector('.dnow'); if (!m) continue; m.style.left = clamp((n.getHours() + n.getMinutes() / 60 - f) / (t - f) * 100, 0, 100) + '%'; m.firstChild.textContent = hm(n); } }, 30000);

/* ---------- Привычки: компактные строки (по умолчанию) ---------- */
(() => {
  const H = WT.habits, cards = H.render;
  H.s = Object.assign({}, H.s, { view: 'rows' });
  H.fields = [['view', 'Вид', 'select', [['rows', 'Строки — компактно'], ['cards', 'Карточки и сетка']]]].concat(H.fields);
  H.render = function (w) {
    const s = wSettings(w); if (s.view === 'cards') return cards.call(this, w);
    const d = D, hk = d.habits.keys, st = wui(w.id), n = +s.days || 14, Hs = d.habits.hist.slice(-n).reverse();
    const cols = `grid-template-columns:minmax(96px,150px) repeat(${Hs.length},minmax(0,1fr)) 30px`;
    let b = `<div class="hrows"><div class="hrow hhead" style="${cols}"><span></span>${Hs.map((x, i) => `<span class="${i === 0 ? 'td' : ''}">${i === 0 ? 'сег' : pd(x.date).getDate()}</span>`).join('')}<span title="Серия">⟶</span></div>`;
    hk.forEach(k => {
      const [, l] = habMeta(k), on = !!d.habits.today[k], sr = d.habits.streak[k] || 0;
      const del = ui.confirm === 'h:' + k ? `<span class="hx on" data-act="delHabit" data-confirm="1" data-k="${esc(k)}">убрать?</span>` : `<span class="hx" data-act="ask" data-then="delHabit" data-key="h:${esc(k)}" data-k="${esc(k)}" title="Убрать привычку">✕</span>`;
      b += `<div class="hrow${on ? ' done' : ''}" style="${cols}"><span class="hn" title="${esc(l)}">${esc(l)}${del}</span>${Hs.map((x, i) => {
        const v = i === 0 ? on : !!x.vals[k], when = i === 0 ? 'сегодня' : fmtD(pd(x.date));
        return `<button class="hc${i === 0 ? ' td' : ''}${v ? ' on' : ''}${!v && !x.exists && i ? ' miss' : ''}" data-act="habit" data-k="${esc(k)}"${i ? ` data-d="${x.date}"` : ''} title="${esc(l)} · ${when}: ${v ? 'снять отметку' : 'отметить'}" aria-label="${esc(l)}, ${when}: ${v ? 'снять отметку' : 'отметить'}"></button>`;
      }).join('')}<span class="hsr">${sr > 1 ? sr : ''}</span></div>`;
    });
    b += '</div>';
    b += st.add ? `<div class="ed" style="margin-top:10px"><input class="inp" type="text" id="habIn" data-enter="saveHabit" data-w="${w.id}" placeholder="Название привычки"><button class="btn pri sm" data-act="saveHabit" data-w="${w.id}">Добавить</button></div>` : `<button class="hadd" data-act="newHabit" data-w="${w.id}">+ привычка</button>`;
    if (s.mood && d.habits.hasMood) b += `<div class="mood"><span>Настроение сегодня</span>${MOODS.map(([v, e]) => `<button class="${d.habits.mood == v ? 'on' : ''}" data-act="mood" data-v="${v}">${e}</button>`).join('')}</div>`;
    return { n: `${hk.filter(k => d.habits.today[k]).length}/${hk.length}`, sub: 'Первая колонка — сегодня. Забыл отметить вчера — нажми на нужный день', body: b };
  };
})();

/* ---------- линейные иконки меню для темы «Обсидиан · туман» ---------- */
const LINE_ICONS = (() => {
  const g = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="square" aria-hidden="true">${d}</svg>`;
  return {
    dashboard: g('<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>'),
    galaxy: g('<circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6" transform="rotate(-24 12 12)"/>'),
    inbox: g('<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>'),
    tasks: g('<path d="M4 7l2 2 3.5-3.5M4 16l2 2 3.5-3.5M13 7.5h7M13 16.5h7"/>'),
    projects: g('<path d="M3.5 6.5h6l2 2h9v10h-17z"/>'),
    calendar: g('<rect x="4" y="5.5" width="16" height="14"/><path d="M4 10h16M8 3.5v4M16 3.5v4"/>'),
    habits: g('<rect x="4" y="4" width="4.5" height="4.5"/><rect x="9.75" y="4" width="4.5" height="4.5"/><rect x="15.5" y="4" width="4.5" height="4.5"/><rect x="4" y="9.75" width="4.5" height="4.5"/><rect x="9.75" y="9.75" width="4.5" height="4.5"/><path d="M15.5 12l1.5 1.5 3-3"/><rect x="4" y="15.5" width="4.5" height="4.5"/>'),
    notes: g('<path d="M6 3.5h9l3 3v14H6z"/><path d="M9 10h6M9 13.5h6M9 17h4"/>'),
    library: g('<path d="M5 4h3.5v16H5zM10 4h3.5v16H10z"/><path d="M15.5 5.2l3.3-.9 3.2 15.3-3.3.9z" transform="translate(-1.5 0)"/>'),
    daily: g('<rect x="4" y="5.5" width="16" height="14"/><path d="M4 10h16M8 3.5v4M16 3.5v4"/><circle cx="12" cy="14.8" r="1.6"/>'),
    __settings: g('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><rect x="14" y="5" width="4" height="4"/><rect x="6" y="15" width="4" height="4"/>'),
    folder: g('<path d="M3.5 6.5h6l2 2h9v10h-17z"/>'),
    note: g('<path d="M6 3.5h9l3 3v14H6z"/>'),
    url: g('<path d="M10 14l4-4M9 7l2-2a4 4 0 0 1 6 6l-2 2M15 17l-2 2a4 4 0 0 1-6-6l2-2"/>'),
  };
})();
function navIcon(x) {
  if (!document.body.classList.contains('fog')) return esc(x.icon);
  const k = LINE_ICONS[x.id] ? x.id : x.type === 'view' && LINE_ICONS[x.view] ? x.view : LINE_ICONS[x.type] ? x.type : null;
  return k ? LINE_ICONS[k] : `<span class="ic-l">${esc((x.label || '•').slice(0, 1).toUpperCase())}</span>`;
}

ACT.engDone = (a) => { const p = a.dataset.p, n = S.index.notes.find(x => x.p === p); if (n) n.status = 'пройден'; send({ type: 'setFm', path: p, set: { 'статус': 'пройден', 'пройден': ymd(new Date()) } }); toast('Урок пройден ✓'); render(); };
ACT.capBtn = (a) => doCapture(a.dataset.w, (C.behavior.captureEnter === 'inbox') ? 'inbox' : 'task');

/* ---------- Книги и курсы: разделы-вкладки и статистика ---------- */
(() => {
  const B0 = WT.books;
  const isR = s => /читаю|прохожу/i.test(s || ''), isD = s => /прочитано|пройдено|готово/i.test(s || ''), isW = s => !isR(s) && !isD(s);
  B0.render = function (w, ctx) {
    const s = wSettings(w), st = wui(w.id), tab = st.tab || 'reading';
    const B = D.books.filter(x => s.kind === 'all' || x.kind === s.kind);
    const R = B.filter(b => isR(b.status)), Wn = B.filter(b => isW(b.status)), Dn = B.filter(b => isD(b.status));
    const pctD = B.length ? Math.round(Dn.length / B.length * 100) : 0;
    const rated = B.filter(b => +b.rating > 0), avg = rated.length ? (rated.reduce((a, b) => a + +b.rating, 0) / rated.length).toFixed(1) : null;
    const nb = B.filter(b => b.kind !== 'курс').length, nc = B.length - nb;
    const tabs = [['reading', 'Читаю', R.length], ['want', 'Хочу читать', Wn.length], ['done', 'Прочитано', Dn.length], ['all', 'Все', B.length]];
    let b = `<div class="btabs">${tabs.map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-act="bookTab" data-w="${w.id}" data-t="${k}"><b>${n}</b><span>${l}</span></button>`).join('')}</div>`;
    b += `<div class="bprog"><div class="bbar"><i style="width:${Math.round(R.length / Math.max(1, B.length) * 100)}%;left:${pctD}%" class="r"></i><i style="width:${pctD}%"></i></div><div class="bmeta"><span>Прочитано ${pctD}%</span><span>${nb} ${plural(nb, 'книга', 'книги', 'книг')}${nc ? ' · ' + nc + ' ' + plural(nc, 'курс', 'курса', 'курсов') : ''}</span>${avg ? `<span>Средняя оценка ${avg}</span>` : ''}</div></div>`;
    const list = (tab === 'reading' ? R : tab === 'want' ? Wn : tab === 'done' ? Dn : B).slice().sort((a, b) => a.title.localeCompare(b.title));
    const lim = ctx && ctx.page ? 999 : st.all ? 999 : 6;
    b += list.length ? list.slice(0, lim).map(x => `<div class="li bk" data-open="${esc(x.path)}"><span class="ic">${x.kind === 'курс' ? '🎧' : '📕'}</span><span class="nm">${esc(x.title)}${x.author ? ` <small>· ${esc(x.author)}</small>` : ''}</span>${+x.rating > 0 ? `<span class="brt">${'★'.repeat(Math.min(5, Math.round(+x.rating / (+x.rating > 5 ? 2 : 1))))}</span>` : ''}<span class="st ${isR(x.status) ? 'w' : isD(x.status) ? 'd' : 'n'}" data-act="bookStatus" data-p="${esc(x.path)}" data-s="${esc(x.status)}" title="Сменить статус">${esc(x.status || 'хочу прочитать')}</span></div>`).join('')
      : `<div class="empty">${tab === 'reading' ? 'Сейчас ничего не читаешь. Выбери книгу во вкладке «Хочу читать» и нажми на её статус.' : tab === 'want' ? 'Список желаний пуст — добавь книгу ниже.' : 'Пока ничего не прочитано.'}</div>`;
    if (list.length > lim || st.all) b += `<button class="lnk" data-act="wMore" data-w="${w.id}">${st.all ? 'свернуть' : 'ещё ' + (list.length - lim) + ' →'}</button>`;
    b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ ${s.kind === 'курс' ? 'курс' : 'книга'}, которую хочу пройти (Enter)"></div>`;
    return { n: B.length || null, sub: 'Вкладки — разделы, клик по статусу меняет его: хочу → читаю → прочитано', body: b };
  };
})();
ACT.bookTab = (a) => { const st = wui(a.dataset.w); st.tab = a.dataset.t; st.all = false; render(); };

/* ---------- настройка фона ---------- */
const BG = { list: null, folder: '' };
function bgSettingsHTML() {
  if (!document.body.classList.contains('fog')) return '';
  const A = C.appearance; A.bg = A.bg || { kind: 'aurora', path: '', dim: 0.35, blur: 0, grain: true }; const B = A.bg, kind = B.kind || 'aurora';
  if (!BG.list) { BG.list = []; send({ type: 'bgList' }); }
  const seg = [['aurora', 'Северное сияние'], ['image', 'Картинка'], ['none', 'Чёрный']].map(([k, l]) => `<button class="${kind === k ? 'on' : ''}" data-act="bgKind" data-v="${k}">${l}</button>`).join('');
  const th = BG.list.map(f => `<button class="bgth${kind === 'image' && B.path === f.p ? ' on' : ''}" data-act="bgPick" data-p="${esc(f.p)}" title="${esc(f.p)}"><img src="${esc(f.u)}" loading="lazy" alt=""><span>${esc(f.n)}</span></button>`).join('');
  return `<div class="setsec"><h3>Фон</h3><div class="sub">Живое северное сияние, однотонный чёрный или любая картинка. Свои картинки клади в папку «${esc((BG.folder || '').replace(S.meta.root || '', '') || 'Фоны')}» или загрузи кнопкой «+». Картинка-фон почти не нагружает Mac.</div>
    <div class="seg" style="margin:0 0 12px">${seg}</div>
    <div class="bggrid">${th}<label class="bgth add" title="Загрузить картинку с компьютера"><input type="file" accept="image/*" id="bgUp" hidden><span class="pl">+</span><span>Загрузить</span></label></div>
    ${kind === 'image' ? srow('Затемнение', 'Чтобы текст читался на светлых картинках', sRange('appearance.bg.dim', 0, 0.9, 0.05, '')) + srow('Размытие', '', sRange('appearance.bg.blur', 0, 30, 1, 'px')) : ''}
    ${srow('Матовое стекло', 'Панели как полупрозрачное стекло поверх фона. Лучше всего с картинкой — с живым сиянием стекло отключается, чтобы Mac не грелся', sTog('appearance.bg.glass'))}
    ${srow('Плёночное зерно', 'Лёгкий «состаренный» шум поверх фона', sTog('appearance.bg.grain'))}
    <div style="display:flex;gap:6px;margin-top:10px"><button class="btn sec sm" data-act="bgFolder">Открыть папку с фонами</button><button class="btn sec sm" data-act="bgRefresh">Обновить список</button></div></div>`;
}
ACT.bgKind = (a) => { const B = C.appearance.bg; B.kind = a.dataset.v; if (B.kind === 'image' && !B.path && BG.list && BG.list[0]) B.path = BG.list[0].p; saveCfg(); applyAppearance(); render(); };
ACT.bgPick = (a) => { const B = C.appearance.bg; B.kind = 'image'; B.path = a.dataset.p; saveCfg(); applyAppearance(); render(); };
ACT.bgFolder = () => send({ type: 'bgFolder' });
ACT.bgRefresh = () => { BG.list = null; render(); };
document.addEventListener('change', e => {
  if (e.target.id !== 'bgUp') return; const f = e.target.files && e.target.files[0]; if (!f) return;
  if (f.size > 25e6) return toast('Файл больше 25 МБ');
  const r = new FileReader(); r.onload = () => send({ type: 'bgSave', name: f.name, data: r.result }); r.readAsDataURL(f); toast('Загружаю…');
});

/* ---------- Подписки: сколько дней до оплаты + напоминания в Календарь ---------- */
function subsParse(it) {
  const t = it.text, today = pd(D.today);
  const name = t.replace(/\s*[—–-]?\s*\d[\d\s.,]*\s*(к|k|тыс)?\s*(₽|руб|р\.|\$|€|usd|eur|₸|₴).*$/i, '').replace(/[—–-]\s*$/, '').trim() || t;
  let next = null, kind = '', day = null;
  const mU = t.match(/до\s*(\d{1,2})[./](\d{1,2})[./](\d{2,4})/i);
  const mM = t.match(/(\d{1,2})\s*(-?го)?\s*числ/i);
  const mY = t.match(/кажд\w*\s+год\w*\s+(\d{1,2})[./](\d{1,2})/i);
  if (mU) { const y = +mU[3] < 100 ? 2000 + +mU[3] : +mU[3]; next = new Date(y, +mU[2] - 1, +mU[1]); kind = 'until'; }
  else if (mY) { next = new Date(today.getFullYear(), +mY[2] - 1, +mY[1]); if (next < today) next.setFullYear(next.getFullYear() + 1); kind = 'year'; day = +mY[1]; }
  else if (mM) { day = +mM[1]; const mk = (y, m) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())); next = mk(today.getFullYear(), today.getMonth()); if (next < today) next = mk(today.getFullYear(), today.getMonth() + 1); kind = 'month'; }
  const days = next ? Math.round((next - today) / 864e5) : null;
  return { name, v: it.v, cur: it.cur, next, kind, day, days, mm: mY ? +mY[2] : null, raw: it };
}
const fmtMoney = (v, c) => Math.round(v).toLocaleString('ru-RU') + ' ' + (c || '₽');
defWidget('subs', {
  name: 'Подписки', icon: '◷', color: 'violet', cat: 'Деньги и трейдинг', w: 5, desc: 'Сколько дней до каждой оплаты, сумма в месяц и напоминания в Календарь',
  s: { note: '05 Ресурсы/Подписки.md' }, refreshOn: ['note'],
  fields: [['note', 'Заметка со списком', 'note']],
  render(w) {
    const s = wSettings(w), path = full(s.note || '05 Ресурсы/Подписки.md'), L = S.extras.lists[path];
    if (!L || L.missing) return { body: `<div class="empty">Нет заметки «${esc(s.note)}». Укажи её в настройках виджета.</div>` };
    const subs = L.items.map(subsParse).sort((a, b) => (a.days ?? 9e9) - (b.days ?? 9e9));
    const monthly = subs.filter(x => x.kind === 'month').reduce((a, x) => a + x.v, 0);
    const eom = new Date(pd(D.today).getFullYear(), pd(D.today).getMonth() + 1, 0), left = subs.filter(x => x.kind === 'month' && x.next <= eom).reduce((a, x) => a + x.v, 0);
    const when = x => x.days == null ? 'без даты' : x.days === 0 ? 'сегодня' : x.days === 1 ? 'завтра' : x.days < 0 ? 'просрочено' : 'через ' + x.days + ' ' + plural(x.days, 'день', 'дня', 'дней');
    let b = `<div class="subsum"><div><b>${fmtMoney(monthly, '₽')}</b><span>в месяц</span></div><div><b>${fmtMoney(left, '₽')}</b><span>осталось до конца месяца</span></div><div><b>${subs.length}</b><span>${plural(subs.length, 'подписка', 'подписки', 'подписок')}</span></div></div>`;
    b += subs.map(x => { const hot = x.days != null && x.days <= 3, far = x.kind === 'until';
      return `<div class="subrow${hot ? ' hot' : ''}"><span class="sn">${esc(x.name)}</span><span class="sv">${fmtMoney(x.v, x.cur)}</span><span class="sd">${x.next ? (far ? 'до ' : '') + x.next.getDate() + ' ' + MON[x.next.getMonth()] + (x.next.getFullYear() !== pd(D.today).getFullYear() ? ' ' + x.next.getFullYear() : '') : '—'}</span><span class="sl">${when(x)}</span></div>`; }).join('');
    b += `<div class="addrow"><input class="inp" data-enter="wAdd" data-w="${w.id}" placeholder="+ Netflix — 799 ₽ каждый месяц 12 числа  ·  или: VPN — 1900 ₽ оплачен до 05.12.2027"></div>`;
    b += `<div style="display:flex;gap:6px;margin-top:8px"><button class="btn sec sm" data-act="subsIcs" data-w="${w.id}">📅 Напоминания в Календарь</button><button class="btn sec sm" data-open="${esc(path)}">Открыть заметку</button></div>`;
    return { n: subs.filter(x => x.days != null && x.days <= 3).length ? '⚑ ' + subs.filter(x => x.days != null && x.days <= 3).length : null, sub: 'Дни до следующей оплаты считаются сами по датам из заметки', body: b };
  },
  onAdd(w, v) { const s = wSettings(w); send({ type: 'appendLine', path: full(s.note || '05 Ресурсы/Подписки.md'), line: '- ' + v }); toast('Подписка добавлена'); }
});
ACT.subsIcs = (a) => {
  const w = findWidget(a.dataset.w), s = wSettings(w), L = S.extras.lists[full(s.note || '05 Ресурсы/Подписки.md')]; if (!L) return;
  const d8 = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const now = new Date(), stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = L.items.map(subsParse).filter(x => x.next).map(x => {
    const end = new Date(x.next.getTime() + 864e5), uid = 'sb-sub-' + x.name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-') + '@second-brain';
    const title = (x.kind === 'until' ? 'Заканчивается подписка: ' : 'Оплата: ') + x.name + ' — ' + fmtMoney(x.v, x.cur);
    const rr = x.kind === 'month' ? 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + x.day : x.kind === 'year' ? 'RRULE:FREQ=YEARLY' : '';
    const alarms = x.kind === 'until'
      ? ['-P7D', '-P1D'].map(t => `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${title}\r\nTRIGGER:${t}\r\nEND:VALARM`).join('\r\n')
      : ['-PT14H', 'PT10H'].map(t => `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${title}\r\nTRIGGER:${t}\r\nEND:VALARM`).join('\r\n');
    return ['BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d8(x.next), 'DTEND;VALUE=DATE:' + d8(end), rr, 'SUMMARY:' + title, 'DESCRIPTION:Из заметки «Подписки» во Втором мозге', 'TRANSP:TRANSPARENT', alarms, 'END:VEVENT'].filter(Boolean).join('\r\n');
  });
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Второй мозг//Подписки//RU', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Подписки', ...ev, 'END:VCALENDAR'].join('\r\n');
  send({ type: 'saveIcs', text: ics });
};

/* ---------- мобильная нижняя панель (iPhone) ---------- */
const MTAB = (() => {
  let el = null;
  const ic = k => (typeof LINE_ICONS !== 'undefined' && LINE_ICONS[k]) || '';
  const items = [['dashboard', 'Кокпит'], ['tasks', 'Задачи'], ['+', ''], ['habits', 'Привычки'], ['galaxy', 'Галактика']];
  function ensure() {
    if (el) return el;
    el = document.createElement('nav'); el.id = 'mtab'; el.setAttribute('aria-label', 'Разделы');
    el.innerHTML = items.map(([k, l]) => k === '+' ? `<button class="mt-add" data-act="quickCapture" aria-label="Быстрая запись">+</button>` : `<button data-act="nav" data-id="${k}" data-v="${k}">${ic(k)}<span>${l}</span></button>`).join('');
    document.body.appendChild(el); return el;
  }
  return { sync() { const e = ensure(); const v = ui.route.view; e.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); } };
})();
