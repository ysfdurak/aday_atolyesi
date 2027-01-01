"""Aday Atölyesi tarayıcı senaryosu: ortak ajan (ysfdurak.com/sablonlar/kurum-paketi/yuk/ajan.py) bununla girer.

Aralık 2026 kararı: Aday'ın yük testi (tools/yuk-testi/senaryo.js, k6) ve kullanıcı gibi gezen ajan kapsamı.
Vitrinde rol düğmesiyle girilir (/signin-with-chatgpt). Ağırlıklar alan gözüyle: ziyaretçilerin çoğu aday olarak
dener; İK değerlendiricisi teslimlere bakar; pilot yöneticisi az gelir.
Kurum kipi (kurulum/KURULUM.md → Yol B: vitrin kapalı, kimliği kurumun ters vekili doğrular): YUK_VEKIL_SIRRI verilirse
(sunucunun AUTH_PROXY_SECRET'i) rol düğmesi yoktur; tarayıcı ters vekil gibi her isteğe yuk-<rol>@kurum.test e-postasını
(x-aday-eposta) ve sırrı (x-aday-vekil-anahtari) ekler. Roller tools/yuk-kurum-tohum.mjs ile atanır (1 Ocak 2027, #887).
"""
import os

ROLLER = {"aday": 6, "degerlendirici": 2, "yonetici": 1}
ROL_DUGME = {"aday": "Aday", "degerlendirici": "İK değerlendiricisi", "yonetici": "Pilot yöneticisi"}
# Kurumda hesap ekranı kimliği ve rolü böyle yazar (web/pilot-ui.js): giriş tutmazsa ekranlar yine açılır (çalışma kaydı
# cihazda), ama hesap ekranı "giriş yap" der; bu yüzden basla() rolü hesap ekranından doğrular.
KURUM_ROL_YAZISI = {"aday": "Hesap türü: Aday", "degerlendirici": "Değerlendirici çalışma alanı", "yonetici": "Pilot yönetimi"}
ADRES = {}
VEKIL_SIRRI = os.environ.get("YUK_VEKIL_SIRRI")


def basla(sayfa, adres, rol):
    ADRES[id(sayfa)] = adres
    if VEKIL_SIRRI:
        sayfa.set_extra_http_headers({"x-aday-eposta": f"yuk-{rol}@kurum.test", "x-aday-vekil-anahtari": VEKIL_SIRRI})
        sayfa.goto(adres.rstrip("/") + "/workspace#pilot")
        sayfa.wait_for_selector(f"#pilot-content :text('yuk-{rol}@kurum.test')")
        sayfa.wait_for_selector(f"main :text-is('{KURUM_ROL_YAZISI[rol]}')")
        return
    sayfa.goto(adres.rstrip("/") + "/signin-with-chatgpt")
    sayfa.get_by_role("button", name=ROL_DUGME[rol], exact=True).click()
    sayfa.wait_for_selector("main h1, main h2")


# Telefonda alt sekmeler kısa adlıdır (Alanım, Plan, Vakalar, Mülakat); kalanlar "Diğer ☰" çekmecesindedir.
KISA = {"Çalışma alanım": "Alanım", "Hazırlık planım": "Plan", "Vaka Atölyesi": "Vakalar", "Mülakat hazırlığı": "Mülakat"}


def menu(sayfa, ad):
    sayfa.locator("nav a:visible, nav button:visible").first.wait_for()  # menü sayfa başlığından sonra çizilir
    for etiket in (KISA.get(ad), ad):  # telefonda önce kısa sekme adı
        if not etiket:
            continue
        oge = sayfa.locator("nav a:visible, nav button:visible").filter(has_text=etiket).first
        if oge.count():
            oge.click()
            sayfa.wait_for_selector("main h1, main h2")
            return
    diger = sayfa.locator("button:visible").filter(has_text="Diğer").first
    if diger.count():
        diger.click()
    sayfa.locator("a:visible, button:visible").filter(has_text=ad).first.click()
    sayfa.wait_for_selector("main h1, main h2")


def calisma(sayfa):
    menu(sayfa, "Çalışma alanım")


def plan(sayfa):
    menu(sayfa, "Hazırlık planım")


def vaka(sayfa):
    menu(sayfa, "Vaka Atölyesi")


def mulakat(sayfa):
    menu(sayfa, "Mülakat hazırlığı")


def gelisim(sayfa):
    menu(sayfa, "Gelişimim")


ADIMLAR = {
    "aday": [("calisma", calisma), ("plan", plan), ("vaka", vaka), ("mulakat", mulakat), ("gelisim", gelisim)],
    "degerlendirici": [("calisma", calisma), ("vaka", vaka), ("gelisim", gelisim)],
    "yonetici": [("calisma", calisma), ("gelisim", gelisim), ("plan", plan)],
}
DUSUNME = {"aday": (20, 60), "degerlendirici": (30, 90), "yonetici": (30, 90)}
ROL_EKRAN = {"aday": 390}
