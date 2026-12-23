// Mülakat soruları sayfaları: web/mulakat-sorulari/ (aramadan gelen ziyaretçi için statik sayfalar).
//
// Neden: Google Trends'te (Türkiye) "mülakat soruları" sürekli ve yüksek aranıyor; aramaların çoğu
// "<rol> mülakat soruları", "mülakat soruları ve cevapları", "ingilizce mülakat soruları". Uygulama
// (workspace.html) JavaScript ile açıldığı için aramada görünmüyordu. Bu betik var olan içerikten
// (content/positions.json, yetkinlik ve senaryo bankaları) her pozisyon için bir sayfa, bir dizin ve
// İngilizce mülakat soruları sayfası üretir. Yeni soru uydurmaz; senaryolar bankadaki özgün sorulardır.
//
//   node tools/build-mulakat-sayfalari.cjs            -> sayfaları ve web/sitemap.xml'i yazar
//   node tools/build-mulakat-sayfalari.cjs --kontrol  -> yazmaz; güncel değilse hata verir (npm test)
const fs = require('node:fs');
const path = require('node:path');

const KONTROL = process.argv.includes('--kontrol');
const SITE = 'https://aday.ysfdurak.com';
const KOK = 'web/mulakat-sorulari';
const oku = f => JSON.parse(fs.readFileSync(f, 'utf8'));

const P = oku('content/positions.json');
const positions = Array.isArray(P) ? P : Object.values(P);
const posItems = Object.values(oku('content/position-items.json')).flat();
const comp = oku('content/competencies-v040.json');
const base = oku('content/role-base-v020.json');
const exp = oku('content/role-expansion.json');
const dims = new Map([...comp.dimensions, ...base.dimensions].map(d => [d.id, d]));
const bank = [...posItems, ...comp.items, ...base.items, ...exp];
// Şıkların son hâli editoryal dosyadadır; sayfalar uygulamayla aynı metni göstersin.
const sonMetin = oku('content/role-editorial-v041.json').options;
for (const q of bank) (sonMetin[q.id] || []).forEach((metin, i) => (q.options[i].text = metin));
// Sahnesiyle birlikte baştan yazılan sorular (eski hâli previousItems'ta kalır)
const yeniden = oku('content/role-rewrite-v042.json').items;
for (const q of bank) {
  const y = yeniden[q.id];
  if (!y) continue;
  if (y.scene) q.scene = y.scene;
  for (const o of q.options) Object.assign(o, y.options[o.score]);
}

const esc = t =>
  String(t ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const TR = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const slug = s =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, c => TR[c])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const buyuk = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
const baslikHarf = s =>
  s
    .split(' ')
    .map(w => (w === '/' || w === 've' ? w : buyuk(w)))
    .join(' ');

const GRUP = [
  ['Depo ve operasyon', ['operations_specialist', 'operations']],
  ['Analiz, veri ve finans', ['analyst']],
  ['Uzman rolleri', ['specialist']],
  ['Yöneticilik ve liderlik', ['team']],
  ['İlk iş', ['graduate']],
];

// Bir pozisyon için senaryolar: önce pozisyonun kendi sorusu, sonra odak yetkinliklerinin her birinden
// (rol türüne uygun) ilk temel senaryo, en çok 6 senaryo.
function senaryolar(p) {
  const uygun = i =>
    i.type === 'choice' &&
    Array.isArray(i.options) &&
    i.options.some(o => o.score === 3) &&
    (!i.roles || i.roles.includes(p.roleType) || i.roles.includes('custom'));
  const out = posItems.filter(i => (i.positions || []).includes(p.id) && uygun(i));
  // Aynı yetkinliği paylaşan roller aynı senaryoları göstermesin: o yetkinlikte en az kullanılan senaryo seçilir.
  for (const d of p.focus) {
    const aday = bank.filter(i => i.dim === d && uygun(i) && !(i.positions || []).length && !out.includes(i));
    aday.sort((a, b) => (kullanim.get(a) || 0) - (kullanim.get(b) || 0));
    if (aday[0]) {
      out.push(aday[0]);
      kullanim.set(aday[0], (kullanim.get(aday[0]) || 0) + 1);
    }
    if (out.length >= 6) break;
  }
  return out.slice(0, 6);
}
const kullanim = new Map();

