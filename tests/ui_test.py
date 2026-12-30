"""Phone-sized browser tests: python tests/ui_test.py  (needs playwright). Groups run in parallel."""
import json, os, re, sys, threading, traceback
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SHOTS')

class App:
    def __init__(s, pw, url, now='2026-12-30T17:00:00', width=375):
        s.b = pw.chromium.launch(); s.c = s.b.new_context(viewport={'width': width, 'height': 812}, has_touch=True, is_mobile=True, accept_downloads=True)
        s.p = s.c.new_page(); s.errors = []; s.p.on('pageerror', lambda e: s.errors.append(str(e))); s.p.on('console', lambda m: m.type == 'error' and 'favicon' not in (m.location or {}).get('url', '') and s.errors.append(m.text))
        s.p.set_default_timeout(5000); s.p.clock.install(time=now); s.p.goto(url)
    def a(s, act, v=None, root=''): s.p.locator(f'{root} [data-a="{act}"]' + (f'[data-v="{v}"]' if v is not None else '')).first.click()
    def md(s, act, v=None): s.a(act, v, '#md')
    def js(s, e): return s.p.evaluate(e)
    def text(s, q='#app'): return s.p.inner_text(q)
    def reload(s): s.p.reload()
    def shot(s, n):
        if SHOTS: s.p.wait_for_timeout(50); s.p.screenshot(path=f'{SHOTS}/{n}.png', full_page=True)
    def fits(s, n): assert s.js('document.documentElement.scrollWidth<=innerWidth'), f'{n} is wider than the screen'
    def done(s): assert not s.errors, s.errors; s.b.close()

def workout(pw, url):
    t = App(pw, url); p = t.p
    t.a('tab', 'body'); assert 'Today' in t.text('#app .rc') and 'Push' in t.text('#app .rc'); t.shot('body'); t.a('start', 'push')
    t.a('tick', '0:0'); assert 'Enter the reps' in t.text('#toast')
    p.fill('#w0-0', '62,5'); p.fill('#r0-0', '8'); t.reload()
    assert p.input_value('#w0-0') == '62.5' and p.input_value('#r0-0') == '8', 'typed values lost on reload'
    t.a('tick', '0:0'); assert p.locator('#rest').is_visible(); p.clock.run_for(3000); assert t.text('#rt') in ('1:58', '1:57', '1:56'), t.text('#rt')
    assert t.text('#vol') == '500 kg' and t.text('#setn') == '1' and re.match(r'0:0\d', t.text('#dur')), t.text('.st')
    t.shot('logger'); small = t.js("[...document.querySelectorAll('#app button,#app input')].filter(e=>e.offsetParent&&e.offsetHeight<39.5).map(e=>e.outerHTML.slice(0,90))"); assert not small, small; t.reload(); assert p.locator('#rest').is_visible(), 'timer lost on reload'
    t.a('rest-'); p.clock.fast_forward(125000); p.clock.run_for(600); assert t.text('#rt') == 'Rest over'
    for i in (1, 2, 3): t.a('tick', f'0:{i}')  # filled from the set above
    assert t.js("active().ex[0].sets.every(s=>s.ok&&s.w===62.5&&s.r===8)")
    assert not p.locator('#nav').is_visible(); t.a('tab', 'home'); assert 'In progress, 4 of 16 sets' in t.text() and p.locator('#nav').is_visible(); t.a('goBody', 'workout')
    p.fill('#r0-3', ''); assert t.js("active().ex[0].sets[3].ok") is False and t.text('#setn') == '3', 'emptied set still logged'
    p.fill('#r0-3', '8'); t.a('tick', '0:3'); assert t.js("active().ex[0].sets[3].ok") is True; t.a('tick', '0:3'); assert t.js("active().ex[0].sets[3].ok") is False; t.a('tick', '0:3')
    p.fill('#w1-0', '40'); t.a('tick', '1:0'); assert 'reps' in t.text('#toast'); p.fill('#r1-0', '9'); t.a('tick', '1:0')
    # add a set, delete it by swiping, and by its menu
    t.a('addSet', '1'); assert t.js('active().ex[1].sets.length') == 4; t.js("document.querySelectorAll('#app .xc')[1].querySelectorAll('.sw')[3].scrollLeft=99"); t.a('setDel', '1:3'); assert t.js('active().ex[1].sets.length') == 3
    # a warm-up is kept but not counted
    t.a('setMenu', '1:0'); t.shot('set-menu'); t.md('setType', '1:0:w'); assert t.js("active().ex[1].sets[0].t") == 'w' and t.text('#setn') == '4' and t.text('[data-set="1:0"] .tag') == 'W' and t.text('[data-set="1:1"] .tag') == '1'
    assert p.get_attribute('#r1-1', 'placeholder') == '8-10', 'a warm-up filled a working set'; t.a('setMenu', '1:0'); t.md('setType', '1:0:')
    p.fill('[data-i=xnote][data-v="0"]', 'Felt heavy'); t.a('exRest', '1'); t.md('exRestGo', '1:60'); assert t.js('active().ex[1].r') == 60
    # no rest before a drop set
    t.a('rest0') if p.locator('#rest').is_visible() else None; t.a('setMenu', '1:2'); t.md('setType', '1:2:d'); t.a('tick', '1:1'); assert not p.locator('#rest').is_visible(), 'rest started before a drop set'; t.a('tick', '1:1'); t.a('setMenu', '1:2'); t.md('setType', '1:2:')
    t.fits('logger'); t.a('finish'); assert 'not logged' in t.text('#md'); p.fill('#wkmin', '50'); p.fill('#wknote', 'Good one'); t.shot('save'); t.md('finishGo'); assert 'Felt heavy' in t.text('#md') and '50 min' in t.text('#md') and 'Good one' in t.text('#md'), t.text('#md'); t.md('close')
    assert 'Push logged today' in t.text() and not t.js('!!active()'); t.reload(); assert t.js('sessions().length') == 1
    # the original bug: the next days must open unlocked
    p.clock.set_system_time('2027-01-01T17:00:00'); t.reload(); t.a('tab', 'body'); assert 'Upper' in t.text('#app .rc') and 'Today' in t.text('#app .rc')
    p.clock.set_system_time('2027-01-05T17:00:00'); t.reload(); t.a('tab', 'body'); t.a('start', 'push')
    assert p.get_attribute('#w0-0', 'placeholder') == '62.5' and '62.5 × 8' in t.text('[data-set="0:0"]') and 'op of the range' in t.text() and p.input_value('[data-i=xnote][data-v="0"]') == ''
    t.a('prev', '0:0'); assert p.input_value('#w0-0') == '62.5'; t.a('tick', '0:0'); assert t.js('active().ex[0].sets[0].w') == 62.5
    p.fill('#w0-1', '70'); p.fill('#r0-1', '8'); t.a('tick', '0:1'); assert 'New best: 70 kg × 8' in t.text('#toast'); t.a('finish'); t.md('finishGo'); assert 'New bests' in t.text('#md'); t.md('close')
    t.a('lifts'); t.md('lift', 'bench'); assert '70' in t.text('#md'); t.shot('chart'); p.locator('#md [data-a=tip]').last.click(); assert '70 kg × 8' in t.text('#tip'); t.md('close')
    # edit an old one, change its date, delete
    t.a('wkView', None, '#app .lab ~ .card'); t.md('wkEdit'); assert not p.locator('#nav').is_visible(); p.fill('#w0-0', '60'); p.fill('#wkdate', '2027-01-04'); p.locator('#wkdate').dispatch_event('change'); t.shot('edit-saved'); t.a('closeEdit')
    assert t.js("sessions()[0].ex[0].sets[0].w===60&&sessions()[0].date==='2027-01-04'") and p.locator('#nav').is_visible()
    t.a('wkView', None, '#app .lab ~ .card'); t.md('wkDel'); t.md('wkDelGo'); assert t.js('sessions().length') == 1
    t.a('tab', 'home'); assert 'Workouts' in t.text(); t.a('tab', 'body')
    # discard, and an empty workout built as it goes, saved as a routine
    t.a('start', 'legs'); t.a('discard'); t.md('wkDelGo'); assert not t.js('!!active()')
    t.a('startEmpty'); assert 'No exercises' in t.text(); t.a('finish'); assert 'at least one set' in t.text('#toast'); t.a('addEx'); t.md('exAdd'); assert 'Choose an exercise' in t.text('#err'); t.md('exPick', 'bench'); p.fill('#xq', 'push-up'); t.md('exPick', 'lib-push-up'); t.md('exAdd')
    assert p.get_attribute('#w0-0', 'placeholder') == '62.5'; t.a('tick', '0:0'); p.fill('#r1-0', '20'); t.a('tick', '1:0'); t.a('finish'); p.fill('#wkname', 'Hotel <b>'); t.md('finishGo'); assert 'Hotel <b>' in t.text('#md') and 'Update' not in t.text('#md'); t.md('close')
    t.a('wkView', None, '#app .lab ~ .card'); t.md('wkRoutine'); assert p.input_value('#rn') == 'Hotel <b>'; t.a('rSave'); assert t.js("plan(today()).days.at(-1).ex.map(x=>x.id).join()") == 'bench,lib-push-up'; t.done()

