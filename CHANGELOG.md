# Sürüm geçmişi

## Yayınlanmadı

- **CV metin kontrolü doğru eşleşir:** "MICROSOFT EXCEL" diye büyük harfle yazılmış beceri "bulunamadı", tek harfli "R" ya da "C" her CV'de "geçiyor" görünüyordu. Sözcük başından aranır, büyük harf ve Türkçe ek farkı sayılmaz; "Java", "JavaScript" içinde bulunmaz.
- **Boş gövdeli API isteği** sunucu hatası (500) yerine "Kayıt okunamadı" (400) döner.
- **Site verisi kapalı tarayıcıda uygulama nedenini söyler:** tarayıcıda çerez ve site verisi engelliyse sayfa "Hazırlık alanın açılıyor…" yazısında kalıyordu. Artık kayıtlara erişilemediği yazar; atölyeler de açılır.
- **Kendi yedeğin geri yüklenir:** CV'de, ilanda ya da notlarda "JavaScript: 3 yıl", "Onay = 2 gün", "Online =" veya "<form" geçince uygulama kendi indirdiği yedeği "etkin HTML içeriği" diye reddediyordu. Önceden indirdiğin yedekler de yüklenir.
- **Otomatik kayıt sessizce durmaz:** aynı sözcükler hesaba otomatik kaydı da durduruyor, ekran "açık" demeyi sürdürüyordu. Bekleyen çalışman güncellemeden sonra kendiliğinden gönderilir. Kayıt yapılamazsa Hesap ekranı ve Çalışma alanım nedenini söyler.

- **Vaka çalışması olan kayıt her ekrandan gider:** Çalışma alanım, Plan, Örnekler ve Ayarlar'da vakaların tam metni inmediği için kayıt gönderilemiyordu. Tam metin artık yalnız gönderim sırasında iner; açılış hızı değişmez.
- **Yedekten gelen Zihin Parkuru soruları:** kayıtlı görsel alanı artık izinli öğe listesinden geçer.
- **Bozuk CV alanı taşıyan yedek** reddedilir; önceden kabul edilip CV ekranını açılmaz bırakıyordu.

## 0.26.1 · 29 Aralık 2026

- **Pilot veri dosyası sessizce eksilmez:** yanlış yerdeki bir tırnak arkasındaki katılımcı satırlarını yutuyor, analiz daha az kişiyle yapılıyordu. Kapanmayan tırnakta dosya okunmaz, sütunu kayan satır satır numarasıyla söylenir.

## 0.26.0 · 26 Aralık 2026

