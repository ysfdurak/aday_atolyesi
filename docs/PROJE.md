# Aday Atölyesi · Proje rehberi

Yaşayan belge: kod değişince aynı değişiklikte güncellenir. Kurulum ve veri yerleri [ARCHITECTURE.md](ARCHITECTURE.md), canlı demonun ayrıntısı [YAYIN.md](YAYIN.md), sürüm sürüm ne değiştiği [CHANGELOG.md](../CHANGELOG.md) içindedir. Bu belge onları birbirine bağlar ve nedenlerini anlatır.

**Nasıl okunur:** 15 dakikan varsa 1, 2 ve 11. bölüm. Bir saatin varsa 3, 4 ve 5'i ekle. Koda dokunacaksan 6. bölümdeki tablodan başla.

## 1. Bir bakışta

| | |
| --- | --- |
| **Ne** | İş başvurusuna hazırlık: hedef → pratik → vaka → geri bildirim → düzeltilmiş teslim → mülakat provası |
| **Kimin için** | Aday (kendi çalışmasını düzenler), İK değerlendiricisi (atanmış teslimi inceler), pilot yöneticisi (atar, ayarları yönetir) |
| **Canlı adres** | https://aday.ysfdurak.com (rol seçerek şifresiz giriş; her ziyaretçinin alanı ayrı, her gece silinir) |
| **Teknoloji** | Cloudflare Workers, D1 (SQLite), R2 (dosya); arayüz düz JavaScript |
| **Sürüm** | 0.26.0 |
| **Durum** | Uygulama canlıda. Gerçek aday pilotu yapılmadı ([PREPILOT-ACCEPTANCE.md](PREPILOT-ACCEPTANCE.md)) |

İçerik sayıları (24 Aralık 2026'da kaynak dosyalardan sayıldı; Mizaç satırı README'den):

| İçerik | Sayı |
| --- | --- |
| Pozisyon | 20 |
| Rol Atölyesi sorusu | 187 (137 karar, 37 bilgi, 7 eylem planı, 6 sıralama) |
| Yetkinlik | 24 |
| Şirket vakası | 20 (her biri Word ve Excel çalışma dosyasıyla) |
| Mizaç | 96 ifade ve 6 senaryo |
| `npm test` kontrol betiği | 56 |

## 2. Sorun ve kararlar

**Sorun.** Adayın hazırlığı dağınıktır: bir yerde sınav sorusu, başka yerde mülakat listesi. Yazdığı vaka çözümüne ya hiç geri bildirim gelmez ya da "iyi olmuş" denir. İK tarafında teslimler e-postayla dolaşır ve aynı çözüm iki kişiden iki ayrı not alır.

**İddia (tek cümle):** Aday neyi neden geliştireceğini ölçüt ölçüt görmeli, değerlendirici de her görüşünü dayanakla yazmalı.

