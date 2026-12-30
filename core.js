// Storage, dates, plan and scoring. No drawing here.
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const today = () => iso(new Date());
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addD = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const diffD = (a, b) => Math.round((dt(a) - dt(b)) / 864e5);
const fmt = (s, o = { weekday: 'short', month: 'short', day: 'numeric' }) => dt(s).toLocaleDateString('en-GB', o);
const monthName = m => fmt(m + '-01', { month: 'long', year: 'numeric' });
const prevMonth = (m, n = 1) => { const d = dt(m + '-01'); d.setMonth(d.getMonth() - n); return iso(d).slice(0, 7); };
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };

/* ---------- records: one flat map, id = "kind:key" ---------- */
const DEMO = /[?&]demo\b/.test(window.location?.search || ''), KEY = DEMO ? 'change-demo' : 'change-v3', LOCAL = 'say'; // private writing never leaves the device
let R = {}, dirty = {}, storeOK = true, col = null, sync = 'local';
try { const s = DEMO ? {} : JSON.parse(localStorage.getItem(KEY) || '{}'); R = s.R || {}; dirty = s.dirty || {}; } catch { storeOK = false; }
function persist() { try { localStorage.setItem(KEY, JSON.stringify({ R, dirty })); storeOK = true; } catch { storeOK = false; } }
const get = id => R[id] && !R[id].del ? R[id] : null;
const all = k => Object.values(R).filter(r => r.k === k && !r.del);
let pushT;
// Always later than the copy it replaces, so two quick saves or a merge are never mistaken for the same version.
const stamp = (...prev) => { const p = Math.max(0, ...prev.filter(Boolean).map(Date.parse)); return new Date(Math.max(Date.now(), p + 1)).toISOString(); };
function put(id, data) {
  const k = id.split(':')[0];
  R[id] = { ...data, id, k, u: stamp(R[id]?.u) };
  if (k !== LOCAL) { dirty[id] = 1; clearTimeout(pushT); pushT = setTimeout(push, 900); }
  persist(); return R[id];
}
const del = id => { if (id.startsWith(LOCAL + ':')) { delete R[id]; persist(); } else put(id, { del: true }); };
// Two copies of one record: keep the newer, but never lose the other's day entries or plan versions.
function merge(a, b) {
  const [o, n] = a.u < b.u ? [a, b] : [b, a];
  if (n.del || o.del) return n;
  if (n.k === 'day') { const x = { ...o, ...n }; x.disc = n.disc || o.disc; if (o.fine && n.fine) x.fine = { ...o.fine, ...n.fine }; return x; }
  if (n.versions && o.versions) { const s = {}; [...o.versions, ...n.versions].forEach(v => s[v.at] = v); return { ...o, ...n, versions: Object.values(s).sort((x, y) => x.at < y.at ? -1 : 1) }; }
  return n;
}
let pushing = false, ready = false;
async function push() {
  if (!col || !ready || pushing) return; pushing = true;
  try {
    for (const id of Object.keys(dirty)) {
      const r = R[id]; if (!r) { delete dirty[id]; continue; }
      const u = r.u; await col.doc(id).set(JSON.parse(JSON.stringify(r)));
      if (R[id].u === u) delete dirty[id];
    }
    setSync('synced');
  } catch (e) { setSync('error'); clearTimeout(pushT); pushT = setTimeout(push, 20000); }
  pushing = false; persist();
  if (Object.keys(dirty).length && sync === 'synced') push();
}
function setSync(s) { if (sync !== s) { sync = s; const e = $('#sync'); if (e) { e.textContent = syncText(); e.dataset.s = s; } } }
const syncText = () => ({ synced: 'Synced', connecting: 'Loading', error: 'Not synced yet', local: DEMO ? 'Sample data' : storeOK ? 'On this device' : 'Not saving' }[sync]);
async function connect(onData) {
  if (DEMO || !window.claude?.use) return;
  setSync('connecting');
  const late = setTimeout(() => { if (sync === 'connecting') setSync('error'); }, 10000);
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const me = user && await user.id();
    if (!db || !me) { clearTimeout(late); return setSync('local'); }
    col = db.collection('data/users/' + me);
    col.onSnapshot(q => {
      let ch = false;
      q.docChanges().forEach(c => {
        if (c.type === 'removed') return;
        const r = c.doc.data(), m = R[r.id];
        if (!r?.id || m && m.u === r.u) return;
        if (!m) R[r.id] = r;
        else if (dirty[r.id]) { const x = merge(m, r); x.u = stamp(m.u, r.u); R[r.id] = x; }
        else if (r.u > m.u) R[r.id] = r; else return;
        ch = true;
      });
      if (ch) { R = JSON.parse(JSON.stringify(R)); persist(); onData(); }
      if (!q.metadata.fromCache && !ready) { ready = true; clearTimeout(late); setSync('synced'); push(); }
    }, () => setSync('error'));
  } catch { clearTimeout(late); setSync('error'); }
}