const CSS = 'sayfa.css';
function kabuk({ kok, baslik, aciklama, url, h1, alt, govde, ld }) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<!-- Geri bildirim (resmî demo dışında): kurum kendi adresini data-adres ile yazar ya da data-kapali ekler -->
<meta name="geri-bildirim" data-proje="Aday Atölyesi" data-depo="ysfdurak/aday_atolyesi">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#163d37">
<title>${esc(baslik)}</title>
<meta name="description" content="${esc(aciklama)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:locale" content="tr_TR"><meta property="og:site_name" content="Aday Atölyesi">
<meta property="og:title" content="${esc(baslik)}"><meta property="og:description" content="${esc(aciklama)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="https://ysfdurak.com/img/aday-atolyesi/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${kok}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${kok}mulakat-sorulari/${CSS}">
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<header class="ust"><a class="marka" href="${kok}mulakat-sorulari/">Aday Atölyesi · Mülakat soruları</a><a class="git" href="${kok}workspace.html#plan">Hazırlığa başla</a></header>
<main>
${govde.nav}
<h1>${esc(h1)}</h1>
<p class="alt">${esc(alt)}</p>
${govde.html}
</main>
<footer><p><a href="${kok}mulakat-sorulari/">Bütün roller</a> · <a href="${kok}mulakat-sorulari/ingilizce/">İngilizce mülakat soruları</a> · <a href="${kok}workspace.html">Aday Atölyesi</a> · <a href="https://ysfdurak.com/">ysfdurak.com</a></p><p>Hazırlık amaçlıdır; işe alınma olasılığı hesaplanmaz. Senaryolar özgün hazırlık sorularıdır ve uzman incelemesi bekler; gerçek bir şirketin mülakat sorusu değildir.</p></footer>
<script src="${kok}olcum.js"></script>
</body>
</html>
`;
}

const bc = (...a) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: a.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});

function rolSayfasi(p) {
  const ad = buyuk(p.name),
    s = slug(p.name),
    url = `${SITE}/mulakat-sorulari/${s}/`;
  const odak = p.focus.map(d => dims.get(d)).filter(Boolean);
  const sen = senaryolar(p);
  const baslik = `${baslikHarf(p.name)} Mülakat Soruları ve Örnek Cevaplar | Aday Atölyesi`;
  const aciklama = `${ad} mülakatında ne sorulur? ${odak
    .slice(0, 3)
    .map(d => d.name.toLocaleLowerCase('tr'))
    .join(', ')} sorularına örnek senaryolar, güçlü cevabın özellikleri ve sık yapılan hatalar.`.slice(
    0,
    160
  );
  const yet = odak
    .map(
      d => `<section class="yet" id="${d.id}"><h3>${esc(d.name)}</h3><p class="m">${esc(d.subtitle)}</p>
<p class="soru"><b>Sorulabilecek soru:</b> ${esc(d.interview)}</p>
<ul><li><b>Güçlü cevapta:</b> ${esc(d.expectation)} ${esc(d.anchor)}</li><li><b>Sık yapılan hata:</b> ${esc(d.risk)}</li><li><b>Hazırlık:</b> ${esc(d.action)}</li></ul></section>`
    )
    .join('\n');
  const senHtml = sen
    .map(i => {
      const iyi = i.options.find(o => o.score === 3),
        zayif = i.options.find(o => o.score === 0);
      const d = dims.get(i.dim);
      return `<details><summary><span class="etiket">${esc(d ? d.name : '')}</span>${esc(i.title)}</summary><p>${esc(i.scene)}</p>