- **Demo alanı hızlı kurulur (25 Aralık 2026):** Gece yük testinde 1000 ziyaretçide isteklerin %17'si hata verdi. Her yeni ziyaretçinin örnek alanı 66 ayrı veritabanı gidişiyle kuruluyor, kişi sorguları dizinsiz olduğu için süre alan sayısıyla büyüyordu. Satırlar artık tek toplu işlemde yazılır (5 gidiş); yarıda kalan kurulum satır bırakmaz. Teslim, atama ve öğrenme tablolarına dizin eklendi, kör değerlendirme ayarı yalnız gereken uçta okunur; bunlar kurum kurulumunu da hızlandırır. Veritabanı göçü: `drizzle/0007_indexes.sql` (`tests/check-vitrin-kurulum.mjs`).
- **Yanlış dosya geri çekilir (24 Aralık 2026, ADY-06):** Aday, geri bildirim taslağı açılmadan önce kendi teslimini "Teslimi geri çek" ile siler. Dosya ve kayıt gider; yeni `pilot_withdrawals` tablosunda dosya adı olmadan iz kalır ve yönetici ekranında listelenir. Üstüne revizyon gönderilmişse önce son revizyon çekilir. Veritabanı göçü: `drizzle/0006_withdrawals.sql` (`tests/check-geri-cek.mjs`).
- **Kör değerlendirme yöneticiyi de kapsar (24 Aralık 2026, ADY-04):** Yönetici atanmamış teslimi puanlamak için önce kendine atar; o vaka zincirinde aday e-postası, dosya adı ve arama, geri bildirim yayımlanana kadar onda da kapalıdır. Eskiden kimliği görerek puanlıyordu (`tests/check-kor-yonetici.mjs`).
- **Hedef tarihi nedenini söyler (24 Aralık 2026, ADY-05):** Bir yıldan uzak tarih seçilince form yalnız "tarihi kontrol et" diyordu. Sınır artık alanın altında yazar, takvim daha uzağı seçtirmez, ileti en geç tarihi verir (`tests/check-hedef-tarihi.cjs`).
- **İlk adım kartında süre bir kez yazar (24 Aralık 2026, ADY-07):** "Yaklaşık 2 dakika" varken altta "2 dk çalışma bloğu" da yazıyordu.
- **Docker denemesi (24 Aralık 2026):** `kurulum/duman-testi.sh` günlüğü önce değişkene alır; `docker logs | grep -q` pipefail altında doğru sonucu yanlış sayabiliyordu.
- **200 kişi ve 200 teslimden sonra kuyruk (24 Aralık 2026, ADY-01/02):** atama kutusuna bütün değerlendirici ve yöneticiler gelir; önce son 200 kayıt geliyordu, adaylar kaydoldukça İK kişileri düşüyordu. Bekleyen teslimler en eskiden başlar, sayaçlar bütün kayıtlardan gelir, kesilen liste "Toplam 450 teslim var" diye söylenir ve devamı yüklenir. Yönetici bütün teslimlerde ve kullanıcılarda arar.
- **Yönetici devri (24 Aralık 2026):** yönetici ikinci bir yönetici atayabilir ya da başka yöneticinin rolünü düşürebilir; son yönetici ve kurulum ayarındaki kişi düşürülemez. `PILOT_OWNER_EMAIL` her girişte denetlenir: ayar değişince daha önce aday olarak girmiş kişi de yönetici olur.
- **Ortak çatı (22 Aralık 2026):** Ortak arayüz ve arama parçaları bağlandı: vaka araması I/ı farkına takılmaz, odaktaki sayı alanı tekerlekle değişmez.
- **Pilot verisi Türkçe Excel'den okunur (22 Aralık 2026):** Mizaç araştırma merkezindeki CSV yüklemesi ortak çatının içe aktarma paketini kullanır (`web/ice-aktarma.js`). Noktalı virgüllü ve Windows-1254 dosya okunur; `0,2` yazılan form sürümü `0.2` sayılır (önceden bütün kayıtlar "sürüm dışı" oluyordu).
- **Ölçüm: işlemler (21 Aralık 2026):** panelde yalnız ekran vardı. `web/olcum.js` resmî demoda üç motor işlevini sayfa hazır olunca sarmalar; işlev hatasız biterse oturumda bir kez `islem:vaka_gonderdi` (`CaseEngine.submit`), `islem:prova_tamamladi` (`Rehearsal.complete`), `islem:pozisyon_secti` (`Positions.save`) gider. Hata atan çağrı sayılmaz. Cevap, metin ve pozisyon adı gitmez. Deneme: resmî adres yerel dosyalara yönlendirildi, geçerli pozisyon kaydı sayıldı, geçersiz vaka gönderimi sayılmadı.
- **Açılış hızı (21 Aralık 2026):** İlk kez gelen ziyaretçinin açılış ekranı sayfayla birlikte önceden çizilmiş gelir (`tools/build-first-paint.cjs`, `web/ilk-cizim.js`); açılışta kullanılmayan dokuz ekran betiği (~210 KB) ilk çizimden sonra iner (`content-loader.js` → `WorkspaceModules`). Telefonda yavaş ağda ilk ekran 3,8 sn'den 0,8 sn'ye (kaydı olan ziyaretçide ~2,6 sn'ye) indi; ekran testindeki gevşek LCP sınırı kalktı.
- **Güvenlik: Docker imajı Node.js 26.15.1'e sabitlendi (21 Aralık 2026):** `node:26-bookworm-slim` yerine `node:26.15.1-bookworm-slim` (derleme ve çalışma aşaması). CVE-2026-143945, `JSON.parse` açığı; 26.15.0 ve öncesi etkilenir. Genel `26` etiketi sunucudaki derleme önbelleğinde eski 26.x ile kalabiliyordu. Uygulama kodu değişmedi.
- **Geri bildirim düğmesine yer tutucu (20 Aralık 2026):** Resmî adres dışındaki kopyalarda düğme telefonda açılıştan sonra üst çubuğa girip yanındakileri kaydırıyordu; artık üst çubuktaki yer tutucuya beklemeden girer, sayfa değişince de orada kalır (ortak ekran testi `kayma`).
- **Kendi teslimini değerlendirme yok (karar 19 Aralık 2026):** Değerlendirici ya da yönetici kendi vaka teslimine atanamaz ve kendi teslimine geri bildirim (taslak dahil) yazamaz; sunucu reddeder, atama listesinde teslimin sahibi görünmez, toplu atama onu atlar.
- **Başkası adına değerlendirme yok (karar 19 Aralık 2026):** Yönetici başka değerlendiriciye atanmış teslimi değerlendirmeden önce "Kendime ata" der; atama izi yeni `pilot_assignments` tablosunda kalır (kim, kimden kime, ne zaman) ve yönetici ekranında görünür. Önceki değerlendirici artık o teslime yayımlayamaz. Veritabanı göçü: `drizzle/0005_assignment_log.sql` (`tests/check-kararlar-19.mjs`).

- **Değerlendiricinin rolü değişince bekleyen teslimler sahipsiz kalmaz:** Rolü adaya düşürülen değerlendiriciye atanmış, geri bildirimi verilmemiş teslimler yönetici ekranında "atanmamış" sayılır, toplu atamaya girer ve teslimin üstünde "Atanan kişi artık değerlendirici değil" yazar. Rol değiştirilmeden önce bekleyen teslim sayısı sorulur. Eskiden seçim kutusu başka bir değerlendiriciyi seçili gösteriyor, aday geri bildirimi süresiz bekliyordu (`tests/check-reviewer-role-change.mjs`).
- **Rol Atölyesi:** Boşluksuz uzun oturum kodu soru ekranının yan panelini taşırmıyor (hoyrat testi, tohum 20261218; ekran testi).
- **İki sekmede yanıtlar silinmez (19 Aralık, ek tur):** Rol Atölyesi, Mizaç ya da Zihin Parkuru iki sekmede açıkken eski sekmede verilen tek yanıt öbür sekmedeki bütün yanıtların (Zihin'de geçmiş ve XP'nin) üzerine yazılıyordu. Başka sekme kaydı değiştirince sekme kaydı yeniden okur (ekran testi, `esit` bölümü).
- **Rol Atölyesi raporu:** Boşluksuz uzun rol adı ve oturum kodu raporu telefonda yana taşırmıyor (ek tur, tohum 1912).

## 0.25.0 · 17 Aralık 2026

Çok gözlü tarama düzeltmeleri.

- **Hesap kaydı korunur:** Elle kayıt da artık hesaptaki yeni kaydı sormadan ezmez. Boş cihaz dolu hesabın yerine geçemez; sunucu da bunu reddeder. Cihazdaki çalışmanın sahibi bilinmiyorsa (girişsiz ya da eski sürümde yapılmışsa) hiçbir şey kendiliğinden gönderilmez, sorulur; otomatik kayıt onayı hesaba bağlıdır. Eski sürümde açılmış otomatik kayıt bu yüzden bir kez kapanır ve yeniden açman istenir. Yanıtı kaybolan kendi kaydın başka cihazın sanılmaz. Ana sayfa, yeni cihazda hesapta kayıt olduğunu söyler.
- **Ortak bilgisayar:** Çıkışta cihazdaki çalışmanın kalıp kalmayacağı sorulur. Başka hesapla yapılmış çalışma girişli hesaba gönderilmez. Silinen kayıt, açık kalmış atölye sekmesinden geri yazılmaz.
- **Mizaç yanıtları hesaba gönderilmez:** Ekrandaki söz böyleydi, kayıt ise gönderiyordu. Başka cihaza taşımak için cihaz yedeği kullanılır.
- **Rol Atölyesi:** Sıralama sorusunda kaydedilen sıra ekranda görülen sıradır; oklar yalnız taslağı değiştirir, taslak soru değişince ve yenileyince durur.
- **Zihin Parkuru:** Görsel sorularda iki doğru cevap üretilmez. Politika sorularında "Belirlenemez" gerçekten çıkar, veri yeterliliği 4 yerine 12 kalıptan gelir, sözel sorularda en uzun şık artık hep doğru değildir, kayıt sayısında eksi şık yoktur. Özel sınavın sınırları yazar ve sessizce değiştirilmez. Enter odaktaki düğmeyi çalıştırır.
- **Plan:** Yapılan iş ertesi gün yinelenmez, başlangıç tarihi plana yansır, hedef tarihi geçince yeni tarih istenir, son iki gün deneyim örneği ve mülakat dosyası öne geçer, boş bırakılan deneme başlangıç denemesi sayılmaz.
- **Kör değerlendirme:** İndirilen kopyada dosya özellikleri (yazar, başlık, konu, açıklama, anahtar sözcük) ve yorum yazarları silinir; sınırı yönetici ekranında yazar.
- **Diğer:** Gelişim raporu en düşük ölçütleri öne alır, öz inceleme ve İK ölçeği aynı sözcükleri kullanır, saatler Türkiye saatidir, düzey süzgecine "Temel" geldi, telefonda seçili sekme ve "Kim görür?" bilgisi görünür.
- **Testler:** Ekran testleri her PR'da, hoyrat kullanıcı testi her hafta koşar (`tests/ekran`).

## 0.24.2 · 15 Aralık 2026

- **Güvenlik: Next.js 16.5.1 → 16.5.2** (`next`, `eslint-config-next`): 15 Aralık 2026 güvenlik yaması. Next.js ön duyurusunda sekiz yüksek, bir orta ve bir düşük önemli açık bildirilmişti ([ön duyuru](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026)). Uygulama kodunda değişiklik gerekmedi. Kendi sunucusunda Docker ile kuranlar imajı yeniden derlemeli ya da yeni imajı çekmeli.

## 0.24.1 · 14 Aralık 2026

- **Sağlık ucu `/healthz`:** kimlik istemeden `{"ok":true}` döner; veritabanına yalnız `SELECT 1` gönderir, yanıt yoksa 503 ve `{"ok":false}`. Hiçbir kullanıcı ya da sürüm bilgisi taşımaz (`server/saglik.mjs`, `tests/check-saglik.mjs`). Docker sağlık denetimi `/api/pilot`'un 401 dönmesi yerine bu uca bakar; duman testi de bu ucu dener. Yol A'da kurumun izleme aracı için Access'te yalnız bu yol *public path override* ile açılabilir (`kurulum/KURULUM.md` → 3. bölüm).

## 0.24.0 · 9 Aralık 2026

- **Kurum kurulumu Yol B (kendi sunucusunda Docker):** Cloudflare hesabı olmadan kurulum. İmaj aynı kodu Cloudflare'in açık kaynak çalışma zamanı workerd ile çalıştırır; veritabanı ve dosyalar sunucudaki `/veri` biriminde durur (`kurulum/Dockerfile`, `baslat.sh`, `compose.yml`, `.env.ornek`, `Caddyfile.ornek`). Kimliği kurumun ters vekili doğrular; vekil atlanırsa sahte başlıkla giriş olmasın diye `AUTH_PROXY_SECRET` sırrı zorunlu (`server/identity.mjs`, `tests/check-identity-proxy.mjs`). İmaj CI'da ağsız ve salt okunur duman testinden geçer (`kurulum/duman-testi.sh`); "Kurulum kiti" iş akışı imajı ghcr.io'ya ve internetsiz arşiv olarak Release'e koyar. Belge: `kurulum/KURULUM.md` → 7. bölüm.

## 0.23.4 · 25 Kasım 2026

- **Arama motoru (canonical):** Sayfanın standart adresi `workspace.html` yerine `https://aday.ysfdurak.com/workspace` oldu (`og:url` de). Cloudflare `.html` uzantılı adresi uzantısız adrese yönlendirdiği için eski canonical, Google'ı yönlendiren bir adrese gönderiyordu; Search Console'da sayfa "alternatif sayfa / yönlendirmeli" olarak dizin dışında kalıyordu.

## 0.23.3 · 22 Kasım 2026

- **Kullanım ölçümü ve geri bildirim:** `aday.ysfdurak.com` demosu ortak ölçüm servisine (olcum.ysfdurak.com) bağlandı (`web/olcum.js`). Yalnız ekran adı (`#` sonrasının ilk parçası), aktif süre, cihaz türü ve dil gider; vaka cevapları, CV, dosyalar, ad, e-posta ve IP gitmez, çerez yok, DNT/GPC'ye uyulur. Kendi sunucusuna kurulan kopyalar dışarıya istek atmaz. Kenar menüsünde ve sayfa altında "Geri bildirim ver" bağlantısı; servis yüklenmezse görünmez. CSP'ye yalnız bu adres eklendi; "Verilerin nerede saklanır?" tablosuna bir satır eklendi.

## 0.23.2 · 19 Kasım 2026

- **Kendi dosyanı tarayıcıda kontrol et (vitrin):** Canlı demoda kendi dosyan sunucuya gönderilmez, ama teslim alanındaki "Kendi dosyanı yalnız bu tarayıcıda kontrol et" ile biçim ve boyut, Word'de her beklenen çıktının numarasıyla başlayan bir bölüm olup olmadığı ve kelime sayısı kontrol edilir (mammoth, tarayıcıda). Dosya hiçbir yere gitmez.
- **Lint:** 48 uyarı temizlendi; CI artık uyarıya izin vermiyor (`--max-warnings=0`).

## 0.23.1 · 19 Kasım 2026

Güvenlik gözden geçirmesi.

- **Eski çerez biçimi kabul edilmez:** `candidate|vitrin-aday-<kimlik>` biçimindeki eski çerezler artık geçersiz. O kimlikler değişiklikten önce ortak yönetici ve değerlendirici ekranlarında görünüyordu; alan anahtarı olarak kabul edilseydi o ekranları görmüş biri bu ziyaretçinin yeni alanına girebilirdi.
- **Alan açma sınırı:** Her yeni alan D1'e ~25 yazma ve R2'ye 3 dosya demek. Betikle sınırsız alan açılıp günlük kota tüketilmesin diye günde en fazla 1.500, aynı IP'den saatte en fazla 20 yeni alan kurulur (`MAX_SCOPES_DAY`, `MAX_SCOPES_IP_HOUR`); aşınca 503 ve açıklama döner. Var olan alanlar etkilenmez. IP, Cloudflare'in yazdığı `CF-Connecting-IP`'den okunur (Workers'ta istemci bunu değiştiremez).