/* ---------- versioned settings: a change applies forward only ---------- */
function cfg(name, date, def) { const v = (get('cfg:' + name)?.versions || []).filter(x => x.from <= date); return v.length ? v[v.length - 1].val : def; }
function setCfg(name, val) { const c = get('cfg:' + name) || { versions: [] }; put('cfg:' + name, { ...c, versions: [...c.versions, { from: today(), at: new Date().toISOString(), val }] }); }
const day = d => get('day:' + d) || { date: d };
const setDay = (d, patch) => put('day:' + d, { ...day(d), ...patch, date: d });

/* ---------- workout plan ---------- */
const plan = d => cfg('plan', d, { block: 0, days: PLAN });
const wk = d => Math.floor(diffD(d, PLAN_START) / 7);
const easy = d => { const w = wk(d); return w >= 0 && w < 52 && [6, 12].includes(w % 13); };
function planned(d) { const P = plan(d).days; if (d < PLAN_START) return null; const w = dt(d).getDay(); return P.find(x => x.wd === w) || null; }
function setsFor(x, dayId, d) { let s = x.s; if (U[x.u].cardio || x.u === 'drop') return s; if (easy(d)) s = Math.ceil(s / 2); return s; }
function engineToday(d) { const w = Math.max(0, wk(d) - 1), [n, how, r] = ENGINE[w % 3]; return `${n}: ${w < 3 || easy(d) ? r / 2 : r} rounds, ${how}.${w < 3 ? ' Half volume the first time through.' : ''}`; }
const sessions = () => all('wk').filter(s => s.end).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.end - a.end);
const active = () => all('wk').find(s => !s.end);
// Warm-up sets are kept on the record but never counted, charted or scored.
const workSets = x => x.sets.filter(s => s.t !== 'w');
const doneSets = x => workSets(x).filter(s => s.ok);
// A routine stores `s`, `lo` and `hi`, and `sets` only when its sets differ from each other.
const tmpl = x => x.sets ? x.sets.map(q => ({ ...q })) : Array.from({ length: x.s }, () => ({ w: null, lo: x.lo, hi: x.hi }));
const blankSet = q => ({ w: null, r: null, ok: false, ...(q.t ? { t: q.t } : {}), ...(q.w != null ? { pw: q.w } : {}), ...(q.lo != null ? { lo: q.lo, hi: q.hi } : {}) });
const freshSets = (x, n = Infinity) => { let k = 0; return tmpl(x).filter(q => q.t === 'w' || k++ < n).map(q => blankSet(x.sets ? q : {})); };
function last(exId, before, not) { for (const s of sessions()) { if (s.id === not || s.date > before) continue; const x = s.ex.find(e => e.id === exId); if (x && doneSets(x).length) return { s, x }; } return null; }
const setTxt = (x, s) => ({ min: `${s.r} min`, dist: s.w ? `${s.w} km in ${s.r} min` : `${s.r} min`, sec: `${s.r} s`, secw: `${s.w} kg × ${s.r} s`, carry: `${s.w} kg × ${s.r} m`, assist: `${s.w} kg help × ${s.r}`, bw: s.w ? `+${s.w} kg × ${s.r}` : plural(s.r, 'rep') }[x.u] || `${s.w} kg × ${s.r}`);
// Exercise pairs: this one leads straight into the next.
const pairs = (s, i) => !!s.ex[i]?.ss && i + 1 < s.ex.length;
const effort = n => `RPE ${10 - n}${n === 4 ? ' or less' : ''}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// All ticked sets in one line, without repeating a number that did not change.
function setsTxt(x) {
  const a = doneSets(x), one = a.every(s => s.w === a[0].w), same = one && a.every(s => s.r === a[0].r);
  if (a.length > 1 && same) return `${setTxt(x, a[0])}, ${a.length} sets`;
  if (a.length > 1 && one && a[0].w && ['kg', 'bw', 'assist', 'drop'].includes(x.u)) return `${setTxt(x, a[0])}, ${a.slice(1).map(s => s.r).join(', ')}`;
  return a.map(s => setTxt(x, s)).join(', ');
}
// Higher is always better, so lifts can be compared over time.
const metric = (x, s) => !U[x.u].w ? s.r : x.u === 'dist' ? (s.w || 0) + s.r / 1e4 : x.u === 'assist' ? 1000 - (s.w || 0) + s.r / 100 : x.u === 'bw' && !s.w ? s.r / 100 : (s.w || 0) * (1 + s.r / 30);
const best = x => Math.max(-1, ...doneSets(x).map(s => metric(x, s)));
const hitTop = l => { const a = doneSets(l.x); return !U[l.x.u].cardio && l.x.u !== 'drop' && a.length >= workSets(l.x).length && a.every(s => s.r >= (s.hi ?? l.x.hi)); };
// Lifts that beat every earlier session. A first time is a starting point, not a best.
function newBests(s) {
  const before = sessions().filter(q => q.id !== s.id && (q.date < s.date || q.date === s.date && q.end < (s.end || Infinity)));
  return s.ex.filter(x => doneSets(x).length && !U[x.u].cardio).flatMap(x => { const old = before.flatMap(q => q.ex.filter(e => e.id === x.id && e.u === x.u && doneSets(e).length).map(best)), b = best(x); return old.length && b > Math.max(...old) ? [{ n: x.n, t: setTxt(x, doneSets(x).find(q => metric(x, q) === b)) }] : []; });
}
const volume = s => Math.round(s.ex.filter(x => ['kg', 'drop'].includes(x.u)).reduce((n, x) => n + doneSets(x).reduce((a, q) => a + (q.w || 0) * q.r, 0), 0));
function startSession(dayId, date) { // no routine: an empty workout
  const D = plan(date).days.find(x => x.id === dayId), id = 'wk:' + uid();
  return put(id, { date, day: D?.id || '', name: D?.n || 'Workout', start: Date.now(), end: null, ex: (D?.ex || []).map(x => ({ id: x.id, n: x.n, u: x.u, lo: x.lo, hi: x.hi, r: x.r, m: x.m, ss: !!x.ss, c: x.id === 'cond' ? engineToday(date) : x.c, sets: freshSets(x, setsFor(x, D.id, date)) })) });
}

function startPlan() { const a = [firstDay(), ...(get('cfg:plan')?.versions || []).map(v => v.from)].sort()[0], m = addD(a, -((dt(a).getDay() + 6) % 7)); if (m !== PLAN_START) { PLAN_START = m; BLOCKS.forEach((b, i) => b.from = addD(m, 91 * i)); } }

/* ---------- tasks ---------- */
const nowT = () => { const n = new Date(); return p2(n.getHours()) + ':' + p2(n.getMinutes()); };
const tStat = t => t.status !== 'open' ? t.status : t.date < today() || t.date === today() && t.time && t.time < nowT() ? 'overdue' : t.date === today() ? 'today' : 'upcoming';
function closeTask(t, status) {
  put(t.id, { ...t, status, hist: [...t.hist, { at: new Date().toISOString(), t: status, date: today() }] });
  if (t.rep && !t.next) {
    let d = t.date; const day0 = t.dom || dt(t.date).getDate();
    do { if (t.rep === 'daily') d = addD(d, 1); else if (t.rep === 'weekly') d = addD(d, 7); else { const x = dt(d.slice(0, 7) + '-01'); x.setMonth(x.getMonth() + 1); const l = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(day0, l)); d = iso(x); } } while (d < today());
    const id = 'task:' + uid();
    put(id, { title: t.title, notes: t.notes, date: d, time: t.time, rep: t.rep, dom: day0, commit: t.commit, link: t.link || '', status: 'open', hist: [{ at: new Date().toISOString(), t: 'created', date: today() }] });
    put(t.id, { ...get(t.id), next: id });
  }
}

/* ---------- scoring: fixed rules, every number traceable ---------- */
const grade = n => n >= 90 ? 'S' : n >= 80 ? 'A' : n >= 70 ? 'B' : n >= 60 ? 'C' : n >= 40 ? 'D' : 'E';
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
function firstDay() { const d = [...all('day').map(x => x.date), ...sessions().map(s => s.date), ...all('task').map(t => t.hist[0].date)]; return d.length ? d.sort()[0] : today(); }
// An explicit link only: a task closes itself when the thing it is linked to is recorded on its date.
function closeLinked(link, d) { const L = all('task').filter(t => t.status === 'open' && t.link === link && t.date === d); L.forEach(t => closeTask(t, 'done')); return L.length; }
function monthDays(m) { const out = [], a = firstDay(); let d = m + '-01'; while (d.startsWith(m)) { if (d >= a && d <= today()) out.push(d); d = addD(d, 1); } return out; }
function total(parts) { const p = parts.filter(x => x.v !== null), w = p.reduce((s, x) => s + x.w, 0); return w ? Math.round(p.reduce((s, x) => s + clamp(x.v) * x.w, 0) / w * 100) : null; }
const need = (why, have = 0, min = 0) => ({ score: null, why, have, min, parts: [] });
function domains(m) {
  const D = monthDays(m), o = {}, S = sessions().filter(s => s.date.startsWith(m));
  { const pl = D.filter(d => planned(d) && (d < today() || S.some(s => s.date === d))), days = new Set(S.map(s => s.date));
    if (S.length < 3 || pl.length < 3) o.Workout = need(`${S.length} of 3 workouts`, S.length, 3);
    else {
      const lifts = S.flatMap(s => s.ex.filter(x => !U[x.u].cardio)), ds = lifts.flatMap(x => doneSets(x).map(q => q.r >= (q.lo ?? x.lo) ? 1 : 0));
      let up = 0, n = 0; const ids = [...new Set(lifts.map(x => x.id))];
      ids.forEach(i => { const h = sessions().filter(s => s.date.slice(0, 7) <= m).reverse().map(s => ({ d: s.date, x: s.ex.find(e => e.id === i) })).filter(q => q.x && best(q.x) >= 0), a = h.filter(q => q.d.startsWith(m)); const b = h.filter(q => !q.d.startsWith(m)).map(q => best(q.x)); if (!a.length || h.length < 2) return; n++; const base = b.length ? Math.max(...b) : best(a[0].x); if (Math.max(...a.map(q => best(q.x))) > base) up++; });
      const pri = cfg('phys', D[D.length - 1], {}).pri || [], mus = pri.length ? pri : [...new Set(plan(D[D.length - 1]).days.flatMap(x => x.ex.flatMap(e => e.m)))].filter(x => x !== 'engine'), cov = coverage(m), w = Math.max(1, D.length / 7);
      const parts = [
        { n: 'Consistency', w: 25, v: days.size / pl.length, e: `${days.size} of ${pl.length} planned sessions logged` },
        { n: 'Hitting targets', w: 20, v: avg(ds), e: `${ds.filter(Boolean).length} of ${ds.length} sets reached the target reps` },
        { n: 'Progression', w: 20, v: n ? up / n : null, e: n ? `${up} of ${n} lifts beat their earlier best` : 'Needs a lift logged twice' },
        { n: 'Muscle coverage', w: 15, v: avg(mus.map(x => Math.min(1, (cov[x] || 0) / w / WEEK_SETS))), e: `${mus.filter(x => (cov[x] || 0) / w >= WEEK_SETS).length} of ${mus.length} muscles got ${WEEK_SETS}+ sets a week` },
        { n: 'Sets finished', w: 15, v: avg(lifts.map(x => doneSets(x).length / Math.max(1, workSets(x).length))), e: `${ds.length} of ${lifts.reduce((a, x) => a + workSets(x).length, 0)} planned sets logged` }];
      o.Workout = { score: total(parts), parts };
    } }
  const rec = D.map(day);
  { const a = rec.filter(d => d.am), b = rec.filter(d => d.pm), n = rec.filter(d => d.am || d.pm).length;
    if (n < 5) o.Mind = need(`${n} of 5 days`, n, 5);
    else { const q = [...a.flatMap(d => d.am.s.map(x => (x - 1) / 4)), ...b.flatMap(d => d.pm.s.map((x, i) => (i === 1 ? 5 - x : x - 1) / 4))], parts = [
      { n: 'Morning check-ins', w: 25, v: a.length / D.length, e: `${a.length} of ${D.length} days` }, { n: 'Night check-ins', w: 25, v: b.length / D.length, e: `${b.length} of ${D.length} days` }, { n: 'Ratings', w: 40, v: avg(q), e: `Average ${(avg(q) * 4 + 1).toFixed(1)} of 5, with mental drain reversed` }]; o.Mind = { score: total(parts), parts }; } }
  { const r = rec.flatMap(d => (d.disc || []).filter(Boolean)), n = rec.filter(d => d.disc?.some(Boolean)).length, t = all('task').filter(x => x.commit && x.date.startsWith(m) && ['done', 'missed', 'overdue'].includes(tStat(x)));
    if (n < 5) o.Discipline = need(`${n} of 5 days`, n, 5);
    else { const k = t.filter(x => x.status === 'done').length, parts = [{ n: 'Daily checks kept', w: 70, v: r.filter(x => x.ok).length / r.length, e: `${r.filter(x => x.ok).length} of ${r.length} answered checks kept` }, { n: 'Commitments kept', w: 30, v: t.length ? k / t.length : null, e: t.length ? `${k} of ${t.length} commitments done` : 'No tasks marked as commitments' }]; o.Discipline = { score: total(parts), parts }; } }
  return o;
}
const coverage = m => cover(sessions().filter(s => s.date.startsWith(m)));
function cover(list) { const c = {}; list.forEach(s => s.ex.forEach(x => { const n = x.u === 'drop' ? (doneSets(x).length ? 3 : 0) : doneSets(x).length; if (!U[x.u].cardio) x.m.forEach(k => c[k] = (c[k] || 0) + n); })); return c; }
function scores(m) {
  const a = domains(m), pm = prevMonth(m), b = domains(pm), K = Object.keys(a), both = K.filter(k => a[k].score !== null && b[k].score !== null);
  if (both.length < 2) a.Change = need('Needs 2 scored months');
  else {
    const df = k => a[k].score - b[k].score, first = k => clamp(a[k].parts[0].v) - clamp(b[k].parts[0].v), weak = both.reduce((x, y) => b[y].score < b[x].score ? y : x), c = domains(prevMonth(m, 2)), tri = both.filter(k => c[k].score !== null), sg = n => (n > 0 ? '+' : '') + Math.round(n), im = avg(both.map(df)), co = avg(both.map(first)) * 100;
    const parts = [{ n: 'Improvement', w: 30, v: .5 + im / 50, e: `${sg(im)} points on average against ${monthName(pm)}` }, { n: 'Consistency', w: 25, v: .5 + co / 60, e: `${sg(co)} points in consistency` }, { n: 'Weak spot', w: 25, v: .5 + df(weak) / 50, e: `${weak} was lowest last month and moved ${sg(df(weak))}` }, { n: 'Trajectory', w: 20, v: tri.length ? .5 + avg(tri.map(k => a[k].score - c[k].score)) / 80 : null, e: tri.length ? 'Measured across three months' : 'Needs three scored months' }];
    a.Change = { score: total(parts), parts };
  }
  return a;
}

/* ---------- muscle tiers: worked out from the sets each time, never stored ---------- */
// A tier needs both: a lift for that muscle stronger than its first session by `up`, and `wk` different weeks with a set.
const TIERS = [null, { up: 0, wk: 1 }, { up: .1, wk: 4 }, { up: .2, wk: 12 }, { up: .35, wk: 24 }, { up: .5, wk: 40 }];
const BODY_KG = 75; // stands in for body weight when comparing bodyweight and assisted lifts with themselves
const load = (x, s) => { const w = s.w || 0, reps = 1 + s.r / 30; return x.u === 'bw' ? (BODY_KG + w) * reps : x.u === 'assist' ? Math.max(5, BODY_KG - w) * reps : x.u === 'sec' ? 1 + s.r / 60 : w * reps; };
// Per muscle: tier, strongest gain, weeks trained, and every lift behind it. `list` is oldest first.
function tiers(list = sessions().reverse()) {
  const lifts = new Map(), weeks = {}, out = {};
  list.forEach(s => s.ex.forEach(x => {
    const done = doneSets(x); if (U[x.u].cardio || !done.length) return;
    const top = done.reduce((a, q) => load(x, q) > load(x, a) ? q : a), v = load(x, top), k = x.id + '|' + x.u, wkOf = addD(s.date, -((dt(s.date).getDay() + 6) % 7));
    x.m.forEach(m => (weeks[m] ||= new Set()).add(wkOf)); if (!(v > 0)) return;
    const l = lifts.get(k), to = { v, t: setTxt(x, top), d: s.date };
    if (!l) lifts.set(k, { id: x.id, n: x.n, m: new Set(x.m), from: to, to }); else { l.n = x.n; x.m.forEach(m => l.m.add(m)); if (v > l.to.v) l.to = to; }
  }));
  MUSCLES.forEach(m => {
    const wk = weeks[m]?.size || 0, L = [...lifts.values()].filter(l => l.m.has(m)).map(l => ({ id: l.id, n: l.n, from: l.from, to: l.to, up: l.to.v / l.from.v - 1 })).sort((a, b) => b.up - a.up), up = L[0]?.up || 0;
    let t = 0; while (t < 5 && wk >= TIERS[t + 1].wk && up + 1e-9 >= TIERS[t + 1].up) t++;
    out[m] = { t, up, wk, L };
  });
  return out;
}
const tierOf = T => Object.fromEntries(MUSCLES.map(m => [m, T[m].t]));
// Muscles that a workout moved up, against the record without it.
function tierUps(s) { const L = sessions().reverse(), was = tierOf(tiers(L.filter(q => q.id !== s.id))), now = tierOf(tiers(L)); return { was, now, up: MUSCLES.filter(m => now[m] > was[m]) }; }
startPlan();
