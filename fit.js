// Physique target and fine-tuning: the screen for the daily list and the sheets that edit both.
const splitFine = n => { const i = n.indexOf(', '); return i > 0 ? [n.slice(0, i), n.slice(i + 2)] : [n, '']; };
const daysTxt = d => !d ? 'Every day' : d.length === 5 && !d.includes(0) && !d.includes(6) ? 'Weekdays' : d.length === 2 && d.includes(0) && d.includes(6) ? 'Weekends' : [1, 2, 3, 4, 5, 6, 0].filter(k => d.includes(k)).map(k => WD[k].slice(0, 3)).join(', ');
// The last seven days, ending today: every one can be opened and ticked, so yesterday is never out of reach on a Monday.
const fineWeek = () => `<div class="week dw" role="group" aria-label="Day">${Array.from({ length: 7 }, (_, i) => { const d = addD(today(), i - 6), I = fineItems(d), n = I.filter(x => fineDone(d).includes(x)).length, y = I.length && n === I.length, on = d === S.d; return `<button class="${d === today() ? 'now' : ''} ${on ? 'on' : ''}" data-a="dayGo" data-v="${d}" aria-pressed="${on}" aria-label="${dayName(d)}: ${I.length ? `${n} of ${I.length}` : 'nothing scheduled'}">${fmt(d, { weekday: 'narrow' })}<i class="${y ? 'y' : I.length ? 'pl' : ''}">${y ? icon('check') : `<span class="nu">${n || ''}</span>`}</i></button>`; }).join('')}</div>`;
function fine() {
  const L = fineList(S.d), I = fineItems(S.d), d = fineDone(S.d), n = I.filter(x => d.includes(x)).length, off = L.filter(x => !I.includes(x.n)), H = all('day').filter(x => Object.values(x.fine || {}).some(Boolean)).sort((a, b) => a.date < b.date ? 1 : -1);
  const text = (x, when) => { const [a, b] = splitFine(x.n), s = [esc(b), when && x.d ? daysTxt(x.d) : ''].filter(Boolean).join('. '); return `<span class="g">${esc(a)}${s ? `<br><span class="m s">${s}</span>` : ''}</span>`; };
  return fineWeek() + `<div class="card" style="padding-bottom:4px"><div class="row sp" style="margin-bottom:6px"><div><h3>${dayName(S.d)}</h3><span class="m s nu">${I.length ? `${n} of ${I.length}` : L.length ? 'Nothing scheduled' : 'No items'}</span></div>${btn('fineEdit', L.length ? 'Edit' : 'Set up')}</div>${I.map((k, i) => `<button class="li" data-a="fine" data-v="${i}" aria-pressed="${d.includes(k)}"><span class="ck ${d.includes(k) ? 'on' : ''}">${icon('check')}</span>${text(L.find(x => x.n === k), true)}</button>`).join('')}</div>` +
    (off.length ? lab('Other days') + `<div class="card" style="padding-block:4px">${off.map(x => `<div class="li">${text(x, false)}<span class="m s">${daysTxt(x.d)}</span></div>`).join('')}</div>` : '') +
    (H.length ? lab('History') + `<div class="card" style="padding-block:4px">${H.slice(0, 15).map(x => { const I = fineItems(x.date), k = fineDone(x.date); return `<div class="li"><span class="g">${fmt(x.date)}</span><span class="m s nu">${k.length && k.every(q => I.includes(q)) ? `${k.length} of ${I.length}` : `${k.length} done`}</span></div>`; }).join('')}</div>` : '');
}
// The list being edited is a draft: { n, d, o } where o is the wording it had, so today's tick can follow a rename.
const fOrder = () => { const o = [...document.querySelectorAll('#dr .dr')].map(e => +e.dataset.k); if (o.length === S.draft.length) S.draft = o.map(k => S.draft[k]); };
const fSheet = () => modal('Edit list', `<div id="dr">${S.draft.map((x, i) => { const [a, b] = splitFine(x.n); return `<div class="li dr" data-k="${i}"><button class="g" data-a="fItem" data-v="${i}" style="min-height:44px">${esc(a)}<br><span class="m s">${[esc(b), daysTxt(x.d)].filter(Boolean).join('. ')}</span></button><button class="ic" data-drag aria-label="Move ${esc(a)}. Use the up and down arrow keys.">${icon('drag')}</button></div>`; }).join('') || '<p class="m" style="margin:14px 0">No items</p>'}</div>${btn('fItem', 'Add item', -1, 'w')}`, btn('close', 'Cancel') + btn('fineSave', 'Save', '', 'p'));

/* ---------- physique target ---------- */
const FOCUS = { 'V-taper': ['lats', 'side delts', 'rear delts'], Chest: ['chest', 'front delts'], Back: ['lats', 'mid back', 'traps'], Shoulders: ['front delts', 'side delts', 'rear delts'], Arms: ['biceps', 'triceps', 'forearms'], Core: ['abs', 'obliques'], Legs: ['quads', 'hamstrings', 'glutes', 'calves'] };
const focusOf = pri => Object.keys(FOCUS).find(k => FOCUS[k].length === pri.length && FOCUS[k].every(m => pri.includes(m)));
const pick = (a, v, on, t) => `<button class="chip ${on ? 'on' : ''}" data-a="${a}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
function targetRows() {
  const { pri, reg } = S.form, f = focusOf(pri);
  return `<div class="chips" role="group" aria-label="Focus">${Object.keys(FOCUS).map(k => pick('pFocus', k, k === f, k)).join('')}</div>
  <div class="row sp" style="margin-top:20px"><h3>Muscles</h3><span class="m s nu">${pri.length} selected</span></div>${Object.entries(REGIONS).map(([r, L]) => { const on = L.filter(m => pri.includes(m)); return `<div class="tr"><button class="row" data-a="pReg" data-v="${r}" aria-expanded="${reg === r}"><span class="g">${r}</span><span class="s ${on.length ? 'hit' : 'm'}">${on.map(cap).join(', ') || 'None'}</span>${icon(reg === r ? 'up1' : 'down', 'nx')}</button>${reg === r ? `<div class="chips" role="group" aria-label="${r}">${L.map(m => pick('pMus', m, pri.includes(m), cap(m))).join('')}</div>` : ''}</div>`; }).join('')}`;
}
function targetDraw(a, v) { S.touched = true; const y = $('#md').scrollTop; reshape(() => $('#tg').innerHTML = targetRows()); $('#md').scrollTop = y; $(`#tg [data-a="${a}"][data-v="${v}"]`)?.focus({ preventScroll: true }); }

