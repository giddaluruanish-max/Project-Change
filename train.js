// Workouts and routines, laid out like Hevy: routine cards, a full set table, set types, supersets, and a save screen.
// The same exercise card serves a running workout, a saved one being corrected (S.open) and a routine being edited (S.rt).
const kg = x => !!U[x.u].w, wLabel = x => U[x.u].w, rLabel = x => U[x.u].r, cur = () => S.open ? get(S.open) : active(), parts = v => v.split(':').map(Number);
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TYPE = { w: ['W', 'Warm-up set'], '': ['1', 'Normal set'], f: ['F', 'Failure set'], d: ['D', 'Drop set'] };
const mmss = n => `${Math.floor(n / 60)}:${p2(n % 60)}`, restTxt = r => r ? mmss(r) : 'Off';
const spent = ms => { const n = Math.max(0, Math.floor(ms / 1000)); return n < 3600 ? mmss(n) : `${Math.floor(n / 3600)}:${p2(Math.floor(n / 60) % 60)}:${p2(n % 60)}`; };
const range = q => q.lo === q.hi ? `${q.hi}` : `${q.lo}-${q.hi}`;
// Supersets are runs of exercises where each `ss` leads into the next. Moving things is done on whole runs.
const toG = L => { const g = []; L.forEach((x, i) => { if (i && L[i - 1].ss) g[g.length - 1].push(x); else g.push([x]); }); return g; };
const fromG = g => g.filter(a => a.length).flatMap(a => a.map((x, i) => ({ ...x, ss: i < a.length - 1 })));
const exL = () => S.rt ? S.rt.d.ex : cur().ex;
function exPut(L) { if (S.rt) { if (L) S.rt.d.ex = L; } else { const s = cur(); if (L) s.ex = L; put(s.id, s); } redraw(); }

/* ---------- the exercise list: the person's own first, then the built-in ones ---------- */
const known = () => { const m = new Map(); sessions().slice().reverse().forEach(s => s.ex.forEach(x => m.set(x.id, { id: x.id, n: x.n, s: workSets(x).length || 1, lo: x.lo, hi: x.hi, r: x.r, u: x.u, m: x.m, c: x.id === 'cond' ? '' : x.c }))); plan(today()).days.forEach(d => d.ex.forEach(x => m.set(x.id, x))); return [...m.values()]; };
const DEF = { kg: [3, 8, 12, 90], bw: [3, 8, 12, 90], assist: [3, 8, 12, 90], drop: [3, 12, 15, 0], sec: [3, 30, 60, 60], secw: [3, 30, 60, 60], carry: [3, 20, 40, 90], min: [1, 20, 20, 0], dist: [1, 20, 20, 0] };
const library = () => EXDB.map(([n, u, m, al, eq]) => { const [s, lo, hi, r] = DEF[u]; return { id: 'lib-' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), n, s, lo, hi, r, u, m, c: '', al, eq }; });
function pool() {
  const K = known(), L = library(), same = y => L.find(z => z.id === y.id || z.n.toLowerCase() === y.n.toLowerCase()), names = new Set(K.map(y => y.n.toLowerCase())), ids = new Set(K.map(y => y.id));
  return [...K.map(y => ({ al: same(y)?.al, eq: same(y)?.eq, ...y, own: true })), ...L.filter(y => !ids.has(y.id) && !names.has(y.n.toLowerCase()))].sort((a, b) => !!b.own - !!a.own || a.n.localeCompare(b.n));
}
const lift0 = id => { const { al, eq, own, ...y } = pool().find(x => x.id === id); return { ...y, m: [...y.m], ss: false }; };
function hitsFor(q, m, eq) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean), skip = S.pk.swap == null ? exL().map(x => x.id) : [];
  return pool().filter(y => !skip.includes(y.id) && (!m || y.m.includes(m)) && (!eq || (y.eq || '').split(', ').includes(eq))).map(y => { const n = y.n.toLowerCase(), t = [n, ...(y.al || []), ...y.m, y.eq || ''].join(' ').toLowerCase(); return { y, k: w.every(a => n.includes(a)) ? 0 : w.every(a => t.includes(a)) ? 1 : 2 }; }).filter(x => x.k < 2).sort((a, b) => w.length ? a.k - b.k : 0).map(x => x.y);
}
function drawHits() {
  const L = hitsFor(val('xq'), val('xm'), val('xe')), row = y => { const on = S.pk.on.includes(y.id); return `<button class="li" data-a="exPick" data-v="${esc(y.id)}" aria-pressed="${on}" style="min-height:56px"><span class="g">${esc(y.n)}<br><span class="m s">${esc([y.m.map(cap).join(', '), y.eq].filter(Boolean).join('. '))}</span></span>${S.pk.swap == null ? `<span class="ck ${on ? 'on' : ''}">${icon('check')}</span>` : icon('next', 'nx')}</button>`; };
  const own = L.filter(y => y.own), rest = L.filter(y => !y.own);
  $('#hits').innerHTML = (own.length ? `<p class="m s" style="margin-top:16px">Your exercises</p>${own.map(row).join('')}` : '') + (rest.length ? `<p class="m s" style="margin-top:16px">All exercises</p>${rest.map(row).join('')}` : '') || '<p class="m" style="margin-top:18px">No matches</p>';
}
// swap: the place of the exercise being replaced, or null when adding.
function picker(swap = null) {
  S.pk = { swap, on: [] }; const eqs = [...new Set(EXDB.flatMap(e => e[4].split(', ')))].sort(), sel = (id, all, L, f) => `<select id="${id}" data-i="find" aria-label="${all}"><option value="">${all}</option>${L.map(v => `<option value="${esc(v)}">${f(v)}</option>`).join('')}</select>`;
  modal(swap === null ? 'Add exercise' : 'Replace exercise', `<div class="pks"><label class="srch">${icon('find')}<input id="xq" type="search" data-i="find" autocomplete="off" placeholder="Search" aria-label="Search exercises"></label><div class="row" style="margin-top:8px">${sel('xe', 'All equipment', eqs, esc)}${sel('xm', 'All muscles', MUSCLES, cap)}</div></div>${link('exNew', 'Create exercise')}<div id="hits" aria-live="polite"></div>`, swap === null ? btn('exAdd', 'Add', '', 'p') : ''); $('#md .act')?.classList.add('stick'); drawHits();
}
function takeIn(L) {
  const list = exL(), fresh = L.map(x => ({ ...x, sets: S.rt ? tmpl(x) : freshSets(x) })).map(({ s, ...x }) => x), at = S.pk?.swap;
  close(); if (at == null) exPut([...list, ...fresh]); else { const x = fresh[0], old = list[at]; x.sets = old.sets.map((q, i) => { const { t, ...z } = x.sets[Math.min(i, x.sets.length - 1)]; return q.t ? { ...z, t: q.t } : z; }); exPut(list.map((y, i) => i === at ? { ...x, ss: y.ss } : y)); }
}
function exForm(xi) { // create one, or change an exercise already in the list
  const x = xi === '' ? { n: val('xq'), u: 'kg', m: [] } : exL()[xi]; S.form = { xi };
  modal(xi === '' ? 'Create exercise' : 'Edit exercise', field('xn', 'Name', x.n, 'maxlength="60"') + select('xu', 'Type', x.u, Object.entries(U).map(([u, o]) => [u, o.n])) + `<p class="m s" style="margin:16px 0 8px">Muscles</p><div class="chips">${MUSCLES.map(m => `<button class="chip ${x.m.includes(m) ? 'on' : ''}" data-a="chip" data-v="${m}" aria-pressed="${x.m.includes(m)}">${cap(m)}</button>`).join('')}</div>`, btn('close', 'Cancel') + btn('exSave', 'Save', '', 'p'));
}