def plan(pw, url):
    t = App(pw, url); p = t.p; t.a('tab', 'body'); ids = lambda i=1: t.js(f"plan(today()).days[{i}].ex.map(x=>x.id).join()")
    t.a('rMenu', 'push'); t.shot('routine-menu'); t.md('rEdit'); assert not p.locator('#nav').is_visible(); t.shot('routine'); t.fits('routine')
    # leaving with changes asks first
    t.a('addSet', '0'); t.a('rBack'); assert 'not saved' in t.text('#md'); t.md('close'); p.fill('#h0-0', ''); t.a('rSave'); assert 'low to high' in t.text('#toast'); p.fill('#h0-0', '8')
    t.a('addEx'); p.fill('#xq', 'zzz'); assert 'No matches' in t.text('#hits'); t.md('exNew'); assert p.input_value('#xn') == 'zzz'; p.fill('#xn', 'Dips <b>'); t.md('chip', 'chest'); t.md('exSave'); assert 'Dips <b>' in t.text()
    # order by dragging, and by keyboard
    t.a('exMenu', '5'); t.md('exOrder'); p.wait_for_timeout(500); h = p.locator('#dr [data-drag]').nth(5).bounding_box(); y = h['y'] + 20; p.mouse.move(h['x'] + 20, y); p.mouse.down(); p.mouse.move(h['x'] + 20, y - 40, steps=4); p.mouse.move(h['x'] + 20, y - 80, steps=4); t.shot('drag'); p.mouse.up()
    assert 'Dips' in t.text('#dr .dr:nth-child(5)'), t.text('#dr'); p.locator('#dr [data-drag]').nth(0).press('ArrowDown'); t.md('drDone')
    # a superset, then a warm-up with a weight
    t.a('exMenu', '2'); t.md('exPair'); t.md('exPairGo', '2:3'); assert t.js("S.rt.d.ex.map(x=>x.id+(x.ss?'+':'')).join()").startswith('inclinem,bench,fly+,vbar,x'), t.js("S.rt.d.ex.map(x=>x.id+(x.ss?'+':'')).join()")
    t.a('exMenu', '3'); t.md('exSplit'); assert not t.js("S.rt.d.ex.some(x=>x.ss)"); t.a('exMenu', '2'); t.md('exPair'); t.md('exPairGo', '2:3')
    t.a('setMenu', '1:0'); t.md('setType', '1:0:w'); p.fill('#w1-0', '40'); p.fill('[data-i=rtc][data-v="1"]', 'Slow'); t.a('exMenu', '5'); t.md('exSwap'); p.fill('#xq', 'lateral raise'); t.md('exPick', 'lat')
    # its day belongs to another routine: swap
    t.a('rWd', '1'); t.a('rSave'); assert 'Pull is on Monday' in t.text('#md'); t.md('rSwap'); assert t.js("plan(today()).days.slice(0,2).map(d=>d.wd).join()") == '3,1'
    x = t.js("plan(today()).days[1].ex[1]"); assert (x['s'], x['c'], x['sets'][0]) == (4, 'Slow', {'t': 'w', 'w': 40, 'lo': 5, 'hi': 8}), x
    assert ids().startswith('inclinem,bench,fly,vbar,x') and ids().endswith(',lat') and 'sets' not in t.js("plan(today()).days[1].ex[0]")
    assert t.js("plan('2026-12-29').days[1].ex[0].id") == 'bench', 'history was rewritten'
    t.a('start', 'push'); assert p.get_attribute('#w1-0', 'placeholder') == '40' and t.text('[data-set="1:0"] .tag') == 'W' and 'Superset' in t.text(); t.a('discard'); t.md('wkDelGo')
    # the routine follows a workout only when asked
    t.a('start', 'pull'); t.a('addSet', '1'); t.a('exMenu', '3'); t.md('exDel'); p.fill('#w1-0', '50'); p.fill('#r1-0', '9'); t.a('tick', '1:0'); t.a('finish'); t.md('finishGo'); m = t.text('#md'); assert 'Lat pulldown: 4 to 5 sets' in m and 'Hammer curl removed' in m, m; t.shot('update')
    was = ids(0); t.js("window.K=JSON.stringify(plan(today()))"); t.md('rKeep'); t.md('close'); assert t.js("JSON.stringify(plan(today()))===K"); t.js("A.wkDelGo(sessions()[0].id)")
    t.a('start', 'pull'); t.a('addSet', '1'); t.a('exMenu', '3'); t.md('exDel'); p.fill('#w1-0', '50'); p.fill('#r1-0', '9'); t.a('tick', '1:0'); t.a('finish'); t.md('finishGo'); t.md('rFollow'); t.md('close'); assert ids(0) == was.replace('hammer,', '') and t.js("plan(today()).days[0].ex[1].s") == 5
    # new, copy, order, delete
    t.a('rNew'); t.a('rSave'); assert 'Enter a title' in t.text('#toast'); p.fill('#rn', 'Arms'); t.a('addEx'); t.md('exPick', 'preacher'); t.md('exAdd'); t.a('rSave'); assert t.js("plan(today()).days.length") == 6 and 'Arms' in t.text()
    i = t.js("plan(today()).days[5].id"); t.a('rMenu', i); t.md('rCopy'); assert t.js("plan(today()).days.map(d=>d.n).join()").endswith('Arms,Arms copy'); t.a('rMenu', i); t.md('rOrder'); p.locator('#dr [data-drag]').nth(5).press('ArrowUp'); t.md('drDone'); assert t.js("plan(today()).days.map(d=>d.n).join()").endswith('Arms,Legs,Arms copy')
    t.a('rMenu', i); t.md('rDel'); t.md('rDelGo'); assert t.js("plan(today()).days.length") == 6 and t.js('sessions().length') == 1
    # block change only on approval
    t.js("setCfg('plan',{block:0,days:PLAN.map(d=>d.id==='push'?{...d,ex:d.ex.map(x=>x.id==='bench'?{...x,sets:[{t:'w',w:20,lo:5,hi:8},...Array.from({length:4},()=>({w:null,lo:5,hi:8}))]}:x)}:d)})")
    p.clock.set_system_time('2027-03-29T09:00:00'); t.reload(); t.a('tab', 'body'); assert 'New block: Strength' in t.text(); t.a('block'); assert 'Pull-up negative' in t.text('#md'); t.shot('block'); t.md('close'); assert t.js('plan(today()).block') == 0
    t.a('block'); t.md('blockGo'); assert t.js("plan(today()).block===1&&plan(today()).days[0].ex[0].id==='pullneg'&&plan('2027-03-28').days[0].ex[0].id==='pullup'") and 'New block' not in t.text()
    assert t.js("plan(today()).days[1].ex[0].sets.map(q=>(q.t||'')+q.hi).join()") == 'w8,6,6,6,6,6'
    for d in ('2027-06-28', '2027-09-27'): p.clock.set_system_time(d + 'T09:00:00'); t.reload(); t.a('tab', 'body'); t.a('block'); t.md('blockGo')
    assert t.js("plan(today()).days[1].ex.map(x=>x.id).slice(0,2).join()") == 'bench,inclinem' and t.js("readBackup(backupText()).length") > 1; t.done()