| Karar | Neden | Bedeli |
| --- | --- | --- |
| Tek puan yok; her ölçüt için 0–3 seviye | Toplam puan neyin geliştirileceğini söylemez, sahte bir kesinlik verir | "Bu aday kaç aldı?" sorusunun kısa cevabı yok |
| Metin yapay zekâya gönderilmez | Aday verisi dışarı çıkmaz, kullanıcı başına maliyet oluşmaz | Serbest metne anında yorum gelmez; insan değerlendirici beklenir |
| Kör değerlendirme açılabilir | Ad, tanıdıklık ve dosya adı görüşü etkilemesin | Belgenin içine yazılmış ad silinemez; yönetici atamadan önce kimliği görmüş olabilir |
| Kimse kendi teslimini değerlendiremez (19 Aralık 2026) | Kör değerlendirme ve kalibrasyon anlamını yitirmesin | Tek kişilik kurulumda ikinci bir kişi gerekir |
| Yönetici başkasına atanmış teslimi önce kendine atar (19 Aralık 2026) | "Başkası adına onay" olmasın, kimin üstlendiği görünsün | Bir tık fazla |
| Her demo ziyaretçisinin alanı ayrı | İlk sürümde demo hesapları ortaktı; yüklenen dosyayı başka ziyaretçi görebiliyordu | Demoda kendi dosyanla deneme yok, hazır örnek dosya var |
| Yedekteki kullanıcı metni süzülmez, ekrana kaçırılarak basılır; kimlik, tarih, tür alanları ve HTML olarak basılan atölye kayıtları (ör. sorunun şekli) etkin içerik taşıyamaz (`web/core.js` → `validateBackup`) | Süzgeç "JavaScript: 3 yıl" yazan kullanıcının kendi yedeğini reddediyordu. Korumayı metnin basıldığı yer sağlar | Metin basan her yeni ekran kaçırma işlevini kullanmalı; `tests/ekran/zararli_yedek_testi.py` bütün ekranları zararlı metinle açar. Zihin Parkuru'nda soru üreticisi yeni öğe kullanırsa `web/modules/zihin/guvenli-html.js` listesine eklenir (`tests/check-guvenli-html.mjs`) |
| Mizaç yanıtları ve CV metni hesaba kaydedilmez | Ekranda "sunucuya gönderilmez" yazıyor; söz ile kod aynı olmalı | Başka cihaza taşımak için yedek dosyası gerekir |
| Plan en çok bir yıl sonrası için kurulur | Sınır kodda baştan vardı ama söylenmiyordu | Formda ve iletide yazar (ADY-05, 24 Aralık 2026) |
| Arayüz Türkçe; İngilizce okuyana tanıtım turu | Uygulama Türk adaylar için yazıldı | İngilizce konuşan aday için ürün değil, vitrin |

## 3. Mimari ve veri akışı

```mermaid
flowchart LR
  A[Aday, İK, yönetici<br/>tarayıcı] --> W[Cloudflare Worker<br/>worker/index.ts]
  W -->|kimliği yalnız çerezden okur| V[vitrin.mjs<br/>ziyaretçinin alanı]
  V --> P[pilot-service.mjs<br/>yetki, kural, yazma]
  P --> D[(D1<br/>üye, teslim, görüş)]
  P --> R[(R2<br/>Word, Excel, PDF)]
  A <--> L[(Tarayıcı deposu<br/>plan, yanıt, CV)]
  L -.elle ya da izinle otomatik.-> P
```

İki dünya var. **Hazırlık** (plan, sorular, Mizaç, deneyim örnekleri) tarayıcıda durur ve hesap açmadan çalışır. **Teslim ve değerlendirme** sunucudadır, çünkü birden çok kişi aynı kayda bakar.

**Bir vaka tesliminin yolculuğu:**

```
Aday vakayı açar → belgeleri okur → Word ya da Excel dosyasını doldurur
  POST /api/pilot?op=submit&case=…&version=…&request=<teslim kodu>
    vaka sürümü değişmiş mi? · aynı kod daha önce geldi mi (geldiyse aynı yanıt döner) · dosya 10 MB'ı aşıyor mu?
    dosya R2'ye, üst bilgi D1'e
Yönetici → op=assign   teslimin sahibi seçilemez · pilot_assignments'a iz yazılır
Değerlendirici → op=reviewdraft (taslak) → op=review (yayımla: her ölçüte seviye zorunlu)
Aday geri bildirimi görür → kısa alıştırma → aynı teslimin düzeltilmiş hâli (parent_id)
```

**Veri modeli.** D1'de 10 tablo var; en önemlileri:

