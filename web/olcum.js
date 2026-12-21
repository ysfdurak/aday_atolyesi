// Anonim kullanım ölçümü ve geri bildirim (ortak servis: olcum.ysfdurak.com; kaynak: ysfdurak.com → sunucu/olcum).
// Yalnız resmî demo adresinde yüklenir: kendi sunucusuna ya da şirket içine kurulan kopyalar dışarıya hiç istek atmaz.
// Gönderilenler: ekran adı (# sonrasının ilk parçası: home, plan, cases…; modül sayfalarında zihin, zihin-exam, mizac…),
// işlem adı (vaka gönderdi, prova tamamladı, pozisyon seçti; oturumda bir kez), aktif süre, cihaz türü, dil.
// Vaka cevapları, CV, dosyalar, ad, e-posta ve IP gönderilmez; çerez yok; DNT/GPC'ye uyar.
// Geri bildirim, kenar menüsündeki ve sayfa altındaki "Geri bildirim ver" bağlantısından açılır;
// servis yüklenmezse bağlantı görünmez (html[data-olcum] yoksa CSS gizler).
(function () {
  if (location.hostname !== 'aday.ysfdurak.com') {
    // Resmî demo dışında (kurum kurulumu, yerel kopya) ortak ölçüm yüklenmez; yerine ağ isteği göndermeyen
    // "Geri bildirim ver" köşe düğmesi gelir (ysfdurak.com/sablonlar/geri-bildirim). Ayarı sayfadaki
    // <meta name="geri-bildirim">: kurum data-adres ile kendi adresine yönlendirir, data-kapali ile kapatır.
    var g = document.createElement('script');
    g.src = '/geri-bildirim.js';
    g.defer = true;
    document.head.appendChild(g);
    return;
  }
  // Resmî demoda köşe düğmesi yok (geri bildirim kenar menüsünden açılır): üst çubuktaki yer tutucu boş yer kaplamasın.
  document.documentElement.setAttribute('data-olcum-resmi', '');
  // Atölye modülleri (/modules/zihin|mizac|rol/) ayrı sayfadır: ekran adına modül adı önek olarak eklenir
  // (ör. "zihin", "zihin-exam", "mizac"); yoksa modül içindeki "home" ana uygulamanın "home"u ile karışırdı.
  var modul = (location.pathname.match(/\/modules\/([a-z]+)\//) || [])[1] || '';
  // Aramadan gelen statik sayfalar (mulakat-sorulari/) uygulamanın ekranı değil: sayfa türüyle sayılır.
  var statik = /^\/mulakat-sorulari\/ingilizce\//.test(location.pathname)
    ? 'web-mulakat-ingilizce'
    : /^\/mulakat-sorulari\/[^/]+\//.test(location.pathname)
      ? 'web-mulakat-rol'
      : /^\/mulakat-sorulari\/?$/.test(location.pathname)
        ? 'web-mulakat'
        : '';
  var ekranAdi = function () {
    if (statik) return statik;
    var parca = (location.hash.slice(1) || 'home').split('/')[0].replace(/[^a-z0-9-]/gi, '') || 'home';
    if (!modul) return parca;
    if (parca === 'home') parca = (new URLSearchParams(location.search).get('view') || '').replace(/[^a-z0-9-]/gi, '');
    return parca ? modul + '-' + parca : modul;
  };
  var kuyruk = (window.olcumKuyruk = window.olcumKuyruk || []);
  var son = '';
  var bildir = function () {
    var ad = ekranAdi();
    if (ad === son) return;
    son = ad;
    (window.olcumKuyruk || kuyruk).push(['ekran', ad]);
  };
  bildir();
  addEventListener('hashchange', bildir);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-geri-bildirim]');
    if (!a || !window.olcum) return;
    e.preventDefault();
    window.olcum.geriBildirimAc(e);
  });
  // İşlemler (21 Aralık 2026): ekran yalnız nereye bakıldığını söylüyordu. Asıl işler başarıyla bitince oturumda bir kez
  // sayılır: vaka cevabı gönderildi, prova tamamlandı, hedef pozisyon seçildi. Cevap, metin ve pozisyon adı gitmez.
  // Motorlar ertelenmiş betiklerle (defer) yüklenir; sarmalama sayfa hazır olunca yapılır, olmayan motor atlanır.
  var giden = {};
  var olay = function (ad) { if (giden[ad]) return; giden[ad] = 1; (window.olcumKuyruk || kuyruk).push(['olay', ad]); };
  var sarmala = function (nesne, ad, olayAdi) {
    var o = window[nesne];
    if (!o || typeof o[ad] !== 'function' || o[ad].__olcum) return;
    var gercek = o[ad];
    o[ad] = function () { var r = gercek.apply(this, arguments); olay(olayAdi); return r; };   // hata atarsa sayılmaz
    o[ad].__olcum = true;
  };
  document.addEventListener('DOMContentLoaded', function () {
    sarmala('CaseEngine', 'submit', 'islem:vaka_gonderdi');
    sarmala('Rehearsal', 'complete', 'islem:prova_tamamladi');
    sarmala('Positions', 'save', 'islem:pozisyon_secti');
  });
  var s = document.createElement('script');
  s.src = 'https://olcum.ysfdurak.com/olcum.js';
  s.defer = true;
  s.dataset.proje = 'aday';
  s.dataset.dugme = 'yok';
  s.dataset.renk = '#163d37';
  s.onload = function () {
    if (window.olcum) document.documentElement.setAttribute('data-olcum', '');
  };
  document.head.appendChild(s);
})();
