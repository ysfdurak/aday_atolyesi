# Mimari ve kurulum

Tarayıcıdaki hazırlık alanı, vaka motorları ve modüller `web/` dizinindedir. `scripts/prepare-workspace.mjs` ortak katalogları üretir ve arayüzü derlemenin statik dosya dizinine kopyalar. Üretim giriş noktası Vinext üzerinde Cloudflare Worker olarak derlenir. `/api/pilot` işlemlerinin veri kaynağı D1 ve R2 bağlarıdır.

| Veri | Saklandığı yer | Erişim |
| --- | --- | --- |
| Atölye yanıtı, plan, CV metni, deneyim ve prova | Tarayıcı depolaması | Aynı tarayıcı profili |
| Hesaba kaydedilen hazırlık yedeği (elle veya isteğe bağlı otomatik kayıt) | D1 | Hazırlık kaydının sahibi |
| Vaka dosyası ve revizyonlar | R2 ve D1 teslim üst bilgisi | Teslim sahibi, pilot yöneticisi ve ilgili atanmış değerlendirici |
| Yayımlanan İK görüşü | D1, teslim kimliğine bağlı | Yetkili teslim erişimi |
| Adayın özel dosya karşılaştırması ve görüşme özeti | D1 | Teslim sahibi |
| Değerlendirici taslağı (ölçüt seviyeleri dahil) | D1 ve sekme taslağı | Taslağın yazarı ve geçerli atama |
| Pilot ayarları (kör değerlendirme) | D1 `pilot_settings` | Yönetici değiştirir; değerlendiriciler etkisini görür |
| Değerlendirici atama izi | D1 `pilot_assignments` | Yönetici atar; kim, kimden kime, ne zaman (yalnız eklenir) |
| Geri çekilen teslim izi | D1 `pilot_withdrawals` | Aday geri çekince yazılır; dosya adı yok, yalnız yönetici görür |

CV metni ve Mizaç yanıtları (`mizac-v2`) hesap kaydına girmez; sunucu eski sekmelerden gelse de saklamaz. 0.25.0 öncesi kayıtlarda Mizaç yanıtı bulunabilir; kullanıcının sonraki kaydında silinir.

Hesap kaydı koruması (`web/account-sync.js`, `server/save-guard.mjs`): elle ve otomatik kayıt aynı yoldan geçer. Cihazın bilmediği bir sürüm varsa sorulur, çalışma içermeyen kayıt dolu kaydın yerine geçemez (sunucu 409 döner), başka hesapla yapılmış çalışma gönderilmez. Cihazdaki kaydın sahibi `aa-autosync-v1` içinde tutulur; sahip yazılmamışsa tahmin edilmez, sorulur. Otomatik kayıt yalnız onayı veren hesapla girişliyken çalışır. `PUT op=save` gövdesindeki `userId` girişli hesapla aynı değilse ya da yoksa sunucu 409 (`code: account`) döner; API'yi doğrudan kullanan betikler bu alanı göndermelidir.

Kör değerlendirmede indirilen kopyadan Word ve Excel özelliklerindeki ve PDF'in açık üst verisindeki yazar, başlık, konu, açıklama ve anahtar sözcükler ile Word/Excel yorum yazarları silinir (`server/anonymize.mjs`); saklanan özgün dosya değişmez. Belgenin içine yazılmış ad ve sıkıştırılmış PDF özellikleri silinemez. Kör ayar açıkken yönetici de yalnız kendine atadığı teslimi değerlendirir ve o vaka zinciri geri bildirim yayımlanana kadar onda da takma adla görünür (24 Aralık 2026).
 Cihaz yedeği yerel kayıtları taşıyabilir. Bir cihazdan diğerine aktarmak için uygulamadaki yedekleme veya hesaba kaydetme seçenekleri kullanılır.

## Canlı demo (Cloudflare)