/* ---------- what the last workout says about a set ---------- */
// Warm-ups are matched with warm-ups. A set with no history borrows the one above it in this session.
function hint(s, xi, si) {
  const x = s.ex[xi], q = x.sets[si], warm = z => z.t === 'w', same = z => warm(z) === warm(q), l = last(x.id, s.date, s.id), a = l && l.x.u === x.u ? l.x.sets.filter(z => z.ok && same(z)) : [];
  const was = a[x.sets.slice(0, si).filter(same).length], h = was || (x.u !== 'drop' && q.t !== 'd' && !warm(q) && a[a.length - 1]), pw = q.pw ?? null;
  if (h) return { w: pw ?? h.w, r: h.r, was };
  for (let i = si - 1; i >= 0 && x.u !== 'drop' && !q.t; i--) if (x.sets[i].r !== null && !x.sets[i].t) return { w: pw ?? x.sets[i].w, r: x.sets[i].r };
  return { w: pw, r: null };
}
const brief = (x, q) => kg(x) && q.w ? `${q.w} × ${q.r}` : `${q.r}${{ sec: ' s', min: ' min', dist: ' min' }[x.u] || ''}`;

/* ---------- the exercise card ---------- */
function exCard(x, xi, s) {
  const L = exL(), n = esc(x.n), g = !!x.ss && xi + 1 < L.length || xi > 0 && !!L[xi - 1].ss, l = s && last(x.id, s.date, s.id), two = kg(x), cardio = U[x.u].cardio; let k = 0;
  const box = (id, f, v, ph, what, si, i = 'set') => `<input id="${id}" inputmode="${f === 'w' || cardio ? 'decimal' : 'numeric'}" autocomplete="off" data-i="${i}" data-v="${xi}:${si}:${f}" value="${v ?? ''}" placeholder="${ph ?? ''}" aria-label="${n}, set ${si + 1}, ${what}">`;
  const row = (q, si) => {
    const v = `${xi}:${si}`, tag = q.t ? TYPE[q.t][0] : ++k, h = s && hint(s, xi, si);
    return `<div class="sw"><div class="set ${two ? '' : 'one'} ${s ? '' : 'rt'} ${q.ok ? 'done' : ''}" data-set="${v}"><button class="tag ${q.t ? 't' + q.t : ''}" data-a="setMenu" data-v="${v}" aria-label="Set ${si + 1}, ${TYPE[q.t || ''][1]}. Options">${tag}</button>` +
      (s ? `<button class="was m" data-a="prev" data-v="${v}" ${h.was ? `aria-label="Use last time: ${brief(x, h.was)}"` : 'disabled'}>${h.was ? brief(x, h.was) : '–'}</button>${two ? box(`w${xi}-${si}`, 'w', q.w, h.w, wLabel(x), si) : ''}${box(`r${xi}-${si}`, 'r', q.r, h.r ?? (x.u === 'drop' || cardio ? x.hi : range({ lo: q.lo ?? x.lo, hi: q.hi ?? x.hi })), rLabel(x), si)}<button class="ck ${q.ok ? 'on' : ''}" data-a="tick" data-v="${v}" aria-pressed="${q.ok}" aria-label="${n}, set ${si + 1} done">${icon('check')}</button>`
        : `${two ? box(`w${xi}-${si}`, 'w', q.w, '–', wLabel(x), si, 'rt') : ''}<span class="rng">${cardio ? '' : box(`l${xi}-${si}`, 'lo', q.lo, '', `${rLabel(x)}, from`, si, 'rt') + '<span class="m">to</span>'}${box(`h${xi}-${si}`, 'hi', q.hi, '', `${rLabel(x)}${cardio ? '' : ', to'}`, si, 'rt')}</span>`) +
      `</div><button class="sb del" data-a="setDel" data-v="${v}" aria-label="Delete set ${si + 1}">Delete</button></div>`;
  };
  const all = s && workSets(x).length && workSets(x).every(q => q.ok);
  return `<section class="card xc" aria-label="${n}"><div class="row xh"><button class="g xn" data-a="exInfo" data-v="${xi}">${n}</button><button class="ic" data-a="exMenu" data-v="${xi}" aria-label="${n}, options">${icon('more')}</button></div>
  <div class="xp">${g ? '<span class="pill r">Superset</span>' : ''}${s && x.c ? `<p class="m s">${esc(x.c)}</p>` : ''}<textarea class="xt" rows="1" data-i="${s ? 'xnote' : 'rtc'}" data-v="${xi}" maxlength="500" placeholder="Notes" aria-label="${n}, notes">${esc((s ? x.note : x.c) || '')}</textarea>
  ${cardio ? '' : `<button class="t" data-a="exRest" data-v="${xi}">${icon('clock')}Rest timer: ${restTxt(x.r)}</button>`}${l && hitTop(l) && !all ? '<p class="s hit">Top of the range last time</p>' : ''}</div>
  <div class="set hd ${two ? '' : 'one'} ${s ? '' : 'rt'}" aria-hidden="true"><span>Set</span>${s ? '<span>Previous</span>' : ''}${two ? `<span>${wLabel(x)}</span>` : ''}<span>${rLabel(x)}</span>${s ? `<span>${icon('check')}</span>` : ''}</div>${x.sets.map(row).join('')}
  <div class="xp">${btn('addSet', 'Add set', xi, 'w')}${all && rLabel(x) === 'reps' ? `<p class="m s" style="margin:16px 0 8px">Reps in reserve, last set</p><div class="chips">${[0, 1, 2, 3, 4].map(n => `<button class="chip ${x.rir === n ? 'on' : ''}" data-a="rir" data-v="${xi}:${n}" aria-pressed="${x.rir === n}">${n === 4 ? '4+' : n}</button>`).join('')}</div>` : ''}</div></section>`;
}
const stats = s => `<div class="st"><span><span class="m s">Duration</span><strong class="nu" id="dur">${spent((s.end || Date.now()) - s.start)}</strong></span><span><span class="m s">Volume</span><strong class="nu" id="vol">${volume(s).toLocaleString('en-GB')} kg</strong></span><span><span class="m s">Sets</span><strong class="nu" id="setn">${setCount(s)}</strong></span></div>`;
function drawStats() { const s = cur(); if (!s || !$('#vol')) return; $('#vol').textContent = `${volume(s).toLocaleString('en-GB')} kg`; $('#setn').textContent = setCount(s); }
function logger(s) {
  const edit = !!s.end;
  return `<div class="nb lh"><button class="ic" ${edit ? 'data-a="editBack" aria-label="Back"' : 'data-a="tab" data-v="home" aria-label="Leave this screen. The workout keeps going."'}>${icon(edit ? 'prev' : 'down')}</button><h1 class="g">${esc(s.name)}</h1>${edit ? btn('closeEdit', 'Done', '', 'p') : btn('finish', 'Finish', '', 'p')}${stats(s)}</div>
  ${s.ex.map((x, i) => exCard(x, i, s)).join('') || '<p class="m nn">No exercises</p>'}
  <div style="margin-top:14px">${btn('addEx', 'Add exercise', '', 'w' + (s.ex.length ? '' : ' p'))}</div>${edit ? `<div>${wkFields(s)}</div>` : `<div style="margin-top:10px">${btn('discard', 'Discard workout', '', 'w bad')}</div>`}<p class="m s" style="margin-top:12px;text-align:center"><span id="sync" data-s="${sync}">${syncText()}</span></p>`;
}
// Kept as they are typed, so closing the sheet loses nothing.
const wkFields = s => { const v = esc(s.id); return `<label class="f" for="wkname">Name</label><input id="wkname" data-i="wkname" data-v="${v}" maxlength="60" value="${esc(s.name)}"><div class="row"><div class="g"><label class="f" for="wkdate">Date</label><input type="date" id="wkdate" data-i="wkdate" data-v="${v}" value="${s.date}" max="${today()}"></div><div class="g"><label class="f" for="wkmin">Minutes</label><input id="wkmin" data-i="wkmin" data-v="${v}" inputmode="numeric" autocomplete="off" value="${Math.min(1440, Math.round(((s.end || Date.now()) - s.start) / 6e4))}"></div></div><label class="f" for="wknote">Notes</label><textarea id="wknote" data-i="wknote" data-v="${v}" maxlength="1000" style="min-height:80px">${esc(s.note || '')}</textarea>`; };

