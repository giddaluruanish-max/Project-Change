// Sample data for ?demo, so every screen has something on it. All of it is invented. It lives under its own storage key and is made fresh on every load, so it never mixes with real records.
if (DEMO) (() => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, T = today(), W = 44, start = addD(addD(T, -((dt(T).getDay() + 6) % 7)), -7 * W);
  const at = (d, h) => new Date(dt(d).setHours(h, 5)).toISOString(), add = (id, o) => R[id] = { ...o, id, k: id.split(':')[0], u: at(o.date || start, 12) };
  const set = (name, val) => add('cfg:' + name, { versions: [{ from: start, at: at(start, 8), val }] });
  set('plan', { block: 3, days: PLAN }); set('disc', ['Up at 6:30', 'No phone in bed', 'Read 10 pages']); set('phys', { desc: '', pri: FOCUS['V-taper'] });
  // Starting weight, growth over the whole period, and the week the lift was added.
  const LIFT = { pullup: [40, .8], pulldown: [45, .55], row: [40, .34], hammer: [10, .3], preacher: [20, .4], bench: [50, .52], inclinem: [16, .45], fly: [10, .4], vbar: [20, .38], latdrop: [8, .4], knee: [0, 0, 24], crunch: [25, .18, 24], ohp: [25, .4], shrug: [18, .16, 26], facepull: [15, .3], lat: [6, .38], squat: [60, .32, 16], rdl: [50, .24, 16], press: [90, .28, 16], calf: [40, .14, 28] };
  for (let i = 0, d = start; d < T; d = addD(start, ++i)) {
    const p = PLAN.find(x => x.wd === dt(d).getDay()), w = Math.floor(i / 7), missed = rnd() < .09 && w < W;
    if (p && !missed) {
      const L = p.ex.filter(x => w >= (LIFT[x.id]?.[2] || 0)), t = dt(d).setHours(17, 30);
      if (L.length) add('wk:d' + i, { date: d, day: p.id, name: p.n, start: t, end: t + (48 + rnd() * 22) * 6e4, ex: L.map(({ s, ...x }) => { const [a = 0, g = 0, from = 0] = LIFT[x.id] || [], k = (w - from) / (W - from), step = a > 30 ? 2.5 : 1, load = x.u === 'assist' ? a * (1 - g * k) : a * (1 + g * k), kg = x.u === 'min' || x.u === 'bw' ? null : Math.round(load / step) * step; return { ...x, ss: false, sets: Array.from({ length: s }, (_, n) => ({ w: x.u === 'drop' ? Math.round(kg * (1 - .25 * n)) : kg, r: x.u === 'min' ? 20 : Math.max(x.lo, x.hi - n - (rnd() < .4 ? 1 : 0)), ok: true })) }; }) });
    }
    if (i < 7 * (W - 16)) continue;
    const up = (i - 7 * (W - 16)) / 112, five = n => Math.max(1, Math.min(5, Math.round(n + up + rnd() * 1.6 - .8))), o = { date: d };
    if (rnd() < .88) o.am = { s: Array.from({ length: 6 }, () => five(3)), t: '', q: 1, at: at(d, 7) };
    if (rnd() < .82) o.pm = { s: [five(3.2), 6 - five(3), five(3), five(3.2), five(3), five(3.3)], t: '', q: 1, at: at(d, 21) };
    o.disc = ['Up at 6:30', 'No phone in bed', 'Read 10 pages'].map(n => ({ ok: rnd() < .68 + up * .22, why: '', n })); o.fine = Object.fromEntries(FINE.map(n => [n, rnd() < .75 ? 1 : 0]));
    add('day:' + d, o);
  }
  add('day:' + T, { date: T, am: { s: [4, 4, 5, 4, 4, 5], t: '', q: 1, at: at(T, 7) }, disc: [{ ok: true, why: '', n: 'Up at 6:30' }, null, null], fine: { [FINE[0]]: 1 } });
  const task = (n, title, d, o = {}) => add('task:d' + n, { title, notes: '', date: d, time: '', rep: '', dom: dt(d).getDate(), commit: false, link: '', status: 'open', hist: [{ at: at(addD(T, -3), 9), t: 'created', date: addD(T, -3) }], ...o });
  task(1, 'Workout', T, { link: 'wk', commit: true }); task(2, 'Book dentist', T); task(3, 'Finish report draft', addD(T, 1), { commit: true }); task(4, 'Call the bank', addD(T, 3));
  task(5, 'Clean the kitchen', addD(T, -1), { status: 'done', hist: [{ at: at(addD(T, -3), 9), t: 'created', date: addD(T, -3) }, { at: at(addD(T, -1), 18), t: 'done', date: addD(T, -1) }] });
  add('mem:d1', { date: addD(T, -20), title: 'First unassisted pull-up', type: 'Something to remember', text: '', tags: 'gym' });
  const note = (n, text, ago, o = {}) => { const d = addD(T, -ago); add('say:d' + n, { text, date: d, at: at(d, 20), ed: at(d, 20), ...o }); };
  note(1, 'Groceries\n- [x] Eggs\n- [x] Rice\n- [ ] Chicken\n- [ ] Spinach', 0, { pin: true }); note(2, 'Ideas for the weekend\nHike if the weather holds. Otherwise the museum.', 1); note(3, 'Book list\nAtomic Habits\nDeep Work', 9);
  startPlan(); persist();
})();
