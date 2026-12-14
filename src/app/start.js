/* ======================================================================
 * start.js — запуск
 * ====================================================================== */
addEventListener('error', e => { console.error(e.error || e.message); try { toast('Ошибка: ' + (e.message || 'см. консоль')); } catch (x) {} });
// раз в минуту обновляем время-зависимые вещи (текущее событие, приветствие)
setInterval(() => { if (S && !busy() && document.visibilityState !== 'hidden' && ui.route.view === 'dashboard' && !ui.edit) render(); }, 60000);
/* ---------- все эмодзи — чёрно-белые: оборачиваем их в <span class="emo"> ---------- */
(() => {
  const ONE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
  const ALL = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|⃣|\p{Emoji_Modifier}|‍(?:\p{Extended_Pictographic}|\p{Regional_Indicator})|\p{Regional_Indicator})*/gu;
  const SKIP = '.emo,script,style,textarea,input,select,option,canvas,svg,[contenteditable]';
  function wrap(root) {
    if (!root || !document.body) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement && ONE.test(n.data) && !n.parentElement.closest(SKIP)) ? 1 : 3 });
    const list = []; let n; while ((n = tw.nextNode())) list.push(n);
    for (const t of list) {
      const f = document.createDocumentFragment(); let last = 0; ALL.lastIndex = 0; let m;
      while ((m = ALL.exec(t.data))) { if (m.index > last) f.appendChild(document.createTextNode(t.data.slice(last, m.index))); const sp = document.createElement('span'); sp.className = 'emo'; sp.textContent = m[0]; f.appendChild(sp); last = m.index + m[0].length; }
      if (last < t.data.length) f.appendChild(document.createTextNode(t.data.slice(last)));
      t.parentNode.replaceChild(f, t);
    }
  }
  let pend = false;
  const run = () => { pend = false; wrap(document.body); };
  new MutationObserver(() => { if (!pend) { pend = true; requestAnimationFrame(run); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
  run();
})();
send({ type: 'ready' });