/* ---------- workout tab ---------- */
function workout() {
  const T = today(), P = planned(T), L = logged(T), H = sessions(), b = dueBlock(), all = plan(T).days, days = P ? [P, ...all.filter(d => d !== P)] : all;
  const card = d => { const now = d === P, done = L.some(s => s.day === d.id), id = esc(d.id); return `<div class="card rc"><div class="row"><button class="g" data-a="rView" data-v="${id}" style="min-height:44px"><strong>${esc(d.n)}</strong></button>${now ? `<span class="pill r">${done ? 'Done today' : easy(T) ? 'Today, easy week' : 'Today'}</span>` : d.wd !== null ? `<span class="m s">${WD[d.wd]}</span>` : ''}<button class="ic" data-a="rMenu" data-v="${id}" aria-label="${esc(d.n)}, options">${icon('more')}</button></div><p class="m s two">${d.ex.map(x => esc(x.n)).join(', ') || 'No exercises'}</p>${btn('start', 'Start routine', d.id, now && !done ? 'p w' : 'w')}</div>`; };
  return week() + (b !== null ? `<div class="card"><h3>New block: ${BLOCKS[b].n}</h3><div style="height:12px"></div>${btn('block', 'Review changes', b, 'p')}</div>` : '') +
  L.map(s => `<button class="card row sp" data-a="wkView" data-v="${esc(s.id)}"><span><strong>${esc(s.name)} logged today</strong><br><span class="m s">${plural(setCount(s), 'set')}</span></span>${icon('next', 'nx')}</button>`).join('') +
  `<button class="card row" data-a="startEmpty">${icon('plus')}<strong>Start empty workout</strong></button>
  <div class="row sp" style="margin-top:26px"><h2 class="lab" style="margin:0">Routines</h2>${btn('rNew', 'New routine')}</div>${days.map(card).join('') || empty('No routines')}` +
  (H.length ? `<button class="card row sp" data-a="lifts" style="margin-top:26px"><strong>Exercises</strong>${icon('next', 'nx')}</button>` : '') +
  lab('History') + (H.length ? `<div class="card" style="padding-block:4px">${H.slice(0, S.allH ? 9999 : 10).map(s => `<button class="li" data-a="wkView" data-v="${esc(s.id)}"><span class="g">${esc(s.name)}<br><span class="m s">${fmt(s.date)}</span></span><span class="m s">${plural(setCount(s), 'set')}</span></button>`).join('')}</div>${H.length > 10 && !S.allH ? link('allH', `Show all ${H.length}`) : ''}` : empty('No workouts'));
}

