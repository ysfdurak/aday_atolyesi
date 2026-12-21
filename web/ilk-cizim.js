// İlk açılışın önceden çizimi ne zaman gösterilir (21 Aralık 2026). index.html'deki .ilk-cizim, kaydı olmayan ziyaretçinin
// açılış ekranıdır (tools/build-first-paint.cjs üretir). <head>'de, gövde çizilmeden çalışır; gösterilecekse <html>'e
// data-ilk-cizim koyar, style.css de "açılıyor" yer tutucusu yerine bu çizimi gösterir. app.js açılınca #app'i aynı
// çizimle değiştirir. Gösterilmez: bu tarayıcıda çalışma kaydı varsa (açılış ekranı kayda göre değişir), adres başka bir
// ekranı açıyorsa, statik demoda (site-base.js: ?static=1 ya da github.io; ekran farklı), İngilizce tanıtım turunda.
(function () {
  'use strict';
  try {
    if (location.hash && !/^#(home)?$/.test(location.hash)) return;
    const q = new URLSearchParams(location.search);
    if (q.get('static') === '1' || /\.github\.io$/i.test(location.hostname)) return;
    // İngilizce tanıtım turu (en-tour.js) ekrana karşılıklar ve rehber paneli ekler: çizim onunla değişir
    if (q.get('lang') === 'en' || (q.get('lang') !== 'tr' && sessionStorage.getItem('aa_lang') === 'en')) return;
    // Çalışma kaydı anahtarları: core.js AA.keys ve account-sync.js (tests/check-first-paint.cjs denetler)
    for (let i = 0; i < localStorage.length; i++)
      if (/^(aa-|zp-|mizac|rol-atolyesi)/.test(localStorage.key(i) || '')) return;
    document.documentElement.setAttribute('data-ilk-cizim', '');
  } catch (e) {
    /* depolama kapalıysa önceden çizim gösterilmez: uygulama da kaydı okuyamaz, ekranı kendisi söyler */
  }
})();
