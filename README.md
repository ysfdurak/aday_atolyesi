# Aday Atölyesi

Aday Atölyesi, başvuru hazırlığını **hedef → pratik → vaka → geri bildirim → revizyon → mülakat provası** akışında birleştiren Türkçe portföy projesidir. Aday kendi çalışmasını düzenler. İK değerlendiricisi atanmış vaka teslimini ölçüt ve dayanak üzerinden inceler.

[Uygulama sürümü 0.25.0](CHANGELOG.md) · [Demo senaryosu](docs/DEMO.md) · [Mimari ve kurulum](docs/ARCHITECTURE.md) · [Doğrulama](docs/VERIFICATION.md)

| Alan | Kullanıcı ne yapar? |
| --- | --- |
| Hazırlık planı | 20 pozisyondan birini seçer ve kıdemine uygun çalışma sırası oluşturur. |
| Rol Atölyesi | 24 yetkinlikte 187 senaryodan pozisyona göre seçilen soruları çözer ve karar gerekçesini yazar. |
| Zihin Parkuru | Altı beceri alanında pratik yapar ve yanlışlarını hata defterinde izler. |
| Mizaç | 96 ifade ve 6 senaryoyla çalışma tercihlerini değerlendirir ve gerçek örneklerle gözden geçirir. |
| Vaka Atölyesi | 20 kurgusal şirket vakasında Word ve Excel belgelerini kullanır, bir karar üretir ve revize eder. |
| Mülakat hazırlığı | Seçtiği örnekleri bir dosyada toplar ve kendi dayanaklarıyla prova yapar. |
| İK incelemesi | Atanmış teslimi ekranda açar, her ölçüt için 0–3 seviye seçer ve çıktı bazında dayanaklı görüş yazar. Her ölçütte zayıf/yeterli/güçlü cevap örnekleri (uzman incelemesi bekleyen taslak) görünür. Kalibrasyon ekranında iki değerlendirici aynı sentetik teslimi puanlar, farkın hangi ölçütten geldiğini görür. Yönetici kör değerlendirmeyi açabilir, bekleyen teslimleri toplu atar. |


**Projeyi anlatırken:** Mülakatta sorulabilecek 10 soru, kısa cevaplar ve verilen kararlar (sorun → karar → bedel): [docs/MULAKAT.md](docs/MULAKAT.md). İçeride nasıl çalıştığı ve kod turu: [docs/PROJE.md](docs/PROJE.md).

## Canlı demo