/* ---------- routine page: a draft that is only stored on Save ---------- */
const routineOf = id => plan(today()).days.find(d => d.id === id);
const opened = d => ({ ...JSON.parse(JSON.stringify(d)), ex: d.ex.map(({ s, ...x }) => ({ ...x, m: [...x.m], sets: tmpl({ ...x, s }) })) });
// Back to the stored form: `s`, `lo` and `hi` sum up the working sets, and `sets` is kept only when they differ or have a type or weight.
function packed({ sets, ...x }) {
  const W = sets.filter(q => q.t !== 'w'), lo = Math.min(...W.map(q => q.lo)), hi = Math.max(...W.map(q => q.hi)), plain = sets.every(q => !q.t && q.w == null && q.lo === lo && q.hi === hi);
  return { ...x, s: W.length, lo, hi, ...(plain ? {} : { sets: sets.map(q => ({ ...(q.t ? { t: q.t } : {}), w: q.w ?? null, lo: q.lo, hi: q.hi })) }) };
}
function editRoutine(d) { if (!routineOf(d.id) && plan(today()).days.length >= 30) return toast('30 routines at most.'); S.rt = { d, was: JSON.stringify(d), y: scrollY }; close(); render(); scrollTo(0, 0); }
function routinePage() {
  const { d } = S.rt;
  return `<div class="nb"><button class="ic" data-a="rBack" aria-label="Cancel">${icon('x')}</button><h1 class="g">${routineOf(d.id) ? 'Edit routine' : 'New routine'}</h1>${btn('rSave', 'Save', '', 'p')}</div>
  <div><input class="rn" id="rn" data-i="rtn" maxlength="40" placeholder="Routine title" aria-label="Routine title" value="${esc(d.n)}"><div class="wd" role="group" aria-label="Day of the week">${[1, 2, 3, 4, 5, 6, 0].map(k => `<button class="chip ${d.wd === k ? 'on' : ''}" data-a="rWd" data-v="${k}" aria-pressed="${d.wd === k}" aria-label="${WD[k]}">${WD[k].slice(0, 2)}</button>`).join('')}</div></div>
  ${d.ex.map((x, i) => exCard(x, i, null)).join('') || '<p class="m nn">No exercises</p>'}<div style="margin-top:14px">${btn('addEx', 'Add exercise', '', 'w' + (d.ex.length ? '' : ' p'))}</div>`;
}
function storeDays(days, msg) { setCfg('plan', { ...plan(today()), days }); saved(msg); }
function routineSave(swap) {
  const { d, y } = S.rt, days = plan(today()).days, at = days.findIndex(q => q.id === d.id), n = d.n.trim(); if (!n) { toast('Enter a title.'); return $('#rn').focus(); }
  for (const x of d.ex) {
    if (!x.sets.some(q => q.t !== 'w')) return toast(`${x.n} needs a set that is not a warm-up.`);
    if (x.sets.some(q => !(q.lo > 0) || !(q.hi > 0) || q.lo > q.hi)) return toast(`${x.n}: check the ${rLabel(x)}, low to high.`);
  }
  const other = d.wd === null ? null : days.find(q => q.id !== d.id && q.wd === d.wd), old = at < 0 ? null : days[at].wd;
  if (other && !swap) return modal(`${WD[d.wd]} is taken`, `<p class="m" style="margin-top:10px">${esc(other.n)} is on ${WD[d.wd]}. It will move to ${old === null ? 'no fixed day' : WD[old]}.</p>`, btn('close', 'Cancel') + btn('rSwap', old === null ? 'Move it' : 'Swap days', '', 'p'));
  const out = { ...d, n, ex: d.ex.map(packed) }, L = days.map(q => q === other ? { ...q, wd: old } : q); if (at < 0) L.push(out); else L[at] = out;
  close(); S.rt = null; storeDays(L, 'Routine saved.'); render(); scrollTo(0, y || 0);
}

