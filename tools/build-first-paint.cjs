// İlk açılışın önceden çizimi (21 Aralık 2026). Hazırlık alanı ilk ekranı (Çalışma alanım) app.js ve ondan önceki ~20
// betik inip çalışınca çiziyordu; telefonda yavaş ağda ilk kez gelen ziyaretçi ~3,8 sn "Hazırlık alanın açılıyor…"
// görüyordu (ortak ekran testi, kayma). Bu araç uygulamanın kendi kodunu (web/*.js) Node'da, kaydı olmayan ziyaretçi
// için çalıştırır ve çıkan #app içeriğini web/index.html'deki işaretlerin arasına yazar. web/ilk-cizim.js bu çizimi yalnız
// kaydı olmayan ziyaretçide, açılış ekranında ve statik demo dışında gösterir; app.js açılınca #app'i aynı çizimle değiştirir.
//   node tools/build-first-paint.cjs          → web/index.html güncellenir
//   node tools/build-first-paint.cjs --check  → güncel değilse hata (npm test → tests/check-first-paint.cjs)
const fs = require('node:fs'),
  vm = require('node:vm');

// index.html'deki açılış betikleri (en-tour ve ölçüm hariç: ikisi de #app çizimini değiştirmez).
const SCRIPTS = [
  'site-base.js',
  'position-context.js',
  'case-index.js',
  'content-loader.js',
  'case-engine.js',
  'learning-engine.js',
  'module-contracts.js',
  'core.js',
  'preparation-plan.js',
  'pilot-progress.js',
  'account-sync.js',
  'reliability.js',
  'evidence-engine.js',
  'workspace-ux.js',
  'position-paths.js',
  'growth-engine.js',
  'rehearsal-engine.js',
  'ortak-arayuz.js',
  'ortak-metin.js',
  'app.js',
];
const START = '<!-- ilk-cizim:basla -->',
  END = '<!-- ilk-cizim:bitir -->';

function firstPaint() {
  const nodes = {},
    el = () => ({
      dataset: {},
      style: {},
      setAttribute() {},
      getAttribute: () => null,
      removeAttribute() {},
      addEventListener() {},
      appendChild() {},
      remove() {},
      focus() {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    }),
    app = { ...el(), innerHTML: '' },
    store = new Map(),
    origin = 'https://aday.ysfdurak.com',
    w = {
      location: {
        href: origin + '/workspace',
        origin,
        hostname: 'aday.ysfdurak.com',
        pathname: '/workspace',
        search: '',
        hash: '',
      },
      localStorage: {
        getItem: k => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: k => store.delete(k),
        key: i => [...store.keys()][i] ?? null,
        get length() {
          return store.size;
        },
      },
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      document: {
        currentScript: { src: origin + '/site-base.js', dataset: {} },
        hidden: false,
        readyState: 'loading',
        documentElement: el(),
        head: el(),
        body: { ...el(), dataset: {} },
        querySelector: s => (s === '#app' ? app : nodes[s] || null),
        querySelectorAll: () => [],
        getElementById: id => (id === 'app' ? app : null),
        createElement: el,
        addEventListener() {},
        removeEventListener() {},
      },
      navigator: { onLine: true, userAgent: 'node' },
      fetch: () => new Promise(() => {}), // ilk çizim ağ yanıtını beklemez
      setTimeout: () => 0,
      clearTimeout() {},
      setInterval: () => 0,
      clearInterval() {},
      scrollTo() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {},
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      MutationObserver: class {
        observe() {}
      },
      Event: class {
        constructor(type) {
          this.type = type;
        }
      },
      CustomEvent: class {
        constructor(type, o) {
          this.type = type;
          this.detail = o?.detail;
        }
      },
      URL,
      URLSearchParams,
      AbortController,
      Response: class {},
      Intl,
      console,
    };
  w.window = w.self = w.globalThis = w;
  vm.createContext(w);
  for (const f of SCRIPTS) {
    if (f === 'site-base.js') w.document.currentScript = { src: origin + '/site-base.js', dataset: {} };
    vm.runInContext(fs.readFileSync('web/' + f, 'utf8'), w, { filename: 'web/' + f });
  }
  if (!app.innerHTML.includes('id="dashboard-next"'))
    throw Error('İlk çizimde açılış ekranı yok: ' + app.innerHTML.slice(0, 200));
  // Tarihe bağlı metin olmamalı: önceden çizim derlendiği günden bağımsız aynı kalmalı.
  if (/\d{1,2}\.\d{1,2}\.\d{4}|\b20\d\d-\d\d-\d\d\b/.test(app.innerHTML))
    throw Error('İlk çizimde tarih var; önceden çizilemez.');
  return app.innerHTML;
}

const html = fs.readFileSync('web/index.html', 'utf8'),
  a = html.indexOf(START),
  b = html.indexOf(END);
if (a < 0 || b < a) throw Error('web/index.html içinde ' + START + ' … ' + END + ' işaretleri yok.');
const next =
  html.slice(0, a + START.length) + '<div class="ilk-cizim">' + firstPaint() + '</div>' + html.slice(b);
if (process.argv.includes('--check')) {
  if (next !== html) {
    console.error('web/index.html içindeki ilk çizim güncel değil: node tools/build-first-paint.cjs');
    process.exit(1);
  }
  console.log('İlk çizim güncel.');
} else {
  fs.writeFileSync('web/index.html', next);
  console.log('İlk çizim yazıldı: ' + (next.length - html.length + (b - a - START.length)) + ' karakter.');
}
