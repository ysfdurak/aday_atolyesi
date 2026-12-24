# Aday Atölyesi: kurumda kurulum

Aday Atölyesi (vaka çalışması, değerlendirme, mülakat hazırlığı) kurumda iki yolla kurulur. Vitrin (herkese açık demo),
örnek veri, kullanım ölçümü ve gece sıfırlaması iki yolda da kapalıdır.

| | Yol A: kurumun Cloudflare hesabı | Yol B: kendi sunucunuz (Docker) |
|---|---|---|
| Sunucu | Gerekmez (Workers) | Linux sunucu + Docker |
| Kimlik | Cloudflare Access (Entra ID, Google, e-posta kodu) | Kurumun ters vekili (Caddy/nginx/IIS + SSO, oauth2-proxy) |
| Veri | Kurumun hesabında D1 + R2 | Sunucudaki birimde SQLite + dosyalar (`/veri`) |
| Kime uygun | Kurum geneli, yüksek erişilebilirlik | Verinin kurum dışına hiç çıkmaması istenen pilot, tek tesis |

> **Yol A kısaca:** Access uygulaması oluştur → `CLOUDFLARE_ENV=kurum npm run build` → tabloları kur → `wrangler deploy` → ilk yönetici e-postasını gir.
> **Yol B kısaca:** `.env` doldur → `docker compose up -d` → ters vekili kimlik başlığı ve sırla bağla (7. bölüm).

## 1. Gerekenler

| Gereken | Not |
|---|---|
| Cloudflare hesabı ve alan adı | Workers ücretsiz katmanı küçük ekipler için yeter; D1 ve R2 kurumun hesabında açılır. |
| Cloudflare Zero Trust (Access) | 50 kullanıcıya kadar ücretsiz. Kurum hesabıyla (Entra ID, Google Workspace, e-posta kodu) giriş. |
| Node.js 26 ve npm | Yalnız kurulumu yapan bilgisayarda. |

## 2. Kaynağı alın