def fit(pw, url):
    """The physique target and the fine-tuning list."""
    t = App(pw, url); p = t.p; t.a('tab', 'body'); t.a('bodyTab', 'phys'); t.a('phys'); t.md('pReg', 'Back'); t.md('close'); assert not p.locator('#mb').is_visible(), 'opening a row counted as a change'
    t.a('phys'); t.md('pFocus', 'V-taper'); t.md('pFocus', 'Arms'); assert '3 selected' in t.text('#md'); p.keyboard.press('Escape'); assert 'not saved' in t.text('#unsaved'); t.md('stay'); t.md('pFocus', 'Arms'); assert '0 selected' in t.text('#md')
    p.fill('#fd', 'Wide back'); t.md('pReg', 'Back'); t.md('pMus', 'lats'); assert p.input_value('#fd') == 'Wide back' and 'Lats' in t.text('#tg [data-a=pReg][data-v=Back]'); t.shot('target'); t.md('physSave'); assert 'Wide back' in t.text() and '1 muscle' in t.text() and '0 of 8 sets' in t.text() and 'No sets logged' in t.text(); t.shot('physique'); t.fits('phys')
    t.a('phys'); t.md('pFocus', 'V-taper'); t.md('physSave'); assert 'V-taper' in t.text() and t.js("cfg('phys',today()).pri.join()") == 'lats,side delts,rear delts'; t.a('phys'); assert p.locator('#md .chip.on').count() == 1; t.md('physOld'); assert 'Lats' in t.text('#md') and 'V-taper' not in t.text('#md'); t.md('close')
    assert t.js("JSON.stringify(Object.values(REGIONS).flat().sort())===JSON.stringify([...MUSCLES].sort())&&Object.values(FOCUS).flat().every(m=>MUSCLES.includes(m))")
    t.a('bodyTab', 'fine'); assert '0 of 3' in t.text() and '30 sec a side' in t.text(); t.a('fine', '0'); t.reload(); assert t.js('fineDone(today()).length') == 1; t.a('goBody', 'fine'); assert '1 of 3' in t.text(); t.shot('fine')
    # rename keeps today's tick; days, order, a duplicate, an empty name
    t.a('fineEdit'); t.shot('fine-edit'); t.md('fItem', '0'); p.fill('#fnm', 'Hip stretch'); t.md('fDone'); t.md('fItem', '1'); [t.md('chip', str(k)) for k in (0, 2, 3, 4, 6)]; t.shot('fine-item'); t.md('fDone'); assert 'Mon, Fri' in t.text('#dr')
    small = t.js("[...document.querySelectorAll('#md button')].filter(e=>e.getBoundingClientRect().height<39.5).length"); assert not small
    t.md('fItem', '-1'); t.md('fDone'); assert 'Enter a name' in t.text('#err'); p.fill('#fnm', 'face pulls'); p.fill('#fam', '2 x 15'); t.md('fDone'); assert 'already in the list' in t.text('#err'); p.fill('#fnm', 'Neck <b>'); p.fill('#fam', ''); t.md('fDone')
    p.locator('#dr [data-drag]').nth(3).press('ArrowUp'); t.md('fItem', '3'); assert p.input_value('#fnm') == 'Neck <b>'; t.md('fBack'); p.keyboard.press('Escape'); assert 'not saved' in t.text('#unsaved'); t.md('stay'); t.md('fineSave')
    assert t.js("fineList(today()).map(x=>x.n)") == ['Hip stretch, 30 sec a side', 'Plank, 2 x 40 sec', 'Neck <b>', 'Face pulls, 2 x 15'] and t.js('fineDone(today())') == ['Hip stretch, 30 sec a side'], t.js('fineList(today())')
    assert '1 of 3' in t.text() and 'Other days' in t.text() and 'Mon, Fri' in t.text() and t.js("fineItems('2027-01-01').length") == 4
    t.a('fineEdit'); t.md('fItem', '2'); t.md('fDel'); t.md('fineSave'); assert 'Neck' not in t.text(); t.a('fine', '1'); assert '2 of 2' in t.text() and p.locator('#app .week .now .y').count() == 1
    # each day of the strip opens that day, with the list it had, and a tick lands on it
    assert p.locator('#app .dw button').count() == 7 and p.locator('#app .dw .on').get_attribute('data-v') == '2026-12-30' and p.locator('[data-a=day]').count() == 0
    t.a('dayGo', '2026-12-29'); assert 'Yesterday' in t.text() and '0 of 3' in t.text(), 'an earlier day used the new list'; t.a('fine', '2'); assert t.js("[fineDone('2026-12-29').length,fineDone(today()).length].join()") == '1,2' and p.locator('#app .dw .on').get_attribute('data-v') == '2026-12-29'
    t.a('dayGo', '2026-12-24'); assert 'Thu' in t.text('#app .card h3') and p.locator('#app .dw .on').count() == 1; t.a('dayGo', '2026-12-30'); assert '2 of 2' in t.text(); t.shot('fine-day'); t.fits('fine'); assert t.js("readBackup(backupText()).length") > 1; t.done()