| Tablo | Ne tutar | Neden böyle |
| --- | --- | --- |
| `pilot_submissions` | Teslim, dosya anahtarı, `parent_id`, `reviewer_id` | Düzeltilmiş teslim yeni satırdır; ilk hâl silinmez, ikisi yan yana görülür |
| `pilot_reviews` | Yayımlanmış görüş; `submission_id` tekil | Aynı teslime iki yayımlanmış görüş olamaz, veritabanı engeller |
| `pilot_review_drafts` | Değerlendiricinin taslağı | Taslağı yalnız yazan görür |
| `pilot_assignments` | Kim, kimden kime, ne zaman atadı | `reviewer_id` yalnız son durumu tutar; iz burada kalır |
| `pilot_withdrawals` | Geri çekilen teslimin vakası ve tarihleri | Dosya silinir; dosya adı kişisel olabileceği için yazılmaz |
| `pilot_saves` | Adayın hesap yedeği ve sürüm numarası (`revision`) | Sürüm, iki cihazın birbirini ezmesini önler |
| `pilot_settings` | Kör değerlendirme ve takma ad anahtarı | Anahtar istemciye gönderilmez |

## 4. Teknoloji seçimleri

| Seçim | Neden | Elenen |
| --- | --- | --- |
| Cloudflare Workers | Sunucu bakımı yok; demo gece kendiliğinden sıfırlanır (zamanlanmış görev) | Kendi sunucusu. [YAYIN.md](YAYIN.md) kalıcı kayıt tutulacak gerçek kullanımda bunu daha uygun bulur |
| D1 (SQLite) | İlişkili kayıtlar var (teslim, görüş, atama); küçük ölçekte kurulum istemez | Anahtar–değer deposu: "bana atanmış bekleyen teslimler" gibi soruları zorlaştırır |
| R2 | Word ve Excel dosyası veritabanına konmaz | Dosyayı D1'e gömmek |
| Arayüzde düz JavaScript | Demo paket kurmadan açılsın (`npm run demo`) | Arayüzü React ile yazmak |
| Kurum için iki yol: kendi Cloudflare hesabı ya da Docker | Verisi dışarı çıkmaması gereken kurum da kurabilsin | Tek yol dayatmak |

> **Bilmen gereken yapı: Worker nedir?** Sürekli açık bir bilgisayar değil, istek gelince çalışan küçük bir programdır. Vardiya boyunca bekleyen personel yerine iş gelince çağrılan ekip gibi düşün. Bir isteğin başlattığı işi başka bir istek bekleyemez; bu yüzden ilk kurulum adımları aynı anda iki kez çalışsa da bozulmayacak biçimde yazıldı.

## 5. Kod turu

| Dosya | Ne yapar |
| --- | --- |
| `web/core.js` | Günlük plan, profil denetimi, tarayıcı kayıtları |
| `web/workspace-ux.js` | İlk ekran, kısa başlangıç, deneyim örnekleri |
| `web/modules/zihin`, `rol`, `mizac` | Üç atölye; her biri kendi sayfasında çalışır |
| `web/account-sync.js` | Hesaba kayıt, cihaz ve hesap çakışması |
| `web/pilot-ui.js`, `web/review-ui.js` | Teslim ve değerlendirme ekranları |
| `server/pilot-service.mjs` | `/api/pilot` işlemleri ve yetki |
| `server/vitrin.mjs` | Demo alanı, örnek veri, gece silme |
| `server/anonymize.mjs` | İndirilen dosyanın yazar bilgisini temizler |
| `content/` → `tools/` | İçerik burada yazılır, `web/` altındaki veri dosyaları üretilir |

### 5.1 Değerlendirme kapısı

**Neden var:** Yetki ekranda düğme gizleyerek sağlanmaz. Adresi bilen biri isteği doğrudan gönderebilir. Kapı sunucudadır; taslak ve yayımlama aynı kapıdan geçer.