[Sürümler](https://github.com/ysfdurak/aday_atolyesi/releases) → `aday_atolyesi-<sürüm>-kaynak.zip` (SHA256SUMS ile doğrulayın) ya da
`git clone --branch v<sürüm> https://github.com/ysfdurak/aday_atolyesi.git`.

## 3. Access uygulaması (önce bu)

Zero Trust → **Access → Applications → Add → Self-hosted**: alan `aday.kurum.com.tr`, politika "kurum e-postası" ya da
grup. Access, doğruladığı kullanıcının e-postasını `Cf-Access-Authenticated-User-Email` başlığıyla uygulamaya iletir;
uygulama kimliği yalnız bu başlıktan okur (`server/identity.mjs`, `wrangler.jsonc` → `env.kurum`).

**Önemli:** kurum ortamında `workers.dev` adresi kapalıdır (`workers_dev: false`); uygulamaya Access'i atlayan bir yol kalmaz.
Özel alan adını yalnız Access arkasında yayımlayın.

**İzleme (isteğe bağlı):** Kurumun izleme aracı uygulamayı Access'e takılmadan ölçmek isterse yalnız `/healthz` yolunu
açın: aynı Access uygulamasında **Public path overrides** → `/healthz` (Cloudflare, Aralık 2026; ayrı Bypass uygulaması
gerekmez). Bu uç kimlik istemez, yalnız `{"ok":true}` (veritabanı yanıt vermiyorsa 503 ve `{"ok":false}`) döner;
kullanıcı, aday ya da sürüm bilgisi taşımaz. Başka hiçbir yolu açmayın: "Access'i atlayan yol yok" sözü bu tek uçla
sınırlıdır. Yol B'de Docker sağlık denetimi de bu uca bakar.

## 4. Derleme ve yayın

```bash
npm ci
CLOUDFLARE_ENV=kurum npm run build
npx wrangler login
npx wrangler d1 create aday-atolyesi-kurum-db           # ilk kez
npx wrangler r2 bucket create aday-atolyesi-kurum-dosyalar
npx wrangler d1 migrations apply aday-atolyesi-kurum-db --remote --env kurum
npx wrangler deploy --config dist/server/wrangler.json
npx wrangler secret put PILOT_OWNER_EMAIL --config dist/server/wrangler.json   # ilk yöneticinin e-postası
```

Cloudflare panosunda Workers → `aday-atolyesi-kurum` → **Settings → Domains & Routes** ile Access'teki alan adını bağlayın.

## 5. İlk giriş ve roller

`PILOT_OWNER_EMAIL`'deki kişi Access'ten geçip ilk açtığında **yönetici** olur; diğerleri **aday** olarak açılır. Yönetici,
değerlendiricileri ve ikinci yöneticiyi uygulamadan atar (kimse kendi rolünü değiştiremez, son yönetici düşürülemez).
Yönetici ayrıldıysa `PILOT_OWNER_EMAIL`'i yeni kişiye çevirin: o kişi bir sonraki girişinde yönetici olur; eskisinin rolünü
o zaman uygulamadan düşürür. Kabul adımları: `docs/PREPILOT-ACCEPTANCE.md`.

## 6. BT için: veri nerede, dışarıya ne gider?

| Soru | Cevap |
|---|---|
| Veri nerede? | Kurumun Cloudflare hesabında: D1 `aday-atolyesi-kurum-db` (kayıtlar), R2 `aday-atolyesi-kurum-dosyalar` (yüklenen dosyalar). |
| Kim erişir? | Yalnız Access politikasındaki kişiler; kimlik Access'in doğruladığı e-postadır. |
| Dışarıya ne gider? | Hiçbir şey: kullanım ölçümü ve bildirim yok. |
| Yedek | `npx wrangler d1 export aday-atolyesi-kurum-db --remote --output yedek.sql`; R2 için `rclone` ya da Cloudflare'in R2 → S3 aktarımı. |
| Güncelleme | Yeni sürümün kaynağıyla 4. adım; tablolar `migrations apply` ile güncellenir, veri korunur. |

Kendi sunucusunda Docker ile çalıştırma (Cloudflare'siz): 7. bölüm (Yol B).

## 7. Yol B: kendi sunucunuzda Docker ile

İmajın içinde Cloudflare'in açık kaynak Workers çalışma zamanı **workerd** vardır (wrangler'ın yerel kipiyle; İvme ile aynı yol).
Uygulama Cloudflare'dekiyle aynı kodla çalışır; veritabanı (D1) ve yüklenen dosyalar (R2) sunucudaki `/veri` biriminde durur.

**Kimlik nasıl doğrulanır?** Uygulamanın kendi şifre ekranı yoktur; kimliği kurumun ters vekili doğrular ve e-postayı bir
başlığa yazar (varsayılan `x-aday-eposta`). Vekil atlanıp konteynere doğrudan ulaşılırsa sahte başlıkla giriş olmasın diye
vekil her isteğe bir de **sır** ekler (`x-aday-vekil-anahtari` = `AUTH_PROXY_SECRET`); sırrı taşımayan istekte kimlik yok sayılır.
Konteyner yalnız `127.0.0.1`'e bağlanır.

```bash
mkdir aday && cd aday
# Release'ten compose.yml, env.ornek ve Caddyfile.ornek'i indirin (ya da depodaki kurulum/ klasöründen alın)
cp env.ornek .env                 # depodaki kurulum/ klasöründen aldıysanız: cp .env.ornek .env
openssl rand -base64 32          # çıkan değeri .env'de AUTH_PROXY_SECRET'e yazın
nano .env                        # PILOT_OWNER_EMAIL: ilk yöneticinin e-postası
docker compose up -d
docker compose logs -f aday      # "Ready on http://0.0.0.0:8787" görünmeli
```

Ters vekil örneği: `Caddyfile.ornek` (Caddy + oauth2-proxy, Entra ID/Google/Keycloak). Vekil, istemcinin kendi gönderdiği
`x-aday-eposta` ve `x-aday-vekil-anahtari` başlıklarını silip kendi doğruladığı değerleri yazmalıdır. IIS ya da nginx
kullanıyorsanız aynı iki başlığı ekleyen bir kural yeterlidir.

| Soru | Cevap |
|---|---|
| Veri nerede? | Docker birimi `aday-veri` → konteynerde `/veri` (SQLite ve dosyalar). |
| Yedek | Önce durdurun, sonra kopyalayın, sonra başlatın (birkaç saniye): `docker compose stop && docker run --rm -v aday_aday-veri:/veri:ro -v "$PWD":/yedek busybox tar czf /yedek/aday-$(date +%F).tar.gz -C /veri . ; docker compose start`. Çalışırken alınan kopya bozuk çıkabilir: veritabanı kopyalama sırasında yazmaya devam eder. |
| Geri yükleme | `docker compose stop` → birimdeki dosyaları başka yere alın → `docker run --rm -v aday_aday-veri:/veri -v "$PWD":/yedek busybox sh -c "find /veri -mindepth 1 -delete && tar xzf /yedek/aday-<tarih>.tar.gz -C /veri"` → `docker compose start`. Yılda birkaç kez ayrı bir makinede deneyin. |
| Güncelleme | `.env`'de `ADAY_SURUM`'u yeni sürüm yapın → `docker compose pull && docker compose up -d`; tablolar açılışta güncellenir, veri korunur. |
| İnternetsiz kurulum | Release'teki `aday_atolyesi-<sürüm>-docker-imaji.tar.gz` → `docker load -i …` |
| Dışarıya ne gider? | Hiçbir şey. Çalışma zamanının istatistik, sürüm sorgusu ve veritabanı gezgini kapalıdır; imaj CI'da ağsız (`--network none`) denenir (`kurulum/duman-testi.sh`). |
| Sertleştirme | Salt okunur dosya sistemi, tüm Linux yetkileri düşük, yetki yükseltme kapalı, bellek 768 MB ve süreç sınırı (`compose.yml`). |

**Sınırlar:** Yol B'deki çalışma zamanı Cloudflare'in buluttaki ürünüyle aynı motordur ama Cloudflare bunu sunucu ürünü
olarak desteklemez. Pilot, tek tesis ve birkaç yüz kullanıcı için uygundur; kurum geneli ve yüksek erişilebilirlik için Yol A önerilir.

## 8. Kullanıyorsanız haber verin (isteğe bağlı)

[Bir e-posta](mailto:iletisim@ysfdurak.com?subject=Aday%20At%C3%B6lyesi%20kurumda%20kullan%C4%B1l%C4%B1yor) bizi sevindirir ve
güvenlik güncellemelerinden haberdar olmanızı sağlar.

## 9. Lisans

PolyForm Shield 1.0.0: kişisel, okul ve kurum içi kullanım ücretsizdir ve izin gerektirmez (`LICENSE.md`).

---

## English summary

Runs in your organisation's own Cloudflare account (Workers + D1 + R2) behind **Cloudflare Access**, which verifies
users and passes their e-mail in `Cf-Access-Authenticated-User-Email`; the app reads identity only from that header.
The `kurum` environment turns off the public demo, sample data and nightly reset and disables the workers.dev address
so Access cannot be bypassed. Steps: create the Access app, `CLOUDFLARE_ENV=kurum npm run build`, apply D1 migrations,
`wrangler deploy`, set `PILOT_OWNER_EMAIL` (first admin). For external monitoring, optionally make only `/healthz`
public with an Access *public path override*; it returns just `{"ok":true}` (503 when the database is down) and no
user data. Nothing is sent out. Licence: PolyForm Shield 1.0.0.

**Path B (own server, Docker):** the image runs the same code on workerd (Cloudflare's open-source Workers runtime) with
D1 and R2 stored as SQLite and files in the `/veri` volume. Your reverse proxy (Caddy/nginx/IIS with SSO, oauth2-proxy)
authenticates users, writes the e-mail to `x-aday-eposta` and adds the shared secret `x-aday-vekil-anahtari`
(`AUTH_PROXY_SECRET`); requests without the secret are treated as signed out. `cp .env.ornek .env`, fill in
`PILOT_OWNER_EMAIL` and `AUTH_PROXY_SECRET`, `docker compose up -d`. The image is tested offline and read-only in CI.
Suited to pilots and single sites; use Path A organisation-wide.