def life(pw, url):
    t = App(pw, url); p = t.p; assert 'December 2026' in t.text() and '0 of 5 days' in t.text(); t.shot('home'); t.fits('home')
    t.a('tab', 'mind'); t.a('check', 'am'); t.md('rate', '0:3'); p.fill('#ct', 'keep me'); t.md('checkSave'); assert 'Mental clarity' in t.text('#err') and p.input_value('#ct') == 'keep me' and not t.js('day(today()).am')
    for i in range(1, 6): t.md('rate', f'{i}:4')
    t.shot('checkin'); t.md('checkSave'); assert t.js('day(today()).am.s') == [3, 4, 4, 4, 4, 4]
    p.clock.set_system_time('2026-12-31T08:00:00'); t.reload(); t.a('tab', 'mind'); assert not t.js('day(today()).am') and 'History' in t.text(); t.a('day', '-1'); assert 'keep me' in t.text(); t.shot('mind')
    t.a('day', '1'); t.a('mindTab', 'disc'); t.a('discEdit', None, '#app'); t.md('discSave'); assert 'all three' in t.text('#err')
    for i, n in enumerate(['No sugar', 'Up at 6', 'No scrolling']): p.fill(f'#dc{i}', n)
    t.md('discSave'); t.a('disc', '0:1'); t.a('disc', '1:0'); p.fill('#dw', 'Slept late'); t.md('discWhy'); assert 'Slept late' in t.text() and '1 day in a row' in t.text(); t.shot('discipline')
    t.a('discEdit'); p.fill('#dc0', 'No soda'); t.md('discSave'); assert t.js('day(today()).disc[0]') is None and t.js('day(today()).disc[1].ok') is False
    t.a('quick'); t.md('mem'); p.fill('#mt1', '<img src=x onerror=alert(1)>'); t.md('mSave'); t.a('quick'); t.md('mem'); t.md('memAll'); assert '<img src=x' in t.text('#md'); t.shot('memories'); t.md('close'); t.done()