```js
const reviewGate = row => {
  if (!row) fail('Bu teslim için yetkin yok.', 403);
  if (row.user_id === uid) fail('Kendi teslimini değerlendiremezsin; …', 403, 'own_submission');
  if (!canReview) fail('Değerlendirme yetkin yok.', 403);
  if (row.reviewer_id === uid) return;            // bana atanmış
  if (admin && !row.reviewer_id && blindOn) fail('… önce kendine ata …', 409);   // kör ayarda yönetici de devralır
  if (admin && !row.reviewer_id) return;          // yönetici, kimseye atanmamış teslim
  if (admin) fail('… Değerlendirmek için önce kendine ata.', 409, 'assign_first');
  fail('Bu teslim için yetkin yok.', 403);
};
```

- **Sıra önemli.** "Kendi teslimin" denetimi yetkiden önce gelir. Yönetici olmak bu kuralı aşmaz.
- **409 ile 403 farkı:** 403 "yapamazsın", 409 "şu anki durumda olmaz, önce şunu yap" demektir.
- **Depodaki karşılığı:** Sayım farkını, farkı bulan kişi onaylamaz.

### 5.2 Kör değerlendirmede takma ad

Değerlendirici adayı `A-3F09C2` gibi bir kodla görür. Aynı adayın kodu hep aynıdır; böylece düzeltilmiş teslim ilk teslimle eşleşir.

**Yanlış:** kodu e-postanın düz özetinden üretmek. Şirket rehberindeki bütün e-postaların özetini alan değerlendirici kimin kim olduğunu bulur. İlk sürüm böyleydi.

**Doğru:** özete gizli bir anahtar katmak (HMAC). Anahtar her kurulumda rastgele üretilir, `pilot_settings`'te durur, istemciye gitmez. Anahtarı bilmeyen aynı kodu hesaplayamaz (19 Aralık 2026, `tests/check-blind-pseudonym.mjs`).

Dosya da ele verebilir: Word ve Excel "yazar" alanı taşır. İndirirken bu alanlar silinir, saklanan özgün dosyaya dokunulmaz.

**Yönetici de kör (ADY-04, 24 Aralık 2026).** Küçük kurumda yönetici aynı zamanda değerlendiricidir. Kör ayar açıkken teslimi önce kendine atar; o andan geri bildirimi yayımlayana kadar aday onda da kodla görünür. İki sızıntı ayrıca kapatıldı: aynı adayın aynı vakadaki eski teslimi de gizlenir ve e-posta aranınca gizli teslim çıkmaz. Sınırı: yönetici atamadan önce listede adı görmüştür. Tam körlük için teslimi başka bir değerlendirici almalı.

### 5.2.1 Teslimi geri çekme (ADY-06)

Aday yanlış dosya gönderdiyse, değerlendirici taslak açmadan önce geri çeker. Dosya silinir; yalnız "kim, hangi vaka, ne zaman" izi kalır.

- **Neden taslaktan sonra olmaz?** Değerlendiricinin emeği ve notu sahipsiz kalır; o noktada doğru yol revizyondur.
- **Neden koşula iki kez bakılıyor?** Aday düğmeye basarken değerlendirici taslak açabilir. Koşul silme sorgusunun içinde yeniden denetlenir; aynı nedenle geri bildirim de yalnız teslim hâlâ duruyorsa yazılır.
- **Depodaki karşılığı:** Yanlış etiketlenen koli raftan alınmadan düzeltilir; toplama başladıysa iade süreci işler.

### 5.3 Hesap kaydı: boş cihaz dolu hesabı silemez

**Neden var:** Aday telefonda çalışır, sonra yeni bilgisayarda oturum açar. Boş bilgisayarın kaydı telefondaki çalışmanın üstüne yazılırsa her şey gider.

```js
if (!hasWork(save.values)) {                      // gelen kayıtta çalışma yok
  const old = await db.prepare('SELECT payload FROM pilot_saves WHERE user_id=?').bind(uid).first();
  if (old && hasWork(JSON.parse(old.payload).values))
    fail('Bu cihazda çalışma yok; hesabındaki kayıt korundu. …', 409);
}
// …
'UPDATE pilot_saves SET payload=?,revision=revision+1,updated=? WHERE user_id=? AND revision=?'
```

