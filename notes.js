// Notes: a list, an editor that saves as you type, search, pins and Recently deleted. Laid out like Apple Notes.
// A note is a `say:` record, so it never syncs. Text is plain lines: the first is the title, "- [ ] " and "- [x] " are checklist lines.
const noteAt = n => [n.ed, n.at].find(x => x && !isNaN(Date.parse(x))) || n.date + 'T12:00:00';
const noteDay = n => iso(new Date(noteAt(n)));
const byEdit = (a, b) => Date.parse(noteAt(b)) - Date.parse(noteAt(a));
const notesIn = bin => all('say').filter(n => !!n.bin === bin).sort(byEdit);
const TODO = /^- \[([ x])\] /;
const noteLines = n => n.text.split('\n').map(x => x.replace(TODO, '').trim()).filter(Boolean);
const oldMarks = n => [n.mood, n.tags, n.ctx].filter(Boolean).join(', '); // from the form this replaced
const clock = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
function noteGroup(n) {
  const d = noteDay(n), k = diffD(today(), d);
  return n.pin ? 'Pinned' : k <= 0 ? 'Today' : k === 1 ? 'Yesterday' : k <= 7 ? 'Previous 7 days' : k <= 30 ? 'Previous 30 days' : d.slice(0, 4) === today().slice(0, 4) ? fmt(d, { month: 'long' }) : d.slice(0, 4);
}
const noteWhen = n => { const d = noteDay(n), k = diffD(today(), d); return k <= 0 ? clock(noteAt(n)) : k === 1 ? 'Yesterday' : k < 7 ? fmt(d, { weekday: 'long' }) : fmt(d, { day: '2-digit', month: '2-digit', year: 'numeric' }); };
const noteRow = (n, bin) => {
  const [t, ...more] = noteLines(n), id = esc(n.id);
  return `<div class="li sw"><button class="nr" data-a="${bin ? 'noteOld' : 'noteOpen'}" data-v="${id}"><strong>${esc((t || 'New note').slice(0, 120))}</strong><span class="m s">${noteWhen(n)}<span class="sn">${esc((more.join(' ') || 'No additional text').slice(0, 120))}</span></span></button>${bin ? '' : `<button class="sb" data-a="notePin" data-v="${id}">${icon('pin')}${n.pin ? 'Unpin' : 'Pin'}</button><button class="sb del" data-a="noteBin" data-v="${id}">${icon('bin')}Delete</button>`}</div>`;
};
function noteList() {
  const bin = S.notes === 'bin', words = (S.nq || '').toLowerCase().split(/\s+/).filter(Boolean);
  const L = notesIn(bin).filter(n => { const t = (n.text + ' ' + oldMarks(n)).toLowerCase(); return words.every(w => t.includes(w)); });
  if (!L.length) return `<p class="m nn">${words.length ? 'No results' : 'No notes'}</p>`;
  if (!bin) L.sort((a, b) => !!b.pin - !!a.pin);
  const groups = new Map(); L.slice(0, S.nl || 50).forEach(n => { const g = noteGroup(n); groups.set(g, [...(groups.get(g) || []), n]); });
  return [...groups].map(([g, a]) => `${lab(g)}<div class="card nc">${a.map(n => noteRow(n, bin)).join('')}</div>`).join('') + (L.length > (S.nl || 50) ? link('noteMoreRows', `Show more, ${L.length - (S.nl || 50)} left`) : '');
}
const round = (a, i, label, cls = '', extra = '') => `<button class="ic ${cls}" data-a="${a}" aria-label="${label}" ${extra}>${icon(i)}</button>`;
function notesPage() {
  const bin = S.notes === 'bin', n = notesIn(bin).length;
  return `<div class="nb">${round('noteBack', 'prev', bin ? 'Notes' : 'Home')}<span class="g"></span>${bin ? n ? btn('noteEmpty', 'Delete all') : '' : notesIn(true).length ? round('noteBinned', 'bin', 'Recently deleted') : ''}</div>
  <h1>${bin ? 'Recently deleted' : 'Notes'}</h1><p class="m" style="margin-top:4px">${plural(n, 'note')}, on this device only</p>
  ${n > 1 || S.nq ? `<label class="srch">${icon('find')}<input id="nq" data-i="nq" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search" aria-label="Search notes" value="${esc(S.nq || '')}"></label>` : ''}<div id="nl">${noteList()}</div>${bin ? '' : `<button class="fb glass" data-a="noteNew" aria-label="New note">${icon('compose')}</button>`}`;
}
const drawNote = t => t.split('\n').map(l => { const m = l.match(TODO), s = m ? l.slice(6) : l; return `<div${m ? ` class="todo${m[1] === 'x' ? ' done' : ''}"` : ''}>${esc(s) || '<br>'}</div>`; }).join('');
function notePage() {
  const n = S.note === 'new' ? null : get(S.note), at = n ? noteAt(n) : new Date().toISOString(), marks = n ? oldMarks(n) : '';
  return `<div class="nb">${round('noteBack', 'prev', 'Notes')}<span class="g"></span>${round('noteDone', 'check', 'Done', 'nd')}${round('noteTodo', 'todo', 'Checklist')}${round('noteMore', 'more', 'More', '', n ? '' : 'id="nm" disabled')}</div>
  <p class="m s" style="text-align:center">${fmt(iso(new Date(at)), { day: 'numeric', month: 'long', year: 'numeric' })} at ${clock(at)}${marks ? `<br>${esc(marks)}` : ''}</p>
  <div class="ed" id="ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note" spellcheck="true">${drawNote(n?.text || '')}</div>`;
}