<p class="iyi"><b>En güçlü yaklaşım:</b> ${esc(iyi.text)} <span class="m">${esc(iyi.why)}</span></p>${
        zayif
          ? `<p class="zayif"><b>Zayıf yaklaşım:</b> ${esc(zayif.text)} <span class="m">${esc(zayif.why)}</span></p>`
          : ''
      }</details>`;
    })
    .join('\n');
  const grup = GRUP.find(g => g[1].includes(p.roleType));
  const komsu = positions
    .filter(x => x !== p && grup && grup[1].includes(x.roleType))
    .map(x => `<li><a href="../${slug(x.name)}/">${esc(buyuk(x.name))}</a></li>`)
    .join('');
  const html = `<div class="ozet"><b>Kısaca</b><p>${esc(ad)} mülakatında görüşmeci şu yetkinliklere bakar: ${odak
    .map(d => `<a href="#${d.id}">${esc(d.name.toLocaleLowerCase('tr'))}</a>`)
    .join(', ')}. ${esc(p.context)}</p></div>
<h2>Değerlendirilen yetkinlikler ve sorular</h2>
${yet}
<h2>Senaryo soruları: hangi cevap güçlü?</h2>
<p>Görüşmelerde sık kullanılan "Böyle bir durumda ne yaparsın?" soruları. Önce kendi cevabını düşün, sonra aç.</p>
${senHtml}
<div class="cta"><p>Bu rol için kişisel hazırlık planı, vaka çalışması ve görüşme provası uygulamada; ücretsiz, hesapsız.</p><a class="git" href="../../workspace.html#plan">${esc(ad)} için hazırlığa başla</a></div>
${komsu ? `<h2>Benzer roller</h2><ul class="roller">${komsu}</ul>` : ''}`;
  return kabuk({
    kok: '../../',
    baslik,
    aciklama,
    url,
    h1: `${ad} mülakat soruları`,
    alt: `${odak.length} yetkinlik · ${sen.length} senaryo · güçlü ve zayıf cevap örnekleri`,
    govde: {
      nav: `<nav class="iz"><a href="../">Mülakat soruları</a> › ${esc(ad)}</nav>`,
      html,
    },
    ld: [bc(['Mülakat soruları', `${SITE}/mulakat-sorulari/`], [ad, url])],
  });
}

// İngilizce mülakat soruları: özgün içerik (yurt dışı ve uzaktan iş başvuruları için).
const EN = [
  [
    'Tell me about yourself.',
    'Kısa bir hikâye: şu anki işin, en güçlü bir sonucun ve neden bu role başvurduğun. Özgeçmişi baştan okuma.',
    'I work in warehouse operations, where I lead process improvement. Last year I redesigned our picking flow and cut late shipments by a fifth. I want to bring that mix of operations and data to a role like this one.',
    'Hayat hikâyesi anlatmak; 2 dakikayı geçmek.',
  ],
  [
    'Why do you want to work here?',
    'Şirketi araştırdığını gösteren somut bir neden ve senin katkın.',
    'Your team is scaling fulfilment across new markets, and that is exactly the problem I have been solving: making a process work at higher volume without adding chaos.',
    'Yalnız maaş, konum ya da "büyük şirket" demek.',
  ],
  [
    'What is your greatest strength?',
    'Bir güçlü yan ve onu kanıtlayan bir örnek.',
    'I turn messy data into decisions. When our cost reports took hours every month, I built a dashboard that cut the work to minutes and made the trend visible to managers.',
    'Kanıtsız sıfatlar: "çalışkanım, takım oyuncusuyum".',
  ],
  [
    'What is your greatest weakness?',
    'Gerçek ama işi engellemeyen bir zayıflık ve onu nasıl geliştirdiğin.',
    'I used to take on too much myself. I now agree priorities with my manager each week and delegate tasks that others can grow with.',
    '"Mükemmeliyetçiyim" gibi gizli övgü.',
  ],
  [
    'Tell me about a challenge you faced at work.',
    'STAR yapısı: durum, görev, eylem, sonuç (Situation, Task, Action, Result); sonuç sayıyla.',
    'During peak season our dock was overloaded (situation). I had to keep shipments on time (task). I introduced time slots for inbound trucks (action), and waiting time dropped by about a third (result).',
    'Sonucu söylememek ya da ekibin işini kendine yazmak.',
  ],
  [
    'Describe a conflict with a colleague and how you handled it.',
    'Kişiyi değil sorunu konuşman, ortak veriye dayanman ve ilişkinin sürmesi.',
    'A planner and I disagreed about shift capacity. Instead of arguing, we pulled the last month of hourly volumes together and agreed on a rule we both could defend.',
    'Karşı tarafı suçlamak.',
  ],
  [
    'Tell me about a time you failed.',
    'Sorumluluk alman ve ne öğrendiğin.',
    'I launched a new report without testing it with users, and nobody used it. I learned to involve two or three users before building anything, and the next version was adopted.',
    'Başarısızlığı başkasına yüklemek ya da "hiç olmadı" demek.',
  ],
  [
    'How do you use data to make decisions?',
    'Bir karar, kullandığın veri ve verinin sınırı.',
    'Before changing a process, I measure the current state for at least a few weeks, then compare after the change. If the data is incomplete, I say so and decide on a smaller, reversible step.',
    'Araç adı sayıp karar örneği vermemek.',
  ],
  [
    'Why are you leaving your current job?',
    'Olumlu ve ileriye dönük bir neden.',
    'I have learned a lot, and I am looking for a role where I can work on larger, international processes.',
    'Eski işverenini kötülemek.',
  ],
  [
    'Have you worked remotely or with international teams?',
    'Uzaktan çalışma alışkanlıkları: yazılı iletişim, zaman farkı, kendi işini yönetme.',
    'Most of my project work is done asynchronously: I write short updates, keep decisions in a shared document and agree response times with the team.',
    '"Evet, sorun olmaz" deyip örnek vermemek.',
  ],
  [
    'What are your salary expectations?',
    'Araştırılmış bir aralık ve esneklik.',
    'Based on similar roles, I am looking at a range of X to Y, and I am open to discussing the full package.',
    'Tek ve kesin bir rakam söyleyip konuşmayı kapatmak.',
  ],
  [
    'Do you have any questions for us?',
    'Rolü ve ekibi anlamaya dönük 2-3 soru hazırla.',
    'What would success look like in this role after six months? What is the biggest challenge the team is facing right now?',
    '"Hayır, yok" demek.',
  ],
];

function enSayfasi() {
  const url = `${SITE}/mulakat-sorulari/ingilizce/`;
  const html = `<div class="ozet"><b>Kısaca</b><p>İngilizce mülakatta en sık sorulan 12 soru, görüşmecinin aslında neye baktığı, kısa örnek cevaplar ve sık yapılan hata. Örnek cevapları ezberleme; kendi deneyiminle değiştir ve yüksek sesle prova et.</p></div>