İkinci koruma son satırdaki `AND revision=?`. Cihaz "ben 7. sürümü biliyorum" der. Hesapta 8 varsa hiçbir satır değişmez ve kullanıcıya "Başka bir cihazda yeni kayıt var" denir. Buna iyimser kilitleme denir: kimseyi bekletmez, çakışmayı yazarken yakalar.

### 5.4 Hedef tarihi: ret, nedenini söylemeli

24 Aralık 2026'ya kadar hedef tarihi bir yıldan uzak seçilince plan oluşmuyor, form "Pozisyonu, tarihi ve süreyi kontrol et" diyordu. Hangi alanın neden reddedildiği yazmıyordu (ADY-05).

```js
const MAX_PLAN_DAYS = 365;
function deadlineProblem(start, deadline) {        // boş dönerse tarih uygundur
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline || '')) return 'Hedef tarihini gün, ay ve yıl olarak seç.';
  const n = days(start, deadline);
  if (n < 0) return 'Hedef tarihin geçmişte kalmış. …';
  if (!(n <= MAX_PLAN_DAYS)) return `Hedef tarihin en çok 1 yıl sonrası olabilir. En geç ${…} seç.`;
  return '';
}
```

Sınır üç yerde görünür: alanın altında yazar, takvim daha uzağı seçtirmez (`max`), elle yazılırsa ileti en geç tarihi verir.

### 5.5 Günlük plan nasıl seçiliyor?

`AA.tasks` her gün üç iş çıkarır: sınav pratiği, tercih ya da deneyim örneği, liderlik ya da ilan eşleştirme. Sonra günlük süreni bütçe gibi harcar: ilk iş her zaman girer, sonrakiler kalan dakikaya sığarsa girer. 30 dakikası olan kişiye 40 dakikalık deneme değil, 10 dakikalık yönerge verilir. Deneme çözülmediyse pratik önerisi "henüz bir zayıflık tespiti değil" diye işaretlenir.

### 5.6 Şıklar cevabı ele vermesin

Rol sorularında doğru şık hep "ölçüt, sınır, birlikte" gibi sözcüklerle konuşuyordu. Konuyu hiç bilmeyen bir **kör çözücü** (`tests/ortak/kor-cozucu.cjs`) soruların %83'ünü biliyordu; dört şıkta rastgele tahminin beklentisi %25'tir. Sorular elden geçirildikten sonraki gerçek çıktı (24 Aralık 2026):

```
$ node tests/check-kor-cozucu.cjs
Rol kararları: 174 soru · şans %25 · biçimden %28 · kör çözücü %31 · ortak parçadan %29 · doğru en uzun %25, en kısa %22
PASS: şıklar cevabı ele vermiyor, soru kalıbı yinelenmiyor.
```

Oran %36'yı geçerse test kırmızı olur. "Ortak parçadan" ölçüsü, öteki şıklarla en çok sözcük paylaşan şıkkı seçen ikinci bir çözücüdür; bilgi için yazılır, sınırı yoktur.

## 6. Şunu değiştirmek istersem

| İstek | Nereye bakılır | Sonra |
| --- | --- | --- |
| Rol sorusu ya da şık | `content/role-*.json`, `position-items.json` (üretilen `web/modules/rol/content.js` elle değişmez) | `node tools/build-role-bank.cjs`, `node tests/check-kor-cozucu.cjs` |
| Vaka metni | `content/case-texts-v042.json` ve `tools/build-cases.py`'nin okuduğu kaynaklar | `npm run cases`; teslim edilmiş vakanın sürümünü koru |
| Zayıf/yeterli/güçlü örnek cevap | `content/rubric-examples.json` | `node tools/build-rubric-examples.mjs` |
| Pozisyon | `content/positions.json` | `node tools/build-positions.cjs`, `node tools/build-mulakat-sayfalari.cjs` |
| İlk ekran | `web/workspace-ux.js` → `home` **ve** `refreshProgress` | `node tools/build-first-paint.cjs` (önceden çizilmiş ilk ekran) |
| Planın en uzak tarihi | `web/core.js` → `MAX_PLAN_DAYS` | "1 yıl" yazan metinler ve `tests/check-hedef-tarihi.cjs` |
| Yeni tablo ya da sütun | `db/schema.ts` → `npm run db:generate` | `node tools/build-migrations.mjs` |
| Kim neyi değerlendirir | `server/pilot-service.mjs` → `reviewGate` | `tests/check-kararlar-19.mjs` |

