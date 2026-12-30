// Drawing only. Every value that came from the person goes through esc().
const S = { tab: 'home', d: today(), body: 'workout', mind: 'checks', open: null, month: today().slice(0, 7) };
const ICONS = {
  mind: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  body: '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', next: '<path d="M9 5l7 7-7 7"/>', prev: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', up1: '<path d="M6 15l6-6 6 6"/>', play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', pen: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>',
};
Object.assign(ICONS, {
  compose: '<path d="M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6M10 14l.8-3.300L18.200 3.500l2.300 2.300-7.300 7.400z"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.200"/>',
  drag: '<path d="M5 9h14M5 15h14"/>', swap: '<path d="M7 4L3.500 7.500 7 11M4 7.500h16M17 13l3.500 3.500L17 20M20 16.500H4"/>',
  todo: '<circle cx="6" cy="7" r="2.800"/><circle cx="6" cy="17" r="2.800"/><path d="M13 7h7M13 17h7"/>', pin: '<path d="M9 4h6l-1 6 3.500 3.500h-11L10 10zM12 13.500V20"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'
});
const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const btn = (a, label, v = '', cls = '') => `<button class="b ${cls}" data-a="${a}" data-v="${esc(v)}">${label}</button>`;
const link = (a, label, v = '') => `<button class="t" data-a="${a}" data-v="${esc(v)}">${label}</button>`;
const lab = t => `<h2 class="lab">${t}</h2>`;
const empty = (t, s = '') => `<div class="card"><p>${t}</p>${s ? `<p class="m s">${s}</p>` : ''}</div>`;
const head = (h, sub = '') => `<h1>${h}</h1>${sub ? `<p class="m" style="margin-top:8px">${sub}</p>` : ''}`;
const seg = (a, cur, opts) => `<div class="seg">${opts.map(([v, n]) => `<button data-a="${a}" data-v="${v}" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${n}</button>`).join('')}</div>`;

/* ---------- shared summaries ---------- */
const discNames = d => cfg('disc', d, []);
// An item is a name, or { n, d } when it is only for some weekdays.
const fineList = d => cfg('fine', d, FINE).map(x => typeof x === 'string' ? { n: x, d: null } : x);
const fineItems = d => fineList(d).filter(x => !x.d || x.d.includes(dt(d).getDay())).map(x => x.n);
const fineDone = d => Object.entries(day(d).fine || {}).filter(([, v]) => v).map(([k]) => k);
const logged = d => sessions().filter(s => s.date === d);
const setCount = s => s.ex.reduce((n, x) => n + doneSets(x).length, 0);
const target = x => U[x.u].cardio ? `${x.hi} min` : x.u === 'drop' ? `1 round, ${x.s ?? workSets(x).length} drops of ${x.hi}` : `${x.s ?? workSets(x).length} × ${x.lo === x.hi ? x.hi : x.lo + '-' + x.hi}${{ sec: ' s', secw: ' s', carry: ' m' }[x.u] || ''}`;
const discOn = (d, name) => (day(d).disc || []).find(r => r && r.n === name) || null; // by wording, so reordering keeps the run
function strip(name) {
  const a = Array.from({ length: 14 }, (_, i) => discOn(addD(today(), i - 13), name)), k = a.filter(r => r?.ok).length, x = a.filter(r => r && !r.ok).length;
  return `<div class="strip" aria-hidden="true">${a.map(r => `<i class="${r ? r.ok ? 'y' : 'n' : ''}">${r && !r.ok ? icon('x') : ''}</i>`).join('')}</div><p class="m s" style="margin-top:6px">Last 14 days: ${k} kept, ${x} missed</p>`;
}
function streak(i) {
  const name = discNames(today())[i]; let n = 0, d = today();
  const ok = q => discOn(q, name)?.ok ?? null;
  if (ok(d) === null) d = addD(d, -1); // today is still open, so it does not break the run
  while (ok(d) === true) { n++; d = addD(d, -1); }
  return n;
}
const dayName = d => d === today() ? 'Today' : d === addD(today(), -1) ? 'Yesterday' : fmt(d);
const stepper = () => `<div class="row sp" style="margin-top:18px"><button class="ic" data-a="day" data-v="-1" aria-label="Previous day" ${S.d <= addD(today(), -6) ? 'disabled' : ''}>${icon('prev')}</button><strong>${dayName(S.d)}</strong><button class="ic" data-a="day" data-v="1" aria-label="Next day" ${S.d >= today() ? 'disabled' : ''}>${icon('next')}</button></div>`;