/* ---------- reading the editor back into plain lines ---------- */
function readNote(root) {
  const out = [], block = n => n.nodeType === 1 && /^(DIV|P|LI|UL|OL|H\d|BLOCKQUOTE|PRE)$/.test(n.tagName);
  (function walk(e, pre) {
    let open = false; if (!e.childNodes.length && e !== root) out.push(pre);
    e.childNodes.forEach(c => {
      if (block(c)) { walk(c, c.classList.contains('todo') ? `- [${c.classList.contains('done') ? 'x' : ' '}] ` : pre); open = false; }
      else if (c.nodeName === 'BR') { if (!open) out.push(pre); open = false; }
      else if (c.textContent) { if (!open) { out.push(pre); open = true; } out[out.length - 1] += c.textContent.replace(/\u00a0/g, ' '); }
    });
  })(root, '');
  return out.join('\n');
}
let noteT = 0;
const noteSoon = () => { clearTimeout(noteT); noteT = setTimeout(noteFlush, 250); };
function noteFlush() {
  clearTimeout(noteT); const e = $('#ed'); if (!e || !S.note) return;
  const text = readNote(e), now = new Date().toISOString();
  if (S.note === 'new') {
    if (!text.trim()) return;
    S.note = 'say:' + uid(); put(S.note, { text, date: today(), at: now, ed: now }); S.nb = true; if ($('#nm')) $('#nm').disabled = false;
  } else {
    const r = get(S.note); if (!r || r.text === text) return;
    // One earlier version for each time the note is opened and changed.
    const revs = S.nb || !r.text.trim() ? r.revs || [] : [...(r.revs || []), { text: r.text, at: r.ed || r.u }].slice(-20);
    S.nb = true; put(r.id, { ...r, text, revs, ed: now });
  }
  if (!storeOK) saved('');
}
function noteLeave() {
  noteFlush(); const r = S.note && S.note !== 'new' ? get(S.note) : null; S.note = null;
  if (!r || r.text.trim()) return;
  if (S.n0?.trim()) { put(r.id, { ...r, text: S.n0, bin: new Date().toISOString() }); toast('Moved to Recently deleted.'); } else del(r.id); // emptied, so nothing is lost without a way back
}
function openNote(id) { S.ny = S.note || !S.notes ? 0 : scrollY; S.notes = S.notes || 'list'; S.note = id; S.n0 = get(id)?.text ?? null; S.nb = false; render(); scrollTo(0, 0); }