## 7. Yayın

`main`'e giren değişikliği Cloudflare derler ve yayımlar: `npm ci` → `npm run build` → `wrangler deploy`. Veritabanı tabloları ilk istekte kendiliğinden kurulur; yapılmış kurulum `aa_schema` tablosunda işaretlidir. PR önizlemeleri ayrı veritabanı kullanır, canlıya dokunmaz.

**Vitrin modu.** `AA_VITRIN = "1"` iken rol seçerek şifresiz girilir, her ziyaretçiye rastgele bir alan açılır ve her gece 03.00'te (TSİ) hepsi silinir. Günde en çok 1.500, aynı adresten saatte en çok 20 yeni alan açılır (`server/vitrin.mjs`).

**Kurumda.** `AA_VITRIN = "0"`. Kimliği kurumun kendi girişi doğrular ve uygulamaya başlıkla iletir. İki yol [kurulum/KURULUM.md](../kurulum/KURULUM.md) içinde.

## 8. Testler ve ölçülmüş sayılar

`npm test` 58 betiği sırayla koşar (24 Aralık 2026'da çalıştırıldı, hepsi geçti). Bölgelere göre:

| Bölge | Örnek test | Neyi yakalar |
| --- | --- | --- |
| Soru kalitesi | `check-kor-cozucu`, `check-zihin-numeric`, `check-zihin-figures` | Ele veren şık, iki doğru cevap, yanlış anahtar |
| Yetki | `check-kararlar-19`, `check-reviewer-role-change`, `check-yonetici-devri`, `check-geri-cek` | Kendi teslimini değerlendirme, sahipsiz kalan teslim, başkasının teslimini çekme |
| Kayıt koruması | `check-save-guard`, `check-account-ownership` | Boş cihazın dolu hesabı ezmesi |
| Gizlilik | `check-blind-pseudonym`, `check-kor-yonetici`, `check-vitrin` | Takma addan kimliğe dönüş, ziyaretçilerin birbirini görmesi |
| Büyük veri | `check-kuyruk-buyuk` | 200 kayıttan sonra listeden düşen kişi ya da teslim |
| Form | `check-hedef-tarihi` | Nedenini söylemeyen ret, iki kez yazılan süre |

CI'da ayrıca kod denetimi, Word/Excel paket denetimi, derleme, Docker denemesi ve ekran testleri koşar.

| Ölçüm | Değer | Kaynak |
| --- | --- | --- |
| 1.000 eş zamanlı ziyaretçi | 9.870 istek, sunucu hatası 0 | [YUK_TESTI.md](YUK_TESTI.md), 8 Aralık 2026, yerel tek süreç |
| Okuma, ortanca / p95 | 72 ms / 1,94 sn | Aynı ölçüm. Uzayan kısım yeni ziyaretçinin alanının kurulması |
| Telefonda yavaş ağda ilk ekran | 3,8 → 0,8 sn | CHANGELOG, 21 Aralık 2026 |

**p95 nedir?** 100 isteğin 95'i bu süreden kısa sürer. Ortanca iyi görünürken p95 uzunsa her yirmi istekten biri bekliyordur; yalnız ortalamaya bakmak bunu gizler.

## 9. Sorun giderme

| Belirti | Olası neden | Bakılacak yer |
| --- | --- | --- |
| "Başka bir cihazda yeni kayıt var" | Hesaptaki sürüm ilerlemiş | Hesap ve ayarlar: önce hesap kaydını incele, sonra yükle |
| "Bu tarayıcıda başka hesaba geçilmiş" | Başka sekmede hesap değişti | Sayfayı yenile |
| Demodaki teslim ertesi gün yok | Gece silme | Beklenen davranış; [YAYIN.md](YAYIN.md) |
| Demoda kendi dosyan reddediliyor | Yalnız hazır örnek dosya kabul edilir | `guardUpload`, `server/vitrin.mjs` |
| CI'da ilk çizim testi kırmızı | Açılış ekranı değişmiş | `node tools/build-first-paint.cjs` |
| Yöneticinin rolü yok | Kurulum ayarı boş ya da farklı yazılmış | `PILOT_OWNER_EMAIL`; her girişte denetlenir |

## 10. Bilinen sınırlar ve sonraki adımlar

- Örnek cevaplar (zayıf, yeterli, güçlü) uzman incelemesi bekleyen taslaktır ve ekranda böyle etiketlidir.
- Gerçek adayla pilot yapılmadı. Soruların işe alım başarısını öngördüğü gösterilmiş değil; uygulama bunu iddia etmez.
- Gerçek teslime iki değerlendirici atanamaz; iki kişinin karşılaştırması yalnız kalibrasyon ekranındaki kurgusal teslimdedir.
- Demo alanı kurulurken yaklaşık 30 sorgu tek tek gider. **Şöyle daha iyi olur:** toplu göndermek ilk isteği kısaltır ([YUK_TESTI.md](YUK_TESTI.md)).

**Ya şöyle olsaydı?** *Kişi verisi yıllarca saklansaydı:* saklama süresi ve silme talebi gerekirdi; bunu kurum belirler. *Aday sayısı artsaydı:* kuyruk 1.500 aday ve teslimle denendi; sayaçlar bütün kayıttan gelir, liste parça parça yüklenir. *Yapay zekâ yorum yazsaydı:* maliyet, aday verisinin dışarı çıkması ve "neden bu seviye?" sorusunun cevabı baştan düşünülürdü.

## 11. Mülakat soruları

**"Değerlendirmeyi nasıl tutarlı yaptın?"** Üç parça var: her ölçütte aynı 0–3 ölçeği, zayıf/yeterli/güçlü örnek cevaplar, iki kişinin aynı teslimi bağımsız puanlayıp farkın hangi ölçütten geldiğini gördüğü kalibrasyon ekranı.

**"Neden tek puan yok?"** 72 alan aday ne yapacağını bilmez. "Hesap doğru, dayanağı eksik" görüşünü alan aday neyi düzelteceğini bilir.

**"Kör değerlendirme gerçekten kör mü?"** Büyük ölçüde. Ad, e-posta, dosya adı ve belge özellikleri gizleniyor. Yönetici de kendine atadığı teslimde kimliği görmüyor. Adayın belgenin içine yazdığı adı silemiyoruz.

**"Sorunun iyi olduğunu nereden biliyorsun?"** İki şeyi ölçebiliyorum: şık metni cevabı ele vermiyor ve sayısal sorularda tek doğru var. Sorunun iş başarısını öngördüğünü ölçmedim; bunun için gerçek aday verisi gerekir.

**"En ciddi hatan neydi?"** İlk demoda hesaplar ortaktı; bir ziyaretçinin yüklediği dosyayı başkası görebiliyordu. Şimdi her ziyaretçinin alanı ayrı ve yalnız hazır örnek dosya kabul ediliyor.

**"Kodu yapay zekâ yazdıysa sen ne yaptın?"** Ürünü, kapsamı ve kararları ben belirledim, kodu yapay zekâyla yazdım. Her kararın nedenini anlatabilirim.

**"Bugün baştan yapsan?"** Değerlendirici ve yönetici hesaplarını baştan alan bazlı tasarlardım.

## 12. Kendini test et

<details><summary>Yönetici, başka değerlendiriciye atanmış teslime görüş yazmak istiyor. Ne olur?</summary>Sunucu 409 ve <code>assign_first</code> döner. Önce kendine atar; atama izi <code>pilot_assignments</code>'a yazılır.</details>

<details><summary>Takma adı neden e-postanın düz özetinden üretmiyoruz?</summary>Rehberi olan herkes aynı özeti hesaplayıp adayı bulur. Gizli anahtar bunu engeller.</details>

<details><summary>Telefon 7. sürümü, hesap 8. sürümü tutuyor. Telefondan kayıt gönderilince ne olur?</summary><code>revision=7</code> koşulu hiçbir satır bulmaz; kayıt yazılmaz, kullanıcıya başka cihazda yeni kayıt olduğu söylenir.</details>

<details><summary>Kör çözücü %31 buldu, şans %25. Bu iyi mi?</summary>Sınırın (%36) altında. Konuyu bilmeyen kişi rastgeleden biraz iyi; ilk hâlinde %83'tü.</details>

**Bozarak öğren (yerel kopyada).** `web/core.js` içindeki `MAX_PLAN_DAYS`'i 400 yap, `node tests/check-hedef-tarihi.cjs` çalıştır. Testin hangi satırda durduğunu oku, sonra geri al.

**Kendi cümlenle anlat:** Yetki neden ekranda değil sunucuda denetlenir? İyimser kilitleme, bir rafı iki kişinin aynı anda saymasına nasıl benzer?

## 13. Kavram sözlüğü

| Terim | Açıklama |
| --- | --- |
| **Worker** | İstek gelince çalışan küçük sunucu programı |
| **D1 / R2** | Cloudflare'in veritabanı / dosya deposu |
| **Vitrin modu** | Şifresiz, ziyaretçiye özel ve her gece silinen demo düzeni |
| **Kalibrasyon** | İki değerlendiricinin aynı işi ayrı ayrı puanlayıp farkı konuşması; iki teraziyi aynı ağırlıkla denemek gibi |
| **Kör değerlendirme** | Kimin yazdığı gizlenerek yapılan değerlendirme |
| **HMAC** | Gizli anahtar katılarak alınan özet |
| **İyimser kilitleme** | Kaydı kilitlemeden, yazarken "arada değişti mi" diye bakmak |
| **Kör çözücü** | Soruyu bilmeden, şıkların yazılışından cevap tahmin eden test programı |
| **409** | "Şu anki durumla çelişiyor" anlamındaki sunucu yanıtı |

## 14. Değişiklik günlüğü

| Tarih | Değişiklik |
| --- | --- |
| 24 Aralık 2026 | Aday teslimini geri çekebiliyor (ADY-06); kör değerlendirme yöneticiyi de kapsıyor (ADY-04) |
| 26 Aralık 2026 | 0.26.0: kör değerlendirme yöneticide, teslim geri çekme, yönetici devri, hızlı demo alanı |
| 24 Aralık 2026 | Rehber yazıldı. Hedef tarihi sınırı formda ve iletide (ADY-05); ilk adım kartında süre bir kez (ADY-07) |
| 24 Aralık 2026 | Kuyruk 200 kaydın ötesinde doğru (#98), yönetici devri (#97) |
| 23 Aralık 2026 | Rol soruları elden geçti; kör çözücü %51 → %31 (`DURUM.md`) |
| 21 Aralık 2026 | Açılış hızı: önceden çizilmiş ilk ekran |
| 19 Aralık 2026 | Değerlendirme kapısı, atama izi, anahtarlı takma ad |
| 17 Aralık 2026 | 0.25.0: hesap kaydı koruması |

Daha eskisi: [CHANGELOG.md](../CHANGELOG.md), [HISTORY.md](HISTORY.md).