/* ---------- charts ---------- */
const AXES = ['Workout', 'Mind', 'Discipline', 'Change'];
// Marks a part of the screen as belonging to one area, so a palette can colour it.
const AREA = { Workout: 'workout', Mind: 'mind', Discipline: 'disc', Change: 'change' };
function radar(sc) {
  const c = [160, 128], r = 82, pt = (i, k) => { const a = i * 2 * Math.PI / 4 - Math.PI / 2; return [c[0] + Math.cos(a) * r * k, c[1] + Math.sin(a) * r * k]; };
  const poly = ks => ks.map((k, i) => pt(i, k).map(n => n.toFixed(1)).join()).join(' ');
  const label = AXES.map(a => `${a} ${sc[a]?.score ?? 'insufficient data'}`).join(', ');
  return `<svg viewBox="0 12 320 238" width="100%" role="img" aria-label="${label}">${[.25, .5, .75, 1].map(k => `<polygon points="${poly(Array(4).fill(k))}" fill="none" stroke="var(--edge)"/>`).join('')}${AXES.map((_, i) => `<line x1="${c[0]}" y1="${c[1]}" x2="${pt(i, 1)[0]}" y2="${pt(i, 1)[1]}" stroke="var(--edge)"/>`).join('')}<g class="shape">${wedges(sc, pt, 2.5)}</g>${AXES.map((a, i) => { const s = sc[a]?.score, [x, y] = pt(i, 1.17), an = i % 2 ? i < 2 ? 'start' : 'end' : 'middle', p = s == null ? null : pt(i, s / 100); return `${p ? `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="var(--acc)" stroke="var(--s1)" data-area="${AREA[a]}" stroke-width="2"/>` : ''}<text x="${x}" y="${i === 0 ? y - 10 : i === 2 ? y + 5 : y}" text-anchor="${an}" fill="var(--mut)" font-size="13">${a}<tspan x="${x}" dy="15" fill="var(--ink)" font-weight="600">${s ?? '–'}</tspan></text>`; }).join('')}</svg>`;
}
const wedges = (sc, pt, w) => { const has = AXES.filter(a => sc[a]?.score != null), xy = k => k.map(n => n.toFixed(1)).join(); return has.length === 4 ? `<polygon points="${AXES.map((a, i) => xy(pt(i, sc[a].score / 100))).join(' ')}" fill="color-mix(in srgb,var(--shape) 45%,transparent)" stroke="var(--shape)" stroke-width="${w}" stroke-linejoin="round"/>` : AXES.map((a, i) => { const j = (i + 1) % 4, p = sc[a]?.score, q = sc[AXES[j]]?.score; if (p == null || q == null) return ''; const P = xy(pt(i, p / 100)), Q = xy(pt(j, q / 100)); return `<path d="M${xy(pt(0, 0))}L${P}L${Q}z" fill="color-mix(in srgb,var(--shape) 45%,transparent)"/><path d="M${P}L${Q}" stroke="var(--shape)" stroke-width="${w}" stroke-linecap="round"/>`; }).join(''); };
// The small graph on Home: the shape on the left, the numbers beside it.
function monthCard(sc) {
  const pt = (i, k) => { const a = i * 2 * Math.PI / 4 - Math.PI / 2; return [84 + Math.cos(a) * 80 * k, 86 + Math.sin(a) * 80 * k]; };
  return `<span class="mo"><svg viewBox="2 4 164 164" width="100%" aria-hidden="true">${[1, .66].map((k, n) => `<polygon points="${AXES.map((_, i) => pt(i, k).map(v => v.toFixed(1)).join()).join(' ')}" fill="${n ? 'none' : 'var(--well)'}" stroke="${n ? 'var(--s3)' : 'var(--rim)'}"/>`).join('')}${wedges(sc, pt, 4)}</svg><span>${AXES.map(a => `<span class="row sp" data-area="${AREA[a]}"><span>${a}</span>${sc[a]?.score != null ? `<b class="nu">${sc[a].score}</b>` : '<span class="m">No data</span>'}</span>`).join('')}</span></span>`;
}
const ring = f => `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/>${f > 0 ? `<circle class="v" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${Math.min(1, f) * 100} 100"/>` : ''}</svg>`;
const monday = d => addD(d, -((dt(d).getDay() + 6) % 7));
// Before there is anything to draw: what each score still needs, counted from real records.
function warming(m) {
  const sc = scores(m), K = AXES.slice(0, 3), p = k => Array.from({ length: 4 }, (_, i) => { const a = i * 2 * Math.PI / 4 - Math.PI / 2; return (52 + Math.cos(a) * 48 * k).toFixed(1) + ',' + (52 + Math.sin(a) * 48 * k).toFixed(1); }).join(' ');
  return `<div class="start"><svg viewBox="0 0 104 104" width="104" aria-hidden="true">${[.34, .67, 1].map(k => `<polygon points="${p(k)}" fill="none" stroke="var(--edge)"/>`).join('')}</svg><div>${K.map((a, i) => { const x = sc[a], n = x.score === null ? x.have : 1, of = x.score === null ? x.min : 1; return `<div data-area="${AREA[a]}" style="${i ? 'margin-top:9px' : ''}"><div class="row sp s"><span>${a}</span><span class="m nu">${x.score === null ? `${n} of ${of} ${a === 'Workout' ? 'workouts' : 'days'}` : 'Ready'}</span></div><div class="bar" style="margin-top:4px"><i style="width:${n / of * 100}%"></i></div></div>`; }).join('')}</div></div>`;
}
const UNIT = { kg: 'kg, heaviest set', assist: 'kg of assistance, least used', bw: 'reps, best set', min: 'minutes', drop: 'kg, first drop', sec: 'seconds, longest', secw: 'kg, heaviest', carry: 'kg, heaviest', dist: 'minutes' };
function liftPoints(id) {
  const all = sessions().map(s => ({ s, x: s.ex.find(e => e.id === id) })).filter(q => q.x && doneSets(q.x).length).reverse(); if (!all.length) return null;
  const u = all[all.length - 1].x.u, weighted = ['bw', 'dist'].includes(u) && all.some(q => doneSets(q.x).some(s => s.w));
  const f = x => { const a = doneSets(x); return u === 'assist' ? Math.min(...a.map(s => s.w || 0)) : !U[u].w || U[u].opt && !weighted ? Math.max(...a.map(s => s.r)) : Math.max(...a.map(s => s.w || 0)); };
  return { u, unit: weighted ? u === 'dist' ? 'km, longest' : 'kg added, heaviest set' : UNIT[u], name: all[all.length - 1].x.n, pts: all.filter(q => q.x.u === u).map(q => ({ d: q.s.date, v: f(q.x), x: q.x })) };
}
function lineChart(L) {
  const P = L.pts, W = 320, H = 170, l = 38, r = 14, t = 16, b = 26, v = P.map(p => p.v), lo0 = Math.min(...v), hi0 = Math.max(...v), pad = (hi0 - lo0 || Math.max(2, hi0 * .1)) * .2, lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const span = Math.max(1, diffD(P[P.length - 1].d, P[0].d)), x = p => P.length === 1 ? (l + W - r) / 2 : l + diffD(p.d, P[0].d) / span * (W - l - r), y = n => H - b - (n - lo) / (hi - lo || 1) * (H - t - b), n1 = n => +n.toFixed(1);
  return `<p class="m s" id="tip" aria-live="polite">${L.unit}</p><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(L.name)}, ${L.unit}, ${plural(P.length, 'session')}, from ${P[0].v} to ${P[P.length - 1].v}">${[lo, (lo + hi) / 2, hi].map(n => `<line x1="${l}" x2="${W - r}" y1="${y(n)}" y2="${y(n)}" stroke="var(--edge)"/><text x="${l - 6}" y="${y(n) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${n1(n)}</text>`).join('')}<polyline points="${P.map(p => x(p) + ',' + y(p.v)).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round"/>${P.map((p, i) => `<circle cx="${x(p)}" cy="${y(p.v)}" r="4.5" fill="var(--acc)" stroke="var(--s1)" stroke-width="2"/><circle cx="${x(p)}" cy="${y(p.v)}" r="16" fill="transparent" data-a="tip" data-v="${esc(fmt(p.d) + ': ' + setsTxt(p.x))}"/>`).join('')}<text x="${l}" y="${H - 6}" font-size="11" fill="var(--mut)">${fmt(P[0].d, { day: 'numeric', month: 'short' })}</text>${P.length > 1 ? `<text x="${W - r}" y="${H - 6}" text-anchor="end" font-size="11" fill="var(--mut)">${fmt(P[P.length - 1].d, { day: 'numeric', month: 'short' })}</text>` : ''}</svg>`;
}

/* ---------- tabs ---------- */
const V = {};
const ORDER = { overdue: 0, today: 1, upcoming: 2 };
const taskRow = t => { const st = tStat(t), done = t.status !== 'open'; return `<div class="li"><button class="ck ${t.status === 'done' ? 'on' : ''}" data-a="taskDone" data-v="${esc(t.id)}" aria-label="${done ? 'Reopen' : 'Complete'} ${esc(t.title)}">${icon('check')}</button><button class="g" data-a="task" data-v="${esc(t.id)}" style="min-height:44px"><span style="${t.status === 'done' ? 'color:var(--mut)' : ''}">${esc(t.title)}</span><br><span class="m s">${st === 'overdue' ? '<span style="color:var(--warn)">Overdue, ' : '<span>'}${t.date === today() ? 'Today' : fmt(t.date)}${t.time ? ', ' + esc(t.time) : ''}${t.rep ? ', repeats ' + esc(t.rep) : ''}${t.commit ? ', commitment' : ''}${movedFrom(t)}</span></span></button>${done && st !== 'done' ? `<span class="pill">${st === 'missed' ? 'Missed' : 'Cancelled'}</span>` : ''}</div>`; };
const movedFrom = t => { const h = t.hist[t.hist.length - 1]; return t.status === 'open' && h.t === 'rescheduled' && h.from && h.from !== t.date ? ', moved from ' + fmt(h.from) : ''; };
const openTasks = () => all('task').filter(t => t.status === 'open').sort((a, b) => ORDER[tStat(a)] - ORDER[tStat(b)] || (a.date + (a.time || '99') < b.date + (b.time || '99') ? -1 : 1));

V.home = () => {
  const T = today(), m = T.slice(0, 7), pm = prevMonth(m), had = firstDay().slice(0, 7) <= pm, sc = had ? scores(pm) : {}, D = day(T), P = planned(T), L = logged(T), act = active(), names = discNames(T), tasks = openTasks(), closed = all('task').filter(t => t.status !== 'open' && t.hist[t.hist.length - 1].date === T);
  const done = AXES.some(a => sc[a]?.score != null), week = Array.from({ length: 7 }, (_, i) => addD(monday(T), i)), did = new Set(sessions().map(s => s.date)), wn = week.filter(d => did.has(d)).length, wp = week.filter(d => planned(d)).length;
  const tile = (a, v, name, num, sub, extra = '', area = '') => `<button class="card" data-area="${area}" data-a="${a}" data-v="${v}"><strong>${name}</strong><span class="row sp"><span><span class="num nu">${num}</span><span class="m s">${sub}</span></span>${extra}</span></button>`;
  const hero = (name, sub, act, off) => `<div class="go ${off ? 'off' : ''}" data-area="workout"><button class="g" data-a="goBody" data-v="workout">${icon('body', 'big-i')}<span><strong>${name}</strong>${sub ? `<span class="m s">${sub}</span>` : ''}</span></button>${act}</div>`;
  const cn = !!D.am + !!D.pm, an = (D.disc || []).filter(Boolean).length, I = fineItems(T), fn = I.filter(x => fineDone(T).includes(x)).length;
  return `<p class="date">${fmt(T, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}</p><h1>Home</h1>
  <button class="card" data-a="tab" data-v="stats" style="margin-top:22px"><span class="row sp"><strong>${monthName(done ? pm : m)}</strong>${icon('next', 'nx')}</span>${done ? '<span class="sr">Last completed month.</span>' + monthCard(sc) : warming(m)}</button>
  <div class="card row"><button class="g" data-a="notes" style="min-height:48px"><strong>Notes</strong><br><span class="m s">${notesIn(false).length ? plural(notesIn(false).length, 'note') : 'No notes'}</span></button><button class="ic" data-a="noteNew" aria-label="New note">${icon('compose')}</button></div>
  ${lab('Today')}${act ? hero(esc(act.name), `In progress, ${setCount(act)} of ${act.ex.reduce((n, x) => n + workSets(x).length, 0)} sets`, `<button class="play" data-a="goBody" data-v="workout" aria-label="Continue ${esc(act.name)}">${icon('play')}</button>`)
    : L.length ? hero(L.map(s => esc(s.name)).join(', '), `Logged, ${plural(L.reduce((n, s) => n + setCount(s), 0), 'set')}`, `<span class="play" aria-hidden="true">${icon('check')}</span>`, 1)
    : P ? hero(esc(P.n), `${plural(P.ex.length, 'exercise')}, ${plural(P.ex.reduce((n, x) => n + setsFor(x, P.id, T), 0), 'set')}`, `<button class="play" data-a="start" data-v="${esc(P.id)}" aria-label="Start ${esc(P.n)}">${icon('play')}</button>`)
    : hero('Rest day', '', '', 1)}
  <div class="duo a">${tile('goBody', 'workout', 'Workouts', wp && wn <= wp ? `${wn} of ${wp}` : wn, 'This week', wp ? ring(wn / wp) : '', 'workout')}</div>
  <div class="duo">${tile('goMind', 'checks', 'Check-ins', cn === 2 ? 'Done' : `${cn} of 2`, cn === 2 ? 'Morning and night' : D.am ? 'Morning done' : D.pm ? 'Night done' : 'Today', '', 'mind')}${tile('goMind', 'disc', 'Discipline', !names.length ? 'Set up' : an === names.length ? 'Done' : `${an} of ${names.length}`, names.length ? 'Today' : 'No checks', '', 'disc')}</div>
  <button class="card row sp" data-a="goBody" data-v="fine"><span><strong>Fine-tuning</strong><br><span class="m s">Today</span></span><span class="num nu">${I.length ? `${fn} of ${I.length}` : 'None'}</span></button>
  <div class="row sp" style="margin-top:26px"><h2 class="lab" style="margin:0">Tasks</h2>${all('task').length ? link('allTasks', 'Show all') : ''}</div>${tasks.length || closed.length ? `<div class="card" style="padding-block:4px;margin-top:4px">${[...tasks, ...closed].map(taskRow).join('')}</div>` : empty('No tasks')}${link('task', 'Add task')}`;
};

const rates = (Q, c) => `<div class="s" style="margin-top:12px">${Q.map((q, i) => `<div class="row sp" style="padding:4px 0"><span>${q}</span><span class="pips"><span class="sr">${c.s[i]} of 5</span>${[1, 2, 3, 4, 5].map(n => `<i class="${n <= c.s[i] ? 'y' : ''}"></i>`).join('')}</span></div>`).join('')}</div>${c.t ? `<p class="pre" style="margin-top:12px">${esc(c.t)}</p>` : ''}`;
const older = (o, path) => o?.revs?.length ? link('revs', plural(o.revs.length, 'earlier version'), path) : '';
V.mind = () => {
  const D = day(S.d), names = discNames(S.d), H = all('day').filter(d => d.am || d.pm).sort((a, b) => a.date < b.date ? 1 : -1);
  const card = (k, n, Q) => { const c = D[k]; return `<div class="card"><div class="row sp"><h3>${n}</h3>${btn('check', c ? 'Edit' : 'Start', k, c ? '' : 'p')}</div>${c ? rates(Q, c) + older(c, `day:${S.d}|${k}`) : ''}</div>`; };
  const checks = () => card('am', 'Morning', MORNING) + card('pm', 'Night', NIGHT) + (H.length ? lab('History') + `<div class="card" style="padding-block:4px">${H.slice(0, S.allM ? 9999 : 15).map(d => `<button class="li" data-a="dayView" data-v="${d.date}"><span class="g">${fmt(d.date)}</span><span class="m s">${[d.am && 'Morning ' + avg(d.am.s).toFixed(1), d.pm && 'Night ' + avg(d.pm.s.map((x, i) => i === 1 ? 6 - x : x)).toFixed(1)].filter(Boolean).join(', ')}</span></button>`).join('')}</div>${H.length > 15 && !S.allM ? link('allM', `Show all ${H.length} days`) : ''}` : '');
  const disc = () => names.length ? names.map((n, i) => { const r = D.disc?.[i], k = streak(i); return `<div class="card"><h3>${esc(n)}</h3><p class="m s">${plural(k, 'day')} in a row</p><div class="row" style="margin-top:12px"><button class="b g ${r?.ok ? 'p' : ''}" data-a="disc" data-v="${i}:1" aria-pressed="${!!r?.ok}">Kept</button><button class="b g ${r && !r.ok ? 'p' : ''}" data-a="disc" data-v="${i}:0" aria-pressed="${!!r && !r.ok}">Missed</button></div>${r && !r.ok && r.why ? `<p class="m s pre" style="margin-top:10px">${esc(r.why)}</p>` : ''}${older(r, `day:${S.d}|disc|${i}`)}${strip(n)}</div>`; }).join('') + link('discEdit', 'Edit checks') : `<div class="card row sp"><h3>No checks set</h3>${btn('discEdit', 'Set checks', '', 'p')}</div>`;
  return head('Mind') + seg('mindTab', S.mind, [['checks', 'Check-ins'], ['disc', 'Discipline']]) + stepper() + (S.mind === 'disc' ? disc() : checks());
};

const memRow = x => `<button class="li" data-a="memOpen" data-v="${esc(x.id)}"><span class="g">${esc(x.title)}<br><span class="m s">${fmt(x.date, { day: 'numeric', month: 'short', year: 'numeric' })}, ${esc(x.type)}</span></span>${icon('next', 'nx')}</button>`;

/* ---------- body ---------- */
V.body = () => {
  if (S.rt) return routinePage();
  const s = cur(); if (S.body === 'workout' && s) return logger(s);
  return head('Body') + seg('bodyTab', S.body, [['workout', 'Workout'], ['phys', 'Physique'], ['fine', 'Fine-tuning']]) + { workout, phys, fine }[S.body]();
};
const dueBlock = () => { const i = plan(today()).block + 1; return BLOCKS[i] && BLOCKS[i].from <= today() ? i : null; };
function week() {
  const T = today(), a = monday(T), D = new Set(sessions().map(s => s.date));
  return `<div class="week">${Array.from({ length: 7 }, (_, i) => { const d = addD(a, i), p = planned(d), y = D.has(d); return `<div class="${d === T ? 'now' : ''}" role="img" aria-label="${fmt(d, { weekday: 'long' })}: ${y ? 'workout logged' : p ? esc(p.n) + ' planned' : 'rest'}">${fmt(d, { weekday: 'narrow' })}<i class="${y ? 'y' : p ? 'pl' : ''}">${y ? icon('check') : ''}</i></div>`; }).join('')}</div>`;
}
const cap = s => esc(s[0].toUpperCase() + s.slice(1));
const badge = t => `<span class="tb t${t}" ${t ? `role="img" aria-label="Tier ${t}"` : 'aria-hidden="true"'}>${t || ''}</span>`;
function phys() {
  const p = cfg('phys', today(), {}), pri = p.pri || [], from = addD(today(), -6), c = cover(sessions().filter(s => s.date >= from)), T = tierOf(tiers()), any = Object.values(T).some(Boolean);
  const main = m => { const n = c[m] || 0; return `<button class="pm" data-a="mus" data-v="${m}"><span class="row sp"><span class="row">${badge(T[m])}<strong>${cap(m)}</strong></span><span class="s ${n >= WEEK_SETS ? 'hit' : 'm'} nu">${n >= WEEK_SETS ? plural(n, 'set') : `${n} of ${WEEK_SETS} sets`}</span></span><span class="bar" style="display:block"><i style="width:${Math.min(1, n / WEEK_SETS) * 100}%"></i></span></button>`; };
  const cell = m => { const n = c[m] || 0; return `<button data-a="mus" data-v="${m}">${badge(T[m])}<span class="g ${T[m] ? '' : 'm'}">${cap(m)}</span><span class="nu ${n >= WEEK_SETS ? 'hit' : n ? '' : 'm'}">${n}</span></button>`; };
  const rest = Object.entries(REGIONS).map(([r, L]) => [r, L.filter(m => !pri.includes(m))]).filter(([, L]) => L.length);
  return `<div class="card bc"><h3>Muscle tiers</h3>${bodyMap(T)}<button class="lg" data-a="tierKey" aria-label="What each tier needs">${[1, 2, 3, 4, 5].map(t => `<i class="t${t}">${t}</i>`).join('')}</button></div>
  <div class="card"><div class="row sp"><h3>Target</h3>${btn('phys', p.desc || pri.length ? 'Edit' : 'Set')}</div>${pri.length ? `<p style="margin-top:4px">${focusOf(pri) || plural(pri.length, 'muscle')}</p>` : ''}${p.desc || !pri.length ? `<p class="pre m ${pri.length ? 's' : ''}" style="margin-top:4px">${p.desc ? esc(p.desc) : 'Not set'}</p>` : ''}</div>
  ${pri.length ? lab('Priorities') + `<div class="card" style="padding-block:5px">${pri.map(main).join('')}</div>` : ''}
  ${rest.length ? `<div class="row sp" style="margin-top:26px"><h2 class="lab" style="margin:0">${pri.length ? 'Other muscles' : 'Muscles'}</h2><span class="m s">Sets, last 7 days</span></div>${any ? `<div class="card mg">${rest.map(([r, L]) => `<h3 class="m s">${r}</h3><div>${L.map(cell).join('')}</div>`).join('')}</div>` : empty('No sets logged')}` : ''}`;
}
const pct = n => `${n > 0 ? '+' : ''}${Math.floor(n * 100 + 1e-6)}%`;
const goal = (n, have, of, w) => `<div style="margin-top:14px"><div class="row sp"><span>${n}</span><span class="nu ${w >= 1 ? 'hit' : 'm'}">${w >= 1 ? have : `${have} of ${of}`}</span></div><div class="bar"><i style="width:${clamp(w) * 100}%"></i></div></div>`;
function muscle(m) {
  const { t, up, wk, L } = tiers()[m], q = TIERS[t + 1], from = addD(today(), -6), c = new Map();
  sessions().filter(s => s.date >= from).forEach(s => s.ex.forEach(x => { if (x.m.includes(m) && doneSets(x).length && !U[x.u].cardio) c.set(x.n, (c.get(x.n) || 0) + (x.u === 'drop' ? 3 : doneSets(x).length)); }));
  const n = [...c.values()].reduce((a, b) => a + b, 0);
  return `<div class="row" style="margin-top:10px;gap:14px">${badge(t).replace('class="tb', 'class="tb big')}<div class="g"><strong class="tn">${t ? `Tier ${t}` : 'No tier'}</strong><span class="m s">${plural(n, 'set')} in the last 7 days</span></div></div>
  ${!t ? '' : q ? `<h3 style="margin-top:20px">Tier ${t + 1}</h3>${goal('Strength', pct(up), pct(q.up), up / q.up)}${goal('Weeks trained', wk, q.wk, wk / q.wk)}` : goal('Strength', pct(up), '', 1) + goal('Weeks trained', wk, '', 1)}
  ${L.length ? `<h3 style="margin-top:24px">Lifts</h3>${L.map(l => `<div class="li"><span class="g">${esc(l.n)}<br><span class="m s nu">${l.to === l.from ? l.from.t : `${l.from.t} to ${l.to.t}`}</span></span><span class="nu ${l.up > 0 ? 'hit' : 'm'}">${pct(l.up)}</span></div>`).join('')}` : ''}
  ${c.size ? `<h3 style="margin-top:20px">Last 7 days</h3>${[...c].map(([k, v]) => `<div class="li"><span class="g">${esc(k)}</span><span class="m s">${plural(v, 'set')}</span></div>`).join('')}` : ''}`;
}
const tierKey = () => TIERS.slice(1).map((q, i) => `<div class="li">${badge(i + 1)}<span class="g">${q.up ? `${pct(q.up)} strength` : 'First set'}</span><span class="m">${q.up ? plural(q.wk, 'week') : ''}</span></div>`).join('') + '<p class="m s" style="margin-top:12px">Strength: best set against the first session of the same lift, adjusted for reps. Weeks: weeks with at least one set.</p>';
/* ---------- stats ---------- */
const recorded = d => { const r = day(d); return !!(r.am || r.pm || r.disc?.some(Boolean) || fineDone(d).length || logged(d).length || all('task').some(t => t.hist.some(h => h.date === d))); };
V.stats = () => {
  const m = S.month, cur = today().slice(0, 7), part = m === cur, sc = scores(m), pv = scores(prevMonth(m)), days = Array.from({ length: 15 }, (_, i) => addD(today(), -i)), any = AXES.some(a => sc[a].score !== null);
  const moves = AXES.filter(a => sc[a].score !== null && pv[a].score !== null).map(a => [a, sc[a].score - pv[a].score]).sort((a, b) => b[1] - a[1]), low = AXES.filter(a => sc[a].score !== null).sort((a, b) => sc[a].score - sc[b].score)[0];
  const sum = [moves[0]?.[1] > 0 && `Most improved: ${moves[0][0]}, up ${moves[0][1]}`, moves.length && moves[moves.length - 1][1] < 0 && `Biggest drop: ${moves[moves.length - 1][0]}, down ${-moves[moves.length - 1][1]}`, low && `Lowest: ${low}, ${sc[low].score}`].filter(Boolean);
  return head('Stats') + `<div class="row sp" style="margin-top:18px"><button class="ic" data-a="month" data-v="-1" aria-label="Previous month" ${m <= firstDay().slice(0, 7) ? 'disabled' : ''}>${icon('prev')}</button><strong>${monthName(m)}</strong><button class="ic" data-a="month" data-v="1" aria-label="Next month" ${part ? 'disabled' : ''}>${icon('next')}</button></div>
  <div class="card">${part ? '<span class="pill">In progress</span><div style="height:12px"></div>' : ''}${any ? radar(sc) : part ? warming(m) : '<p class="m">Insufficient data</p>'}${!part && sum.length ? `<div style="margin-top:8px">${sum.map(x => `<p>${x}</p>`).join('')}</div>` : ''}</div>
  ${lab('Scores')}<div class="card" style="padding-block:4px">${AXES.map(a => { const x = sc[a], b = pv[a].score; return `<button class="li" data-a="score" data-v="${a}" data-area="${AREA[a]}"><span class="g"><span class="row sp"><strong>${a}</strong>${x.score === null ? `<span class="m s">${x.why}</span>` : `<span><strong class="nu" style="font-size:26px;letter-spacing:-.03em">${x.score}</strong> <span class="pill r">${grade(x.score)}</span></span>`}</span>${x.score === null || b === null ? '' : `<span class="m s">${x.score - b >= 0 ? '+' : ''}${x.score - b} on ${monthName(prevMonth(m))}</span>`}${x.score === null ? '' : `<span class="bar" style="display:block"><i style="width:${x.score}%"></i></span>`}</span>${icon('next', 'nx')}</button>`; }).join('')}</div>
  ${lab('Last 15 days')}<div class="card" style="padding-block:4px">${days.map(d => `<button class="li" data-a="dayView" data-v="${d}"><span class="g">${fmt(d)}</span><span class="m s">${recorded(d) ? [logged(d).map(s => esc(s.name)).join(', '), (day(d).am || day(d).pm) && 'Check-in'].filter(Boolean).join(', ') || 'Recorded' : 'No record'}</span></button>`).join('')}</div>`;
};
const detail = (t, h) => h ? `<h3 style="margin-top:18px">${t}</h3>${h}` : '';
function daySummary(d) {
  const D = day(d), done = t => t.hist.filter(h => h.date === d).map(h => h.t), T = all('task'), n = k => T.filter(t => t.status === k && done(t).includes(k)).length, over = T.filter(t => t.status === 'open' && t.date === d && tStat(t) === 'overdue').length, I = fineItems(d), nd = discNames(d), r = (a, b) => `<div class="li"><span class="g">${a}</span><span class="m" style="text-align:right">${b}</span></div>`;
  return r('Tasks', [n('done') && `${n('done')} completed`, n('missed') && `${n('missed')} missed`, n('cancelled') && `${n('cancelled')} cancelled`, over && `${over} overdue`].filter(Boolean).join(', ') || 'None') + r('Workout', logged(d).map(s => esc(s.name)).join(', ') || (planned(d) ? `${esc(planned(d).n)} planned, not logged` : 'Rest day')) + r('Morning', D.am ? 'Done' : 'No record') + r('Night', D.pm ? 'Done' : 'No record') + r('Fine-tuning', `${I.filter(x => fineDone(d).includes(x)).length} of ${I.length}`) + (nd.length ? r('Discipline', `${(D.disc || []).filter(x => x?.ok).length} of ${nd.length} kept`) : '') + detail('Morning', D.am && rates(MORNING, D.am)) + detail('Night', D.pm && rates(NIGHT, D.pm)) +
  detail('Discipline', D.disc?.some(Boolean) && D.disc.filter(Boolean).map(x => `<p>${esc(x.n)}: ${x.ok ? 'kept' : 'missed'}</p>${x.why ? `<p class="m s pre">${esc(x.why)}</p>` : ''}`).join('')) +
  detail('Fine-tuning', fineDone(d).length && fineDone(d).map(n => `<p>${esc(n)}</p>`).join(''));
}

/* ---------- frame ---------- */
function render() {
  startPlan();
  if (S.open && !get(S.open)) S.open = null;
  if (S.note && S.note !== 'new' && !get(S.note)) S.note = null;
  const live = S.tab === 'body' && S.body === 'workout' && !(S.open && get(S.open).end) && !!active() && !S.notes && !S.rt, full = live || !!(S.notes || S.rt || S.open), bar = $('#rest'), was = look();
  if (full && !$('.nav').hidden) ghost($('.nav'), [{}, { transform: 'translateY(100%)' }], 320);
  document.body.dataset.area = S.notes ? '' : { body: S.body === 'fine' ? '' : 'workout', mind: S.mind === 'disc' ? 'disc' : 'mind' }[S.tab] || '';
  $('#app').innerHTML = S.note ? notePage() : S.notes ? notesPage() : (full ? '' : `<header class="top"><span class="m" id="sync" data-s="${sync}">${syncText()}</span><button class="ic" data-a="settings" aria-label="Backup and settings">${icon('gear')}</button></header>`) + V[S.tab]();
  $('.nav').hidden = full; bar.classList.toggle('low', !!S.notes); bar.classList.toggle('base', full && !S.notes);
  $('#nav').innerHTML = ['mind', 'body', 'home', 'stats'].map(t => `<button data-a="tab" data-v="${t}" class="${t === S.tab ? 'on' : ''}" ${t === S.tab ? 'aria-current="page"' : ''}>${icon(t)}${t[0].toUpperCase() + t.slice(1)}</button>`).join('');
  $('#fab').hidden = S.tab === 'body' && S.body === 'workout' && !!(S.open || active());
  flow(was, live);
}