${EN.map(
  ([q, bak, cev, hata], i) =>
    `<section class="yet"><h3 lang="en">${i + 1}. ${esc(q)}</h3><ul><li><b>Neye bakılır:</b> ${esc(bak)}</li><li><b>Örnek cevap:</b> <span lang="en">${esc(cev)}</span></li><li><b>Kaçın:</b> ${esc(hata)}</li></ul></section>`
).join('\n')}
<div class="cta"><p>Cevaplarını kendi örneklerinle hazırla ve görüşme provası yap.</p><a class="git" href="../../workspace.html#plan">Hazırlığa başla</a></div>`;
  return kabuk({
    kok: '../../',
    baslik: 'İngilizce Mülakat Soruları ve Cevapları: En Sık 12 Soru | Aday Atölyesi',
    aciklama:
      'İngilizce mülakat soruları ve örnek cevaplar: Tell me about yourself, strengths, weaknesses, STAR yöntemi, maaş beklentisi. Türkçe açıklama ve sık yapılan hatalar.',
    url,
    h1: 'İngilizce mülakat soruları ve cevapları',
    alt: '12 soru · Türkçe açıklama · kısa örnek cevaplar',
    govde: { nav: '<nav class="iz"><a href="../">Mülakat soruları</a> › İngilizce</nav>', html },
    ld: [bc(['Mülakat soruları', `${SITE}/mulakat-sorulari/`], ['İngilizce', url])],
  });
}

function dizin() {
  const url = `${SITE}/mulakat-sorulari/`;
  const gruplar = GRUP.map(([ad, tipler]) => {
    const l = positions.filter(p => tipler.includes(p.roleType));
    return `<h2>${esc(ad)}</h2><ul class="roller">${l.map(p => `<li><a href="${slug(p.name)}/">${esc(buyuk(p.name))}<small>${esc(p.context)}</small></a></li>`).join('')}</ul>`;
  }).join('\n');
  const html = `<div class="ozet"><b>Kısaca</b><p>Mülakatlarda iki tür soru gelir: geçmiş deneyimini soran sorular ("Bir örnek anlatır mısın?") ve durum soruları ("Böyle bir durumda ne yaparsın?"). Her rol sayfasında ikisi için de örnekler, güçlü cevabın özellikleri ve sık yapılan hatalar var.</p></div>
