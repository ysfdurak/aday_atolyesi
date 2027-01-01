"""Tarayıcıda site verisi kapalıyken uygulama bekleme yazısında kalmaz, nedenini söyler (hoyrat test, 1 Ocak 2027).

"localStorage" yazmak bile SecurityError verdiği için app.js ilk satırında duruyordu; hazır uyarı ekranı hiç gelmiyordu.
Kullanım: python tests/ekran/depo_kapali_testi.py http://127.0.0.1:5190/
"""
import sys
from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip('/') + '/'
KAPALI = """for (const ad of ['localStorage', 'sessionStorage'])
  Object.defineProperty(window, ad, {configurable: true, get() { throw new DOMException('kapalı', 'SecurityError') }})"""
BOS = "for (const ad of ['localStorage', 'sessionStorage']) Object.defineProperty(window, ad, {configurable: true, value: null})"
hata = []
def denetle(kosul, ad):
    print(('GEÇTİ ' if kosul else 'KALDI ') + ad)
    if not kosul: hata.append(ad)

with sync_playwright() as p:
    t = p.chromium.launch(args=['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
    def ac(yol, betik):
        c = t.new_context(); c.set_default_timeout(30000); c.add_init_script(betik) if betik else None
        s = c.new_page(); s.hatalar = []; s.on('pageerror', lambda e: s.hatalar.append(str(e)[:160]))
        s.goto(ADRES + yol); s.wait_for_timeout(1500); return s
    for ad, betik in (('engelli', KAPALI), ('yok', BOS)):
        for ekran in ('', '#cv', '#examples', '#settings'):
            s = ac('workspace.html' + ekran, betik); m = s.inner_text('#app')
            denetle('cihaz kayıtlarına erişilemiyor' in m and not s.hatalar, f'depo {ad}, {ekran or "açılış"}: nedeni yazıyor {s.hatalar or ""}')
            s.context.close()
        for modul in ('zihin', 'rol', 'mizac'):
            s = ac(f'modules/{modul}/index.html', betik); m = len(s.inner_text('body'))
            denetle(m > 400 and not s.hatalar, f'depo {ad}, {modul}: ekran açılıyor ({m} harf) {s.hatalar or ""}')
            s.context.close()
    s = ac('workspace.html', ''); denetle('erişilemiyor' not in s.inner_text('#app') and not s.hatalar, 'depo açıkken uyarı çıkmaz'); s.context.close()
    t.close()
print('SONUÇ:', 'hepsi geçti' if not hata else f'{len(hata)} madde kaldı')
sys.exit(1 if hata else 0)
