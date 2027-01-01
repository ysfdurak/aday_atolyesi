"""Yedekteki metin ekranda çalışmaz; olağan metin de yedeği durdurmaz (hoyrat test, 31 Aralık 2026).

İçe aktarma "JavaScript: 3 yıl", "Onay = 2 gün" ve "<form" geçen kendi yedeğini reddediyordu. Kullanıcının yazdığı alanlar
artık süzülmez, çünkü ekrana kaçırılarak basılır. Bu test o sözü tutar:
  1) Kullanıcının yazabildiği bütün alanlara çalışan HTML konur, yedek ekrandan yüklenir, bütün ekranlar açılır: hiçbir şey çalışmaz.
  2) HTML olarak basılan alanlarda (sorunun şekli, rapor adı, kimlikler) aynı içerik yedeği durdurur, eldeki kayıt değişmez.
  3) Olağan metin yedekten aynen döner.
Kullanım: python tests/ekran/zararli_yedek_testi.py http://127.0.0.1:5190/
"""
import json, sys, tempfile, os
from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip('/') + '/'
ZEHIR = '''"'><img src=x data-zehir onerror="window.__zehir=1"></textarea></pre></option><svg data-zehir onload="window.__zehir=1"></svg><script>window.__zehir=1</script>'''
MASUM = 'JavaScript: 3 yıl, Online = evet, Onay = 2 gün; <form> etiketi, <script> ve onclick="x"'
hata = []
def denetle(kosul, ad):
    print(('GEÇTİ ' if kosul else 'KALDI ') + ad)
    if not kosul: hata.append(ad)

