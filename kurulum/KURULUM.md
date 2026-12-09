# Aday Atölyesi: kurumda kurulum

Aday Atölyesi (vaka çalışması, değerlendirme, mülakat hazırlığı) kurumun **kendi Cloudflare hesabında**, kimliği
**Cloudflare Access** doğrulayarak çalışır. Sunucu yönetmek gerekmez; veri kurumun hesabındaki D1 (veritabanı) ve R2
(dosya) alanında kalır. Vitrin (herkese açık demo), örnek veri ve gece sıfırlaması kurum kurulumunda kapalıdır.

> **Kısaca:** Access uygulaması oluştur → `CLOUDFLARE_ENV=kurum npm run build` → tabloları kur → `wrangler deploy` → ilk yönetici e-postasını gir.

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
değerlendiricileri uygulamadan atar. Kabul adımları: `docs/PREPILOT-ACCEPTANCE.md`.

## 6. BT için: veri nerede, dışarıya ne gider?

| Soru | Cevap |
|---|---|
| Veri nerede? | Kurumun Cloudflare hesabında: D1 `aday-atolyesi-kurum-db` (kayıtlar), R2 `aday-atolyesi-kurum-dosyalar` (yüklenen dosyalar). |
| Kim erişir? | Yalnız Access politikasındaki kişiler; kimlik Access'in doğruladığı e-postadır. |
| Dışarıya ne gider? | Hiçbir şey: kullanım ölçümü ve bildirim yok. |
| Yedek | `npx wrangler d1 export aday-atolyesi-kurum-db --remote --output yedek.sql`; R2 için `rclone` ya da Cloudflare'in R2 → S3 aktarımı. |
| Güncelleme | Yeni sürümün kaynağıyla 4. adım; tablolar `migrations apply` ile güncellenir, veri korunur. |

Kendi sunucusunda Docker ile çalıştırma (Cloudflare'siz) bu sürümde hazır değildir; ihtiyaç olursa haber verin.

## 7. Kullanıyorsanız haber verin (isteğe bağlı)

[Bir e-posta](mailto:iletisim@ysfdurak.com?subject=Aday%20At%C3%B6lyesi%20kurumda%20kullan%C4%B1l%C4%B1yor) bizi sevindirir ve
güvenlik güncellemelerinden haberdar olmanızı sağlar.

## 8. Lisans

PolyForm Shield 1.0.0: kişisel, okul ve kurum içi kullanım ücretsizdir ve izin gerektirmez (`LICENSE.md`).

---

## English summary

Runs in your organisation's own Cloudflare account (Workers + D1 + R2) behind **Cloudflare Access**, which verifies
users and passes their e-mail in `Cf-Access-Authenticated-User-Email`; the app reads identity only from that header.
The `kurum` environment turns off the public demo, sample data and nightly reset and disables the workers.dev address
so Access cannot be bypassed. Steps: create the Access app, `CLOUDFLARE_ENV=kurum npm run build`, apply D1 migrations,
`wrangler deploy`, set `PILOT_OWNER_EMAIL` (first admin). Nothing is sent out. Licence: PolyForm Shield 1.0.0.
