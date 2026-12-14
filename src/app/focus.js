/* ======================================================================
 * Фокус — таймер помодоро. Состояние в конфиге (синхронизируется Mac ⇄ iPhone),
 * готовые сессии пишутся в заметку дня (## 🎯 Фокус) и в статистику.
 * ====================================================================== */
const FZ_PRESETS = { '25': [25, 5, '25 / 5'], '50': [50, 10, '50 / 10'], '90': [90, 15, '90 / 15'] };
const FZ = {
  get c() { C.focus = C.focus || {}; const f = C.focus; f.st = f.st || { mode: 'work', run: false, end: 0, left: 0, preset: '25' }; f.log = f.log || {}; return f; },
  dur(mode, preset) { const p = FZ_PRESETS[preset] || FZ_PRESETS['25']; return (mode === 'work' ? p[0] : p[1]) * 60000; },
  left() { const s = this.c.st; return s.run ? Math.max(0, s.end - Date.now()) : (s.left || this.dur(s.mode, s.preset)); },
  ctx: null,
  beep(n) { try { const a = this.ctx; if (!a) return; for (let i = 0; i < n; i++) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); const t = a.currentTime + i * 0.35; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.start(t); o.stop(t + 0.32); } } catch (e) { } },
  fmt(ms) { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); },
  done() {
    const f = this.c, s = f.st;
    if (s.mode === 'work') {
      const min = Math.round(this.dur('work', s.preset) / 60000), d = ymd(new Date());
      const L = f.log[d] = f.log[d] || { n: 0, m: 0 }; L.n++; L.m += min;
      const keys = Object.keys(f.log).sort(); while (keys.length > 120) delete f.log[keys.shift()];
      send({ type: 'focusLog', min, task: (f.task || '').trim(), at: hm(new Date()) });
      this.beep(3); toast('🎯 Фокус ' + min + ' мин готов — перерыв');
      Object.assign(s, { mode: 'break', run: true, end: Date.now() + this.dur('break', s.preset), left: 0 });
    } else {
      this.beep(2); toast('Перерыв окончен — можно снова в фокус');
      Object.assign(s, { mode: 'work', run: false, end: 0, left: 0 });
    }
    saveCfg(); this.paint(true);
  },
  tick() { if (!C) return; const s = this.c.st; if (s.run && Date.now() >= s.end) return this.done(); if (s.run) this.paint(); },
  paint(full) {
    const els = document.querySelectorAll('.fz'); if (!els.length) return;
    if (full) return render();
    const s = this.c.st, l = this.left(), tot = this.dur(s.mode, s.preset), p = 1 - l / tot;
    els.forEach(el => { const t = el.querySelector('.fz-t'); if (t) t.textContent = this.fmt(l); const r = el.querySelector('.fz-arc'); if (r) r.style.strokeDashoffset = String(301.6 * (1 - p)); });
    const ch = document.getElementById('fzChip'); if (ch) ch.textContent = (s.mode === 'work' ? '🎯 ' : '☕ ') + this.fmt(l);
  }
};
setInterval(() => FZ.tick(), 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) FZ.tick(); });

ACT.fzGo = () => {
  try { FZ.ctx = FZ.ctx || new (window.AudioContext || window.webkitAudioContext)(); FZ.ctx.resume && FZ.ctx.resume(); } catch (e) { }
  const s = FZ.c.st, inp = document.querySelector('.fz-task'); if (inp) FZ.c.task = inp.value;
  if (s.run) { s.left = Math.max(0, s.end - Date.now()); s.run = false; }
  else { s.end = Date.now() + (s.left || FZ.dur(s.mode, s.preset)); s.left = 0; s.run = true; }
  saveCfg(); render();
};
ACT.fzReset = () => { const s = FZ.c.st; Object.assign(s, { mode: 'work', run: false, end: 0, left: 0 }); saveCfg(); render(); };
ACT.fzSkip = () => { const s = FZ.c.st; if (s.mode === 'work') Object.assign(s, { mode: 'break', run: true, end: Date.now() + FZ.dur('break', s.preset), left: 0 }); else Object.assign(s, { mode: 'work', run: false, end: 0, left: 0 }); saveCfg(); render(); };
ACT.fzPreset = (a) => { const s = FZ.c.st; if (s.run) return toast('Сначала поставь на паузу'); Object.assign(s, { preset: a.dataset.p, mode: 'work', left: 0 }); saveCfg(); render(); };
document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('fz-task')) { FZ.c.task = e.target.value; saveCfg(); } });