const FIT = {
  phys: () => { const p = cfg('phys', today(), {}); S.form = { pri: [...(p.pri || [])], reg: null }; modal('Target', `<div id="tg" style="margin-top:14px">${targetRows()}</div>${area('fd', 'Notes', p.desc, 'maxlength="2000" style="min-height:76px"')}${(get('cfg:phys')?.versions.length || 0) > 1 ? `<div style="margin-top:8px">${link('physOld', 'Earlier targets')}</div>` : ''}`, btn('close', 'Cancel') + btn('physSave', 'Save', '', 'p')); },
  pFocus: v => { const f = S.form; f.pri = focusOf(f.pri) === v ? [] : [...FOCUS[v]]; targetDraw('pFocus', v); },
  pReg: v => { const t = S.touched; S.form.reg = S.form.reg === v ? null : v; targetDraw('pReg', v); S.touched = t; },
  pMus: v => { const f = S.form, i = f.pri.indexOf(v); i < 0 ? f.pri.push(v) : f.pri.splice(i, 1); targetDraw('pMus', v); },
  physSave: () => { setCfg('phys', { desc: val('fd'), pri: S.form.pri }); close(); render(); saved('Target saved.'); },
  physOld: () => leave(() => modal('Earlier targets', get('cfg:phys').versions.slice(0, -1).reverse().map(v => { const pri = v.val.pri || []; return `<div class="li"><span class="g"><span class="m s">From ${fmt(v.from, { day: 'numeric', month: 'short', year: 'numeric' })}</span><br>${focusOf(pri) || pri.map(cap).join(', ') || 'No muscles'}${v.val.desc ? `<br><span class="m s pre">${esc(v.val.desc)}</span>` : ''}</span></div>`; }).join(''))),
  fine: v => { const n = fineItems(S.d)[v], f = { ...day(S.d).fine }; f[n] = f[n] ? 0 : Date.now(); setDay(S.d, { fine: f }); if (fineItems(S.d).every(x => fineDone(S.d).includes(x)) && closeLinked('fine', S.d)) toast('Linked task done.'); redraw(); },
  fineEdit: () => { S.draft = fineList(today()).map(x => ({ n: x.n, d: x.d, o: x.n })); S.draft0 = JSON.stringify(S.draft); fSheet(); },
  fItem: v => {
    if (+v < 0 && S.draft.length >= 30) return err('30 items at most.'); fOrder(); const i = +v < 0 ? -1 : [...document.querySelectorAll('#dr .dr')].findIndex(e => e.dataset.k === v), x = S.draft[i], [a, b] = splitFine(x?.n || ''), d = x?.d || null; S.form = { i };
    modal(i < 0 ? 'Add item' : 'Edit item', field('fnm', 'Name', a, 'maxlength="80" autocomplete="off"') + field('fam', 'Sets, reps or time', b, 'maxlength="80" autocomplete="off"') + `<p class="m s" style="margin:18px 0 0">Days</p><div class="wd" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map(k => { const on = !d || d.includes(k); return `<button class="chip ${on ? 'on' : ''}" data-a="chip" data-v="${k}" aria-pressed="${on}" aria-label="${WD[k]}">${WD[k].slice(0, 2)}</button>`; }).join('')}</div>${i < 0 ? '' : `<button class="t" data-a="fDel" style="color:var(--warn)">Delete item</button>`}`, btn('fBack', 'Back') + btn('fDone', 'Done', '', 'p'));
  },
  fDone: () => {
    const { i } = S.form, a = val('fnm'), b = val('fam'), d = chips().map(Number), n = b ? `${a}, ${b}` : a; if (!a) return err('Enter a name.'); if (!d.length) return err('Choose at least one day.');
    if (S.draft.some((x, k) => k !== i && x.n.toLowerCase() === n.toLowerCase())) return err('That item is already in the list.');
    const x = { n, d: d.length === 7 ? null : d }; if (i < 0) S.draft.push(x); else S.draft[i] = { ...S.draft[i], ...x }; fSheet();
  },
  fBack: () => S.touched ? leave(fSheet) : fSheet(), fDel: () => { S.draft.splice(S.form.i, 1); fSheet(); },
  fineSave: () => {
    fOrder(); const L = S.draft, T = today(), f = { ...day(T).fine }, moved = L.filter(x => x.o && x.o !== x.n && f[x.o]); moved.forEach(x => { f[x.n] = f[x.o]; f[x.o] = 0; });
    setCfg('fine', L.map(x => x.d ? { n: x.n, d: x.d } : x.n)); if (moved.length) setDay(T, { fine: f }); close(); render(); saved('List saved.');
  }
};
