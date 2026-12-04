# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 0.23.4 |
| **Son doğrulama** | 2026-12-04 · mulakat-sorulari statik sayfaları (20 rol, dizin, İngilizce), sitemap ve robots; `npm test`, lint ve derleme geçti |
| **Test** | `npm test` + Office paket denetimi + doğrulama raporu üretimi |
| **Demo** | https://aday.ysfdurak.com/workspace |
| **Yayın** | VPS, Docker Compose + Caddy (ters vekil); elle `docker compose up -d` |
| **Bilinen sınır** | Geri bildirim kural temelli; insan mülakatçının yerine geçmez. |
| **Sonraki adım** | Doğrulama raporunu her sürümde yayımla (kullanıcı: VPS güncellemesi). |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