`aday.ysfdurak.com` Cloudflare Workers üzerinde vitrin modunda çalışır: rolle şifresiz giriş, otomatik tablo kurulumu, örnek veri ve gece sıfırlama. Ayarlar `wrangler.jsonc`, kod `server/vitrin.mjs` ve `worker/index.ts` içindedir. Kurulum, işleyiş ve sorun giderme: [YAYIN.md](YAYIN.md).

## Statik yayın (GitHub Pages)

GitHub Pages `main` dalının kökünü yayımlar. Canlı demo açıldığından beri bu adres yalnız yönlendirme yapar: kökteki `index.html` ve `web/site-base.js`, `ysfdurak.github.io/aday_atolyesi/...` adresine gelen ziyaretçiyi `aday.ysfdurak.com` üzerinde aynı sayfaya gönderir. `.nojekyll` dosyaların Jekyll işlemesi olmadan sunulmasını sağlar.

`web/site-base.js` her sayfada ilk yüklenir ve ayrıca:

- Uygulamanın yayımlandığı klasörü bulur, kökten başlayan yolları (`/modules/...`, `/cases/...`) o klasöre göre çözer. Canlı demo ve yerel demoda uygulama kökte olduğu için bir şey değiştirmez.
- `?static=1` ile statik modu (`window.AA_STATIC`) açar: sunucusuz bir barındırmada denemek içindir. Bu modda `/api/pilot` isteklerine ağ kullanılmadan "kapalı" yanıtı döner; hesap, dosya teslimi ve İK ekranlarında açıklama notu gösterilir.

Not: Eski Pages adresinde tarayıcıya kaydedilmiş çalışmalar yeni adrese taşınmaz (tarayıcı depolaması adrese bağlıdır). Gerekirse `?static=1` ile eski adreste Hesap ve ayarlar → Hedef ve kayıtlar bölümünden yedek indirilip canlı demoda yüklenebilir.

Kontrol: `tests/check-static-site.cjs`.

## Yerel çalışma

