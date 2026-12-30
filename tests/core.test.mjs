// Logic tests: node --test tests/core.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const src = ['data.js', 'exercises.js', 'core.js'].map(f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
function boot(now = '2026-12-30T10:00:00', store = {}, extra = {}) {
  let t = new Date(now).getTime(); const RD = Date;
  class D extends RD { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } }
  const c = { Date: D, document: { querySelector: () => null }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, setTimeout: () => 0, clearTimeout() { }, window: extra, ...extra, console };
  vm.createContext(c); vm.runInContext(src, c);
  return { run: s => { const v = vm.runInContext(s, c); return v === undefined ? v : JSON.parse(JSON.stringify(v)); }, at: s => { t = new RD(s).getTime(); }, store, c };
}
test('plan: starts in the week of the first record, easy weeks', () => {
  const { run } = boot(); const p = d => run(`planned('${d}')?.id ?? null`);
  assert.deepEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05'].map(p), [null, 'pull', null, 'push', 'core', 'upper', 'legs', 'pull', null]);
  assert.equal(run(`easy('2027-02-07')`), false); assert.equal(run(`easy('2027-02-08')`), true); assert.equal(run(`easy('2027-02-14')`), true); assert.equal(run(`easy('2027-02-15')`), false);
  assert.equal(run(`easy('2027-03-22')`), true); assert.equal(run(`easy('2027-03-29')`), false);
  assert.equal(run(`setsFor(plan(today()).days[1].ex[0],'push','2027-02-09')`), 2);
});
test('settings: the later of two same-day changes wins and history is kept', () => {
  const b = boot(); b.run(`setCfg('disc',['a','b','c'])`); b.run(`setCfg('disc',['x','y','z'])`);
  assert.deepEqual(b.run(`cfg('disc',today(),[])`), ['x', 'y', 'z']); assert.deepEqual(b.run(`cfg('disc','2026-12-29',[])`), []);
  b.at('2027-01-05T10:00:00'); b.run(`setCfg('disc',['n','n2','n3'])`); assert.deepEqual(b.run(`cfg('disc','2027-01-04',[])`), ['x', 'y', 'z']);
});
test('monthly tasks on the 31st clamp and return to the 31st', () => {
  const b = boot('2027-01-31T10:00:00'); b.run(`put('task:a',{title:'Rent',date:'2027-01-31',rep:'monthly',status:'open',hist:[{date:'2027-01-31',t:'created'}]})`);
  const next = () => b.run(`(()=>{const t=all('task').find(x=>x.status==='open');closeTask(t,'done');return all('task').find(x=>x.status==='open').date})()`);
  assert.equal(next(), '2027-02-28'); assert.equal(next(), '2027-03-31'); assert.equal(next(), '2027-04-30');
  b.run(`(()=>{const t=all('task').find(x=>x.id==='task:a');put(t.id,{...t,status:'open'});closeTask(get('task:a'),'done')})()`); assert.equal(b.run(`all('task').length`), 4);
});
test('two saves in one millisecond get different versions', () => { const b = boot(); assert.ok(b.run(`put('mem:a',{}).u`) < b.run(`put('mem:a',{}).u`)); });
test('merge keeps both devices, and every version of a setting', () => {
  const { run } = boot();
  const m = run(`merge({k:'day',u:'1',am:{s:[1]},fine:{a:1,b:1}},{k:'day',u:'2',pm:{s:[2]},fine:{a:0,c:1}})`);
  assert.deepEqual(m.fine, { a: 0, b: 1, c: 1 }); assert.ok(m.am && m.pm);
  assert.equal(run(`merge({k:'cfg',u:'1',versions:[{at:'1'}]},{k:'cfg',u:'2',versions:[{at:'2'}]}).versions.length`), 2);
});
const wk = (d, w, r, n = 5) => `put('wk:${d}',{date:'${d}',day:'push',name:'Push',start:1,end:2,ex:[{id:'bench',n:'Bench',u:'kg',lo:5,hi:8,r:120,m:['chest'],sets:Array.from({length:${n}},()=>({w:${w},r:${r},ok:true}))}]});`;
test('scoring: too little is insufficient, not zero, and one workout is not 100', () => {
  const b = boot('2027-01-20T10:00:00'); b.run(wk('2027-01-05', 60, 8)); const s = b.run(`scores('2027-01')`);
  for (const k of ['Workout', 'Mind', 'Discipline', 'Change']) assert.equal(s[k].score, null, k);
});
test('scoring: months, evidence, reversed drain, and Change', () => {
  const b = boot('2027-03-01T10:00:00'); b.run(['01-05', '01-12', '01-19'].map((d, i) => wk('2027-' + d, 60 + i, 8)).join('') + ['02-02', '02-09', '02-16'].map((d, i) => wk('2027-' + d, 70 + i, 8)).join(''));
  b.run(`for(let i=0;i<55;i++){const d=addD('2027-01-05',i);setDay(d,{am:{s:[5,5,5,5,5,5]},pm:{s:[5,1,5,5,5,5]}})}`);
  b.run('startPlan()'); const f = b.run(`scores('2027-02')`), j = b.run(`scores('2027-01')`);
  assert.equal(f.Mind.score, 100);
  assert.ok(f.Workout.score > 0 && f.Workout.score < 100); assert.match(f.Workout.parts[2].e, /1 of 1 lifts/); assert.notEqual(f.Change.score, null); assert.equal(j.Change.score, null);
  assert.deepEqual([90, 80, 70, 60, 40, 39].map(n => b.run(`grade(${n})`)), ['S', 'A', 'B', 'C', 'D', 'E']);
});
test('less assistance counts as better', () => { const { run } = boot(); assert.ok(run(`best({u:'assist',sets:[{w:20,r:5,ok:true}]}) > best({u:'assist',sets:[{w:25,r:6,ok:true}]})`)); });
test('private writing is never queued for sync', () => { const b = boot(); b.run(`put('say:a',{text:'secret'});put('mem:b',{title:'x'})`); assert.deepEqual(b.run('Object.keys(dirty)'), ['mem:b']); assert.ok(!b.run(`del('say:a'),R['say:a']`)); });
test('sync: sends to the private path, never say, and merged records reach the other device', async () => {
  const docs = new Map(), subs = []; let path;
  const snap = ch => ({ metadata: { fromCache: false }, docChanges: () => ch.map(r => ({ type: 'added', doc: { data: () => Object.freeze(JSON.parse(JSON.stringify(r))) } })) });
  const col = { doc: id => ({ set: async r => { docs.set(id, r); subs.forEach(f => f(snap([r]))); } }), onSnapshot: f => { subs.push(f); f(snap([...docs.values()])); } };
  const claude = { use: async n => n === 'db' ? { collection: p => (path = p, col) } : { id: async () => 'me' } }, mk = s => { const b = boot('2026-12-30T10:00:0' + s, {}, { claude }); b.c.window.claude = claude; return b; };
  const a = mk(0), z = mk(1), wait = () => new Promise(r => setTimeout(r, 20));
  a.run(`put('say:s',{text:'secret'});setDay(today(),{am:{s:[1]}})`); z.run(`setDay(today(),{pm:{s:[2]}})`);
  a.c.connect(() => { }); await wait(); z.c.connect(() => { }); await wait();
  assert.equal(path, 'data/users/me'); assert.ok(![...docs.keys()].some(k => k.startsWith('say:')));
  for (const b of [a, z]) { const d = b.run('day(today())'); assert.ok(d.am && d.pm); }
});
test('exercise list: 149 lifts, each with a known measure and muscles', () => {
  const { run } = boot(); assert.equal(run('EXDB.length'), 149); assert.equal(run('new Set(EXDB.map(x=>x[0].toLowerCase())).size'), 149);
  assert.deepEqual(run(`EXDB.filter(([n,u,m])=>!U[u]||!m.every(x=>x==='engine'||MUSCLES.includes(x))).map(x=>x[0])`), []);
});
test('new best needs an earlier session, and compares like with like', () => {
  const b = boot('2027-01-20T10:00:00'); b.run(wk('2027-01-05', 60, 8) + wk('2027-01-12', 60, 8) + wk('2027-01-19', 60, 9)); const nb = d => b.run(`newBests(get('wk:${d}')).map(x=>x.t)`);
  assert.deepEqual(nb('2027-01-05'), []); assert.deepEqual(nb('2027-01-12'), []); assert.deepEqual(nb('2027-01-19'), ['60 kg × 9']); assert.equal(b.run(`volume(get('wk:2027-01-19'))`), 2700);
});
test('only an explicit link closes a task, and only on its date', () => {
  const b = boot(); b.run(`[['a','wk','2026-12-30'],['b','','2026-12-30'],['c','wk','2026-12-31']].forEach(([i,link,date])=>put('task:'+i,{title:'Workout',link,date,rep:'',status:'open',hist:[{date,t:'created'}]}))`);
  assert.equal(b.run(`closeLinked('wk',today())`), 1); assert.deepEqual(b.run(`['a','b','c'].map(i=>get('task:'+i).status)`), ['done', 'open', 'open']);
});