<p><a href="ingilizce/"><b>İngilizce mülakat soruları ve cevapları</b></a>: en sık 12 soru, Türkçe açıklamalı.</p>
${gruplar}`;
  return kabuk({
    kok: '../',
    baslik: `Mülakat Soruları ve Cevapları: ${positions.length} Rol İçin Örnek Senaryolar | Aday Atölyesi`,
    aciklama: `İş mülakatı soruları ve cevapları: depo, operasyon, veri analisti, kalite, proje, İK ve yöneticilik dahil ${positions.length} rol için örnek sorular, güçlü cevap ve sık yapılan hatalar.`,
    url,
    h1: 'Mülakat soruları ve cevapları',
    alt: `${positions.length} rol · deneyim ve durum soruları · İngilizce mülakat`,
    govde: { nav: '', html },
    ld: [bc(['Mülakat soruları', url])],
  }).replace(/href="\.\.\/mulakat-sorulari\/ingilizce\/"/g, 'href="ingilizce/"');
}

const istenen = new Map();
istenen.set(`${KOK}/index.html`, dizin());
istenen.set(`${KOK}/ingilizce/index.html`, enSayfasi());
for (const p of positions) istenen.set(`${KOK}/${slug(p.name)}/index.html`, rolSayfasi(p));

const bugun = new Date().toISOString().slice(0, 10);
const eskiHarita = fs.existsSync('web/sitemap.xml') ? fs.readFileSync('web/sitemap.xml', 'utf8') : '';
const tarih = u =>
  (eskiHarita.match(new RegExp(`<loc>${u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</loc><lastmod>([^<]+)`)) ||
    [])[1] || bugun;
const adresler = [
  `${SITE}/workspace`,
  ...[...istenen.keys()].map(k => SITE + '/' + k.slice(4).replace(/index\.html$/, '')),
];
istenen.set(
  'web/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresler.map(u => `<url><loc>${u}</loc><lastmod>${tarih(u)}</lastmod></url>`).join('\n')}\n</urlset>\n`
);
istenen.set('web/robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);

const fark = [...istenen]
  .filter(([f, c]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== c)
  .map(([f]) => f);
if (KONTROL) {
  if (fark.length) {
    console.error(
      `Mülakat sayfaları güncel değil (${fark.length} dosya): node tools/build-mulakat-sayfalari.cjs. İlk: ${fark[0]}`
    );
    process.exit(1);
  }
  console.log(`${istenen.size} dosya güncel (mülakat sayfaları, sitemap, robots).`);
} else {
  for (const f of fark) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, istenen.get(f));
  }
  console.log(`${positions.length} rol sayfası, dizin ve İngilizce sayfa; ${fark.length} dosya yazıldı.`);
}
