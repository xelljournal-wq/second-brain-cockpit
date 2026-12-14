/* ======================================================================
 * universe.js — 3D-вселенная для темы «Обсидиан · туман»:
 * каждая папка — туманность-скопление, каждая заметка — звезда,
 * ссылки — тонкие нити, в центре — чёрная дыра, сверху — падающие звёзды.
 * Тяни — вращать в любую сторону, колесо — масштаб, клик — выбрать, двойной клик — открыть.
 * ====================================================================== */
const U3 = (() => {
  const TAU = 6.2832, COL = '232,232,232';
  let host = null, el, cv, ctx, W = 0, H = 0, DPR = 1, active = false, raf = 0, stale = true;
  let stars = [], dust = [], disk = [], clusters = [], links = [], meteors = [], proj = null;
  const cam = { yaw: 0.7, pitch: -0.42, vy: 0, vp: 0, z: 1, tz: 1 };
  const ptrs = new Map(); let pinch0 = 0, pz0 = 1;
  let drag = null, moved = 0, hover = -1, sel = -1, last = 0, lastPaint = 0, idle = 0, nextMet = 0, paused = false, mouse = null;
  const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) || 1; };
  const rng = s => { let h = hash(s); return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; };
  const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };

  function init(h) {
    host = h; el = document.createElement('div'); el.id = 'u3';
    el.innerHTML = `<canvas></canvas>
      <div class="u3-pill u3-tools"><button data-u="out" title="Отдалить">−</button><button data-u="in" title="Приблизить">+</button><button data-u="reset" title="Сбросить вид">⟲</button><button data-u="pause" title="Вращение">⏸</button><button data-u="flat" title="Плоская карта">2D</button></div>
      <div class="u3-pill u3-search"><span>⌕</span><input placeholder="Найти звезду…" spellcheck="false" autocomplete="off"></div>
      <div class="u3-hint">Тяни — вращать · колесо — масштаб · клик — выбрать · двойной клик — открыть</div>
      <div class="u3-tip"></div><div class="u3-info"></div>`;
    host.appendChild(el);
    cv = el.querySelector('canvas'); ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pz0 = cam.tz; } drag = [e.clientX, e.clientY]; moved = 0; cam.vy = cam.vp = 0; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]; idle = 0;
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; cam.tz = clamp(pz0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0, 0.35, 6); moved = 99; kick(); return; }
      if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy); cam.vy = dx * 0.006; cam.vp = dy * 0.006; cam.yaw += cam.vy; cam.pitch = clamp(cam.pitch + cam.vp, -1.45, 1.45); }
      kick();
    });
    const up = (e) => { if (e && e.pointerId != null) ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (!drag) return; cv.style.cursor = 'grab'; if (moved < 5) { sel = hover; info(); } drag = null; kick(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { mouse = null; hover = -1; tip(); });
    cv.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(-e.deltaY * 0.0015), 0.35, 6); idle = 0; kick(); }, { passive: false });
    cv.addEventListener('dblclick', () => { if (hover >= 0) openNote(stars[hover].p); });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-u]'); if (!b) return; const u = b.dataset.u;
      if (u === 'in') cam.tz = clamp(cam.tz * 1.3, 0.35, 6);
      if (u === 'out') cam.tz = clamp(cam.tz / 1.3, 0.35, 6);
      if (u === 'reset') { cam.yaw = 0.7; cam.pitch = -0.42; cam.tz = 1; sel = -1; info(); }
      if (u === 'pause') { paused = !paused; b.textContent = paused ? '▶' : '⏸'; }
      if (u === 'flat') { C.galaxy.settings.mode = '2d'; saveCfg(); GX.hide(); GX.show(); }
      if (u === 'open' && sel >= 0) openNote(stars[sel].p);
      if (u === 'close') { sel = -1; info(); }
      kick();
    });
    const inp = el.querySelector('input');
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const q = inp.value.trim().toLowerCase(); const i = stars.findIndex(s => s.t.toLowerCase().includes(q)); if (q && i >= 0) { focusStar(i); } else toast('Не нашёл'); } if (e.key === 'Escape') { inp.value = ''; inp.blur(); } });
    addEventListener('resize', () => { if (active) resize(); });
  }
  function resize() {
    const r = el.getBoundingClientRect(); DPR = Math.min(1.5, devicePixelRatio || 1); W = r.width; H = r.height;
    cv.width = Math.max(1, W * DPR); cv.height = Math.max(1, H * DPR); kick();
  }

  function build() {
    stale = false;
    const R = (S.meta.root || '').replace(/\/$/, ''), notes = S.index.notes.filter(n => !n.tpl && !n.p.includes('/.trash/'));
    const top = p => { const rel = R ? p.slice(R.length + 1) : p; const parts = rel.split('/'); return parts.length > 1 ? parts[0] : 'Корень'; };
    const groups = {}; notes.forEach(n => (groups[top(n.p)] = groups[top(n.p)] || []).push(n));
    const names = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);
    const K = names.length, idx = {};
    stars = []; dust = []; clusters = []; links = [];
    names.forEach((name, i) => {
      const r = rng('u3' + name), cnt = groups[name].length;
      const phi = Math.acos(1 - 2 * (i + 0.5) / Math.max(1, K)), th = Math.PI * (1 + Math.sqrt(5)) * i;
      const dist = 260 + 60 * (i % 3) + Math.min(140, Math.sqrt(cnt) * 8);
      const c = [Math.sin(phi) * Math.cos(th) * dist, Math.cos(phi) * dist * 0.55, Math.sin(phi) * Math.sin(th) * dist];
      const sp = 34 + Math.sqrt(cnt) * 7;
      const subs = {};
      groups[name].forEach(n => {
        const sub = n.f || ''; if (!subs[sub]) { const rs = rng('s' + sub); subs[sub] = [gauss(rs) * sp * 0.6, gauss(rs) * sp * 0.4, gauss(rs) * sp * 0.6]; }
        const o = subs[sub], deg = (n.l ? n.l.length : 0) + (n.in || 0);
        idx[n.p] = stars.length;
        stars.push({ x: c[0] + o[0] + gauss(r) * sp * 0.55, y: c[1] + o[1] + gauss(r) * sp * 0.4, z: c[2] + o[2] + gauss(r) * sp * 0.55, p: n.p, t: n.t, c: i, deg, m: n.m, f: n.f, ph: r() * TAU, size: 1 + Math.min(3, Math.sqrt(deg) * 0.55) });
      });
      const nd = Math.min(700, 120 + cnt * 7);
      for (let k = 0; k < nd; k++) dust.push({ x: c[0] + gauss(r) * sp * 1.25, y: c[1] + gauss(r) * sp * 0.9, z: c[2] + gauss(r) * sp * 1.25, a: 0.06 + r() * 0.22, ph: r() * TAU });
      clusters.push({ name, cnt, x: c[0], y: c[1] - sp * 1.6, z: c[2] });
    });
    notes.forEach(n => { const a = idx[n.p]; if (a == null || !n.l) return; n.l.forEach(p => { const b = idx[p]; if (b != null && a !== b && links.length < 3000) links.push([a, b]); }); });
    const rd = rng('disk'); disk = [];
    for (let k = 0; k < 1800; k++) { const rr = 70 + Math.pow(rd(), 0.9) * 820, arm = (k % 3) * TAU / 3, a = arm + rr * 0.0065 + gauss(rd) * 0.35; disk.push({ r: rr, a, y: gauss(rd) * (6 + rr * 0.02), s: rd() < 0.05 ? 1.8 : 0.9, b: 0.08 + rd() * 0.3 * (1 - rr / 1000) }); }
    sel = -1; info();
  }

  function focusStar(i) { sel = i; const s = stars[i]; cam.yaw = -Math.atan2(s.x, s.z) + Math.PI; cam.pitch = clamp(Math.atan2(s.y, Math.hypot(s.x, s.z)) * 0.8, -1.2, 1.2); cam.tz = 2.2; info(); kick(); }

  function project(x, y, z, cy, sy, cp, sp, s) {
    const X = x * cy - z * sy, Z1 = x * sy + z * cy;
    const Y = y * cp - Z1 * sp, Z = y * sp + Z1 * cp;
    const k = 1000 / (1000 + Z); return [W / 2 + X * k * s, H / 2 + Y * k * s, Z, k];
  }

  function hole(cx, cy, s, flat, t) {
    ctx.save(); ctx.translate(cx, cy); ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 220); g.addColorStop(0, 'rgba(' + COL + ',.3)'); g.addColorStop(0.25, 'rgba(' + COL + ',.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-s * 220, -s * 220, s * 440, s * 440);
    const ry = Math.max(0.06, flat);
    const ring = front => { ctx.save(); ctx.beginPath(); front ? ctx.rect(-s * 500, 0, s * 1000, s * 300) : ctx.rect(-s * 500, -s * 300, s * 1000, s * 300); ctx.clip();
      for (let k = 0; k < 12; k++) { const rx = s * (44 + k * 7), f = 1 - k / 12; ctx.strokeStyle = `rgba(${COL},${0.7 * f * f * (0.85 + 0.15 * Math.sin(t * 0.002 + k))})`; ctx.lineWidth = s * (k < 3 ? 2.4 : 1.6); ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * ry, 0, 0, TAU); ctx.stroke(); }
      ctx.restore(); };
    ring(false);
    for (let k = 0; k < 4; k++) { ctx.strokeStyle = `rgba(${COL},${0.5 - k * 0.11})`; ctx.lineWidth = s * 2 + k * 2; ctx.beginPath(); ctx.arc(0, 0, s * (39 + k * 3), 0, TAU); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, s * 34, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(247,247,247,.9)'; ctx.lineWidth = s * 1.2; ctx.beginPath(); ctx.arc(0, 0, s * 35.5, 0, TAU); ctx.stroke();
    ring(true);
    const st = ctx.createLinearGradient(-s * 320, 0, s * 320, 0); st.addColorStop(0, 'rgba(255,255,255,0)'); st.addColorStop(0.5, `rgba(255,255,255,${0.35 + 0.55 * (1 - ry)})`); st.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = st; ctx.fillRect(-s * 320, -s * 0.9, s * 640, s * 1.8);
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }

  function draw(t, dt) {
    const s = Math.min(W, H) / 1150 * cam.z, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,.6)'); vg.addColorStop(1, 'rgba(0,0,0,.2)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f0f0f0';
    for (const d of disk) { const a = d.a + t * 0.00002 * 300 / (d.r + 80); const p = project(Math.cos(a) * d.r, d.y, Math.sin(a) * d.r, cy, sy, cp, sp, s); if (p[3] <= 0) continue; ctx.globalAlpha = d.b * Math.min(1, p[3]); ctx.fillRect(p[0], p[1], d.s, d.s); }
    for (const d of dust) { const p = project(d.x, d.y, d.z, cy, sy, cp, sp, s); if (p[3] <= 0 || p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) continue; ctx.globalAlpha = d.a * (0.7 + 0.3 * Math.sin(t * 0.0015 + d.ph)) * Math.min(1.3, p[3]); ctx.fillRect(p[0], p[1], 1.1, 1.1); }
    proj = new Float32Array(stars.length * 4);
    stars.forEach((st, i) => { const p = project(st.x, st.y, st.z, cy, sy, cp, sp, s); proj[i * 4] = p[0]; proj[i * 4 + 1] = p[1]; proj[i * 4 + 2] = p[2]; proj[i * 4 + 3] = p[3]; });
    if (mouse && !drag) { let bd = 144; hover = -1; for (let i = 0; i < stars.length; i++) { if (proj[i * 4 + 3] <= 0) continue; const d = (proj[i * 4] - mouse[0]) ** 2 + (proj[i * 4 + 1] - mouse[1]) ** 2; if (d < bd) { bd = d; hover = i; } } }
    const foc = sel >= 0 ? sel : hover;
    ctx.strokeStyle = 'rgb(' + COL + ')'; ctx.lineWidth = 0.7; ctx.globalAlpha = 0.07; ctx.beginPath();
    for (const [a, b] of links) { if (proj[a * 4 + 3] <= 0 || proj[b * 4 + 3] <= 0) continue; ctx.moveTo(proj[a * 4], proj[a * 4 + 1]); ctx.lineTo(proj[b * 4], proj[b * 4 + 1]); }
    ctx.stroke();
    if (foc >= 0) { ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.beginPath(); for (const [a, b] of links) if (a === foc || b === foc) { ctx.moveTo(proj[a * 4], proj[a * 4 + 1]); ctx.lineTo(proj[b * 4], proj[b * 4 + 1]); } ctx.stroke(); }
    const [hx, hy, hz, hk] = project(0, 0, 0, cy, sy, cp, sp, s);
    const drawStars = back => {
      for (let i = 0; i < stars.length; i++) {
        const z = proj[i * 4 + 2], k = proj[i * 4 + 3]; if (k <= 0 || (back ? z < hz : z >= hz)) continue;
        const x = proj[i * 4], y = proj[i * 4 + 1]; if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
        const st = stars[i], recent = Date.now() - st.m < 7 * 864e5, hi = i === foc;
        const r = st.size * Math.min(2.2, k) * Math.sqrt(cam.z) * (hi ? 1.8 : 1);
        ctx.globalAlpha = Math.min(1, (0.55 + 0.45 * Math.sin(t * 0.002 + st.ph)) * Math.min(1.2, k) * (recent ? 1 : 0.8));
        ctx.fillStyle = recent || hi ? '#ffffff' : '#e2e2e2'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        if (r > 1.9 || hi) { ctx.globalAlpha *= 0.18; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill(); }
      }
    };
    drawStars(true);
    ctx.globalAlpha = 1; hole(hx, hy, s * 1.25 * hk, Math.abs(Math.sin(cam.pitch)) * 0.9, t);
    drawStars(false);
    ctx.textAlign = 'center';
    for (const c of clusters) { const p = project(c.x, c.y, c.z, cy, sy, cp, sp, s); if (p[3] <= 0) continue; ctx.globalAlpha = Math.min(1, 0.45 + p[3] * 0.4); ctx.fillStyle = '#f0f0f0'; ctx.font = '500 11.5px -apple-system,Inter,sans-serif'; ctx.fillText(c.name, p[0], p[1]); ctx.globalAlpha *= 0.6; ctx.font = '10.5px -apple-system,Inter,sans-serif'; ctx.fillText(c.cnt + ' ' + plural(c.cnt, 'заметка', 'заметки', 'заметок'), p[0], p[1] + 14); }
    if (foc >= 0 && proj[foc * 4 + 3] > 0) { const x = proj[foc * 4], y = proj[foc * 4 + 1]; ctx.globalAlpha = 0.9; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.stroke(); }
    // падающие звёзды
    if (t > nextMet) { const n = 1 + (Math.random() < 0.35 ? 1 : 0); for (let k = 0; k < n; k++) { const ang = (0.25 + Math.random() * 0.45) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? 0 : Math.PI); meteors.push({ x: Math.random() * W, y: Math.random() * H * 0.7, vx: Math.cos(ang), vy: Math.abs(Math.sin(ang)), sp: 0.7 + Math.random() * 0.9, len: 90 + Math.random() * 200, life: 0, max: 700 + Math.random() * 600 }); } nextMet = t + 250 + Math.random() * 900; }
    meteors = meteors.filter(m => m.life < m.max);
    for (const m of meteors) {
      m.life += dt; const d = m.life * m.sp, hx2 = m.x + m.vx * d, hy2 = m.y + m.vy * d, f = Math.sin(Math.PI * m.life / m.max);
      const g = ctx.createLinearGradient(hx2 - m.vx * m.len, hy2 - m.vy * m.len, hx2, hy2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.85 * f})`);
      ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx2 - m.vx * m.len, hy2 - m.vy * m.len); ctx.lineTo(hx2, hy2); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${f})`; ctx.fillRect(hx2 - 1, hy2 - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
    tip();
  }

  function tip() {
    const e = el && el.querySelector('.u3-tip'); if (!e) return;
    if (hover < 0 || !proj || !mouse || drag) { e.style.display = 'none'; cv.style.cursor = drag ? 'grabbing' : 'grab'; return; }
    const s = stars[hover]; e.textContent = s.t; e.style.display = 'block'; e.style.left = (proj[hover * 4] + 12) + 'px'; e.style.top = (proj[hover * 4 + 1] - 30) + 'px'; cv.style.cursor = 'pointer';
  }
  function info() {
    const e = el && el.querySelector('.u3-info'); if (!e) return;
    if (sel < 0 || !stars[sel]) { e.style.display = 'none'; return; }
    const s = stars[sel], R = (S.meta.root || ''), n = S.index.notes.find(x => x.p === s.p) || {};
    e.innerHTML = `<div class="u3-k">Звезда</div><h3>${esc(s.t)}</h3><div class="u3-m">${esc((s.f || '').slice(R.length) || 'Корень')}</div>${n.pv ? `<p>${esc(String(n.pv).slice(0, 220))}</p>` : ''}<div class="u3-m">${s.deg} ${plural(s.deg, 'связь', 'связи', 'связей')} · изменена ${fmtD(s.m)}</div><div class="u3-b"><button data-u="open">Открыть</button><button data-u="close">Закрыть</button></div>`;
    e.style.display = 'block';
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!active || document.hidden) return;
    const budget = document.hasFocus() ? 33 : 250; if (t - lastPaint < budget) return;
    const dt = Math.min(100, t - (last || t)); last = t; lastPaint = t; idle += dt;
    if (!drag) { cam.yaw += cam.vy; cam.pitch = clamp(cam.pitch + cam.vp, -1.45, 1.45); cam.vy *= 0.92; cam.vp *= 0.92; if (!paused && idle > 1500) cam.yaw += dt * 0.00007; }
    cam.z += (cam.tz - cam.z) * 0.15;
    draw(t, dt);
  }
  function kick() { if (active && !raf) raf = requestAnimationFrame(loop); }

  return {
    show(h) { if (!el) init(h); active = true; el.style.display = 'block'; resize(); if (stale || !stars.length) build(); kick(); },
    hide() { active = false; if (el) el.style.display = 'none'; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    data() { stale = true; if (active) { build(); kick(); } },
    resize() { if (active) resize(); },
    reveal(path) { const i = stars.findIndex(s => s.p === path); if (i >= 0) focusStar(i); },
    esc() { if (sel >= 0) { sel = -1; info(); return true; } return false; },
    get active() { return active; }
  };
})();