test('warm-ups are kept but never counted, and a routine can hold different sets', () => {
  const b = boot('2027-01-12T17:00:00', { 'change-v3': JSON.stringify({ R: { 'day:2026-12-28': { id: 'day:2026-12-28', k: 'day', u: '1', date: '2026-12-28' } } }) }), S = `[{w:20,r:10,ok:true,t:'w'},{w:60,r:8,ok:true},{w:50,r:9,ok:true,t:'d'}]`;
  assert.deepEqual(b.run(`(()=>{const x={id:'b',u:'kg',lo:5,hi:8,m:['chest'],sets:${S}};return [doneSets(x).length,volume({ex:[x]}),cover([{ex:[x]}]).chest,setsTxt(x)]})()`), [2, 930, 2, '60 kg × 8, 50 kg × 9']);
  b.run(`setCfg('plan',{block:0,days:[{id:'a',n:'A',wd:2,ex:[{id:'b',n:'B',u:'kg',s:4,lo:5,hi:8,r:60,m:['chest'],c:'',sets:[{t:'w',w:20,lo:10,hi:10},{w:60,lo:8,hi:8},{w:null,lo:5,hi:6},{w:null,lo:5,hi:6},{w:null,lo:5,hi:6}]}]}]})`);
  assert.deepEqual(b.run(`startSession('a','2027-01-12').ex[0].sets.slice(0,2)`), [{ w: null, r: null, ok: false, t: 'w', pw: 20, lo: 10, hi: 10 }, { w: null, r: null, ok: false, pw: 60, lo: 8, hi: 8 }]);
  assert.equal(b.run(`startSession('a','2027-02-09').ex[0].sets.map(q=>q.t||'n').join('')`), 'wnn'); // an easy week halves working sets only
  assert.deepEqual(b.run(`(({name,day,ex})=>[name,day,ex])(startSession(null,today()))`), ['Workout', '', []]);
});