/* ---------- after a workout: what differs from the routine it came from ---------- */
function drift(s) {
  const D = routineOf(s.day); if (!D) return [];
  const out = []; s.ex.forEach(x => { const b = D.ex.find(y => y.id === x.id); if (!b) { if (doneSets(x).length) out.push(`${x.n} added`); return; } const a = workSets(x).length; if (setsFor(b, D.id, s.date) === b.s && a !== b.s) out.push(`${x.n}: ${b.s} to ${plural(a, 'set')}`); });
  D.ex.forEach(b => { if (!s.ex.some(x => x.id === b.id)) out.push(`${b.n} removed`); }); return out;
}
function follow(s) {
  const D = routineOf(s.day), ex = s.ex.filter(x => D.ex.some(b => b.id === x.id) || doneSets(x).length).filter(x => workSets(x).length).map(x => {
    const b = D.ex.find(y => y.id === x.id), { rir, note, s: _, ...y } = x, T = b ? tmpl(b) : []; if (b && (setsFor(b, D.id, s.date) !== b.s || workSets(x).length === b.s)) return { ...b, ss: !!x.ss };
    return packed({ ...(b || y), ss: !!x.ss, sets: x.sets.map((q, i) => ({ ...(q.t ? { t: q.t } : {}), w: T[i]?.w ?? null, lo: q.lo ?? x.lo, hi: q.hi ?? x.hi })) });
  });
  storeDays(plan(today()).days.map(d => d.id === D.id ? { ...d, ex } : d), 'Routine updated.');
}
// After a workout: what moved up a tier, lighting up on the body, then the workout itself.
function summary(s) {
  const { was, now, up } = tierUps(s), by = [5, 4, 3, 2, 1].map(t => [t, up.filter(m => now[m] === t)]).filter(([, L]) => L.length);
  modal(esc(s.name), (up.length ? `<div class="card bc" style="margin:14px 0">${bodyMap(now, was)}<div style="margin-top:8px">${by.map(([t, L]) => `<div class="li">${badge(t)}<span class="g">${cap(L.join(', '))}</span></div>`).join('')}</div></div>` : '') + wkBody(s), btn('close', 'Done', '', 'p'));
  if (up.length) rise();
}

/* ---------- logging ---------- */
function tick(v) {
  const s = cur(), [xi, si] = parts(v), x = s.ex[xi], q = x.sets[si]; let to = -1;
  if (!q.ok) {
    const h = hint(s, xi, si), w = q.w ?? h.w, r = q.r ?? h.r, top = Math.max(-1, ...sessions().filter(y => y.id !== s.id && y.date <= s.date).flatMap(y => y.ex.filter(e => e.id === x.id && e.u === x.u).map(best)), best(x));
    if (r === null || r <= 0) { toast(`Enter the ${rLabel(x)} first.`); return $(`#r${xi}-${si}`)?.focus(); }
    if (w === null && kg(x) && !U[x.u].opt) { toast('Enter the weight first.'); return $(`#w${xi}-${si}`)?.focus(); }
    Object.assign(q, { w, r, ok: true });
    if (!s.end) {
      if (pairs(s, xi) && s.ex[xi + 1].sets.some(y => !y.ok)) to = xi + 1; // straight on to the other half of a superset
      else if (x.r > 0 && x.sets[si + 1]?.t !== 'd') { arm(); setRest(Date.now() + x.r * 1000); }
      if (to < 0 && xi && s.ex[xi - 1].ss) { let a = xi; while (a && s.ex[a - 1].ss) a--; if (s.ex[a].sets.some(y => !y.ok)) to = a; }
      if (q.t !== 'w' && !U[x.u].cardio && last(x.id, s.date, s.id) && metric(x, q) > top) toast(`New best: ${setTxt(x, q)}`);
    }
  } else q.ok = false;
  put(s.id, s); redraw(); $(`[data-set="${v}"] .ck`)?.focus({ preventScroll: true }); if (to >= 0) document.querySelectorAll('#app .xc')[to]?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  if (q.ok) try { navigator.vibrate?.(10); } catch { }
}
function begin(dayId) { const s = startSession(dayId, today()); S.tab = 'body'; S.body = 'workout'; S.open = null; close(); render(); scrollTo(0, 0); return s; }
function finish() {
  const s = active(), m = +$('#wkmin')?.value; s.end = Math.max(Date.now(), s.start); if (Number.isInteger(m) && m > 0 && m !== Math.min(1440, Math.round((s.end - s.start) / 6e4))) s.end = s.start + m * 6e4;
  if (!s.name.trim()) s.name = 'Workout'; put(s.id, s); setRest(0); const n = closeLinked('wk', s.date), d = drift(s); close(); render(); scrollTo(0, 0); saved(n ? 'Workout saved. Linked task done.' : 'Workout saved.');
  if (d.length) modal(`Update ${esc(routineOf(s.day).n)}?`, d.map(t => `<div class="li">${esc(t)}</div>`).join(''), btn('rKeep', 'Keep original', s.id) + btn('rFollow', 'Update routine', s.id, 'p')); else summary(s);
}
const menu = L => L.filter(Boolean).map(([a, n, i, v, bad]) => `<button class="li" data-a="${a}" data-v="${esc(v)}" style="min-height:52px${bad ? ';color:var(--warn)' : ''}">${icon(i)}<span class="g">${n}</span></button>`).join('');