Node.js 22.13 veya üstü (önerilen: 24) ile proje kökünde `npm run demo` çalıştır ve [yerel demoyu](http://127.0.0.1:5173) aç. Aday, İK değerlendiricisi ve pilot yöneticisi rollerini [demo senaryosuyla](DEMO.md) dene.

Geliştirme ve üretim çıktısını doğrulamak için proje kökünde sırayla çalıştır.

```sh
npm ci
npm test
npm run lint
python3 tests/check-office-packs.py
npm run build
```

Office dosyası kontrolü için Python 3 gerekir. Üretim derlemesi `dist/` altında oluşur.

## Barındırılan pilotu yapılandırma

1. Yeni barındırma projenizde `.openai/hosting.json` dosyasına kendi proje kimliğinizi ekleyin. Şablonda `DB` ve `BUCKET` bağları vardır.
2. D1 üzerinde `drizzle/` SQL migration dosyalarını sıralı uygulayın. R2 dosya alanını özel tutun.
3. Worker ortamına `PILOT_OWNER_EMAIL` değerini ekleyin. İlk kayıtta bu adresle eşleşen kullanıcı yönetici rolü alır. Var olan kullanıcı rolleri D1'deki kayıtlardan okunur.
4. Pilot API'yi kimlik doğrulaması yapan bir ağ geçidinin arkasında çalıştırın. Ağ geçidi istemciden gelen kimlik başlıklarını temizleyip kendi doğruladığı kullanıcı bilgilerini eklemelidir. Varsayılan başlıklar `oai-authenticated-user-id` ve `oai-authenticated-user-email`dir; farklı bir ağ geçidi için Worker ortamında `AUTH_USER_ID_HEADER` ve `AUTH_EMAIL_HEADER` tanımlayın. Kimlik okuma yalnız `server/identity.mjs` içindedir.
5. `npm run build` ile dağıtım çıktısını üretin. Sonra ayrı aday ve değerlendirici hesaplarıyla [canlı pilot kabul senaryosunu](PREPILOT-ACCEPTANCE.md) yürütün.

Yerel demo yalnız loopback adresine bağlanır. Sabit sentetik roller ve bellek içi kayıtlar kullanır. Bulut pilotu için Worker girişini ve doğrulanmış kimlik ağ geçidini kullanın.

## İçerik ve bakım

Rol sorusu düzenlemek için `content/` kaynaklarını güncelle ve `node tools/build-role-bank.cjs` çalıştır. Genel katalogları `node scripts/prepare-workspace.mjs` üretir. Kurgu vakaların sürümünü değiştirirken eski teslimin ait olduğu vaka sürümünü koru. Ayrıntılı eski tasarım kararları [geliştirme geçmişinde](HISTORY.md) bulunur.

Üçüncü taraf kaynak bildirimleri: [Sites Vite eklentisinin lisansı](../scripts/vite/sites-vite-plugin.LICENSE) ve Word önizlemesi için kullanılan [mammoth 1.13.0 lisansı](../web/vendor/mammoth-1.13.0.LICENSE) (BSD-2).

## Değerlendirme modeli

Ölçütler `server/pilot-review-catalog.json` içinde vaka sürümüne bağlıdır ve `scripts/prepare-workspace.mjs` tarafından vaka verisinden üretilir. Değerlendirici her ölçüt için 0–3 seviye seçer; doğrulama `server/review-model.mjs` içindedir. Seviyeler toplanıp puana dönüştürülmez. Kör değerlendirme açıkken `submissions`, `file` ve `file-workspace` yanıtlarında değerlendiriciye (yönetici hariç) aday kimliği yerine kararlı bir takma ad ve gizlenmiş dosya adı döner. Yeni bir kurulumda `drizzle/0005_assignment_log.sql` dahil bütün migration dosyalarını sırayla uygula.

Değerlendirme kapısı (karar 19 Aralık 2026, `reviewGate`): kişi kendi teslimine değerlendirici atanamaz ve kendi teslimini değerlendiremez (taslak dahil; `own_submission`). Değerlendirici yalnız kendine atanmış teslimi, yönetici atanmamış ya da kendine atanmış teslimi değerlendirir; başkasına atanmış teslim için yönetici önce "Kendime ata" der (`assign_first`), atama `pilot_assignments`'a yazılır ve yönetici ekranında "Atama izi" olarak görünür. Yönetici atanmamış teslimi değerlendirirse atama ona yazılır.

### Örnek cevaplar ve kalibrasyon (0.22.0)

Yaklaşım OPM'nin yapılandırılmış değerlendirme rehberine dayanır: her aday aynı ölçekle değerlendirilir, ölçeğin düşük–orta–yüksek düzeyleri davranış/cevap örnekleriyle somutlaştırılır, her değerlendirici ölçüt başına bağımsız puan verir ve farklar sonra ölçüt üzerinden konuşulur. OPM, bu örneklerin konu uzmanıyla geliştirilmesini şart koşar; bu yüzden buradaki örnekler **uzman incelemesi bekleyen taslaktır** ve arayüzde bu etiketle görünür.

- Kaynak: `content/rubric-examples.json` (`cases[vakaId][ölçütAdı] = [zayıf, yeterli, güçlü]`). Değiştirdikten sonra `node tools/build-rubric-examples.mjs` çalıştır; `tests/check-calibration.cjs` güncelliği ve kapsamı denetler. Ölçüt adı vaka verisinde değişirse örnek de aynı adla güncellenmeli (test eksik/fazla ölçütü yakalar).
- Değerlendirme formu (`web/review-ui.js`) her ölçütün altında örnekleri katlanır kutuda gösterir; seviye seçimini etkilemez, kaydedilmez.
- Kalibrasyon (`#kalibrasyon`): sentetik teslimde ölçüt k için seviye `((k·2 + vaka sırası) mod 3) + 1` olan örnek kullanılır; iki değerlendirici aynı metni görür. Karşılaştırma yalnız bütün ölçütler iki tarafta puanlanınca açılır; en büyük farkı veren ölçüt(ler) "fark kaynağı" olarak gösterilir. Gerçek teslimlerde iki değerlendirici atanması bu sürümde yok; sunucu tarafında aynı karşılaştırma için teslim başına çok değerlendirici kaydı gerekir.
