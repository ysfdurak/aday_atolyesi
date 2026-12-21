(function (root) {
  'use strict';
  let pending = null,
    ready = false;
  function script(path) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      // Alt klasörde yayında (ör. GitHub Pages) yolu yayın köküne göre çöz.
      el.src = root.AA_URL ? root.AA_URL(path) : path;
      el.onload = resolve;
      el.onerror = () => {
        el.remove();
        reject(Error('Vaka belgeleri yüklenemedi. Bağlantını kontrol edip tekrar dene.'));
      };
      document.body.appendChild(el);
    });
  }
  function load() {
    if (ready) return Promise.resolve();
    if (pending) return pending;
    pending = (async () => {
      await script('/case-archive-v1.js');
      await script('/case-data.js');
      ready = true;
    })().finally(() => {
      pending = null;
    });
    return pending;
  }
  let feedbackPending = null,
    feedbackReady = false;
  function loadFeedback() {
    if (feedbackReady) return Promise.resolve();
    if (feedbackPending) return feedbackPending;
    feedbackPending = script('/response-data.js')
      .then(() => {
        feedbackReady = true;
      })
      .finally(() => {
        feedbackPending = null;
      });
    return feedbackPending;
  }
  // Açılış ekranında (Çalışma alanım) kullanılmayan ekran betikleri ilk çizimden sonra iner (~210 KB). index.html'de hepsi
  // ertelenmiş betikti; telefonda yavaş ağda ilk ekran 29 betiğin hepsini bekleyip ~3,8 sn sonra çiziliyordu (ortak ekran
  // testi, kayma; 21 Aralık 2026). Sıra index.html'deki eski sırayla aynı (async=false: indikleri sırayla çalışır).
  // Bu ekranları açan rota önce bunları bekler (app.js render); açılış ekranı yüklenince yeniden çizilir (düğmeleri bağlanır).
  const LATER = [
    '/case-ui.js',
    '/learning-ui.js',
    '/rubric-examples.js',
    '/review-ui.js',
    '/calibration-ui.js',
    '/pilot-ui.js',
    '/growth-ui.js',
    '/rehearsal-ui.js',
    '/file-work-ui.js',
  ];
  const loaded = new Set();
  let modulesPending = null,
    modulesReady = false;
  function loadModules() {
    if (modulesReady) return Promise.resolve();
    if (modulesPending) return modulesPending;
    modulesPending = Promise.all(
      LATER.filter(path => !loaded.has(path)).map(
        path =>
          new Promise((resolve, reject) => {
            const el = document.createElement('script');
            el.src = root.AA_URL ? root.AA_URL(path) : path;
            el.async = false;
            el.onload = () => {
              loaded.add(path);
              resolve();
            };
            el.onerror = () => {
              el.remove();
              reject(Error('Çalışma araçları yüklenemedi. Bağlantını kontrol edip tekrar dene.'));
            };
            // <head>'e: gövdeyi izleyenler (en-tour.js) betik eklenince ekranı yeniden işlemesin
            document.head.appendChild(el);
          })
      )
    )
      .then(() => {
        modulesReady = true;
      })
      .finally(() => {
        modulesPending = null;
      });
    return modulesPending;
  }
  // Adres doğrudan başka bir ekranı açıyorsa (#settings, #cases…) betikler açılış betikleriyle birlikte insin: önyükleme
  // yalnız indirir, çalıştırma sırası yine loadModules'te (app.js ilk çizimi).
  try {
    if (root.location && root.location.hash && !/^#(home)?$/.test(root.location.hash))
      for (const path of LATER) {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'script';
        link.href = root.AA_URL ? root.AA_URL(path) : path;
        document.head.appendChild(link);
      }
  } catch {
    /* önyükleme yalnız hız içindir */
  }
  root.WorkspaceModules = { load: loadModules, ready: () => modulesReady, later: LATER };
  root.ResponseContent = { load: loadFeedback, ready: () => feedbackReady };
  root.CaseContent = { load, ready: () => ready };
})(window);