**[aday.ysfdurak.com](https://aday.ysfdurak.com/)**: tam sürüm, kurulum gerektirmez. Hesap ve ayarlar → **Giriş yap** ile bir rol seç (aday, İK değerlendiricisi veya pilot yöneticisi), şifre yok. Örnek teslimler yüklüdür; aday olarak hazır kurgusal örnek dosyayı teslim edebilir, değerlendirici olarak ölçütlü geri bildirim yazabilir, yönetici olarak atama ve kör değerlendirmeyi deneyebilirsin.

> **Not:** Canlı demo herkese açıktır ama her ziyaretçinin alanı ayrıdır: üç rol de tarayıcına ait ayrı hesaplardır, başka ziyaretçiler kayıtlarını görmez. Kendi dosyanı yükleyemezsin; teslim hazır kurgusal örnek dosyalarla yapılır. Bütün kayıtlar her gece 03.00'te (TSİ) silinir. Nasıl çalıştığı: [docs/YAYIN.md](docs/YAYIN.md).

Eski `ysfdurak.github.io/aday_atolyesi` adresi canlı demoya yönlenir.

### İngilizce tanıtım turu

Uygulama Türk adaylar için yazıldığından arayüz ve içerik Türkçe kalır. İngilizce okuyan ziyaretçi için adresin sonuna `?lang=en` eklenir: [aday.ysfdurak.com/?lang=en](https://aday.ysfdurak.com/?lang=en). Her ekranın ne işe yaradığını anlatan bir rehber paneli açılır, menü ve başlıkların altında küçük İngilizce karşılıklar görünür, **Koru Distribution** vakası (belgeler, Word/Excel dosyaları ve referans çözüm) tamamen İngilizce açılır. `?lang=tr` turu kapatır. Ayrıntı: [docs/INGILIZCE-TUR.md](docs/INGILIZCE-TUR.md).

## Mülakat soruları sayfaları (aramadan gelenler için)

[aday.ysfdurak.com/mulakat-sorulari/](https://aday.ysfdurak.com/mulakat-sorulari/): 20 pozisyonun her biri için statik sayfa (değerlendirilen yetkinlikler, sorulabilecek sorular, güçlü cevabın özellikleri, sık yapılan hata, 6 senaryo sorusu ve güçlü/zayıf yaklaşım), bir dizin ve İngilizce mülakat soruları sayfası. Neden: Google Trends'te "mülakat soruları" sürekli ve yüksek aranıyor; uygulama JavaScript ile açıldığı için aramada görünmüyordu.

- Sayfalar içerikten üretilir: `node tools/build-mulakat-sayfalari.cjs` (kaynak: `content/positions.json`, yetkinlik ve senaryo bankaları). Yeni soru uydurulmaz; İngilizce sayfanın 12 sorusu betiğin içindedir.
- Aynı betik `web/sitemap.xml` ve `web/robots.txt` dosyalarını yazar. `tests/check-mulakat-sayfalari.cjs` içerik değişip sayfalar üretilmediyse `npm test`i durdurur.
- Ölçüm: `olcum.js` bu sayfaları `web-mulakat`, `web-mulakat-rol`, `web-mulakat-ingilizce` adıyla sayar. Uygulamanın kenar menüsünde "Mülakat soruları" bağlantısı var.

## Yerel demo

Node.js 22.13 veya üstü (önerilen: 24) kurulu bir bilgisayarda proje klasörünü aç ve çalıştır:

```sh
npm run demo
```

Aynı bilgisayardaki tarayıcıda [http://127.0.0.1:5173](http://127.0.0.1:5173) adresini aç (bu adres yalnızca komutu çalıştırdığın bilgisayarda açılır; telefondan açılmaz). Hesabım ve teslimler ekranından **Demo rolünü seç** düğmesiyle aday, İK değerlendiricisi veya pilot yöneticisi rolünü açabilirsin. Bu komut için paket kurulumu veya harici hesap gerekmez. Demo, hesap ve teslim kayıtlarını bellekte tutar. Sunucuyu durdurunca bu kayıtlar silinir. Tarayıcıdaki atölye ilerlemesi aynı tarayıcı profilinde saklanır. Demoda kurgusal dosyalar kullan.

## Geliştirme ve kontroller

```sh
npm ci
npm test
npm run build
```

`npm test` `tests/` altındaki kontrol betiklerini çalıştırır. `npm run lint` ESLint, `npm run format` Prettier çalıştırır. Word/Excel paketlerinin bağımsız OOXML kontrolü için `python3 tests/check-office-packs.py` komutunu kullan. GitHub Actions lint, test, Office kontrolü ve derlemeyi çalıştırır.

| Klasör | İçerik |
| --- | --- |
| `web/` | Aday arayüzü, atölyeler (`web/modules/`), vaka verileri ve indirilebilir dosyalar |
| `server/` | Pilot API: teslim, atama, geri bildirim, hesap kaydı (`pilot-service.mjs`), kimlik katmanı (`identity.mjs`), canlı demo vitrini (`vitrin.mjs`) |
| `content/` | Düzenlenebilir rol, yetkinlik ve pozisyon içeriği |
| `tools/` | İçerikten veri dosyalarını üreten betikler (`npm run cases` vakaları yeniden üretir) |
| `tests/` | Otomatik kontroller |
| `drizzle/` | D1 şeması ve sıralı migration dosyaları |
| `scripts/` | Demo, derleme ve test çalıştırıcıları |
| `docs/` | Mimari, demo, pilot protokolü, doğrulama kaydı ve geçmiş incelemeler |

`web/case-data.js`, Office paketleri ve benzeri büyük dosyalar `tools/` betiklerinin çıktısıdır; demo kurulum gerektirmeden çalışsın diye repoda tutulur ve `.gitattributes` ile üretilmiş dosya olarak işaretlidir.

## English

**Aday Atölyesi** (Candidate Workshop) brings job-application preparation into one flow: target → practice → case → feedback → revision → interview rehearsal. Candidates organise their own work; an HR reviewer assesses assigned case submissions against criteria and evidence.

- **Try it:** https://aday.ysfdurak.com/?lang=en — sign in by picking a role (candidate, HR reviewer or pilot admin), no password. The app is written for candidates in Turkey, so the interface and content stay in Turkish; `?lang=en` opens a guide that explains every screen, shows English labels under menus and headings, and opens the **Koru Distribution** case fully in English.
- **Workshops:** preparation plan for 20 roles, Role Workshop (187 scenarios in 24 competencies), Zihin Parkuru (numerical, verbal and spatial practice with an error notebook), work-style preferences, 20 fictional company cases with Word/Excel files, and interview preparation.
- **HR review:** each criterion gets a 0–3 level and an evidence note per output; blind review, waiting time and bulk assignment. Levels are never combined into a single score.
- **Live demo note:** it is a public showcase; every visitor gets a separate workspace and only the ready-made sample file can be submitted. All records and files are deleted every night.
- **Stack:** JavaScript, Cloudflare Workers, D1 (SQLite) and R2. Run locally with `npm run demo` (Node.js 22.13+) and open http://127.0.0.1:5173. No AI calls.

## Kapsam ve sınırlar

Uygulama başvuru hazırlığı ve gelişim amaçlıdır. Mizaç ve senaryo sonuçları öz değerlendirmeyi destekler. İşe alınma olasılığı veya tek bir uygunluk puanı hesaplanmaz. İK görüşü, yayımlandığı teslim sürümüyle birlikte gösterilir. Vaka dosyalarındaki sayfa ve hücre referanslarını kullanıcı ekler ve değerlendirici kontrol eder.

Gerçek aday pilotu, iki gerçek hesapla canlı kabul, masaüstü ve mobil görsel kabul ile psikometrik doğrulama açık çalışma kalemleridir. [Pilot kabul durumu](docs/PREPILOT-ACCEPTANCE.md) · [Pilot planı](docs/PILOT-PROTOCOL.md)

Projeyi geliştiren **Yusuf Durak**.

## Lisans

Bu proje [PolyForm Shield 1.0.0](LICENSE.md) lisansıyla yayınlanır. Kaynak kodu açıktır, ancak resmi anlamda bir "açık kaynak" lisansı değildir.

- **Serbest:** Kişiler, okullar ve şirketler kendi işlerinde ücretsiz kullanabilir, değiştirebilir ve kendi bilgisayarlarına ya da sunucularına kurabilir. İzin almak gerekmez.
- **Yazılı izin gerekir:** Yazılımı satmak, adını değiştirip ürün gibi sunmak ya da bununla (ücretsiz olsa bile) rakip bir ürün veya hizmet sunmak.
- **Garanti yok:** Yazılım olduğu gibi sunulur. Bağlayıcı olan İngilizce lisans metnidir.
- Üçüncü taraf bileşenler kendi lisanslarına tabidir.

Kurumunuzda kullanıyorsanız haber verirseniz sevinirim: kurulumda yardımcı olabilir, kurumunuza özel ihtiyaçları birlikte değerlendirebiliriz. İletişim: iletisim@ysfdurak.com

### License (English)

Released under [PolyForm Shield 1.0.0](LICENSE.md). The source is available, but this is not an OSI "open source" licence.

- **Free:** individuals, schools and companies may use it in their own work, change it and run it on their own computers or servers. No permission needed.
- **Needs written permission:** selling it, rebranding it as a product, or providing a product or service that competes with it (even free of charge).
- **No warranty:** provided as is. The English licence text is binding.
- Third-party components keep their own licences.

Using it in your organisation? I'd be glad to hear from you: I can help with setup and look at your organisation's needs together. Contact: contact@ysfdurak.com

## Kurumda kurulum

Kurumun kendi Cloudflare hesabında, Cloudflare Access arkasında çalışır (vitrin ve örnek veri kapalı). Adımlar ve BT
tablosu: [kurulum/KURULUM.md](kurulum/KURULUM.md). Kurumunuzda kullanıyorsanız haber verirseniz sevinirim: iletisim@ysfdurak.com