test('muscle tiers: need both strength and weeks, survive a changed plan, and follow the records', () => {
  const b = boot('2027-12-30T10:00:00'), chest = () => b.run(`tiers().chest`), day = i => b.run(`addD('2027-01-05',${i * 7})`);
  assert.deepEqual(b.run('tierOf(tiers()).chest'), 0);
  b.run(wk(day(0), 60, 5)); assert.equal(chest().t, 1);
  b.run(wk(day(1), 90, 5)); assert.equal(chest().t, 1, 'one strong week is not enough'); assert.equal(chest().up.toFixed(2), '0.50');
  for (let i = 2; i < 12; i++) b.run(wk(day(i), 60, 5)); assert.equal(chest().t, 3); assert.equal(chest().wk, 12);
  b.run(`put('wk:n',{date:'${day(12)}',day:'',name:'x',start:1,end:2,ex:[{id:'new',n:'New',u:'kg',lo:5,hi:8,r:60,m:['chest'],sets:[{w:20,r:5,ok:true}]},{id:'w',n:'W',u:'kg',lo:5,hi:8,r:60,m:['traps'],sets:[{w:20,r:5,ok:true,t:'w'}]},{id:'c',n:'C',u:'min',lo:5,hi:8,r:60,m:['calves'],sets:[{w:null,r:5,ok:true}]}]})`);
  assert.equal(chest().t, 3, 'a new lift must not lower a tier'); assert.equal(b.run('tiers().traps.t'), 0); assert.equal(b.run('tiers().calves.t'), 0);
  b.run(`del('wk:${day(1)}')`); assert.equal(chest().t, 1, 'a deleted workout still counted');
});
test('muscle tiers: bodyweight and assisted lifts, zero weight, and what a workout moved up', () => {
  const b = boot('2027-12-30T10:00:00'), up = (u, a, z) => b.run(`tiers([${[a, z].map((q, i) => `{date:'2027-01-0${i + 4}',ex:[{id:'x',n:'X',u:'${u}',m:['lats'],sets:[{w:${q[0]},r:${q[1]},ok:true}]}]}`)}]).lats.up`);
  assert.equal(up('assist', [37.5, 6], [0, 6]).toFixed(2), '1.00'); assert.equal(up('bw', [null, 10], [37.5, 10]).toFixed(2), '0.50'); assert.equal(up('kg', [0, 10], [50, 10]), 0); assert.equal(up('kg', [50, 10], [40, 10]), 0);
  b.run(wk('2027-01-05', 60, 5)); assert.deepEqual(b.run(`tierUps(get('wk:2027-01-05')).up`), ['chest']); b.run(wk('2027-01-12', 60, 5)); assert.deepEqual(b.run(`tierUps(get('wk:2027-01-12')).up`), []);
});
