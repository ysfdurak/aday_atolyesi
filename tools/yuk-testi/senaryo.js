// Aday Atölyesi yük testi (k6): canlı vitrindeki gerçek ziyaretçi gibi davranan sanal kullanıcılar.
// Çalıştırma (.github/workflows/yuk-testi.yml bunu yapar):
//   npm run build && npm start   # wrangler dev, yerel D1 + R2, vitrin ayarlarıyla (AA_VITRIN=1)
//   k6 run -e HEDEF=http://127.0.0.1:8787 -e KISI=1000 -e ARTIS=60s -e SURE=120s tools/yuk-testi/senaryo.js
//
// Canlı demo Cloudflare Workers'ta çalışır; orada sunucu ölçeklenir, darboğaz D1'dir. Bu test aynı kodu tek süreçte
// (workerd + yerel SQLite) çalıştırır: uygulama mantığının ve sorguların bin ziyaretçide nasıl davrandığını gösterir.
//
// Bir ziyaretçinin oturumu (alan gözüyle; iş arayan aday, İK değerlendiricisi, pilot yöneticisi):
//   rol düğmesiyle girer → ana sayfayı ve vakaları okur → aday ilerlemesine ve taslağına bakar, taslağı kaydeder
//   (arayüz gibi aynı içeriği bir üst sürümle) → değerlendirici teslimleri listeler → sekme açıkken 30-60 sn'de bir
//   ilerlemeyi yeniden sorar. Vitrin sınırı (server/vitrin.mjs: günde 1500 alan, IP başına saatte 20) dolunca dönen
//   503 "çok yoğun" bir iş kuralıdır: hata değil "dolu" sayacına yazılır. Her sanal kullanıcı ayrı IP'den gelir.
import http from 'k6/http';
import { sleep, check } from 'k6';
import { Counter } from 'k6/metrics';

const HEDEF = __ENV.HEDEF || 'http://127.0.0.1:8787';
const KISI = Number(__ENV.KISI || 5);
const ARTIS = __ENV.ARTIS || '60s';
const SURE = __ENV.SURE || '120s';

export const options = {
  scenarios: {
    ziyaret: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: ARTIS, target: KISI },
        { duration: SURE, target: KISI },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    'http_req_duration{islem:giris}': ['p(95)<1500'],
    'http_req_duration{islem:okuma}': ['p(95)<1000'],
    'http_req_duration{islem:kaydet}': ['p(95)<1500'],
    // İşlem başına ayrı satır (darboğazı bulmak için): ilk istek alanı örnek veriyle kurar
    'http_req_duration{op:me}': ['p(95)<3000'],
    'http_req_duration{op:progress}': ['p(95)<3000'],
    'http_req_duration{op:submissions}': ['p(95)<3000'],
    'http_req_duration{op:save}': ['p(95)<3000'],
    hata: ['count<1'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const hata = new Counter('hata');
const dolu = new Counter('dolu');
const cakisma = new Counter('cakisma');
const bekle = (a, b) => sleep(a + Math.random() * (b - a));
const ROLLER = [
  ['candidate', 75],
  ['reviewer', 20],
  ['admin', 5],
];
const rolSec = () => {
  let r = Math.random() * 100;
  for (const [ad, pay] of ROLLER) if ((r -= pay) < 0) return ad;
  return 'candidate';
};

let cerez = '';
let ip = '';

function istek(yontem, yol, govde, islem, tur, op = '') {
  const h = { 'cf-connecting-ip': ip, ...(cerez ? { Cookie: cerez } : {}) };
  if (govde !== null && govde !== undefined) {
    h.Origin = HEDEF;
    h['Content-Type'] = tur || 'application/json';
  }
  const r = http.request(yontem, HEDEF + yol, govde ?? null, {
    headers: h,
    tags: { islem, op },
    redirects: 0,
    timeout: '30s',
  });
  for (const [ad, liste] of Object.entries(r.cookies || {})) {
    if (!liste.length) continue;
    cerez = cerez
      .split('; ')
      .filter(c => c && !c.startsWith(ad + '='))
      .concat(`${ad}=${liste[0].value}`)
      .join('; ');
  }
  if (r.status === 0) hata.add(1, { islem, neden: 'zaman-asimi' });
  else if (r.status === 503) dolu.add(1, { islem });
  else if (r.status >= 500) hata.add(1, { islem, kod: String(r.status) });
  return r;
}

const api = (op, yontem = 'GET', govde = null) =>
  istek(
    yontem,
    `/api/pilot?op=${op}`,
    govde ? JSON.stringify(govde) : null,
    yontem === 'GET' ? 'okuma' : 'kaydet',
    undefined,
    op
  );

export default function ziyaretci() {
  cerez = '';
  ip = `10.${(__VU >> 8) & 255}.${__VU & 255}.${1 + (__ITER % 250)}`;
  const rol = rolSec();
  istek('GET', '/', null, 'sayfa');
  const g = istek(
    'POST',
    '/signin-with-chatgpt',
    `role=${rol}`,
    'giris',
    'application/x-www-form-urlencoded'
  );
  if (!check(g, { 'giriş 303': r => r.status === 303 })) {
    hata.add(1, { islem: 'giris', kod: String(g.status) });
    bekle(5, 10);
    return;
  }
  const me = api('me');
  if (me.status === 503) {
    bekle(20, 40);
    return;
  }
  if (me.status !== 200) {
    hata.add(1, { islem: 'me', kod: String(me.status) });
    return;
  }
  bekle(5, 15); // vakaları okur

  if (rol === 'candidate') {
    api('progress');
    const s = api('save');
    bekle(20, 40); // vakada çalışır
    // Arayüzün hesap kaydı biçimi (server/pilot-service.mjs validateSave): ilk kayıt sürüm 0, sonrakiler bir üstü.
    let surum = 0,
      kimlik = '';
    try {
      surum = s.json().revision || 0;
      kimlik = s.json().userId || '';
    } catch {
      /* yeni hesap */
    }
    for (let i = 0; i < 2; i++) {
      const durum = {
        schema: 1,
        examples: [{ soru: 'Kendinizi tanıtın', cevap: `Depo operasyonunda ${i + 3} yıl` }],
        checks: { hazirlik: i },
      };
      const r = api('save', 'PUT', {
        revision: surum,
        userId: kimlik,
        payload: { schema: 'aday-atolyesi-backup-v1', values: { 'aa-state-v1': JSON.stringify(durum) } },
      });
      if (r.status === 200) surum = r.json().revision;
      else if (r.status === 409) cakisma.add(1);
      else if (r.status !== 503) hata.add(1, { islem: 'kaydet', kod: String(r.status) });
      bekle(10, 20);
    }
  } else {
    api('submissions');
    if (rol === 'admin') api('members');
  }
  for (let i = 0; i < 3; i++) {
    bekle(30, 60); // sekme açık, arayüz ilerlemeyi yeniler
    api(rol === 'candidate' ? 'progress' : 'submissions');
  }
}