/* ---------- typing ---------- */
const caret = (e, end) => { const r = document.createRange(), s = getSelection(); r.selectNodeContents(e); r.collapse(!end); s.removeAllRanges(); s.addRange(r); };
function noteLine() {
  const e = $('#ed'), s = getSelection(); if (!e || !s.rangeCount || !e.contains(s.anchorNode)) return null;
  let n = s.anchorNode; if (n === e) n = e.childNodes[Math.min(s.anchorOffset, e.childNodes.length - 1)]; while (n && n.parentNode !== e) n = n.parentNode; return n?.nodeName === 'DIV' ? n : null;
}
const atStart = l => { const s = getSelection(), r = document.createRange(); if (!s.isCollapsed) return false; r.selectNodeContents(l); r.setEnd(s.anchorNode, s.anchorOffset); return !r.toString(); };
document.addEventListener('beforeinput', e => {
  if (e.target.id !== 'ed') return; const t = e.inputType, l = noteLine();
  if (t.startsWith('format') || t === 'insertFromDrop') return e.preventDefault(); // plain text only
  if (l?.classList.contains('todo') && (t === 'insertParagraph' && !l.textContent || t === 'deleteContentBackward' && atStart(l))) { e.preventDefault(); l.className = ''; noteSoon(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'nq') { S.nq = e.target.value; S.nl = 50; $('#nl').innerHTML = noteList(); }
  if (e.target.id !== 'ed') return; const ed = e.target;
  if (!ed.querySelector('div')) { const t = ed.textContent; ed.innerHTML = drawNote(t); caret(ed.lastElementChild, true); } // everything was deleted, or the browser dropped the line wrapper
  if (e.inputType === 'insertParagraph') { const l = noteLine(); if (l && !l.textContent) l.classList.remove('done'); }
  noteSoon();
});
document.addEventListener('paste', e => { if (!e.target.closest?.('#ed')) return; e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')); });
const circle = e => { const l = e.target.closest?.('#ed .todo'); return l && e.clientX - l.getBoundingClientRect().left < 40 ? l : null; };
// The keyboard stays as it is when a circle or a button above the note is tapped.
document.addEventListener('mousedown', e => { if (circle(e) || e.target.closest('[data-a=noteTodo],[data-a=noteDone]')) e.preventDefault(); });
document.addEventListener('click', e => { const l = circle(e); if (l) { l.classList.toggle('done'); noteFlush(); } });
document.addEventListener('focusout', e => { if (e.target.id === 'ed') noteFlush(); });
addEventListener('pagehide', noteFlush);
document.addEventListener('visibilitychange', () => { if (document.hidden) noteFlush(); });

const NOTES = {
  notes: () => { S.notes = 'list'; S.nq = ''; S.nl = 50; render(); scrollTo(0, 0); },
  noteNew: () => { openNote('new'); const e = $('#ed'); e.focus({ preventScroll: true }); caret(e.firstElementChild); },
  noteOpen: v => { if (byId(v)) openNote(v); },
  noteBack: () => { if (S.note) { noteLeave(); render(); return scrollTo(0, S.ny || 0); } S.notes = S.notes === 'bin' ? 'list' : null; S.nq = ''; render(); scrollTo(0, 0); },
  noteBinned: () => { S.notes = 'bin'; S.nq = ''; S.nl = 50; render(); scrollTo(0, 0); },
  noteMoreRows: () => { S.nl += 100; redraw(); },
  noteDone: () => $('#ed').blur(),
  noteTodo: () => {
    const e = $('#ed'); let l = noteLine();
    if (!l) { l = e.lastElementChild; if (l.textContent || l === e.firstElementChild) { l = document.createElement('div'); l.innerHTML = '<br>'; e.append(l); } l.className = 'todo'; e.focus({ preventScroll: true }); caret(l, true); l.scrollIntoView({ block: 'nearest' }); return noteSoon(); }
    const s = getSelection(), hit = [...e.children].filter(x => s.containsNode(x, true)), L = hit.length ? hit : [l], on = !L.every(x => x.classList.contains('todo'));
    L.forEach(x => x.className = on ? x.className || 'todo' : ''); noteSoon();
  },
  noteMore: () => { noteFlush(); const r = byId(S.note); if (r) modal('Note', [['notePin', r.pin ? 'Unpin' : 'Pin', 'pin'], ['noteCopy', 'Copy', 'copy'], ...(r.revs?.length ? [['revs', plural(r.revs.length, 'earlier version'), 'clock']] : []), ['noteBin', 'Delete', 'bin']].map(([a, n, i]) => `<button class="li" data-a="${a}" data-v="${esc(r.id)}" style="min-height:52px${a === 'noteBin' ? ';color:var(--warn)' : ''}">${icon(i)}<span class="g">${n}</span></button>`).join('')); },
  notePin: v => { const r = byId(v); if (!r) return; put(v, { ...r, pin: !r.pin }); close(); redraw(); toast(r.pin ? 'Unpinned.' : 'Pinned.'); },
  noteCopy: async v => { const t = byId(v)?.text; if (t == null) return; try { await navigator.clipboard.writeText(t); close(); toast('Copied.'); } catch { err('Copying was blocked.'); } },
  noteBin: v => { noteFlush(); const r = byId(v); if (!r) return; S.note = null; put(v, { ...r, bin: new Date().toISOString() }); close(); redraw(); toast('Moved to Recently deleted.'); },
  noteOld: v => { const r = byId(v); if (r) modal(esc(noteLines(r)[0] || 'Note'), `<p class="m s">${when(noteAt(r))}</p><p class="pre" style="margin-top:12px">${esc(r.text)}</p>`, btn('noteKill', 'Delete', v) + btn('noteKeep', 'Restore', v, 'p')); },
  noteKeep: v => { const r = byId(v); if (!r) return; const { bin, ...x } = r; put(v, x); close(); if (!notesIn(true).length) S.notes = 'list'; redraw(); toast('Restored.'); },
  noteKill: v => sure('Delete this note?', 'It exists only on this device, so this cannot be undone unless you have a backup.', 'recDel', v, 'Delete'),
  noteEmpty: () => sure(`Delete ${plural(notesIn(true).length, 'note')}?`, 'They exist only on this device, so this cannot be undone unless you have a backup.', 'noteEmptyGo', '', 'Delete all'),
  noteEmptyGo: () => { notesIn(true).forEach(n => del(n.id)); S.notes = 'list'; close(); render(); scrollTo(0, 0); toast('Deleted.'); }
};