# Uygulamanın kendi motorlarıyla dolu kayıt: örnek, CV, ilan, taslak, vaka, insan görüşü, dosya özeti, prova, gelişim, atölye notları.
KUR = r'''async T => {
 await Promise.all([CaseContent.load(), ResponseContent.load(), WorkspaceModules.load()]);
 const E = CaseEngine, L = CaseLearning, G = GrowthEngine, cat = CASE_CATALOG, at = n => new Date(Date.now() - (9 - n) * 3600e3).toISOString();
 const c = cat.find(c => c.id === 'kpi-paradoksu'), hedef = cat.find(x => x.id === c.learning.transfer);
 const yanit = (c, ek) => Object.fromEntries(c.tasks.map((_, i) => ['task' + i, T + ek + i]));
 const st = {...AA.blank(), profile: {role: Object.keys(AA.roles)[0], positionId: Positions.positions[0].id, seniority: 'entry', title: T.slice(0, 100), minutes: 30, start: AA.today(), deadline: AA.plusDay(AA.today(), 20), people: false, employed: false, job: T}};
 st.cv = {text: T, requirements: T + '\nExcel'};
 st.examples = [1, 2].map(i => ({id: 'ornek-' + i, title: T.slice(0, 120), topic: T, kind: 'work', situation: T, action: T, result: T, source: T, alternative: T, learning: T, tradeoff: T, date: AA.today(), updatedAt: at(1)}));
 st.drafts = {example: {title: T, topic: T, situation: T, action: T, result: T, source: T}, profile: null};
 let a = {...E.blank(c), answers: yanit(c, 'a')}; a = E.submit(c, a, at(1));
 a = L.attach(c, a, {schema: 'aa-human-review-v1', caseId: c.id, caseVersion: c.version, submissionId: L.sid(a.submitted), reviewer: T.slice(0, 120), at: at(2), summary: T, items: c.rubric.map((_, i) => ({index: i, rating: 1, quote: T, observation: T, next: T}))});
 a.answers = yanit(c, 'b'); a.learning = {revisionNote: T, defense: T}; a.reflection = T; a.updateAnswer = T;
 a = E.submit(c, a, at(3));
 a.learning = {...a.learning, practice: {0: T}, defense: T, defenseSubmissionId: L.sid(a.submitted), transfer: {caseId: hedef.id, sourceId: L.sid(a.submitted), at: at(4)}}; a.reflection = T; a.updateAnswer = T;
 let b = {...E.blank(hedef), answers: yanit(hedef, 'c')}; b = E.submit(hedef, b, at(5));
 st.assessments = {[E.keyFor(c)]: a, [E.keyFor(hedef)]: b};
 st.fileEvidence = [{id: 'dosya-1', ownerId: 'o', caseId: c.id, caseVersion: c.version, title: T.slice(0, 250), submissionId: 'dosya-1', submittedAt: at(1), capturedAt: at(2), remaining: T, outputs: c.tasks.map(() => ({label: T, answer: T, reference: T}))}];
 st.dossier = {exampleIds: ['ornek-1', 'ornek-2'], caseKeys: [E.keyFor(c), E.keyFor(hedef)], fileIds: ['dosya-1'], includeModules: true, includeGrowth: true};
 const p = G.pair(c, a), tp = G.transferPair(st, c, cat);
 const n = {caseKey: E.keyFor(c), fromId: p.fromId, toId: p.toId, criterion: 0, firstMissing: false, firstQuote: T, lastQuote: T, reason: T, remaining: T, at: at(6)};
 st.growth = {trackId: G.tracks[0].id, caseId: c.id, actions: {}, comparisons: {[G.comparisonKey(c, p)]: n}, transfers: {}, drafts: {qa: {values: {criterion: '', reason: T}}}};
 if (tp) st.growth.transfers[E.keyFor(c) + '|' + tp.fromId + '|' + E.keyFor(hedef) + '|' + tp.toId] = {caseKey: E.keyFor(c), targetKey: E.keyFor(hedef), fromId: tp.fromId, toId: tp.toId, linkedAt: tp.linkedAt, sourceCriterion: 0, targetCriterion: 0, sourceQuote: T, targetQuote: T, adaptation: T, limit: T};
 for (const x of G.priorities(st, AA.snapshot(localStorage), cat, window.RESPONSE_DATA)) st.growth.actions[x.id] = {answer: T, check: T, nextTrial: T, at: at(6)};
 let s2 = st; const kaynak = Rehearsal.sources(st, AA.snapshot(localStorage), cat);
 for (const k of kaynak) s2 = Rehearsal.complete(s2, k, {answer: T, followupAnswer: T, reflection: T}, at(7));
 return {st: s2, kaynak: kaynak.length, transfer: !!tp};
}'''
with sync_playwright() as p:
    t = p.chromium.launch(args=['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
    def yeni():
        c = t.new_context(viewport={'width': 1366, 'height': 900}, accept_downloads=True); c.set_default_timeout(30000)
        s = c.new_page(); s.on('pageerror', lambda e: print('SAYFA HATASI', str(e)[:160])); s.on('dialog', lambda d: d.accept()); return s
    def ac(s, yol, bekle=350):
        s.goto(ADRES + yol); s.wait_for_timeout(bekle)
    def temiz(s, ad):
        s.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)"); s.wait_for_timeout(60)
        k = s.evaluate("() => [window.__zehir || 0, document.querySelectorAll('[data-zehir]').length, document.body.innerText.toLowerCase().includes('data-zehir')]")
        if k[0] or k[1]: denetle(False, f'{ad}: yedekteki HTML çalıştı ya da öğe oldu {k}')
        return k[2] or s.evaluate("() => [...document.querySelectorAll('input,textarea')].some(x => x.value.includes('data-zehir'))")
    def yukle(s, yedek):
        f = os.path.join(tempfile.mkdtemp(), 'yedek.json'); open(f, 'w', encoding='utf-8').write(json.dumps(yedek))
        ac(s, 'workspace.html#settings', 1200); s.wait_for_selector('#restore', state='attached')
        # İleti 6 saniyede silinir; yavaş makinede kaçmasın diye yazıldığı an saklanır.
        s.evaluate("() => { window.__ileti = ''; new MutationObserver(() => { const m = document.querySelector('#status').textContent; if (m) window.__ileti = m; }).observe(document.querySelector('#status'), {childList: true, characterData: true, subtree: true}); }")
        s.set_input_files('#restore', f)
        s.wait_for_function("() => /geri yüklendi|aktarılamadı/.test(window.__ileti)"); return s.evaluate('() => window.__ileti')

    s = yeni(); ac(s, 'workspace.html', 1200)
    KEY = s.evaluate('() => AA.KEY')
    mizacIds = s.evaluate('() => MODULE_CONTRACTS.mizac.ids')
    dolu = s.evaluate(KUR, ZEHIR)
    # Atölyelerin kendi kayıtları: uygulama hangi biçimde yazıyorsa öyle. Rol Atölyesi hedef pozisyonu bu kayıttan alır.
    s.evaluate('([k, v]) => localStorage.setItem(k, v)', [KEY, json.dumps(dolu['st'])])
    ac(s, 'modules/rol/index.html', 700)
    rol = s.evaluate('''T => { const o = {}; for (const q of activeItems()) o[q.id] = sampleRecord().answers[q.id]; state.profile = {...profileOf(), roleTitle: T.slice(0, 80)}; state.context.code = T.slice(0, 50); state.answers = o; state.completed = true;
      state.reasoning = {}; for (const q of activeItems()) if (o[q.id] !== undefined) state.reasoning[[CONTENT.version, state.profile.positionId || state.profile.roleType || 'general', q.id, JSON.stringify(o[q.id])].join('|')] = {reason: T, condition: T, qid: q.id, positionId: '', at: new Date().toISOString()};
      state.positionSessions = {'family:hr': {version: state.version, profile: state.profile, context: state.context, answers: o, index: 0, completed: true}}; return JSON.parse(JSON.stringify(state)); }''', ZEHIR)
    ac(s, 'modules/mizac/index.html', 700)
    miz = s.evaluate('''([T, ids]) => { const st = JSON.parse(JSON.stringify(state)); st.demo = false; st.complete = true; st.alias = T.slice(0, 40); st.motives = [0, 1]; st.step = 13; st.role = 'general';
      st.answers = Object.fromEntries(ids.map((id, i) => [id, 1 + i % 5])); st.scenarios = Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => [i, 1]));
      const not = {example: T, counterexample: T, support: T, experiment: T, observed: T, at: new Date().toISOString()};
      const yer = ['general', Positions.positions[0].id + '@entry'];
      st.preferenceEvidence = Object.fromEntries(yer.map(k => [k, Object.fromEntries(['plan', 'detail', 'voice', 'collab', 'initiative', 'evidence', 'change', 'pace'].map(d => [d, not]))]));
      st.positionReviews = Object.fromEntries(yer.map(k => [k, {conditions: {}, ...not}])); return st; }''', [ZEHIR, mizacIds])
    ac(s, 'modules/zihin/index.html', 900)
    # Zihin raporu uygulamanın örnek raporudur; kullanıcının yazdığı yer hata defteridir.
    zihin = s.evaluate('''T => { const r = {...JSON.parse(JSON.stringify(Assessment.sample())), sample: false}, d = {...JSON.parse(JSON.stringify(data)), reports: [r]};
      d.errorReviews = Object.fromEntries(ErrorNotebook.items(d).map(x => [x.key, {reportId: r.id, itemId: String(x.q.id), reason: 'rule', method: T, check: T, at: new Date().toISOString()}]));
      return {d, q: Engine.question('num', 0, 1)}; }''', ZEHIR)
    print('kayıt: prova kaynağı', dolu['kaynak'], '· vaka aktarımı', dolu['transfer'], '· hata defteri', len(zihin['d']['errorReviews']))
    denetle(dolu['kaynak'] >= 4 and dolu['transfer'], 'Deneme kaydı bütün alan türlerini taşıyor')
    yedek = {'schema': 'aday-atolyesi-backup-v1', 'values': {KEY: json.dumps(dolu['st']), 'mizac-v2': json.dumps(miz), 'rol-atolyesi-v1': json.dumps(rol), 'zp-data-v1': json.dumps(zihin['d'])}}
    # Motorların doğrulamadığı öteki metin alanları da denenir: denetimin geçirdiği her alan zehirlenir.
    yedek = s.evaluate('''([y, T]) => { let n = 0; for (const k of Object.keys(y.values)) { const v = JSON.parse(y.values[k]); const gez = x => { for (const a of Object.keys(x)) { const e = x[a]; if (typeof e === 'string' && !e.includes('data-zehir')) { x[a] = T; try { AA.validateBackup({...y, values: {...y.values, [k]: JSON.stringify(v)}}); n++; } catch { x[a] = e; } } else if (e && typeof e === 'object') gez(e); } }; gez(v); y.values[k] = JSON.stringify(v); } window.__n = n; return y; }''', [yedek, ZEHIR])
    print('ayrıca zehirlenen alan:', s.evaluate('() => window.__n'))

    # 1) Ekrandan yükle, bütün ekranları aç.
    ileti = yukle(s, yedek); denetle('geri yüklendi' in ileti, 'Zehirli metin taşıyan yedek yüklenir: ' + ileti)
    denetle(s.evaluate("k => localStorage.getItem(k).includes('data-zehir')", KEY), 'Metin aynen saklanır')
    ekranlar = ['home', 'start', 'plan', 'modules', 'cases', 'examples', 'dossier', 'rehearsal', 'cv', 'growth', 'settings', 'pilot', 'guide', 'kalibrasyon', 'ornek-teslim', 'file-work/dosya-1']
    ekranlar += s.evaluate("st => Object.values(st.assessments).length ? CASE_CATALOG.filter(c => st.assessments[CaseEngine.keyFor(c)]).map(c => 'cases/' + c.id) : []", dolu['st'])
    gorunen = []
    for e in ekranlar:
        ac(s, 'workspace.html#' + e, 100); s.reload(); s.wait_for_timeout(700)
        if temiz(s, '#' + e): gorunen.append(e)
    ac(s, 'workspace.html#cv', 100); s.reload(); s.wait_for_selector('#cvform'); s.locator('#cvform button.primary').click(); s.wait_for_selector('[data-action=cvprint]')
    temiz(s, 'CV karşılaştırması')
    with s.expect_popup() as w: s.click('[data-action=cvprint]')
    w.value.wait_for_timeout(300)
    if temiz(w.value, 'CV önizleme penceresi'): gorunen.append('cv önizleme')
    for modul, git, yollar in (('rol', 'nav', ['home', 'setup', 'assessment', 'report', 'content']), ('mizac', 'page', ['home', 'setup', 'test', 'report', 'method', 'research']),
                               ('zihin', None, ['home', 'mistakes', 'progress', 'report', 'position', 'train', 'exam', 'assessment', 'pilot', 'coach'])):
        for y in yollar:
            ac(s, f'modules/{modul}/index.html' + ('' if git else '#' + y), 100)
            if not git: s.reload()
            s.wait_for_timeout(400)
            if git: s.evaluate(f"y => {git}(y)", y); s.wait_for_timeout(200)
            if temiz(s, f'{modul}#{y}'): gorunen.append(modul + '#' + y)
            for i in range(s.locator('[role=tab]').count() if modul == 'rol' else 0):
                s.locator('[role=tab]').nth(i).click(); s.wait_for_timeout(120)
                if temiz(s, f'{modul}#{y} sekme {i}'): gorunen.append(f'{modul}#{y} sekme {i}')
    print('metnin göründüğü ekranlar:', ', '.join(gorunen))
    denetle({'cv', 'examples', 'dossier', 'rehearsal', 'growth', 'settings', 'cv önizleme', 'rol#report'} <= set(gorunen) and any(g.startswith('cases/') for g in gorunen) and any(g.startswith('rol#') for g in gorunen) and any(g.startswith('mizac#') for g in gorunen) and 'zihin#mistakes' in gorunen, 'Metin ekranda yazı olarak görünüyor (deneme boşa dönmüyor)')
    denetle(not [h for h in hata if 'çalıştı' in h], 'Hiçbir ekranda yedekteki HTML çalışmadı')

    # 2) HTML olarak basılan ya da kimlik olan alanlarda etkin içerik yedeği durdurur; eldeki kayıt değişmez.
    s2 = yeni(); ac(s2, 'workspace.html', 1200); s2.evaluate("k => localStorage.setItem(k, JSON.stringify({...AA.blank(), cv: {text: 'korunacak'}}))", KEY)
    bos = s2.evaluate('() => AA.blank()')
    zd = lambda **e: json.dumps({'answers': [], 'sessions': [], 'seen': [], 'reports': [], **e})
    ornek = dict(dolu['st']['examples'][0], id='<img src=x onerror=alert(1)>')
    for ad, d in {
        'sorunun şekli': {KEY: json.dumps(bos), 'zp-session-v1': json.dumps({'questions': [dict(zihin['q'], visual=ZEHIR)]})},
        'önceki oturumun şıkkı': {KEY: json.dumps(bos), 'zp-previous-session': json.dumps({'questions': [dict(zihin['q'], options=[ZEHIR])]})},
        'sınav raporunun adı': {KEY: json.dumps(bos), 'zp-data-v1': zd(reports=[{'id': 'R-1', 'overall': {}, 'domains': [{'id': 'num', 'total': 1, 'name': ZEHIR}]}])},
        'örneğin kimliği': {KEY: json.dumps({**bos, 'examples': [ornek]})},
        'rol olay kaydı': {KEY: json.dumps(bos), 'rol-atolyesi-profile-events-v1': json.dumps([{'type': ZEHIR}])},
        'rol yanıtı': {KEY: json.dumps(bos), 'rol-atolyesi-v1': json.dumps({**rol, 'reasoning': {}, 'positionSessions': {}, 'answers': {'R01': ZEHIR}})},
    }.items():
        ileti = yukle(s2, {'schema': 'aday-atolyesi-backup-v1', 'values': d})
        denetle('etkin HTML' in ileti and s2.evaluate("k => JSON.parse(localStorage.getItem(k)).cv.text", KEY) == 'korunacak', f'Reddedilir, kayıt korunur: {ad}')

    # 2b) Oturumdaki soru HTML olarak basılır: süzgecin tanımadığı biçim de öğe, bağlantı ya da ekranı kaplayan kutu olamaz.
    IZLI = '<div class="passage" style="position:fixed;inset:0;z-index:9">örtü</div><a href="https://ornek.test/">bağlantı</a><b data-izli="1">kalın</b>'
    s4 = yeni(); ac(s4, 'modules/zihin/index.html', 900)
    oturum = s4.evaluate('''() => { start('learn', 'shape', null, 1); return JSON.parse(JSON.stringify(session)); }''')
    gercek = [q['visual'] for q in oturum['questions']]
    for i, q in enumerate(oturum['questions'][:2]):
        for a in ('visual', 'q', 'exp', 'hint'): q[a] = (q.get(a) or '') + IZLI
        eski = q['answer']; q['options'] = [o + IZLI for o in q['options']]; q['answer'] = eski + IZLI
    oturum['name'] = 'Tur' + IZLI; rapor = {**zihin['d']['reports'][0], 'name': 'Deneme' + IZLI, 'id': 'R-1" style="position:fixed'}
    ileti = yukle(s4, {'schema': 'aday-atolyesi-backup-v1', 'values': {KEY: json.dumps(bos), 'zp-session-v1': json.dumps(oturum), 'zp-data-v1': json.dumps({**zihin['d'], 'errorReviews': {}, 'reports': [rapor]})}})
    denetle('geri yüklendi' in ileti, 'Oturumlu yedek yüklenir: ' + ileti)
    IZ = '''() => [...document.querySelectorAll('#app *')].filter(x => x.matches('[data-izli], a[href*="ornek.test"]') || getComputedStyle(x).position === 'fixed').length'''
    kotu = []
    for y in ('quiz', 'report', 'home', 'progress', 'mistakes', 'pilot', 'exam'):
        ac(s4, 'modules/zihin/index.html#' + y, 100); s4.reload(); s4.wait_for_timeout(500); s4.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
        n = s4.evaluate(IZ)
        if n: kotu.append((y, n))
    denetle(not kotu, f'Kayıtlı soru ve raporda izinli olmayan öğe ve nitelik ekrana çıkmaz {kotu}')
    ac(s4, 'modules/zihin/index.html#quiz', 100); s4.reload(); s4.wait_for_timeout(500)
    denetle('örtü' in s4.inner_text('.questionbox') and s4.evaluate('v => session.questions[2].visual === v', gercek[2]) and s4.locator('.answer').count() >= 3, 'Dokunulmamış soru aynen kalır, oturum sürer')

    # Yarım kalan parça yanındaki metinle birleşip öğe olamaz; soru ekranı da boşalmaz. Her basılan alanda tek tek denenir.
    kotu = []
    for yarim in ('<b data-izli="1" title="', '<a href="https://ornek.test/" x=', '<b style=position:fixed ', '<!-- ', '</section></div></div>'):
        for alan in ('q', 'visual', 'exp', 'hint', 'options', 'name'):
            o = json.loads(json.dumps(oturum)); o['name'] = 'Tur'; o['questions'] = json.loads(json.dumps(oturum['questions'][2:])) * 2
            k = o['questions'][0]
            if alan == 'name': o['name'] = yarim
            elif alan == 'options': k['options'] = [yarim] + k['options'][1:]
            else: k[alan] = yarim
            s4.evaluate("v => { localStorage.setItem('zp-session-v1', v); window.onbeforeunload = null; }", json.dumps(o))
            s4.evaluate("v => { session = GuvenliHtml.kayit(JSON.parse(v)); quiz(); }", json.dumps(o))
            if s4.evaluate(IZ) or s4.locator('#app .answer').count() != len(k['options']) or s4.locator('#app #finish').count() != 1: kotu.append((alan, yarim))
    denetle(not kotu, f'Yarım parça komşu metinle birleşmez, ekran tam çizilir {kotu[:4]}')
    fark = s4.evaluate('''() => { const ayristir = x => new DOMParser().parseFromString('<!doctype html><body>' + x, 'text/html').body.innerHTML; let n = 0, f = 0;
      const gez = x => { if (typeof x === 'string') { n++; const y = GuvenliHtml.html(x); if (ayristir(y) !== ayristir(x) || GuvenliHtml.html(y) !== y) f++; } else if (x && typeof x === 'object') for (const a in x) gez(x[a]); };
      for (const c of Engine.cats) for (let t = 0; t < Engine.typeNames[c.id].length; t++) for (let l = 1; l <= 3; l++) for (let i = 0; i < 25; i++) gez(Engine.question(c.id, t, l));
      for (const x of Discovery.catalog) for (let l = 1; l <= 3; l++) for (let i = 0; i < 8; i++) gez(Discovery.create(x.id, l));
      gez(Assessment.sample()); return [n, f]; }''')
    denetle(fark[0] > 20000 and fark[1] == 0, f'Üretilen bütün sorular ve örnek rapor aynı görünür {fark}')

    # 2c) Türü bozuk CV yedeği eldeki kaydı ezmez, CV ekranını açılmaz bırakmaz.
    for ad, cv in {'metin nesne': {'text': {'a': 1}}, 'gereksinim sayı': {'text': 'x', 'requirements': 5}, 'CV dizi': []}.items():
        ileti = yukle(s2, {'schema': 'aday-atolyesi-backup-v1', 'values': {KEY: json.dumps({**bos, 'cv': cv})}})
        ac(s2, 'workspace.html#cv', 300); s2.reload(); s2.wait_for_timeout(500)
        denetle('CV kaydı geçersiz' in ileti and s2.locator('#cvform').count() == 1 and s2.input_value('#cvform [name=text]') == 'korunacak', f'Türü bozuk CV reddedilir: {ad}')

    # 3) Olağan metin: ekrandan yaz, yedekle, sil, geri yükle.
    s3 = yeni(); ac(s3, 'workspace.html#cv', 1200); s3.fill('#cvform [name=text]', MASUM); s3.wait_for_timeout(400)
    s3.evaluate("([k, st]) => { const x = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({...x, profile: st.profile, examples: st.examples, assessments: st.assessments})); }", [KEY, s3.evaluate(KUR, MASUM)['st']])
    once = s3.evaluate('k => localStorage.getItem(k)', KEY); ac(s3, 'workspace.html#settings', 100); s3.reload(); s3.wait_for_selector('[data-action=export]')
    with s3.expect_download() as d: s3.click('[data-action=export]')
    f = os.path.join(tempfile.mkdtemp(), 'y.json'); d.value.save_as(f); s3.click('[data-action=clear]'); s3.wait_for_timeout(500); s3.set_input_files('#restore', f)
    s3.wait_for_function("() => /geri yüklendi|aktarılamadı/.test(document.querySelector('#status').textContent)")
    denetle('geri yüklendi' in s3.inner_text('#status') and json.loads(s3.evaluate('k => localStorage.getItem(k)', KEY)) == json.loads(once), 'Olağan metin yedekten aynen döner: ' + s3.inner_text('#status'))
    t.close()
print('SONUÇ', 'KALDI ' + str(len(hata)) if hata else 'zararlı yedek testi geçti')
sys.exit(1 if hata else 0)