def notes(pw, url):
    """Notes: typing is saved by itself, and nothing disappears without a way back."""
    t = App(pw, url); p = t.p; K = p.keyboard; note = lambda: t.js("notesIn(false)[0]?.text")
    t.js("()=>localStorage.setItem('change-draft','left over')"); t.reload(); assert note() == 'left over' and t.js("localStorage.getItem('change-draft')") is None, 'an unsaved draft was lost'
    assert '1 note' in t.text(); t.a('noteNew'); assert t.js("document.activeElement.id") == 'ed' and not p.locator('#nav').is_visible(); assert p.locator('#nm').is_disabled()
    t.a('noteBack'); assert t.js("notesIn(false).length") == 1, 'an empty note was kept'
    t.a('noteNew'); K.type('Shopping <b>'); K.press('Enter'); K.type('for the week'); K.press('Enter'); t.a('noteTodo'); K.type('Oats'); K.press('Enter'); K.type('Eggs'); K.press('Enter'); K.press('Enter'); K.type('end'); p.clock.run_for(400)
    assert note() == 'Shopping <b>\nfor the week\n- [ ] Oats\n- [ ] Eggs\nend', note()
    box = p.locator('.ed .todo').first.bounding_box(); p.mouse.click(box['x'] + 12, box['y'] + 20); assert '- [x] Oats' in note(); t.shot('note'); t.fits('note')
    # a reload straight after typing keeps it, as does leaving
    K.press('Control+End'); K.type('!!'); t.reload(); assert note().endswith('end!!'), note(); t.a('notes'); assert 'Today' in t.text() and 'Shopping <b>' in t.text() and 'for the week' in t.text()
    t.a('noteOpen'); assert p.locator('.ed .todo.done').count() == 1 and t.js("readNote($('#ed'))===notesIn(false)[0].text"), 'text changed by opening it'
    # backspace at the start of a checklist line makes it plain; earlier version kept once per visit
    p.locator('.ed .todo').nth(1).click(position={'x': 200, 'y': 20}); K.press('Home'); K.press('Backspace'); K.type('6 '); K.type('big '); p.clock.run_for(400); assert '\n6 big Eggs\n' in note(), note(); assert t.js("notesIn(false)[0].revs.length") == 1
    t.a('noteMore'); assert '1 earlier version' in t.text('#md'); t.shot('note-menu'); t.md('revs'); assert '- [ ] Eggs' in t.text('#md'); t.md('close')
    # pasted text comes in plain, line by line
    t.js("()=>{const e=$('#ed');e.focus();caret(e.lastElementChild,true);const d=new DataTransfer();d.setData('text/plain','\\nfirst\\nsecond');d.setData('text/html','<h1>bad</h1>');e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))}"); p.clock.run_for(400); assert note().endswith('end!!\nfirst\nsecond'), note()
    t.a('noteBack'); assert not p.locator('#nav').is_visible()
    # everything deleted from a note: it goes to Recently deleted with its words
    t.a('noteOpen', t.js("notesIn(false)[1].id")); p.click('.ed'); K.press('Control+a'); K.press('Backspace'); assert t.js("$('#ed').innerHTML") == '<div><br></div>'; t.a('noteBack'); assert t.js("notesIn(true)[0].text") == 'left over'
    # history: groups by when it was last edited, pins first, search, 50 at a time
    t.js("""()=>{[['a',0],['b',1],['c',5],['d',20],['e',100],['f',500]].forEach(([k,n])=>{const at=new Date(Date.now()-n*864e5).toISOString();put('say:'+k,{text:'Note '+k+'\\nbody of '+k,date:at.slice(0,10),at,mood:k==='e'?'calm':null,tags:''})});render()}""")
    x = t.text(); order = [x.index(g) for g in ('Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'September', '2025')]; assert order == sorted(order), x; t.fits('notes'); t.shot('notes')
    t.a('notePin', 'say:d'); assert t.text().index('Pinned') < t.text().index('Today') and p.locator('.nr').first.inner_text().startswith('Note d')
    p.fill('#nq', 'calm'); assert p.locator('.nr').count() == 1 and 'Note e' in t.text('#nl'); p.fill('#nq', 'zzz'); assert 'No results' in t.text('#nl'); p.fill('#nq', 'BODY note'); assert p.locator('.nr').count() == 6; p.fill('#nq', '')
    w = t.js("(()=>{const e=document.querySelector('.sw');e.scrollLeft=999;return [e.scrollLeft,document.documentElement.scrollWidth]})()"); assert w[0] >= 150 and w[1] <= 375, w
    t.a('noteBin', 'say:a'); assert not t.js("notesIn(false).some(n=>n.id==='say:a')"); t.a('noteBinned'); assert 'Recently deleted' in t.text() and '2 notes' in t.text(); t.shot('notes-bin'); t.a('noteOld', 'say:a'); t.md('noteKeep'); assert t.js("notesIn(false).some(n=>n.id==='say:a')")
    t.a('noteOld'); t.md('noteKill'); assert 'cannot be undone' in t.text('#md'); t.md('recDel'); assert t.js("notesIn(true).length") == 0; t.a('noteBack'); t.a('noteBack'); assert p.locator('#nav').is_visible()
    assert t.js("Object.keys(dirty).some(k=>k.startsWith('say'))") is False, 'a note was queued for sync'
    # notes survive a backup; a day change does not close it
    t.a('quick'); t.md('noteNew'); K.type('Late'); hide = "h=>{Object.defineProperty(document,'hidden',{value:h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"
    p.evaluate(hide, True); assert note() == 'Late'; p.clock.fast_forward(301000); p.evaluate(hide, False); p.clock.set_system_time('2026-12-31T00:01:00'); p.clock.run_for(1000); K.type('r'); p.clock.run_for(400); assert note() == 'Later' and t.js("readBackup(backupText()).length") > 0
    small = t.js("[...document.querySelectorAll('#app button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<39.5).length"); assert not small; t.done()

def tasks(pw, url):
    t = App(pw, url); p = t.p; t.a('quick', None, 'body'); t.md('task'); t.md('tSave'); assert 'title' in t.text('#err')
    p.fill('#tt', 'Late one'); p.fill('#td', '2026-12-28'); t.md('tSave'); assert 'already passed' in t.text('#err'); t.md('tSave'); assert 'Overdue' in t.text(); assert t.js("all('task')[0].status") == 'open'
    t.a('task', t.js("all('task')[0].id")); p.fill('#td', '2026-12-30'); t.md('tSave'); assert t.js("all('task')[0].hist.map(h=>h.t)") == ['created', 'rescheduled']
    t.a('task', ''); p.fill('#tt', 'Water plants'); p.select_option('#tr', 'daily'); p.check('#tc'); t.md('tSave'); i = t.js("all('task').find(x=>x.rep).id"); t.a('taskDone', i); assert t.js("all('task').length") == 3
    t.a('taskDone', i); t.a('taskDone', i); assert t.js("all('task').length") == 3, 'repeat duplicated'
    t.a('task', t.js("openTasks()[0].id")); t.md('tSet', 'missed'); assert 'Missed' in t.text(); t.shot('tasks')
    p.keyboard.press('Escape'); t.a('tab', 'stats'); assert 'In progress' in t.text() and 'of 5 days' in t.text(); t.a('dayView'); assert 'Tasks' in t.text('#md'); t.shot('day'); p.keyboard.press('Escape'); assert not p.locator('#mb').is_visible(); t.done()

def backup(pw, url):
    t = App(pw, url); p = t.p
    t.js("""()=>{put('say:s1',{text:'private',mood:null,tags:'',ctx:'',date:today(),at:new Date().toISOString()});setDay(today(),{am:{s:[1,2,3,4,5,5],t:'x',at:'y'},disc:[{ok:true,why:'',n:'a'},null,null]});setCfg('disc',['a','b','c']);setCfg('plan',{block:0,days:PLAN});setCfg('fine',FINE);setCfg('phys',{desc:'d',pri:['lats']});const s=startSession('push',today());s.ex[0].sets[0]={w:60,r:8,ok:true};s.end=Date.now();put(s.id,s);put('task:a',{title:'T',date:today(),rep:'',status:'open',hist:[{date:today(),t:'created',at:'z'}]});put('mem:m',{date:today(),title:'M',type:'Lesson',text:'',tags:''});render()}""")
    n = t.js('Object.keys(R).length'); t.a('settings'); t.shot('settings')
    with p.expect_download() as d: t.md('export')
    path = d.value.path(); good = json.load(open(path, encoding='utf8')); assert len(good['records']) == n and any(r['id'] == 'say:s1' for r in good['records'])
    before = t.js('JSON.stringify(R)')
    def bad(txt, why):
        p.fill('#ip', txt); t.md('paste'); assert 'Nothing was changed' in t.text('#err'), why; assert t.js('JSON.stringify(R)') == before, why
    def mut(f): g = json.loads(json.dumps(good)); f(g, {r['id'].split(':')[0]: r for r in g['records'] if r['id'] != 'cfg:disc'}); return json.dumps(g)
    bad('', 'empty'); bad('{nope', 'broken'); bad('[]', 'array'); bad('{"app":"other","records":[]}', 'other app'); bad(json.dumps(good)[:-40], 'cut short')
    for why, f in {'version': lambda g, r: g.update(v=9), 'null': lambda g, r: g['records'].append(None), 'proto': lambda g, r: g['records'].append({'id': '__proto__', 'k': '__proto__', 'u': '2026-01-01'}), 'kind': lambda g, r: r['mem'].update(k='say'), 'html id': lambda g, r: r['mem'].update(id='mem:"><b>'),
        'dup': lambda g, r: g['records'].append(r['mem']), 'date': lambda g, r: r['task'].update(date='2026-02-31'), 'sets': lambda g, r: r['wk']['ex'][0].update(sets='<b>'), 'weight': lambda g, r: r['wk']['ex'][0]['sets'][0].update(w='<img>'), 'set type': lambda g, r: r['wk']['ex'][0]['sets'][0].update(t='<b>'), 'set range': lambda g, r: r['wk']['ex'][0]['sets'][0].update(lo='x'), 'score': lambda g, r: r['day']['am'].update(s=[9] * 6), 'hist': lambda g, r: r['task'].update(hist=[]), 'plan': lambda g, r: [x for x in g['records'] if x['id'] == 'cfg:plan'][0]['versions'][0].update(val={}), 'time': lambda g, r: r['say'].update(u='zzz')}.items(): bad(mut(f), why)
    # same data, then deleted and older data
    p.fill('#ip', json.dumps(good)); t.md('paste'); assert p.locator('#md [data-a=impGo]').count() == 0; t.md('close')
    t.js("()=>{del('mem:m');put('task:a',{...get('task:a'),title:'Newer'});delete R['say:s1'];persist()}"); t.a('settings')
    p.set_input_files('#imp', path); p.wait_for_selector('[data-a=impGo]'); t.shot('import'); t.md('impGo')
    assert t.js("get('mem:m')?.title==='M'&&get('task:a').title==='Newer'&&get('say:s1').text==='private'"); t.reload(); assert t.js("!!get('mem:m')")
    # empty device
    t.js('()=>localStorage.clear()'); t.reload(); assert t.js("Object.keys(R).length") == 0; t.a('settings'); p.set_input_files('#imp', path); p.wait_for_selector('[data-a=impGo]'); t.md('impGo'); assert t.js('Object.values(R).length') == len(good['records']); t.done()

def misc(pw, url):
    t = App(pw, url, '2027-02-01T08:00:00', 320); p = t.p
    t.js("""()=>{for(let i=0;i<31;i++){const d=addD('2027-01-01',i);R['day:'+d]={id:'day:'+d,k:'day',u:'2027-01-01',date:d,am:{s:[4,4,3,4,5,4]},pm:{s:[4,2,4,3,4,4]},disc:[{ok:i%4>0,n:'a'},{ok:true,n:'b'},{ok:true,n:'c'}]}}
      ['05','12','19','26'].forEach((d,i)=>{const s=startSession('push','2027-01-'+d);s.ex.forEach(x=>x.sets.forEach(q=>Object.assign(q,{w:x.u==='bw'?null:50+i*2.5,r:x.hi,ok:true})));s.end=s.start+i+1;put(s.id,s)});persist();render()}""")
    assert 'January 2027' in t.text() and 'Last completed month' in t.text(); t.shot('home-scored')
    for tab in ('mind', 'body', 'home', 'stats'):
        t.a('tab', tab, '#nav'); t.fits(tab)
        # nothing sits on top of the last control on any screen
        t.js('scrollTo(0,1e6)'); hit = t.js("(()=>{const b=[...document.querySelectorAll('#app button')].filter(e=>e.offsetParent&&!e.disabled).pop(),r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width-12,r.y+r.height/2);return b.contains(e)||b===e})()"); assert hit, f'last control on {tab} is covered'
    t.a('month', '-1'); assert 'January 2027' in t.text() and 'In progress' not in t.text(); t.shot('stats'); t.a('score', 'Workout'); assert 'Consistency' in t.text('#md'); t.shot('score'); t.md('close')
    small = t.js("[...document.querySelectorAll('#app button,#nav button,#app input')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<39.5).map(e=>e.outerHTML.slice(0,90))"); assert not small, small
    assert t.js("[...document.querySelectorAll('input,textarea,select')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16)")
    # midnight with the page left open
    p.clock.set_system_time('2027-02-02T00:01:00'); p.clock.run_for(1000); t.a('tab', 'home', '#nav'); assert '2 February' in t.text()
    # storage refused: say so
    t.js("()=>{Storage.prototype.setItem=()=>{throw Error('full')}}"); t.a('quick'); t.md('mem'); p.fill('#mt1', 'x'); t.md('mSave'); assert 'not letting the app save' in t.text('#toast') and t.text('#sync') == 'Not saving'; t.done()

def lifts(pw, url):
    t = App(pw, url, width=320); p = t.p; t.a('tab', 'body'); t.a('rMenu', 'push'); t.md('rEdit')
    t.a('addEx'); p.fill('#xq', 'kettlebell swing'); t.shot('find'); t.md('exPick', 'lib-kettlebell-swing'); p.fill('#xq', ''); p.select_option('#xm', 'abs'); p.select_option('#xe', 'Bodyweight'); assert t.js("[...document.querySelectorAll('#hits .li')].every(e=>/Abs/.test(e.textContent))"); t.md('exPick', 'lib-front-plank'); p.select_option('#xm', ''); p.select_option('#xe', ''); p.fill('#xq', 'treadmill run'); t.md('exPick', 'lib-treadmill-run'); assert 'Add 3 exercises' in t.text('#md'); t.md('exAdd')
    t.a('exMenu', '0'); t.md('exPair'); t.md('exPairGo', '0:1'); t.fits('routine 320'); t.a('rSave'); t.a('start', 'push'); assert 'Superset' in t.text()
    p.fill('#w0-0', '60'); p.fill('#r0-0', '8'); t.a('tick', '0:0'); assert not p.locator('#rest').is_visible(), 'rest started inside a superset'
    p.fill('#w1-0', '20'); p.fill('#r1-0', '9'); t.a('tick', '1:0'); assert p.locator('#rest').is_visible(); t.a('rest0')
    for i in (3, 2, 1): t.a('setDel', f'0:{i}') if False else t.js(f"A.setDel('0:{i}')")
    t.a('rir', '0:2'); assert t.js('active().ex[0].rir') == 2; n = t.js('active().ex.length')
    pl, run = n - 2, n - 1; p.fill(f'#r{pl}-0', '45'); t.a('tick', f'{pl}:0'); p.fill(f'#w{run}-0', '3,2'); p.fill(f'#r{run}-0', '18.5'); t.a('tick', f'{run}:0'); t.fits('logger 320')
    t.a('addEx'); p.fill('#xq', 'farmer'); t.a('exPick', None, '#hits'); t.md('exAdd'); p.fill(f'#r{n}-0', '30'); t.a('tick', f'{n}:0'); assert 'Enter the weight' in t.text('#toast'); p.fill(f'#w{n}-0', '24'); t.a('tick', f'{n}:0'); t.shot('logger-types')
    t.a('finish'); t.md('finishGo'); t.md('rKeep'); m = t.text('#md')
    for s in ('45 s', '3.2 km in 18.5 min', '24 kg × 30 m', 'RPE 8', '660 kg lifted'): assert s in m, (s, m)
    assert 'New bests' not in m, 'a first time is not a best'; t.md('close')
    # next time: a real best, and a linked task that closes itself
    p.clock.set_system_time('2027-01-05T17:00:00'); t.reload(); t.a('task', ''); p.fill('#tt', 'Train'); p.fill('#td', '2027-01-05'); p.select_option('#tl', 'wk'); t.md('tSave')
    t.a('tab', 'body'); t.a('start', 'push'); p.fill('#w0-0', '65'); p.fill('#r0-0', '8'); t.a('tick', '0:0'); t.a('finish'); t.md('finishGo')
    assert 'New bests' in t.text('#md') and '65 kg × 8' in t.text('#md'); t.shot('best'); t.md('close'); assert t.js("all('task')[0].status") == 'done'
    t.a('lifts'); t.md('lift', 'lib-treadmill-run'); assert 'km, longest' in t.text('#md'); t.md('close'); t.a('bodyTab', 'phys'); assert p.locator('[data-a=mus]').count() == 19; t.a('mus', 'chest'); assert '1 set' in t.text('#md'); t.md('close'); t.fits('phys'); t.done()

def past(pw, url):
    t = App(pw, url, width=320); p = t.p; t.a('tab', 'mind'); t.a('check', 'am')
    for i in range(6): t.md('rate', f'{i}:3')
    assert 'Foggy' in t.text('#md') and 'Clear' in t.text('#md'); t.shot('anchors'); t.md('close'); assert 'not saved' in t.text('#unsaved'); t.shot('unsaved'); t.md('stay'); p.fill('#ct', 'first'); t.md('checkSave'); assert not t.js('!!day(today()).am.revs?.length')
    t.a('check', 'am'); t.md('checkSave'); assert not t.js('day(today()).am.revs.length'), 'version kept with no change'
    t.a('check', 'am'); t.md('rate', '0:5'); p.fill('#ct', 'second'); t.md('checkSave'); t.a('revs'); assert 'first' in t.text('#md') and '3 of 5' in t.text('#md'); t.shot('versions'); t.md('close')
    t.a('check', 'am'); p.fill('#ct', 'lost'); p.mouse.click(160, 5); t.md('leaveGo'); assert t.js('day(today()).am.t') == 'second' and not p.locator('#mb').is_visible()
    t.a('mindTab', 'disc'); t.a('discEdit', None, '#app')
    for i, n in enumerate('abc'): p.fill(f'#dc{i}', n)
    t.md('discSave'); t.a('disc', '0:0'); p.fill('#dw', 'tired'); t.md('discWhy'); t.a('disc', '0:1'); assert '1 kept, 0 missed' in t.text(); t.a('revs'); assert 'Missed' in t.text('#md') and 'tired' in t.text('#md'); t.md('close'); t.shot('strip'); t.fits('disc')
    t.a('discEdit'); p.fill('#dc0', 'b'); p.fill('#dc1', 'a'); t.md('discSave'); assert t.js("day(today()).disc[1].ok") is True and t.js('streak(1)') == 1, 'reordering lost an answer'
    mem = lambda: (t.a('quick'), t.md('mem')); mem(); p.fill('#mt1', 'One'); t.md('mSave'); mem(); t.md('memAll'); t.md('memOpen'); p.fill('#mt1', 'Two'); t.md('mSave'); mem(); t.md('memAll'); t.md('memOpen'); t.md('revs'); assert 'One' in t.text('#md'); t.md('close')
    t.a('tab', 'body'); t.a('bodyTab', 'fine'); t.a('fineEdit'); t.md('fItem', '0'); small = t.js("[...document.querySelectorAll('.wd .chip')].filter(e=>e.getBoundingClientRect().width<32).length"); assert not small; t.md('close')
    t.a('tab', 'stats'); t.a('dayView', '2026-12-30'); m = t.text('#md'); assert 'second' in m and 'a: kept' in m, m; t.shot('dayview'); t.md('close')
    # everything above goes out to a backup and is accepted back
    assert t.js("readBackup(backupText()).length===Object.values(R).filter(r=>!r.del).length"); t.done()

def motion(pw, url):
    t = App(pw, url); p = t.p; ghosts = "[...document.body.children].filter(e=>/(^| )x-/.test(e.className)).length"
    t.a('quick'); p.wait_for_timeout(500); assert t.js(f"()=>{{A.close();return $('#mb').hidden&&{ghosts}===1}}"), 'the sheet did not slide out'
    p.wait_for_timeout(600); assert t.js(ghosts) == 0, 'a copy was left behind'
    # nothing on the way in may widen the page or start outside its own card
    for go in ("A.tab('mind')", "A.mindTab('disc')", "A.day(-1)", "A.tab('stats')", "A.start('push')", "A.addSet(0)", "A.setDel('0:4')", "A.tab('home')"):
        w = t.js("()=>{%s;document.getAnimations().forEach(a=>{a.pause();a.currentTime=1});return [document.documentElement.scrollWidth,innerWidth,innerHeight]}" % go); assert w == [375, 375, 812] or w[0] <= 375 and w[1] == 375, (go, w); t.js("document.getAnimations().forEach(a=>{try{a.finish()}catch{}})")
    t.a('goBody', 'workout'); p.wait_for_timeout(500); p.fill('#w0-0', '60'); p.fill('#r0-0', '8'); t.a('tick', '0:0')
    far = t.js("Math.max(0,...document.getAnimations().filter(a=>a.effect.target?.matches?.('.li')).map(a=>Math.abs(+(/translateY\\((-?[\\d.]+)px/.exec(a.effect.getKeyframes()[0].transform)||[0,0])[1])))"); assert far < 80, far
    p.wait_for_timeout(600); p.emulate_media(reduced_motion='reduce'); t.a('tab', 'home'); t.a('quick'); assert t.js("document.getAnimations().length") == 0; t.md('close'); assert t.js(ghosts) == 0; t.done()

def year(pw, url):
    """A full year of records: old-format data still loads, long lists are cut, saving stays quick."""
    t = App(pw, url, '2027-12-30T10:00:00'); p = t.p
    t.js("""()=>{const u='2027-12-29T00:00:00.000Z',P=(id,o)=>R[id]={id,k:id.split(':')[0],u,...o},W='words about the day '.repeat(30);for(let i=0;i<365;i++){const d=addD('2026-12-30',i);P('day:'+d,{date:d,am:{s:[4,4,3,4,5,4],t:'go',at:u},pm:{s:[4,2,4,3,4,4],t:'ok',at:u},disc:[{ok:true,why:'',n:'a'},null,null],fine:{x:1}});P('say:'+i,{date:d,text:W,at:u,mood:null,tags:'',ctx:''});P('say:b'+i,{date:d,text:W,at:u});P('task:'+i,{title:'T'+i,date:d,rep:'',status:'done',hist:[{date:d,t:'created',at:u},{date:d,t:'done',at:u}]});
      if(i%7<4)P('wk:'+i,{date:d,day:'push',name:'Push',start:1,end:2,ex:PLAN[1].ex.map(({s,...x})=>({...x,sets:Array.from({length:s},()=>({w:x.u==='bw'?null:60,r:8,ok:true}))}))})}persist();render()}""")
    size = t.js("localStorage.getItem('change-v3').length"); t.reload(); assert t.js("all('day').length") == 365 and t.text('#sync') == 'On this device'
    ms = t.js("()=>{const r=[];for(let i=0;i<9;i++){const a=performance.now();persist();r.push(performance.now()-a)}return r.sort((a,b)=>a-b)[4]}"); print(f'year: {size/1e6:.1f}M characters, save {ms:.0f} ms')
    assert size < 4.5e6 and ms < 60
    for tab in ('mind', 'body', 'stats', 'home'):
        t.a('tab', tab, '#nav'); assert t.js("document.querySelectorAll('#app .li').length") < 60, tab; t.fits(tab)
    t.a('notes'); assert p.locator('.nr').count() == 50; t.a('noteMoreRows'); assert p.locator('.nr').count() == 150; t.a('noteBack')
    t.a('allTasks'); assert t.js("document.querySelectorAll('#md .li').length") == 50; t.md('more'); assert t.js("document.querySelectorAll('#md .li').length") == 150; t.md('close')
    assert t.js("readBackup(backupText()).length") > 1400; t.done()

def demo(pw, url):
    """Sample data fills every tab, stays apart from real records, and is new on each load."""
    t = App(pw, url); t.a('tab', 'mind'); t.a('check', 'am'); [t.md('rate', f'{i}:4') for i in range(6)]; t.md('checkSave'); was = t.js("localStorage.getItem('change-v3')")
    t.p.goto(url + '?demo'); assert 'Sample data' in t.text() and t.js('sessions().length') > 150 and t.js("JSON.stringify(Object.values(R).filter(r=>!SHAPE[r.k]||!SHAPE[r.k](r)).map(r=>r.id))") == '[]'
    for v in ('mind', 'body', 'stats', 'home'): t.a('tab', v); t.fits(v)
    n = t.js('Object.keys(R).length'); t.a('tab', 'body'); t.a('startEmpty'); t.reload(); assert t.js('Object.keys(R).length') == n and not t.js('!!active()') and t.js("localStorage.getItem('change-v3')") == was
    assert t.js("new Set(Object.values(tierOf(tiers()))).size") >= 4; t.done()

def bodymap(pw, url):
    """Muscle tiers: the map, taps on it, each muscle's page and moving up after a workout."""
    t = App(pw, url, now='2027-01-26T17:00:00'); p = t.p
    t.js("""()=>['2027-01-05','2027-01-12','2027-01-19'].forEach(d=>{const s=startSession('push',d);s.ex.forEach(x=>x.sets.forEach(q=>Object.assign(q,{w:50,r:8,ok:true})));s.end=s.start+9;put(s.id,s)})""")
    t.a('tab', 'body'); t.a('bodyTab', 'phys'); assert p.locator('#app .mz').count() == 27 and p.locator('#app .mz.t1[data-m=chest]').count() == 1 and p.locator('#app .mz.t0[data-m=quads]').count() == 1, p.locator('#app .mz').count()
    p.wait_for_timeout(1300); t.shot('bodymap'); t.fits('bodymap')
    # every drawn part answers a tap at its own middle, and a near miss still finds the closest
    miss = t.js("""()=>[...document.querySelectorAll('#app .bm svg')].flatMap(g=>[...g.querySelectorAll('.mz')].flatMap(e=>{const k=e.getScreenCTM(),q=e.getPointAtLength(1).matrixTransform(k);return nearest(g,q.x,q.y)?[]:[e.dataset.m]}))"""); assert not miss, miss
    b = p.locator('#app .mz[data-m=chest]').bounding_box(); p.mouse.click(b['x'] + b['width'] * .3, b['y'] + b['height'] / 2); assert t.text('#mt') == 'Chest' and 'Tier 1' in t.text('#md') and '3 of 4' in t.text('#md') and '0% of +10%' in t.text('#md'), t.text('#md'); t.shot('muscle'); t.md('close')
    b = p.locator('#app .bm').bounding_box(); p.mouse.click(b['x'] + 3, b['y'] + 3); assert not p.locator('#mb').is_visible(), 'empty space opened a muscle'
    t.a('mus', 'quads'); assert 'No tier' in t.text('#md'); t.md('close'); t.a('tierKey'); assert '+50% strength' in t.text('#md') and '40 weeks' in t.text('#md'); t.md('close')
    # the fourth week, 25% stronger, moves up one tier and says so once
    t.js("()=>{const s=startSession('push',today());s.ex.forEach(x=>x.sets.forEach(q=>Object.assign(q,{w:62.5,r:8,ok:true})));put(s.id,s);S.body='workout';render()}"); t.a('finish'); t.md('finishGo'); assert p.locator('#md .mz.t2[data-m=chest][data-f="1"]').count() == 1 and 'Chest' in t.text('#md .bc'), t.text('#md')
    p.wait_for_timeout(2300); t.shot('tier-up'); t.md('close'); t.a('wkView', None, '#app .lab ~ .card'); assert p.locator('#md .mz').count() == 0; t.md('close'); t.a('bodyTab', 'phys'); assert p.locator('#app .mz.t2[data-m=chest]').count() == 1; t.done()

GROUPS = [demo, bodymap, workout, plan, fit, life, notes, tasks, backup, misc, lifts, past, motion, year]
def go(name):
    from playwright.sync_api import sync_playwright; from serve import make
    s = make(); threading.Thread(target=s.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw: globals()[name](pw, f'http://127.0.0.1:{s.server_port}/index.html')
        return name, None
    except Exception: return name, traceback.format_exc()[-1800:]
if __name__ == '__main__':
    names = sys.argv[1:] or [g.__name__ for g in GROUPS]
    with ProcessPoolExecutor(min(6, max(2, (os.cpu_count() or 4) // 2))) as ex: res = list(ex.map(go, names))
    for n, e in res: print('PASS' if not e else 'FAIL', n, e or '')
    sys.exit(any(e for _, e in res))