## 0.23.0 · 19 Kasım 2026

Canlı vitrinde ziyaretçiye özel alan ve yalnız örnek dosya (gizlilik).

- **Önceki durum:** Değerlendirici ve yönetici hesapları ortaktı. Bir ziyaretçi gerçek özgeçmişini veya şirket dosyasını yüklerse, gece silinene kadar bu rolleri seçen başka bir ziyaretçi görebilirdi.
- **Ziyaretçiye özel alan:** Üç rolün hesabı da tarayıcıya ait rastgele alan kimliğiyle biter. `vitrinScope` (pilot-service) teslim listesi, dosya, atama, değerlendirme, taslak, üye, rol, sayaç ve kör değerlendirme ayarını alana göre süzer; yönetici de yalnız kendi alanını görür. Örnekler her alana ilk istekte yüklenir. Eski ortak hesap çerezleri geçersizdir.
- **Yalnız hazır örnek dosya:** Teslim gövdesi seçilen vakanın kurgusal cevap dosyasıyla aynı değilse sunucu reddeder (`guardUpload`). Arayüzde dosya seçme alanı yerine örnek notu ve indirme bağlantısı çıkar; vaka listesi örneği olan vakalarla sınırlıdır.
- **Kabul testi** (`tests/check-vitrin.mjs`): iki bağımsız ziyaretçi örnek akışı tamamlar ve hiçbir rolde birbirinin teslimini göremez, indiremez, atayamaz, değerlendiremez; kendi dosyası ve başka vakanın örneği reddedilir.
- Vitrin dışında (`AA_VITRIN=0`) davranış değişmez.

