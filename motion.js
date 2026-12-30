// Movement only. State always changes at once; what is seen catches up, so nothing here can block a tap or lose a record.
const SHEET = 'cubic-bezier(.32,.72,0,1)', calm = matchMedia('(prefers-reduced-motion:reduce)');
const move = (e, frames, ms = 320, more) => e && !calm.matches ? e.animate(frames, { duration: ms, easing: SHEET, ...more }) : null;
// Leaves a lifeless copy behind to animate away while the real element is already gone.
function ghost(e, frames, ms, inner) {
  if (!e || calm.matches || !e.getClientRects().length) return;
  const g = e.cloneNode(true), from = [...e.querySelectorAll('input,textarea,select')], to = [...g.querySelectorAll('input,textarea,select')];
  from.forEach((x, i) => { if (x.type !== 'file') to[i].value = x.value; });
  [g, ...g.querySelectorAll('*')].forEach(x => { if (x.id) x.classList.add('x-' + x.id); ['id', 'data-a', 'data-i', 'role', 'aria-live', 'name'].forEach(a => x.removeAttribute(a)); });
  g.inert = true; g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none'; document.body.append(g);
  if (e.id === 'mb') g.firstElementChild.scrollTop = e.firstElementChild.scrollTop;
  if (inner) move(g.firstElementChild, inner, ms, { fill: 'forwards' });
  move(g, frames, ms, { fill: 'forwards' }).onfinish = () => g.remove();
}

/* ---------- pop-ups, messages ---------- */
const CLEAR = { backgroundColor: 'rgba(0,0,0,0)' };
const sheetIn = () => { move($('#mb'), [CLEAR, {}], 320); move($('#md'), [{ transform: 'translateY(100%)' }, {}], 440); };
const sheetOut = () => ghost($('#mb'), [{}, CLEAR], 340, [{}, { transform: 'translateY(100%)' }]);
// Runs a change to the open sheet and lets its height follow.
function reshape(change, fresh) {
  const e = $('#md'), h = e.offsetHeight; change(); const n = e.offsetHeight;
  if (Math.abs(n - h) > 1) move(e, [{ height: h + 'px' }, { height: n + 'px' }], 340);
  if (fresh) [...e.children].forEach(c => move(c, [{ opacity: 0 }, {}], 260));
}
const TOP = 'translate(-50%,-160%)';
const toastIn = () => move($('#toast'), [{ transform: TOP, opacity: 0 }, {}], 400);
const toastOut = () => ghost($('#toast'), [{}, { transform: TOP, opacity: 0 }], 320);

/* ---------- rest timer ---------- */
const after = e => { const a = []; while (e = e?.nextElementSibling) a.push(e); return a; };
function restMove(on) {
  const e = $('#rest'), off = { transform: 'translate(-50%,60%)', opacity: 0 };
  if (!on) ghost(e, [{}, off], 300); e.hidden = !on; if (on) move(e, [off, {}], 400);
}

/* ---------- body map ---------- */
const COLD = '#2f2f33';
// Muscles light up from the feet to the neck when the map comes on screen.
function lightUp() { document.querySelectorAll('#app .mz:not(.t0)').forEach(e => move(e, [{ fill: COLD }, {}], 620, { delay: 120 + (450 - e.getBBox().y) * .9, fill: 'backwards' })); }
const glow = m => document.querySelectorAll(`#app .mz[data-m="${m}"]`).forEach(e => move(e, [{ filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }], 520));
// After a workout: each muscle that rose goes from its old tier to its new one.
function rise() {
  document.querySelectorAll('#md .mz').forEach(e => { const to = getComputedStyle(e).fill, f = e.dataset.f, c = document.createElement('i'); if (e.classList.contains('t' + f)) return; c.className = 't' + f; $('#md').append(c); const from = getComputedStyle(c).backgroundColor; c.remove();
    move(e, [{ fill: from }, { fill: '#fff', offset: .45 }, { fill: to }], 1100, { delay: 480 + (450 - e.getBBox().y) * .6, fill: 'backwards' }); });
}