defWidget('focus', {
  name: 'Фокус', icon: '🎯', color: 'cyan', cat: 'Сегодня', w: 4, desc: 'Таймер помодоро: 25/5, 50/10, 90/15 — сессии пишутся в заметку дня',
  render(w, ctx) {
    const big = !!(ctx && ctx.page);
    const f = FZ.c, s = f.st, l = FZ.left(), tot = FZ.dur(s.mode, s.preset), p = 1 - l / tot, d = ymd(new Date());
    const today = f.log[d] || { n: 0, m: 0 };
    const days = []; for (let i = 6; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); const k = ymd(x); days.push({ k, m: (f.log[k] || {}).m || 0, l: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][x.getDay()] }); }
    const wk = days.reduce((a, x) => a + x.m, 0), mx = Math.max(60, ...days.map(x => x.m));
    const tasks = (D.tasks || []).filter(t => !t.done).slice(0, 40);
    const hh = x => x >= 60 ? Math.floor(x / 60) + ' ч ' + (x % 60 ? x % 60 + ' мин' : '') : x + ' мин';
    let b = `<div class="fz ${big ? 'big' : ''} ${s.mode} ${s.run ? 'run' : ''}">
      <div class="fz-ring"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="48" class="fz-bg"/><circle cx="55" cy="55" r="48" class="fz-arc" style="stroke-dashoffset:${(301.6 * (1 - p)).toFixed(1)}"/></svg>
        <div class="fz-mid"><div class="fz-t">${FZ.fmt(l)}</div><div class="fz-m">${s.mode === 'work' ? 'фокус' : 'перерыв'}</div></div></div>
      <div class="fz-ctl">
        <div class="fz-pre">${Object.entries(FZ_PRESETS).map(([k, v]) => `<button class="${s.preset === k ? 'on' : ''}" data-act="fzPreset" data-p="${k}">${v[2]}</button>`).join('')}</div>
        <input class="inp fz-task" list="fzl-${w.id}" placeholder="На чём фокус? (необязательно)" value="${esc(f.task || '')}"><datalist id="fzl-${w.id}">${tasks.map(t => `<option value="${esc(t.text)}">`).join('')}</datalist>
        <div class="fz-btns"><button class="btn pri" data-act="fzGo">${s.run ? 'Пауза' : (s.left ? 'Продолжить' : s.mode === 'work' ? 'Старт' : 'Начать перерыв')}</button><button class="btn sec" data-act="fzSkip" title="${s.mode === 'work' ? 'Сразу к перерыву' : 'Пропустить перерыв'}">${s.mode === 'work' ? '→ перерыв' : 'пропустить'}</button><button class="btn sec" data-act="fzReset" title="Сбросить">⟲</button></div>
      </div></div>
      <div class="fz-stat"><span>Сегодня <b>${today.n}</b> ${plural(today.n, 'сессия', 'сессии', 'сессий')} · <b>${hh(today.m)}</b></span><span>Неделя <b>${hh(wk)}</b></span></div>
      <div class="fz-week">${days.map(x => `<div title="${x.k}: ${x.m} мин"><i style="height:${Math.round(x.m / mx * 100)}%"></i><span>${x.l}</span></div>`).join('')}</div>`;
    if (big) {
      const hist = Object.keys(f.log).sort().reverse().slice(0, 14);
      const tot = Object.values(f.log).reduce((a, x) => a + x.m, 0), ses = Object.values(f.log).reduce((a, x) => a + x.n, 0);
      b += `<div class="fz-hist"><h4>История</h4><div class="fz-tot">Всего <b>${ses}</b> ${plural(ses, 'сессия', 'сессии', 'сессий')} · <b>${hh(tot)}</b></div>${hist.length ? hist.map(k => `<div class="fz-hr"><span>${pd(k).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' })}</span><span>${f.log[k].n} × </span><b>${hh(f.log[k].m)}</b></div>`).join('') : '<div class="empty">Пока ни одной сессии — нажми «Старт».</div>'}<p class="fz-note">Каждая сессия с задачей записывается в заметку дня, раздел «🎯 Фокус».</p></div>`;
    }
    return { n: today.n || null, sub: s.run ? (s.mode === 'work' ? 'Идёт фокус' + (f.task ? ' · ' + esc(f.task) : '') : 'Перерыв — встань, разомнись') : 'Выбери режим и нажми «Старт». Звук и запись в заметку дня — в конце сессии', body: b };
  }
});

PAGE_VIEWS.focus = 'focus';
LINE_ICONS.focus = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="square" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M10 3.5h4"/></svg>';
afterRender.push(() => { if (!C || C._focusNav || !C.nav || !C.nav.items) return; const it = C.nav.items, i = it.findIndex(x => x.id === 'focus'), h = it.findIndex(x => x.id === 'habits'); if (i < 0) return; C._focusNav = 1; if (h >= 0 && i !== h + 1) { const [x] = it.splice(i, 1); it.splice(it.findIndex(y => y.id === 'habits') + 1, 0, x); } saveCfg(); renderSide(); });
