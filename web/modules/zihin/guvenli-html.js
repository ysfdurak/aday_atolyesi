// Soru metni ve şekli HTML olarak basılır; oturum ve raporlar tarayıcı kaydından (yedekten, hesaptan) da gelebilir.
// Kayıttan okunan metinde yalnız soru üreticilerinin kullandığı öğe ve nitelikler kalır. Üretici yeni bir öğe kullanırsa
// buraya eklenir: tests/check-guvenli-html.mjs üreticilerin çıktısını bu listeyle karşılaştırır.
(function (root) {
  'use strict';
  const SAYI = /^-?[\d.]+$/,
    RENK = /^(#[\da-f]{3,8}|[a-z]+)$/i,
    SAYILAR = /^[\d\s.,-]*$/;
  const OGELER = {
    div: { style: /^--size:\s*\d+$/, tabindex: /^0$/ },
    span: {},
    p: {},
    b: {},
    br: {},
    small: {},
    ol: {},
    ul: {},
    li: {},
    table: {},
    thead: {},
    tbody: {},
    tr: {},
    th: {},
    td: {},
    svg: { viewbox: SAYILAR, width: SAYI, height: SAYI, role: /^img$/, 'aria-label': /^[^<>="']*$/ },
    g: { transform: /^[a-z\d\s.,()-]*$/i },
    path: { d: /^[a-z\d\s.,-]*$/i, fill: RENK, stroke: RENK, 'stroke-width': SAYI },
    rect: { x: SAYI, y: SAYI, width: SAYI, height: SAYI, rx: SAYI, fill: RENK, stroke: RENK },
    circle: { cx: SAYI, cy: SAYI, r: SAYI, fill: RENK },
    text: { x: SAYI, y: SAYI, 'text-anchor': /^[a-z]+$/, 'font-size': SAYI, fill: RENK },
  };
  const SINIFLAR = new Set(
    'code scan latin matrix numberGrid passage seqbox sequence spatialBoard spatialExample statement tablewrap'.split(
      ' '
    )
  );
  const izinli = (el, ad, deger) =>
    ad === 'class'
      ? deger.split(/\s+/).every(s => !s || SINIFLAR.has(s) || /^[a-zA-Z]?\d*$/.test(s))
      : !!OGELER[el.localName]?.[ad.toLowerCase()]?.test(deger);
  /** Yalnız izinli öğeler kalır; izinsiz öğe metnine, izinsiz nitelik hiçe iner. İşaret taşıyan metin her zaman
   * ayrıştırılmış hâliyle döner: yarım kalan bir parça, ekranda yanındaki metinle birleşip yeni öğe olamaz. */
  function html(metin) {
    if (!/[<&]/.test(metin)) return metin.replace(/"/g, '');
    const belge = new DOMParser().parseFromString('<!doctype html><body>' + metin, 'text/html'),
      govde = belge.body,
      yorumlar = belge.createNodeIterator(
        govde,
        NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_PROCESSING_INSTRUCTION
      );
    for (let y; (y = yorumlar.nextNode());) y.remove();
    for (const el of [...govde.querySelectorAll('*')]) {
      if (!Object.hasOwn(OGELER, el.localName)) {
        el.replaceWith(belge.createTextNode(el.textContent));
        continue;
      }
      for (const n of [...el.attributes]) if (!izinli(el, n.name, n.value)) el.removeAttribute(n.name);
    }
    // Üreticilerin yazımı korunur (boş şekil öğesi "/>" ile biter): geçerli kayıt harfi harfine aynı kalır.
    return govde.innerHTML.replace(/><\/(rect|path|circle)>/g, '/>');
  }
  /** Kaydın bütün metinleri. Kullanıcının notları (errorReviews) ekrana kaçırılarak basıldığı için olduğu gibi kalır. */
  function kayit(x) {
    if (typeof x === 'string') return html(x);
    if (!x || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(kayit);
    return Object.fromEntries(
      Object.entries(x).map(([ad, v]) => [
        html(ad),
        ad === 'errorReviews' ? v : ad === 'id' ? kimlik(v) : kayit(v),
      ])
    );
  }
  const kimlik = v => (typeof v === 'string' ? v.replace(/[<>"'&]/g, '') : kayit(v));
  root.GuvenliHtml = { html, kayit, OGELER, SINIFLAR };
})(typeof window === 'undefined' ? globalThis : window);