/* ---------- dragging rows into order: a sheet shared by routines, exercises and fine-tuning ---------- */
function reorder(title, names, done) {
  S.form = { done }; modal(title, `<div id="dr">${names.map((n, i) => `<div class="li dr" data-k="${i}"><span class="g">${esc(n)}</span><button class="ic" data-drag aria-label="Move ${esc(n)}. Use the up and down arrow keys.">${icon('drag')}</button></div>`).join('')}</div>`, btn('close', 'Cancel') + btn('drDone', 'Done', '', 'p'));
}
document.addEventListener('pointerdown', e => {
  // The dragged row stays where it is in the page and its neighbours hop over it, so the finger never loses it.
  const h = e.target.closest('[data-drag]'); if (!h) return; e.preventDefault(); const row = h.closest('.dr'); let y = e.clientY; h.setPointerCapture(e.pointerId); row.classList.add('up'); S.touched = true;
  const on = m => {
    let d = m.clientY - y; const p = row.previousElementSibling, n = row.nextElementSibling;
    if (p && d < -p.offsetHeight / 2) { y -= p.offsetHeight; d += p.offsetHeight; row.after(p); move(p, [{ transform: `translateY(${-row.offsetHeight}px)` }, {}], 220); }
    else if (n && d > n.offsetHeight / 2) { y += n.offsetHeight; d -= n.offsetHeight; row.before(n); move(n, [{ transform: `translateY(${row.offsetHeight}px)` }, {}], 220); }
    row.style.transform = `translateY(${d}px)`;
  }, off = () => { const t = row.style.transform; row.style.transform = ''; row.classList.remove('up'); move(row, [{ transform: t || 'none' }, {}], 220); h.removeEventListener('pointermove', on); ['pointerup', 'pointercancel'].forEach(k => h.removeEventListener(k, off)); };
  h.addEventListener('pointermove', on); ['pointerup', 'pointercancel'].forEach(k => h.addEventListener(k, off));
});
document.addEventListener('keydown', e => { const h = e.target.closest?.('[data-drag]'), row = h?.closest('.dr'); if (!row || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); if (e.key === 'ArrowUp') row.previousElementSibling?.before(row); else row.nextElementSibling?.after(row); S.touched = true; h.focus(); });