## 0.22.1 · 19 Kasım 2026

- **Puanlanmış örnek teslim** (`#ornek-teslim`, `CalibrationUI.sampleView`): Henüz çalışma yokken ana sayfada sayaçların üstünde giriş kartı çıkar. Ekran kurgusal bir teslimi ölçüt ölçüt gösterir: verilen düzey (0–3 ölçeği), **neden bu düzey**, ölçütte aranan ve bir üst düzeyin örnek cevabı. Puanlar toplanmaz.
- **Cevaba özel gerekçe:** `content/rubric-examples.json` içine `reasons` alanı eklendi (şimdilik ilk vaka, 4 ölçüt × 3 düzey). Gerekçe yoksa seviye tanımı (anchors) gösterilir. Yeni vakaya gerekçe eklemek için aynı yapıyı doldur, sonra `node tools/build-rubric-examples.mjs`. Taslak etiketi sürer.

## 0.22.0 · 19 Kasım 2026

İK değerlendirmesinde yapılandırılmış değerlendirme (OPM yaklaşımı): aynı ölçek, seviye örnekleri ve değerlendiriciler arası kalibrasyon.

- **Ölçüt örnek cevapları:** 20 vakanın 104 ölçütünün her biri için zayıf (1), yeterli (2) ve güçlü (3) cevap örneği (`content/rubric-examples.json` → `web/rubric-examples.js`). Değerlendirme formunda her ölçütün altında açılır. Hepsi **uzman incelemesi bekleyen taslak** olarak etiketlidir.
- **Değerlendirici kalibrasyonu** (`#kalibrasyon`, `web/calibration-ui.js`): iki değerlendirici aynı sentetik teslimi ölçüt bazında bağımsız puanlar. Ekran farkın hangi ölçütten geldiğini gösterir (en büyük fark, aynı seviye sayısı, satır bazında A/B/fark). Sentetik teslim örnek cevaplardan sabit biçimde kurulur; taslak referans seviyesi karşılaştırmadan sonra açılır. Toplam puan üretilmez. Kayıt yalnız tarayıcıda (`aa-kalibrasyon-v1`).
- **Okunabilirlik:** 12 px altındaki yazılar (etiket, üst başlık, bazı mobil metinler) 12 px'e çıkarıldı.
- **Kontrol:** `tests/check-calibration.cjs` örneklerin bütün ölçütleri kapsadığını, üretilmiş dosyanın güncel olduğunu ve fark kaynağının doğru bulunduğunu denetler.

