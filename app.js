// Clicks, inputs, modals, rest timer, backup and start-up.
const val = id => ($('#' + id)?.value ?? '').trim();
const byId = id => { const r = get(id); if (!r) toast('That record is no longer here.'); return r; };
let toastT;
function toast(t) { const e = $('#toast'), up = !e.hidden; e.textContent = t; e.hidden = false; if (!up) toastIn(); clearTimeout(toastT); toastT = setTimeout(() => { toastOut(); e.hidden = true; }, 2800); }
const saved = t => toast(storeOK ? t : 'This device is not letting the app save. Export a backup now.');

/* ---------- modal ---------- */
let back = null;
function modal(title, body, acts = '') {
  const up = !$('#mb').hidden, same = $('#mt')?.innerHTML === title; if (!up) back = document.activeElement;
  const draw = () => $('#md').innerHTML = `<div class="row sp"><h2 id="mt" tabindex="-1">${title}</h2><button class="ic" data-a="close" aria-label="Close">${icon('x')}</button></div>${body}<p class="err" id="err" role="alert"></p>${acts ? `<div class="act">${acts}</div>` : ''}`;
  if (up) reshape(draw, !same); else { draw(); $('#mb').hidden = false; sheetIn(); }
  $('#md').setAttribute('aria-labelledby', 'mt'); $('#md').scrollTop = 0; document.body.style.overflow = 'hidden'; $('#mt').focus(); S.touched = false;
}
function close() { if ($('#mb').hidden) return; sheetOut(); $('#mb').hidden = true; $('#md').innerHTML = ''; document.body.style.overflow = ''; S.form = S.draft = null; S.touched = false; if (back?.isConnected) back.focus(); back = null; }
// Anything typed and not saved is asked about before it is lost, however the sheet is closed.
const unsaved = () => S.touched || !!S.draft && JSON.stringify(S.draft) !== S.draft0;
function leave(go = close) {
  if (!unsaved()) return go();
  S.go = go; if (!$('#unsaved')) reshape(() => $('#md').insertAdjacentHTML('beforeend', `<div class="card" id="unsaved" role="alert"><p>You have changes that are not saved.</p><div class="act">${btn('stay', 'Go back', '', 'p')}${btn('leaveGo', 'Discard')}</div></div>`));
  $('#unsaved').scrollIntoView({ block: 'nearest' }); $('#unsaved button').focus({ preventScroll: true });
}
const when = at => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// Adds the old wording to a record's earlier versions, only if something in it changed.
const keepOld = (o, n, keys, at) => keys.some(k => JSON.stringify(o[k] ?? '') !== JSON.stringify(n[k] ?? '')) ? [...(o.revs || []), { at: okIso(at) ? at : new Date().toISOString(), ...Object.fromEntries(keys.filter(k => o[k] != null).map(k => [k, o[k]])) }].slice(-50) : o.revs || [];
const err = t => { $('#err').textContent = t; $('#err').scrollIntoView({ block: 'nearest' }); };
const field = (id, l, v = '', extra = '') => `<label class="f" for="${id}">${l}</label><input id="${id}" value="${esc(v)}" ${extra}>`;
const area = (id, l, v = '', extra = '') => `<label class="f" for="${id}">${l}</label><textarea id="${id}" ${extra}>${esc(v)}</textarea>`;
const select = (id, l, v, opts) => `<label class="f" for="${id}">${l}</label><select id="${id}">${opts.map(([k, n]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
const check = (id, l, on) => `<label class="row" style="min-height:44px;margin-top:10px"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${l}</span></label>`;
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && dt(d).getFullYear() > 1900 && iso(dt(d)) === d;
// Redraw, but never under someone's fingers.
let stale = false;
function refresh() { if ($('#app').contains(document.activeElement) && document.activeElement.matches('input,textarea,.ed')) stale = true; else { stale = false; render(); } }
function redraw() { const y = scrollY; render(); scrollTo(0, y); }

/* ---------- rest timer: an end time, so a locked screen cannot stop it ---------- */
const RK = 'change-rest'; let restEnd = 0, rung = false, beep = null;
try { restEnd = +localStorage.getItem(RK) || 0; } catch { }
let restTot = 1;
function setRest(t) { restEnd = t; restTot = Math.max(1, t - Date.now()); rung = false; try { localStorage.setItem(RK, t); } catch { } tickRest(); }
function tickRest() {
  const left = Math.ceil((restEnd - Date.now()) / 1000), on = restEnd > 0 && left > -120;
  if ($('#rest').hidden === on) restMove(on); if (!on) { restEnd = 0; return; }
  $('#rest').classList.toggle('over', left <= 0); $('#rest').style.setProperty('--left', clamp((restEnd - Date.now()) / Math.max(restTot, restEnd - Date.now())));
  $('#rt').textContent = left > 0 ? `${Math.floor(left / 60)}:${p2(left % 60)}` : 'Rest over';
  if (left <= 0 && !rung) { rung = true; if (left > -3) { try { navigator.vibrate?.([200, 100, 200]); } catch { } ding(); } }
}
function ding() { try { if (!beep) return; const o = beep.createOscillator(), g = beep.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g).connect(beep.destination); o.start(); o.stop(beep.currentTime + .35); } catch { } }
function arm() { try { beep ??= new (window.AudioContext || window.webkitAudioContext)(); if (beep.state === 'suspended') beep.resume(); } catch { } }


/* ---------- workout ---------- */
function wkBody(s) { const v = volume(s), b = newBests(s); return `<p class="m">${fmt(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${s.end - s.start >= 6e4 ? `${Math.round((s.end - s.start) / 6e4)} min, ` : ''}${plural(setCount(s), 'set')}${v ? `, ${v.toLocaleString('en-GB')} kg lifted` : ''}</p>${b.length ? `<div class="card edge"><strong>New bests</strong>${b.map(x => `<p>${esc(x.n)}: ${x.t}</p>`).join('')}</div>` : ''}${s.ex.filter(x => doneSets(x).length).map(x => `<div class="li"><span class="g">${esc(x.n)}<br><span class="m s">${setsTxt(x)}${x.rir != null ? `<br>${effort(x.rir)}` : ''}${x.note ? `<br><span class="pre">${esc(x.note)}</span>` : ''}</span></span></div>`).join('')}${s.note ? `<p class="pre m" style="margin-top:12px">${esc(s.note)}</p>` : ''}`; }
// Applies one block's changes to a copy of the plan. Lifts the person already removed are skipped.
function applyBlock(days, i) {
  const out = JSON.parse(JSON.stringify(days)), notes = [];
  for (const [id, ch] of Object.entries(BLOCKS[i].ch)) for (const d of out) d.ex.forEach((x, k) => { if (x.id !== id) return; const { sets, ...y } = { ...x, ...ch }, warm = (sets || []).filter(q => q.t === 'w'); if (warm.length) y.sets = [...warm.map(q => ({ ...q, w: null })), ...Array.from({ length: y.s }, () => ({ w: null, lo: y.lo, hi: y.hi }))]; notes.push([d.n, x, y]); d.ex[k] = y; });
  return { days: out, notes };
}

const chips = () => [...document.querySelectorAll('#md .chip.on')].map(e => e.dataset.v);

/* ---------- backup ---------- */
const isDate = d => typeof d === 'string' && validDate(d), str = (v, n = 20000) => v == null || typeof v === 'string' && v.length <= n, numOr = v => v === null || typeof v === 'number' && Number.isFinite(v) && v >= 0;
const obj = v => v && typeof v === 'object' && !Array.isArray(v), list = (v, f, n = 5000) => Array.isArray(v) && v.length <= n && v.every(f), okIso = v => typeof v === 'string' && v.length < 40 && !isNaN(Date.parse(v));
const revOK = v => obj(v) && okIso(v.at) && [v.text, v.title, v.ans, v.t, v.why, v.type, v.tags, v.date].every(q => str(q)) && (v.s == null || list(v.s, five) && v.s.length === 6) && (v.ok == null || typeof v.ok === 'boolean'), revsOK = r => r.revs == null || list(r.revs, revOK);
const five = v => Number.isInteger(v) && v >= 1 && v <= 5, checkIn = c => c == null || obj(c) && list(c.s, five) && c.s.length === 6 && str(c.t) && (c.revs == null || list(c.revs, revOK)), UN = Object.keys(U);
const exOK = x => obj(x) && str(x.id, 60) && x.id && str(x.n, 200) && UN.includes(x.u) && [x.lo, x.hi, x.r].every(n => numOr(n) && n !== null) && list(x.m, m => str(m, 40), 30) && str(x.c, 500) && (x.ss == null || typeof x.ss === 'boolean') && (x.rir == null || Number.isInteger(x.rir) && x.rir >= 0 && x.rir <= 4) && str(x.note, 500);
const setOK = q => obj(q) && numOr(q.w) && (q.t == null || Object.hasOwn(TYPE, q.t)) && [q.lo, q.hi, q.pw].every(n => n == null || numOr(n));
const mapOK = (v, f) => v == null || obj(v) && Object.values(v).every(f);
const CFG = { plan: v => obj(v) && Number.isInteger(v.block) && v.block >= 0 && v.block < BLOCKS.length && list(v.days, d => obj(d) && str(d.id, 60) && d.id && str(d.n, 200) && (d.wd === null || Number.isInteger(d.wd) && d.wd >= 0 && d.wd < 7) && list(d.ex, x => exOK(x) && Number.isInteger(x.s) && x.s > 0 && x.s <= 20 && (x.sets == null || list(x.sets, q => setOK(q) && q.lo != null && q.hi != null, 20) && workSets(x).length > 0), 60), 30), disc: v => list(v, s => typeof s === 'string' && s.length < 300, 3), fine: v => list(v, s => typeof s === 'string' && s.length < 300 || obj(s) && typeof s.n === 'string' && s.n.length < 300 && (s.d === null || list(s.d, n => Number.isInteger(n) && n >= 0 && n < 7, 7)), 60), phys: v => obj(v) && str(v.desc) && (v.pri == null || list(v.pri, m => MUSCLES.includes(m))) };
const SHAPE = {
  day: r => isDate(r.date) && r.id === 'day:' + r.date && checkIn(r.am) && checkIn(r.pm) && (r.disc == null || list(r.disc, x => x == null || obj(x) && typeof x.ok === 'boolean' && str(x.why) && str(x.n, 300) && revsOK(x), 3)) && mapOK(r.fine, v => typeof v === 'number' || typeof v === 'boolean' || v === null),
  wk: r => isDate(r.date) && str(r.name, 200) && str(r.day, 60) && str(r.note) && typeof r.start === 'number' && numOr(r.end) && list(r.ex, x => exOK(x) && list(x.sets, q => setOK(q) && numOr(q.r) && typeof q.ok === 'boolean' && (!q.ok || q.r !== null), 50), 60),
  task: r => isDate(r.date) && typeof r.title === 'string' && str(r.title, 500) && str(r.notes) && (!r.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)) && ['open', 'done', 'missed', 'cancelled'].includes(r.status) && (!r.rep || ['daily', 'weekly', 'monthly'].includes(r.rep)) && (!r.link || ['wk', 'fine'].includes(r.link)) && list(r.hist, h => obj(h) && isDate(h.date) && str(h.t, 40) && (h.from == null || isDate(h.from))) && r.hist.length > 0,
  mem: r => isDate(r.date) && typeof r.title === 'string' && str(r.text) && str(r.type, 60) && str(r.tags, 500) && revsOK(r),
  say: r => isDate(r.date) && typeof r.text === 'string' && str(r.mood, 40) && str(r.tags, 500) && str(r.ctx, 500) && (r.revs == null || list(r.revs, v => obj(v) && typeof v.text === 'string' && okIso(v.at))) && (r.pin == null || typeof r.pin === 'boolean') && (r.ed == null || okIso(r.ed)) && (r.bin == null || okIso(r.bin)),
  cfg: r => CFG[r.id.slice(4)] && list(r.versions, v => obj(v) && isDate(v.from) && okIso(v.at) && CFG[r.id.slice(4)](v.val)) && r.versions.length > 0
};
function readBackup(text) {
  let f; try { f = JSON.parse(text); } catch { throw Error('That file is not a Change backup. Nothing was changed.'); }
  if (!obj(f) || f.app !== 'change' || !Array.isArray(f.records)) throw Error('That file is not a Change backup. Nothing was changed.');
  if (f.v !== 3) throw Error('That backup is from a different version of Change. Nothing was changed.');
  const seen = new Set();
  f.records.forEach((r, i) => { const k = obj(r) && typeof r.id === 'string' && r.id.length < 150 && /^[a-z]+:[\w.\-]+$/.test(r.id) ? r.id.split(':')[0] : ''; let ok = false; try { ok = Object.hasOwn(SHAPE, k) && r.k === k && !r.del && okIso(r.u) && !seen.has(r.id) && SHAPE[k](r); } catch { } if (!ok) throw Error(`Record ${i + 1} in that file is damaged. Nothing was changed.`); seen.add(r.id); });
  return f.records;
}
function planImport(recs) {
  const o = { add: [], back: [], upd: [], same: 0 };
  recs.forEach(r => { const c = R[r.id]; if (!c) o.add.push(r); else if (c.del) o.back.push(r); else { const x = merge(c, r), strip = q => { const { u, ...z } = q; return JSON.stringify(Object.entries(z).sort(([a], [b]) => a < b ? -1 : 1)); }; if (strip(x) === strip(c)) o.same++; else o.upd.push(x); } });
  return o;
}
const backupText = () => JSON.stringify({ app: 'change', v: 3, at: new Date().toISOString(), records: Object.values(R).filter(r => !r.del) });
async function exportBackup() {
  const name = `change-backup-${today()}.json`, text = backupText();
  if (window.claude?.use) {
    const d = await claude.use('downloads').catch(() => null);
    if (d) { try { await d.save({ filename: name, data: text }); return toast('Backup saved.'); } catch { return err('The backup was not saved. You can copy it instead.'); } }
    return err('Saving a file is not available here. You can copy the backup instead.');
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup file created.');
}
function previewImport(text) {
  let o; try { o = planImport(readBackup(text)); } catch (e) { return err(e.message); }
  S.form = { imp: o }; const n = o.add.length + o.back.length + o.upd.length;
  modal('Import backup', `<div class="li"><span class="g">New records</span>${o.add.length}</div><div class="li"><span class="g">Updated from the backup</span>${o.upd.length}</div><div class="li"><span class="g">Deleted here, brought back</span>${o.back.length}</div><div class="li"><span class="g">Already the same or newer here</span>${o.same}</div>`, btn('close', 'Cancel') + (n ? btn('impGo', `Import ${n}`, '', 'p') : ''));
}

/* ---------- forms ---------- */
const TYPES = ['Meaningful moment', 'Lesson', 'Significant experience', 'Something to remember'];
const paged = (L, row, k) => L.slice(0, S.lim).map(row).join('') + (L.length > S.lim ? link('more', `Show more, ${L.length - S.lim} left`, k) : '');
function taskForm(id) {
  const t = id ? byId(id) : null; if (id && !t) return; S.form = { id, late: false };
  const done = t && t.status !== 'open';
  modal(t ? 'Edit task' : 'Add task', field('tt', 'Title', t?.title, 'maxlength="160"') + `<div class="row"><div class="g">${field('td', 'Date', t?.date || today(), 'type="date"')}</div><div class="g">${field('th', 'Time', t?.time, 'type="time"')}</div></div>` + select('tr', 'Repeats', t?.rep || '', [['', 'Never'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']]) + area('tn', 'Notes', t?.notes, 'maxlength="2000" style="min-height:80px"') + check('tc', 'Commitment (counts toward Discipline)', t?.commit) + select('tl', 'Complete automatically', t?.link || '', [['', 'Off'], ['wk', 'After a workout that day'], ['fine', 'After fine-tuning that day']]) + (t ? `<div class="chips" style="margin-top:12px">${done ? btn('tSet', 'Reopen', 'open') : btn('tSet', 'Mark missed', 'missed') + btn('tSet', 'Cancel task', 'cancelled')}</div><h3 style="margin-top:20px">History</h3>${t.hist.map(h => `<p class="m s">${fmt(h.date)}: ${{ created: 'created', rescheduled: h.from && h.from !== t.date ? 'moved from ' + fmt(h.from) : 'time changed', reopened: 'reopened', done: 'completed', missed: 'marked missed', cancelled: 'cancelled' }[h.t] || esc(h.t)}</p>`).join('')}` : ''), btn('close', 'Close') + btn('tSave', 'Save', '', 'p'));
}
function setTask(id, st) {
  const t = byId(id); if (!t) return;
  if (st === 'open') put(id, { ...t, status: 'open', hist: [...t.hist, { at: new Date().toISOString(), t: 'reopened', date: today() }] }); else closeTask(t, st);
}
function checkForm(k) {
  const c = day(S.d)[k], Q = k === 'am' ? MORNING : NIGHT; S.form = { k, d: S.d, s: c ? [...c.s] : Array(6).fill(null) };
  modal(k === 'am' ? 'Morning check-in' : 'Night check-in', `<p class="m s">${S.d === today() ? 'Today' : fmt(S.d)}</p>${Q.map((q, i) => `<div style="margin-top:18px" role="group" aria-label="${q}"><p>${q}</p><div class="sc">${[1, 2, 3, 4, 5].map(n => `<button data-a="rate" data-v="${i}:${n}" class="${S.form.s[i] === n ? 'on' : ''}" aria-pressed="${S.form.s[i] === n}">${n}</button>`).join('')}</div><p class="row sp m s" style="margin-top:4px"><span>${ENDS[k][i][0]}</span><span>${ENDS[k][i][1]}</span></p></div>`).join('')}${area('ct', k === 'am' ? 'Intention for the day' : 'One thing to remember', c?.t, 'maxlength="500" style="min-height:80px"')}`, btn('close', 'Cancel') + btn('checkSave', 'Save', '', 'p'));
}
function memForm(id) {
  const m = id ? byId(id) : null; if (id && !m) return; S.form = { id };
  modal(m ? 'Memory' : 'Add memory', field('mt1', 'Title', m?.title, 'maxlength="160"') + select('my', 'Kind', m?.type || TYPES[3], TYPES.map(t => [t, t])) + field('md1', 'Date', m?.date || today(), `type="date" max="${today()}"`) + area('mn', 'What happened', m?.text, 'maxlength="5000"') + field('mg', 'Tags (comma separated)', m?.tags, 'maxlength="200"') + older(m, id), (m ? btn('memDel', 'Delete', id) : btn('memAll', 'All memories')) + btn('mSave', 'Save', '', 'p'));
}
function sure(title, text, a, v, label) { modal(title, `<p class="m" style="margin-top:10px">${text}</p>`, btn('close', 'Cancel') + btn(a, label, v, 'p')); }

/* ---------- actions ---------- */
const A = {
  tab: v => { S.tab = v; S.notes = S.note = null; S.open = S.rt = null; S.d = today(); render(); scrollTo(0, 0); },
  goBody: v => { S.body = v; A.tab('body'); }, goMind: v => { S.mind = v; A.tab('mind'); },
  bodyTab: v => { S.body = v; S.open = null; render(); }, mindTab: v => { S.mind = v; render(); },
  dayGo: d => { if (d <= today() && d >= addD(today(), -6)) S.d = d; redraw(); },
  day: v => { const d = addD(S.d, +v); if (d <= today() && d >= addD(today(), -6)) S.d = d; redraw(); },
  month: v => { const m = prevMonth(S.month, -v); if (m <= today().slice(0, 7)) S.month = m; redraw(); },
  close: () => leave(), stay: () => reshape(() => $('#unsaved').remove()), leaveGo: () => S.go(), allM: () => { S.allM = true; redraw(); },
  more: k => { S.lim += 100; const y = $('#md').scrollTop; ({ mem: memAll, task: taskAll })[k](); $('#md').scrollTop = y; },
  revs: p => leave(() => { const [id, ...path] = p.split('|'), o = path.reduce((r, k) => r?.[k], byId(id)); if (o?.revs) modal('Earlier versions', o.revs.slice().reverse().map(r => `<div class="li"><span class="g"><span class="m s">${when(r.at)}</span>${r.ok != null ? `<br>${r.ok ? 'Kept' : 'Missed'}` : ''}${r.s ? rates(path[0] === 'am' ? MORNING : NIGHT, r) : ''}${[r.title, r.text, r.ans, r.why].filter(Boolean).map(x => `<br><span class="pre">${esc(x)}</span>`).join('')}</span></div>`).join(''), btn('close', 'Close')); }),
  rir: v => { const s = cur(), [i, n] = parts(v), x = s.ex[i]; x.rir = x.rir === n ? null : n; put(s.id, s); redraw(); },
  mus: m => modal(cap(m), muscle(m)), tierKey: () => modal('Tiers', tierKey()),
  bodyTap: (_, e, ev) => { const g = [...e.querySelectorAll('svg')].find(g => { const r = g.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; }), m = g && nearest(g, ev.clientX, ev.clientY); if (!m) return; glow(m); A.mus(m); },
  tip: v => { $('#tip').textContent = v; }, allH: () => { S.allH = true; redraw(); },
  'rest-': () => setRest(Math.max(Date.now(), restEnd - 15000)), 'rest+': () => setRest(Math.max(Date.now(), restEnd) + 15000), rest0: () => setRest(0),
  quick: () => modal('Quick add', `<button class="card" data-a="noteNew" data-close="1"><strong>Note</strong></button><button class="card" data-a="task"><strong>Task</strong></button><button class="card" data-a="mem"><strong>Memory</strong></button><button class="card" data-a="track"><strong>Track</strong></button>`),
  track: () => modal('Track', [['goMind', 'checks', 'Morning or night check-in'], ['goMind', 'disc', 'Discipline check'], ['goBody', 'fine', 'Fine-tuning']].map(([a, v, n]) => `<button class="li" data-a="${a}" data-v="${v}" data-close="1" style="min-height:52px"><span class="g">${n}</span>${icon('next', 'nx')}</button>`).join('')),
  block: v => { const { notes } = applyBlock(plan(today()).days, +v); S.form = { block: +v }; modal(`Block: ${BLOCKS[v].n}`, (notes.length ? notes.map(([d, a, b]) => `<div class="li"><span class="g"><span class="m s">${esc(d)}</span><br>${esc(a.n)}, ${target(a)}<br><span style="color:var(--act)">${esc(b.n)}, ${target(b)}</span></span></div>`).join('') : '<p class="m" style="margin-top:12px">No changes to your routine</p>') + '<p class="m s" style="margin-top:12px">Applies from today</p>', btn('close', 'Cancel') + btn('blockGo', 'Apply', v, 'p')); },
  blockGo: v => { setCfg('plan', { block: +v, days: applyBlock(plan(today()).days, +v).days }); close(); render(); saved('Plan updated.'); },
  chip: (v, e) => { S.touched = true; const on = e.classList.toggle('on'); e.setAttribute('aria-pressed', on); },
  one: (v, e) => { S.touched = true; const on = !e.classList.contains('on'); e.parentElement.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === e && on); c.setAttribute('aria-pressed', c === e && on); }); },
  // mind and discipline
  check: checkForm, rate: (v, e) => { S.touched = true; const [i, n] = parts(v); S.form.s[i] = n; e.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === e); b.setAttribute('aria-pressed', b === e); }); },
  checkSave: () => { const f = S.form, Q = f.k === 'am' ? MORNING : NIGHT, i = f.s.indexOf(null); if (i >= 0) return err(`Rate “${Q[i]}” before saving.`); const o = day(f.d)[f.k], n = { s: f.s, t: val('ct'), q: 1, at: new Date().toISOString() }; if (o) n.revs = keepOld(o, n, ['s', 't'], o.at); setDay(f.d, { [f.k]: n }); close(); redraw(); saved('Check-in saved.'); },
  disc: v => {
    const [i, ok] = parts(v), n = discNames(S.d)[i], a = [0, 1, 2].map(k => day(S.d).disc?.[k] || null), was = a[i];
    a[i] = { ok: !!ok, why: ok ? '' : was?.why || '', n, at: new Date().toISOString() }; if (was?.n === n) a[i].revs = keepOld(was, a[i], ['ok', 'why'], was.at); setDay(S.d, { disc: a }); redraw();
    if (!ok) { S.form = { i, d: S.d }; modal('Missed', area('dw', 'Reason or trigger', a[i].why, 'maxlength="500" style="min-height:80px"'), btn('close', 'Skip') + btn('discWhy', 'Save', '', 'p')); }
  },
  discWhy: () => { const { i, d } = S.form, a = [...day(d).disc]; const why = val('dw'); a[i] = { ...a[i], why, revs: a[i].why ? keepOld(a[i], { ...a[i], why }, ['ok', 'why'], a[i].at) : a[i].revs || [] }; setDay(d, { disc: a }); close(); redraw(); },
  discEdit: () => { const n = discNames(today()); modal('Discipline checks', [0, 1, 2].map(i => field('dc' + i, `Check ${i + 1}`, n[i], 'maxlength="120"')).join(''), btn('close', 'Cancel') + btn('discSave', 'Save', '', 'p')); },
  discSave: () => {
    const L = [0, 1, 2].map(i => val('dc' + i)); if (L.some(x => !x)) return err('Fill in all three.');
    const T = today(), a = day(T).disc; setCfg('disc', L); if (a) setDay(T, { disc: L.map(n => a.find(x => x && x.n === n) || null) }); // a reworded check is asked again today
    close(); render(); saved('Checks saved.');
  },
  mem: () => memForm(''), memOpen: v => memForm(v), memAll: () => leave(() => { S.lim = 50; memAll(); }),
  mSave: () => { const { id } = S.form, m = id ? byId(id) : null, title = val('mt1'), date = val('md1'); if (id && !m) return close(); if (!title) return err('Enter a title.'); if (!validDate(date) || date > today()) return err('Choose a date that is not in the future.'); const n = { ...m, title, type: val('my'), date, text: val('mn'), tags: val('mg') }; if (m) n.revs = keepOld(m, n, ['title', 'text', 'type', 'date', 'tags'], m.u); put(id || 'mem:' + uid(), n); close(); redraw(); saved('Memory saved.'); },
  memDel: v => sure('Delete this memory?', 'It will be removed on all your devices.', 'recDel', v, 'Delete'), recDel: v => { del(v); close(); redraw(); toast('Deleted.'); },
  // tasks
  task: v => taskForm(v), taskDone: v => { const t = byId(v); if (t) { setTask(v, t.status === 'open' ? 'done' : 'open'); redraw(); if ($('#mt')?.textContent === 'All tasks') { const y = $('#md').scrollTop; taskAll(); $('#md').scrollTop = y; } } },
  tSet: v => { const { id } = S.form; setTask(id, v); close(); redraw(); },
  allTasks: () => { S.lim = 50; taskAll(); },
  tSave: () => {
    const f = S.form, t = f.id ? byId(f.id) : null, title = val('tt'), date = val('td'), time = val('th'); if (f.id && !t) return close();
    if (!title) return err('Enter a title.'); if (!validDate(date)) return err('Choose a date.');
    const moved = !t || t.date !== date || (t.time || '') !== time;
    if (moved && (!t || t.status === 'open') && (date < today() || date === today() && time && time < nowT()) && f.late !== date + time) { f.late = date + time; return err('That has already passed. Save again to keep it as overdue.'); }
    const h = { at: new Date().toISOString(), t: t ? 'rescheduled' : 'created', date: today(), ...(t && t.date !== date ? { from: t.date } : {}) };
    put(f.id || 'task:' + uid(), { status: 'open', ...t, title, date, time, notes: val('tn'), rep: val('tr'), commit: $('#tc').checked, link: val('tl'), dom: t && t.date === date && t.dom ? t.dom : dt(date).getDate(), hist: moved ? [...(t?.hist || []), h] : t.hist }); close(); redraw(); saved('Task saved.');
  },
  // stats
  score: v => { const x = scores(S.month)[v]; modal(v, x.score === null ? `<p class="m" style="margin-top:10px">Insufficient data: ${x.why}</p>` : `<p class="m">${x.score} of 100, grade ${grade(x.score)}. ${monthName(S.month)}${S.month === today().slice(0, 7) ? ' so far' : ''}</p>${x.parts.map(p => `<div style="margin-top:16px"><div class="row sp"><strong>${p.n}</strong><span class="m s">${p.v === null ? 'not counted' : Math.round(clamp(p.v) * 100) + '%'}</span></div>${p.v === null ? '' : `<div class="bar"><i style="width:${clamp(p.v) * 100}%"></i></div>`}<p class="m s" style="margin-top:5px">${p.e}. Weight ${p.w}</p></div>`).join('')}`); },
  dayView: v => modal(fmt(v, { weekday: 'long', day: 'numeric', month: 'long' }), daySummary(v)),
  // settings
  settings: () => modal('Backup and settings', `<h3 style="margin-top:14px">Backup</h3><p class="m s">Includes notes</p><div class="row wrap" style="margin-top:10px">${btn('export', 'Export file')}${btn('copy', 'Copy')}<label class="b" style="cursor:pointer">Import file<input type="file" id="imp" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;min-height:0;height:1px;padding:0"></label></div>${area('ip', 'Paste backup', '', 'style="min-height:60px"')}<div style="margin-top:8px">${btn('paste', 'Import pasted backup')}</div><h3 style="margin-top:22px">Storage</h3><p class="m s">${{ local: 'This browser only. Clearing its data deletes your records.', synced: 'Synced to your Claude account.', connecting: 'Connecting.', error: 'Some changes have not synced yet.' }[sync]} Notes stay on this device.</p><h3 style="margin-top:22px">Limits</h3><p class="m s">No app lock or reminders. The rest timer does not ring while the phone is locked.</p>`),
  export: exportBackup, copy: async () => { try { await navigator.clipboard.writeText(backupText()); toast('Backup copied.'); } catch { err('Copying was blocked. Try Export file.'); } }, paste: () => previewImport(val('ip')),
  impGo: () => { const o = S.form.imp; [...o.add, ...o.back, ...o.upd].forEach(({ u, ...r }) => put(r.id, r)); S.open = null; close(); render(); saved('Backup imported.'); }
};
Object.assign(A, NOTES, TRAIN, FIT);
function memAll() { const L = all('mem').sort((a, b) => a.date < b.date ? 1 : -1); modal('All memories', L.length ? paged(L, memRow, 'mem') : '<p class="m" style="margin-top:12px">No memories</p>'); }
function taskAll() { modal('All tasks', paged(all('task').sort((a, b) => a.date < b.date ? 1 : -1), taskRow, 'task')); }
document.addEventListener('click', e => {
  if (e.target.id === 'mb') return leave();
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  if (b.dataset.close) close();
  A[b.dataset.a]?.(b.dataset.v ?? '', b, e);
});
document.addEventListener('input', e => {
  const k = e.target.dataset.i, v = e.target.value;
  if (e.target.closest('#md') && k !== 'find' && !k?.startsWith('wk') && !['ip', 'imp'].includes(e.target.id)) S.touched = true;
  if (k === 'find') drawHits();
  if (k === 'set') { // saved on every keystroke, with no redraw
    const s = cur(); if (!s) return; const [xi, si, f] = e.target.dataset.v.split(':'), x = s.ex[xi], q = x.sets[si], n = num(v), box = e.target.closest('.set');
    q[f] = n === null ? null : f === 'r' && !U[x.u].cardio ? Math.round(n) : n;
    if (q.ok && (!q.r || q.w === null && kg(x) && !U[x.u].opt)) { q.ok = false; if (box) { box.classList.remove('done'); box.querySelector('.ck').classList.remove('on'); box.querySelector('.ck').setAttribute('aria-pressed', 'false'); } }
    put(s.id, s); drawStats();
  }
  if (k === 'wknote') { const s = get(e.target.dataset.v); if (s) put(s.id, { ...s, note: v }); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'wkdate') { const s = get(e.target.dataset.v), d = e.target.value; if (s && validDate(d) && d <= today()) { put(s.id, { ...s, date: d }); stale = true; } else { toast('Choose a date that is not in the future.'); if (s) e.target.value = s.date; } }
  if (e.target.id === 'imp') { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 40e6) return err('That file is too large to be a Change backup. Nothing was changed.'); f.text().then(previewImport, () => err('That file could not be read. Nothing was changed.')); }
});
document.addEventListener('focusout', () => setTimeout(() => { if (stale) { const y = scrollY; refresh(); scrollTo(0, y); } }, 250));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') return leave();
  if (e.key !== 'Tab' || $('#mb').hidden) return;
  const f = [...$('#md').querySelectorAll('button:not(:disabled),input,textarea,select')], a = document.activeElement;
  if (e.shiftKey && (a === f[0] || a.id === 'mt')) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
});
let lastDay = today();
function wake() { if (today() !== lastDay) { if (S.month === lastDay.slice(0, 7)) S.month = today().slice(0, 7); if (S.d === lastDay) S.d = today(); lastDay = today(); refresh(); } tickRest(); const s = $('#dur') && !S.open && active(); if (s) $('#dur').textContent = spent(Date.now() - s.start); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
setInterval(wake, 500);

// Something typed but not saved in the form that notes replaced.
try { const d = localStorage.getItem('change-draft'); if (d?.trim()) { const now = new Date().toISOString(); put('say:' + uid(), { text: d, date: today(), at: now, ed: now }); } if (storeOK) localStorage.removeItem('change-draft'); } catch { }
if (active()) { S.tab = 'body'; } // back to the bar after a reload
render(); tickRest(); connect(refresh);