const RESTS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const TRAIN = {
  drDone: () => { const o = [...document.querySelectorAll('#dr .dr')].map(e => +e.dataset.k), f = S.form.done; close(); f(o); },
  // workout
  start: v => { const d = routineOf(v); if (active() || !d) return; if (!d.ex.length) return toast('Add exercises to that routine first.'); if (logged(today()).some(s => s.day === v)) return modal('Log it again?', `<p class="m" style="margin-top:10px">${esc(d.n)} is already logged today. This starts a second session.</p>`, btn('close', 'Cancel') + btn('startGo', 'Start', v, 'p')); begin(v); },
  startGo: v => begin(v), startEmpty: () => { if (!active()) begin(null); }, tick: v => tick(v),
  prev: v => { const s = cur(), [xi, si] = parts(v), h = hint(s, xi, si).was, q = s.ex[xi].sets[si]; if (!h || q.ok) return; Object.assign(q, { w: h.w, r: h.r }); exPut(); },
  addSet: v => { const x = exL()[v]; if (x.sets.length >= 20) return toast('20 sets at most.'); const q = x.sets[x.sets.length - 1]; x.sets.push(S.rt ? { w: q?.w ?? null, lo: q?.lo ?? x.lo ?? 8, hi: q?.hi ?? x.hi ?? 12 } : blankSet({ lo: q?.lo, hi: q?.hi })); exPut(); },
  setMenu: v => { const [xi, si] = parts(v), t = exL()[xi].sets[si].t || ''; modal(`Set ${si + 1}`, Object.entries(TYPE).map(([k, [a, n]]) => `<button class="li" data-a="setType" data-v="${v}:${k}" aria-pressed="${k === t}" style="min-height:52px"><span class="tag ${k ? 't' + k : ''}">${a}</span><span class="g">${n}</span>${k === t ? icon('check') : ''}</button>`).join('') + menu([['setDel', 'Delete set', 'bin', v, 1]])); },
  setType: v => { const [xi, si, t] = v.split(':'), q = exL()[xi].sets[si]; if (t) q.t = t; else delete q.t; close(); exPut(); },
  setDel: v => { const [xi, si] = parts(v), a = exL()[xi].sets; close(); if (a.length < 2) return A.exDel(xi); a.splice(si, 1); exPut(); },
  exMenu: v => { const L = exL(), i = +v, x = L[i], g = x.ss && i + 1 < L.length || i && L[i - 1].ss; modal(esc(x.n), menu([L.length > 1 && ['exOrder', 'Reorder exercises', 'drag', v], ['exSwap', 'Replace exercise', 'swap', v], L.length > 1 && !g && ['exPair', 'Add to superset', 'plus', v], g && ['exSplit', 'Remove from superset', 'minus', v], S.rt && ['exEdit', 'Edit exercise', 'pen', v], ['exDel', 'Remove exercise', 'bin', v, 1]])); },
  exInfo: v => A.lift(exL()[v].id, null, exL()[v]),
  exRest: v => modal('Rest timer', `<p class="m s">${esc(exL()[v].n)}</p><div class="chips" style="margin-top:14px">${[...new Set([...RESTS, exL()[v].r])].sort((a, b) => a - b).map(r => `<button class="chip ${r === exL()[v].r ? 'on' : ''}" data-a="exRestGo" data-v="${v}:${r}" aria-pressed="${r === exL()[v].r}">${restTxt(r)}</button>`).join('')}</div>`),
  exRestGo: v => { const [xi, r] = parts(v); exL()[xi].r = r; close(); exPut(); },
  exOrder: () => { const G = toG(exL()); reorder('Reorder exercises', G.map(g => g.map(x => x.n).join(' + ')), o => exPut(fromG(o.map(k => G[k])))); },
  exSwap: v => picker(+v), addEx: () => picker(), exNew: () => exForm(''), exEdit: v => exForm(+v),
  exPick: v => { if (S.pk.swap != null) return takeIn([lift0(v)]); const on = S.pk.on, i = on.indexOf(v); i < 0 ? on.push(v) : on.splice(i, 1); const y = $('#md').scrollTop; drawHits(); $('#md').scrollTop = y; $('#md [data-a=exAdd]').textContent = on.length ? `Add ${plural(on.length, 'exercise')}` : 'Add'; },
  exAdd: () => S.pk.on.length ? takeIn(S.pk.on.map(lift0)) : err('Choose an exercise.'),
  exSave: () => {
    const { xi } = S.form, n = val('xn'), u = val('xu'), m = U[u].cardio ? ['engine'] : chips(), L = exL(); if (!n) return err('Enter a name.');
    if (xi !== '') { const x = L[xi], was = x.u; Object.assign(x, { n, u, m }); if (u !== was) { const [, lo, hi, r] = DEF[u]; x.r = r; x.sets = x.sets.map(q => ({ ...(q.t ? { t: q.t } : {}), w: null, lo, hi })); } close(); return exPut(); }
    const twin = pool().find(y => y.n.toLowerCase() === n.toLowerCase()); if (twin && L.some(y => y.id === twin.id)) return err('That exercise is already here.');
    const [s, lo, hi, r] = DEF[u]; takeIn([twin ? lift0(twin.id) : { id: 'x' + uid(), n, s, lo, hi, r, u, m, c: '', ss: false }]);
  },
  exPair: v => { const G = toG(exL()); modal('Add to superset', G.map((g, k) => g.includes(exL()[v]) ? '' : `<button class="li" data-a="exPairGo" data-v="${v}:${k}" style="min-height:52px"><span class="g">${g.map(x => esc(x.n)).join(' + ')}</span>${icon('next', 'nx')}</button>`).join('')); },
  exPairGo: v => { const [xi, k] = parts(v), L = exL(), x = L[xi], G = toG(L), t = G[k]; close(); G.forEach(g => { const i = g.indexOf(x); if (i >= 0) g.splice(i, 1); }); if (xi < L.indexOf(t[0])) t.unshift(x); else t.push(x); exPut(fromG(G)); },
  exSplit: v => { const x = exL()[v], G = toG(exL()), k = G.findIndex(g => g.includes(x)); G[k] = G[k].filter(y => y !== x); G.splice(k + 1, 0, [x]); close(); exPut(fromG(G)); },
  exDel: v => { const x = exL()[v]; if (!S.rt && x.sets.some(q => q.ok)) return sure(`Remove ${esc(x.n)}?`, `${plural(x.sets.filter(q => q.ok).length, 'logged set')} will be deleted.`, 'exDelGo', v, 'Remove'); A.exDelGo(v); },
  exDelGo: v => { const x = exL()[v]; close(); exPut(fromG(toG(exL()).map(g => g.filter(y => y !== x)))); },
  finish: () => { const s = active(), d = setCount(s), t = s.ex.reduce((n, x) => n + workSets(x).length, 0); if (!d) return toast('Log at least one set first.'); modal('Save workout', `${d < t ? `<p class="m">${plural(t - d, 'set')} not logged</p>` : ''}<div style="margin-top:14px">${stats(s).replace(/ id="\w+"/g, '')}</div>${wkFields(s)}`, btn('close', 'Back') + btn('finishGo', 'Save workout', '', 'p')); },
  finishGo: finish, rKeep: v => { const s = get(v); close(); if (s) summary(s); }, rFollow: v => { const s = get(v); if (!s) return close(); follow(s); close(); render(); summary(s); },
  discard: () => sure('Discard this workout?', `${setCount(active()) ? `${plural(setCount(active()), 'logged set')} and everything else` : 'Everything'} entered in this session will be deleted.`, 'wkDelGo', active().id, 'Discard'),
  closeEdit: () => { const s = cur(); if (!setCount(s)) return toast('Log at least one set.'); S.open = null; render(); scrollTo(0, 0); saved('Workout saved.'); }, editBack: () => A.closeEdit(),
  wkView: v => { const s = byId(v); if (s) modal(esc(s.name), wkBody(s) + link('wkRoutine', 'Save as routine', v), btn('wkDel', 'Delete', v) + btn('wkEdit', 'Edit', v, 'p')); },
  wkRoutine: v => { const s = byId(v); if (!s || active()) return; editRoutine({ id: 'd' + uid(), n: s.name, wd: null, ex: s.ex.filter(x => workSets(x).length).map(({ rir, note, ...x }) => ({ ...x, c: x.id === 'cond' ? '' : x.c, sets: x.sets.map(q => ({ ...(q.t ? { t: q.t } : {}), w: null, lo: q.lo ?? x.lo, hi: q.hi ?? x.hi })) })) }); S.rt.was = ''; },
  wkEdit: v => { S.open = v; S.tab = 'body'; S.body = 'workout'; close(); render(); scrollTo(0, 0); },
  wkDel: v => sure('Delete this workout?', 'It will be removed from your history and scores.', 'wkDelGo', v, 'Delete'),
  wkDelGo: v => { if (active()?.id === v) setRest(0); del(v); S.open = null; close(); render(); toast('Workout deleted.'); },
  lifts: () => { const m = new Map(); sessions().forEach(s => s.ex.forEach(x => { if (doneSets(x).length && !m.has(x.id)) m.set(x.id, [x, s]); })); modal('Exercises', [...m].sort((a, b) => a[1][0].n.localeCompare(b[1][0].n)).map(([id, [x, s]]) => `<button class="li" data-a="lift" data-v="${esc(id)}"><span class="g">${esc(x.n)}<br><span class="m s">${fmt(s.date)}: ${setsTxt(x)}</span></span>${icon('next', 'nx')}</button>`).join('')); },
  lift: (v, _, x) => { const L = liftPoints(v); if (!L) return modal(esc(x?.n || 'Exercise'), `<p class="m" style="margin-top:12px">No workouts</p>${x?.m?.length ? `<p class="s" style="margin-top:12px">${x.m.map(cap).join(', ')}</p>` : ''}`); modal(esc(L.name), lineChart(L) + L.pts.slice().reverse().map(p => `<div class="li"><span class="g m s">${fmt(p.d, { day: 'numeric', month: 'short', year: 'numeric' })}</span><span>${setsTxt(p.x)}</span></div>`).join('')); },
  // routines
  rView: v => { const d = routineOf(v); if (d) modal(esc(d.n), `<p class="m s">${d.wd === null ? 'No fixed day' : WD[d.wd]}, ${plural(d.ex.length, 'exercise')}</p>${d.ex.map((x, i) => { const l = last(x.id, today()); return `<div class="li"><span class="g">${esc(x.n)}<br><span class="m s">${l ? `Last: ${setsTxt(l.x)}` : `Rest ${restTxt(x.r)}`}${x.ss && i + 1 < d.ex.length ? ', superset' : ''}</span></span><span class="m s">${target({ ...x, s: setsFor(x, d.id, today()) })}</span></div>`; }).join('')}`, btn('rEdit', 'Edit', v) + btn('start', 'Start routine', v, 'p')); },
  rMenu: v => { const n = plan(today()).days.length; modal(esc(routineOf(v).n), menu([['rEdit', 'Edit routine', 'pen', v], ['rCopy', 'Duplicate routine', 'copy', v], n > 1 && ['rOrder', 'Reorder routines', 'drag', v], n > 1 && ['rDel', 'Delete routine', 'bin', v, 1]])); },
  rNew: () => editRoutine({ id: 'd' + uid(), n: '', wd: null, ex: [] }), rEdit: v => editRoutine(opened(routineOf(v))),
  rCopy: v => { const D = plan(today()).days, d = routineOf(v); close(); storeDays(D.flatMap(q => q === d ? [q, { ...JSON.parse(JSON.stringify(d)), id: 'd' + uid(), n: `${d.n.slice(0, 33)} copy`, wd: null }] : [q]), 'Routine duplicated.'); redraw(); },
  rOrder: () => { const D = plan(today()).days; reorder('Reorder routines', D.map(d => d.n), o => { storeDays(o.map(k => D[k]), 'Order saved.'); redraw(); }); },
  rDel: v => sure(`Delete ${esc(routineOf(v).n)}?`, 'Workouts already logged stay in your history.', 'rDelGo', v, 'Delete'), rDelGo: v => { close(); storeDays(plan(today()).days.filter(d => d.id !== v), 'Routine deleted.'); redraw(); },
  rWd: v => { const { d } = S.rt; d.wd = d.wd === +v ? null : +v; redraw(); }, rSave: () => routineSave(), rSwap: () => routineSave(true),
  rBack: () => JSON.stringify(S.rt.d) === S.rt.was ? A.rBackGo() : sure('Discard changes?', 'This routine has changes that are not saved.', 'rBackGo', '', 'Discard'),
  rBackGo: () => { const y = S.rt.y; close(); S.rt = null; render(); scrollTo(0, y || 0); }
};
// What is typed in a routine goes straight into its draft.
document.addEventListener('input', e => {
  const k = e.target.dataset.i, v = e.target.value; if (k === 'xnote') { const s = cur(); if (s) { s.ex[e.target.dataset.v].note = v; put(s.id, s); } }
  if (k === 'wkname') { const s = get(e.target.dataset.v); if (s) put(s.id, { ...s, name: v }); }
  if (k === 'wkmin' && S.open) { const s = get(e.target.dataset.v), n = +v; if (s?.end && Number.isInteger(n) && n > 0 && n <= 1440) put(s.id, { ...s, end: s.start + n * 6e4 }); }
  if (!S.rt) return; const d = S.rt.d;
  if (k === 'rtn') d.n = v; if (k === 'rtc') d.ex[e.target.dataset.v].c = v;
  if (k === 'rt') { const [xi, si, f] = e.target.dataset.v.split(':'), x = d.ex[xi], q = x.sets[si], n = num(v); q[f] = n === null ? null : f === 'w' ? n : Math.round(n); if (f === 'hi' && U[x.u].cardio) q.lo = q.hi; }
});