## 0.21.1 · 16 Kasım 2026

- **İngilizce tur yalnızca açıldığı sekmede sürer.** Önceki sürüm `?lang=en` seçimini tarayıcıya kalıcı yazıyordu; sonra normal adresle açılan Türkçe uygulamada da rehber çıkıyordu. Artık seçim `sessionStorage`'da tutulur, eski kalıcı kayıt ilk açılışta silinir.

## 0.21.0 · 15 Kasım 2026

İngilizce okuyan ziyaretçiler için tanıtım turu. Uygulama Türkçe kalır.

- **`?lang=en` turu** (`web/en-tour.js`): her ekran ve üç modül için İngilizce rehber paneli (aday yazmaya başlayınca küçülür), menü/sekme/başlık altında İngilizce karşılıklar. Seçim aynı sekmede sürer (0.21.1'den beri); `?lang=tr` kapatır. Yazdırırken görünmez.
- **İngilizce vitrin vakası:** "Koru Distribution — Daily operations plan" (`web/cases/en/`): belgeler, tablolar, görevler, ölçütler, referans çözüm, Word/Excel çalışma dosyaları, CSV'ler ve metin paketi. Dosyaları `python3 tools/build-en-showcase.py` Türkçe dosyalardan üretir.
- **Canlı demo girişi** de turu yükler; kök adres (`/?lang=en`) çalışma alanına yönlenirken sorgu değerlerini korur.
- **Kontrol:** `tests/check-en-showcase.mjs` İngilizce vakanın Türkçe vakayla aynı yapıda ve aynı sürümde olduğunu, dosyalarının yerinde olduğunu denetler.

## 0.20.0 · 15 Kasım 2026

İçerik, tasarım ve öğreticilik incelemesi.

- **İlk ziyaret:** Çalışma alanında "Nasıl ilerlersin?" kartı (3 adım). Gelişim raporu boşken teknik terimler yerine "Raporun dolması için üç adım" gösterilir.
- **Deneyim formu:** Zorunlu alanlar önde; kaynak, alternatif, öğrenme ve risk alanları "Anlatımını güçlendir" bölümünde toplanır (doluysa açık gelir). Doldurulmuş, kurgusal bir örnek kayıt eklendi.
- **Rehber:** 11 terimlik "Sık kullanılan terimler" sözlüğü; rehber sayfası menüde yanlış bölümü işaretlemiyor.
- **Vaka ekranı:** "İki yol var" notu başlık ve görev özetinin altına taşındı (telefonda ilk ekranı kaplamıyor).
- **Telefon:** Zihin'in alt menüsü artık Aday Atölyesi çubuğunun altında kalmıyor; Mizaç menüsü tek satırda yatay kayar.
- **Erişilebilirlik:** Ana uygulama ve üç modülde renk karşıtlığı WCAG AA'ya çekildi; başlık sırası ve sayfa bölgeleri düzeltildi. axe denetimi masaüstü ve telefonda 0 ihlal.
- **Dil:** Geliştirici ifadeleri ("Bu sürümde çalışıyor", "İlk geliştirme sürümü", "Geliştirme sırası") kullanıcıya dönük ifadelerle değişti; yan yana düğmeler arasına boşluk eklendi.

## 0.19.1 · 15 Kasım 2026

- Eski GitHub Pages adresi (`ysfdurak.github.io/aday_atolyesi`) canlı demoya, aynı sayfaya yönlenir. Statik sürüm `?static=1` ile açılır.
- Canlı demoda %11 hata oranı giderildi: tablo kurulumu ve örnek yükleme artık istekler arasında paylaşılan Promise kullanmıyor (Cloudflare "promise was created by a request that has since ended" hatası); eşzamanlı ilk isteklerde örnekler yalnız bir kez yüklenir.
- Worker yalnız uygulama yollarını işler; bot taramaları (`.env`, `config.php` vb.) uygulama çalıştırılmadan hızlı 404 alır. İşlemci süresi düşer.
- Örnek geri bildirimin tarihi geçmişe ayarlandı.

## 0.19.0 · 15 Kasım 2026

Canlı demo: **aday.ysfdurak.com**.

- **Cloudflare yayın ayarı** (`wrangler.jsonc`): Worker `aday-atolyesi`, D1 veritabanı ve R2 dosya kovası ilk yayında otomatik oluşur, gece görevi tanımlı.
- **Vitrin modu** (`server/vitrin.mjs`): rol seçerek şifresiz giriş; her ziyaretçiye ayrı aday hesabı, ortak değerlendirici ve yönetici hesabı; kimlik yalnız çerezden okunur, istemcinin gönderdiği kimlik başlıkları silinir.
- **Otomatik tablo kurulumu:** boş veritabanında tablolar ilk istekte `drizzle/` migration'larından kurulur (`server/migrations.mjs`, `aa_schema` tablosu).
- **Örnek veri ve gece sıfırlama:** üç kurgusal teslim (yayımlanmış ölçütlü geri bildirim, gecikmiş, atanmamış); her gece 03.00'te (TSİ) bütün kayıtlar ve dosyalar silinip örnekler yeniden yüklenir.
- **Demo korumaları:** 3 MB dosya sınırı; ortak değerlendirici hesabının rolü düşürülemez (`PROTECTED_MEMBERS`); giriş sayfasında ve Hesap ekranında "gerçek kişisel bilgi yükleme" uyarısı.
- Yeni test `tests/check-vitrin.mjs`; yayın ve işletme rehberi `docs/YAYIN.md`.

## 0.18.1 · 9 Kasım 2026

- **GitHub Pages'te çalışan statik demo.** Uygulama artık `ysfdurak.github.io/aday_atolyesi` adresinde telefondan da açılıyor. Kökten başlayan yollar yayın klasörüne göre çözülüyor; modül sayfaları ortak dosyaları göreli yoldan yüklüyor.
- **Statik mod notu:** Bu sürümde hesap, dosya teslimi, İK değerlendirmesi ve otomatik hesap kaydı kapalı. Uygulamanın üstünde, Hesap ekranında, vaka ve gelişim ekranlarında ve modül alt çubuğunda bu durum yazıyor; README'ye de not eklendi.
- README'de `127.0.0.1` demo adresinin yalnızca komutu çalıştıran bilgisayarda açıldığı belirtildi.

## 0.18.0 · 9 Kasım 2026

İK değerlendirmesi ve aday akışı revizyonu.

- **Ölçüt seviyeli geri bildirim:** Değerlendirici her vaka ölçütü için 0–3 arası seviye seçer (seviye tanımları formda görünür) ve isteğe bağlı dayanak yazar. Seviyeler toplanmaz, tek puana dönüşmez; adaya ölçüt bazında çubuklarla gösterilir. Çıktı notları kısaltıldı: dayanak ve sonraki adım tek satır.
- **Ekranda dosya önizleme:** Word, Excel ve PDF teslimleri indirmeden açılır. Aday dosyası betik çalıştıramayan bir çerçevede gösterilir; Excel için ek kütüphane yerine küçük, yerleşik bir okuyucu kullanılır.
- **Kör değerlendirme:** Yönetici açtığında değerlendiriciler aday e-postası, kullanıcı kimliği ve dosya adı yerine sabit bir takma ad (ör. “Aday A-4DB451”) görür. İndirilen dosyanın adı da gizlenir.
- **Kuyruk yönetimi:** Bekleyen teslimler en eskiden başlar; her teslimde bekleme süresi ve 3 günlük hedefi aşma uyarısı. Yöneticide bekleyen/geciken/atanmamış sayıları, tek değerlendiriciye veya eşit dağıtarak toplu atama.
- **Role göre ekran:** Değerlendirici ve yönetici, aday metni yerine kendi işine yönelik başlık görür.
- **Plan ekranı:** Günlük listenin üstünde “Şimdi yapılacak tek adım” kartı.
- **Mizaç:** 96 ifade üç kısa oturuma bölündü; oturum sonlarında yanıtlar kaydedilir ve plana dönülebilir. Ara puan gösterilmez.
- **Hitap:** Vaka görevleri, Word/Excel cevap alanları ve Mizaç aday raporu “sen” hitabına geçti.
- Veritabanı: `0004_blind_review_settings` migration'ı (`pilot_settings` tablosu). Yeni test: `tests/check-review.mjs`.

## 0.17.0 · 9 Kasım 2026

Kullanım kolaylığı ve kod düzeni revizyonu.

- **Gezinme:** Menü 13 öğeden 7 başlığa indi. Mülakat hazırlığı (deneyim örnekleri, mülakat dosyası, prova, CV), Gelişimim (gelişim raporu, modül sonuçları) ve Hesap ve ayarlar alt sekmelerle açılır. Mobil alt çubukta Vakalar ve Mülakat eklendi.
- **Vaka ekranı:** Geniş ekranda belgeler ve cevap alanları yan yana. Her çıktıda kelime sayacı (vaka sınırı varsa uyarı), tek tıkla yapı şablonu, isteğe bağlı süre tutucu ve teslim öncesi öz kontrol listesi.
- **İki teslim yolu ayrıldı:** Ekrandaki metin teslimi “Bitirdim, referansla karşılaştır” olarak adlandırıldı; değerlendiriciye yalnız dosya tesliminin gittiği vaka ekranında açıkça yazıyor.
- **Vaka havuzu:** Devam eden ve hedef role uygun vakalar önce, sonra kolaydan zora sıralanır; uygun vakalarda “Hedefine uygun” etiketi.
- **Otomatik hesap kaydı:** Hesabım ekranından açılabilir. Değişiklikler birkaç dakikada bir gönderilir; başka cihazda daha yeni kayıt varsa üzerine yazılmaz ve otomatik kayıt durur.
- **Metin:** Vaka metinlerinde sayı ve noktalama çevresindeki 400'e yakın eksik boşluk düzeltildi; Word/Excel paketleri yeniden üretildi. “Assessment Atölyesi” adı “Vaka Atölyesi” oldu. Mizaç aday ekranlarında hitap “sen” olarak birleştirildi. Tekrarlanan uyarılar “Nasıl çalışır?” sayfasında “Verilerin nerede saklanır?” bölümünde toplandı.
- **Hatalar:** Zihin Parkuru menüsündeki iki öğenin yazı boyutu, herkese görünen sabit “YD” rozeti, misafir kullanıcıda her sayfada oluşan 401 istekleri ve eksik favicon düzeltildi.
- **Kod:** Kaynak dosyalar Prettier ile okunabilir biçime getirildi. Kök dizin `tests/`, `tools/`, `server/`, `docs/` olarak düzenlendi. Kullanılmayan şablon bileşenleri ve 20 bağımlılık kaldırıldı. Kimlik okuma `server/identity.mjs` modülüne ayrıldı ve başlık adları ortam değişkeniyle değiştirilebilir. ESLint hataları giderildi, CI'a lint adımı eklendi.

## 0.16.0 · 9 Kasım 2026

- Bir teslim sunucuda kabul edildiğinde, liste yenilenemese de aday teslim kodunu görür.
- Savunma ve aktarım isteği ekranda açılan son dosya teslimine bağlanır. Daha yeni bir revizyon eski ekrandan gönderilen isteği geçersiz kılar.
- İK incelemesi teslim zinciri ve ölçütlere odaklanır. Adayın hesapta tuttuğu kişisel dosya notlarına erişim teslim sahibine ayrılır.
- Teslim araması ve görüş filtresi liste yenilemelerinde korunur. Bir taslak yükleme hatası sonrası yeniden deneme yapılabilir.
- Örnek aday, değerlendirici ve yönetici rolleriyle yerel demo, kurulum dokümanları ve CI iş akışı eklenir.

## 0.15.1

Geçerli rol seçimi geçmişinin kayıt kurtarma ekranını yanlış tetiklemesi düzeltildi. Sorunlu kayıt türü ekranda gösterilir.

Önceki geliştirme ve doğrulamalar [geliştirme geçmişinde](docs/HISTORY.md) yer alır.