/* ---------- screens: compare what was drawn with what is drawn now ---------- */
const TABS = ['mind', 'body', 'home', 'stats'], BODY = ['workout', 'phys', 'fine'], MIND = ['checks', 'disc'];
let seen = null;
const keyOf = e => { const k = e.closest('[data-a]') || e.querySelector('[data-a]'); return k ? k.dataset.a + '|' + k.dataset.v : ''; };
// Measured against its own card on screen, because a moving ancestor changes what offsetTop is measured from.
const inCard = e => Math.round(e.getBoundingClientRect().top - e.parentNode.getBoundingClientRect().top);
const rows = () => { const L = [...document.querySelectorAll('#app .card>.li,#app .xc>.sw')]; return L.length > 80 ? [] : L; };
// Blocks of a page: exercises by name, so they can be followed when their order changes, the rest by place.
const blocks = () => { const m = new Map(); let n = 0; [...$('#app').children].forEach((e, i) => { if (e.matches('.xc')) n++; m.set(e.matches('.xc') ? e.ariaLabel || e.getAttribute('aria-label') : `${n ? 'z' : ''}${i - n}`, e); }); return m; };
function look() {
  if (calm.matches) return null;
  const box = q => $(q)?.getBoundingClientRect(), st = new Map();
  document.querySelectorAll('#app .ck,#app [aria-pressed]').forEach(e => { const c = getComputedStyle(e); st.set(e.className.split(' ')[0] + keyOf(e), { on: e.classList.contains('on') || e.getAttribute('aria-pressed') === 'true', bg: c.backgroundColor, ink: c.color }); });
  return { nav: box('#nav .on'), seg: box('#app .seg .on'), day: box('#app .dw .on'), st, rows: new Map(rows().map(e => [keyOf(e), inCard(e)])), tops: new Map([...blocks()].map(([k, e]) => [k, e.offsetTop])), bars: [...document.querySelectorAll('#app .bar i')].map(e => e.style.width) };
}
function flow(was, live) {
  const old = seen; seen = { tab: S.tab, body: S.body, mind: S.mind, open: S.rt ? 'rt' : S.open, d: S.d, month: S.month, live, note: S.note || S.notes === 'bin' ? 2 : S.notes ? 1 : 0 };
  if (!was || !old) return;
  const now = seen, slide = (L, dir) => L.forEach(e => move(e, [{ transform: `translateX(${dir * 36}px)`, opacity: 0 }, {}], 380)), way = (L, k) => Math.sign(L.indexOf(now[k]) - L.indexOf(old[k])) || 1;
  const pill = (q, r) => { const e = $(q), b = e?.getBoundingClientRect(); if (r?.width && b?.width && Math.abs(r.left - b.left) > 1) move(e, [{ transform: `translateX(${r.left - b.left}px)` }, {}], 400, { pseudoElement: '::before' }); };
  const kids = [...$('#app').children], grow = () => { document.querySelectorAll('#app .bar i').forEach(e => move(e, [{ width: 0 }, {}], 700)); move($('#app .shape'), [{ transform: 'scale(.4)', opacity: 0 }, {}], 600); lightUp(); };
  if (!live && !old.live) pill('#nav .on', was.nav);
  if (now.note !== old.note) { if (!now.note && !live) move($('.nav'), [{ transform: 'translateY(100%)' }, {}], 420); return slide(kids, now.note > old.note ? 1 : -1); }
  if (now.note === 2) return;
  if (live !== old.live) {
    if (!live) move($('.nav'), [{ transform: 'translateY(100%)' }, {}], 420);
    kids.forEach(e => move(e, [{ transform: `translateY(${live ? 70 : -28}px)`, opacity: 0 }, {}], 440)); return;
  }
  if (now.tab !== old.tab) { slide(kids, way(TABS, 'tab')); return grow(); }
  if (now.open !== old.open) { if (!now.open && !live) move($('.nav'), [{ transform: 'translateY(100%)' }, {}], 420); return slide(kids, now.open ? 1 : -1); }
  if (now.body !== old.body || now.mind !== old.mind) { pill('#app .seg .on', was.seg); slide(after($('#app .seg')), now.body !== old.body ? way(BODY, 'body') : way(MIND, 'mind')); return grow(); }
  if (now.d !== old.d) pill('#app .dw .on', was.day);
  if (now.d !== old.d) return slide(after($('#app>.row [data-a=day]')?.parentNode || $('#app .dw')), now.d > old.d ? 1 : -1);
  if (now.month !== old.month) { slide(after($('#app>.row [data-a=month]')?.parentNode), now.month > old.month ? 1 : -1); return grow(); }
  // The same screen with something changed on it.
  document.querySelectorAll('#app .ck,#app [aria-pressed]').forEach(e => {
    const o = was.st.get(e.className.split(' ')[0] + keyOf(e)), on = e.classList.contains('on') || e.getAttribute('aria-pressed') === 'true'; if (!o || o.on === on) return;
    if (e.matches('.ck,.ic')) move(e, on ? [{ transform: 'scale(.7)' }, { transform: 'scale(1.14)', offset: .5 }, {}] : [{ transform: 'scale(.82)', opacity: .5 }, {}], on ? 420 : 260);
    else move(e, [{ backgroundColor: o.bg, color: o.ink }, {}], 260);
  });
  blocks().forEach((e, k) => { const y = was.tops.get(k), d = y - e.offsetTop; if (y === undefined) { if (e.matches('.xc')) move(e, [{ opacity: 0, transform: 'scale(.96)' }, {}], 360); } else if (d && !['absolute', 'sticky'].includes(getComputedStyle(e).position)) move(e, [{ transform: `translateY(${d}px)` }, {}], 360); });
  if (was.rows.size) rows().map(e => [e, inCard(e)]).forEach(([e, at]) => { const y = was.rows.get(keyOf(e)), d = y - at; if (y === undefined) move(e, [{ opacity: 0, transform: 'translateY(-10px)' }, {}], 320); else if (d) move(e, [{ transform: `translateY(${d}px)` }, {}], 360); });
  document.querySelectorAll('#app .bar i').forEach((e, i) => { if (was.bars[i] && was.bars[i] !== e.style.width) move(e, [{ width: was.bars[i] }, {}], 420); });
}
