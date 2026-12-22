# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 0.25.0 |
| **Son doğrulama** | 2026-12-22 · 20 vakanın girişi, iç yazışmaları ve yinelenen kalıp cümleleri doğal dille yazıldı (Word, Excel, zip aynı metinle); 64 rol şıkkı daha değişti, konuyu bilmeyen çözücü %56 → %52 · önceki: 174 rol sorusunun dört şıkkı ve 12 mülakat sorusu yeniden yazıldı; konuyu bilmeyen çözücü %83 → %56 (şans %25): `npm test` 52 betik · önceki: 2026-12-22 · depo operasyon uzmanının odak yetkinlikleri yayımlanmış iş ilanlarıyla karşılaştırıldı, iletişim eklendi: `npm test` 51 betik · önceki 2026-12-19 · kararlar (kendi teslimini değerlendirme ve başkası adına değerlendirme yok, atama izi): npm test 50 betik (check-kararlar-19 eski kodda kırmızı), lint, derleme, ekran testleri · önceki: 2026-12-19 · tur 2 (kör değerlendirme): takma ad kurulumun gizli anahtarıyla (HMAC) üretilir, kör indirmede .rels dosya yolları ve customXml düzenleyen adı silinir; npm test 49 betik (check-blind-pseudonym ve check-save-guard eski kodda kırmızı), lint · önceki: 2026-12-18 · gece ön testi: rolü düşen değerlendiricinin bekleyen teslimleri yeniden atanır, uzun oturum kodu taşmaz; npm test (48 betik), lint, ekran testleri (47 denetim, 0 bulgu), hoyrat (tohum 20261218: maymun 1 bulgu düzeldi, yazı/seri/dosya 0) · önceki: 2026-12-17 · 0.25.0 çok gözlü tarama düzeltmeleri: npm test, lint, derleme, ekran testleri (46 denetim, 0 bulgu) ve hoyrat testi geçti · önceki: 2026-12-15 · 0.24.2 Next.js 16.5.2 güvenlik yaması: npm test, lint, Office paketleri ve derleme geçti · önceki: 2026-12-14 · sağlık ucu /healthz (kimliksiz {"ok":true}, veritabanı yoksa 503) ve Docker sağlık denetimi bu uçta; tests/check-saglik.mjs ve duman testi · önceki: 2026-12-09 · kurum kiti Yol B (Docker, workerd): başlatıcı yerelde uçtan uca denendi (eksik ayarla açılmama, göçler, ters vekil sırrı, roller, yeniden başlatmada kalıcılık); imaj ve ağsız duman testi CI'da · önceki: 2026-12-08 · 1000 eşzamanlı ziyaretçi yük testi (0 hata, okuma medyan 72 ms, p95 1,9 sn: yeni ziyaretçi alanı kurulumu) ve ortak ajan (0 bulgu, 3 rol × 390/1280 px); haftalık yuk-testi.yml · önceki: 2026-12-04 · mulakat-sorulari statik sayfaları (20 rol, dizin, İngilizce), sitemap ve robots; `npm test`, lint ve derleme geçti |
| **Test** | `npm test` + ekran testleri (`tests/ekran`, her PR) + haftalık hoyrat testi + Office paket denetimi + doğrulama raporu üretimi |
| **Demo** | https://aday.ysfdurak.com/workspace |
| **Yayın** | VPS, Docker Compose + Caddy (ters vekil); elle `docker compose up -d` |
| **Bilinen sınır** | Geri bildirim kural temelli; insan mülakatçının yerine geçmez. |
| **Sonraki adım** | Doğrulama raporunu her sürümde yayımla (kullanıcı: VPS güncellemesi). |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
