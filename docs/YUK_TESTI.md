# Aday Atölyesi · yük testi ve kullanıcı gibi gezen ajan

Aralık 2026 kararı: portföydeki diğer projeler gibi Aday da 1000 eşzamanlı gerçekçi ziyaretçiyle ölçülür ve ekranları
kullanıcı gibi gezen ortak ajandan geçer.

## Nasıl çalışır

- **Yük (k6):** `tools/yuk-testi/senaryo.js`. Sanal ziyaretçi rol düğmesiyle girer (%75 aday, %20 İK değerlendiricisi,
  %5 pilot yöneticisi). Aday ilerlemesine ve taslağına bakıp taslağı iki kez kaydeder; değerlendirici teslimleri
  listeler; sekme açıkken 30-60 sn'de bir yeniler. Her ziyaretçi ayrı IP'den gelir.
- **Ajan:** `tests/yuk/senaryo.py` ile girer (rol düğmesi, masaüstü menüsü ya da telefonun alt sekmeleri ve "Diğer"
  çekmecesi), her ekranda uç değer, telefon görünümü, bağlantı kopması, kötü niyetli girdi ve erişilebilirlik (axe) dener.
- **Nerede:** `.github/workflows/yuk-testi.yml`, her Pazartesi 05:53 (TR) ve elle (Actions → Yük testi ve ajan).
  Uygulama yerel Workers çalışma zamanında (wrangler dev, yerel D1 + R2) koşar; canlı demoya dokunulmaz.

## Sonuç (8 Aralık 2026, yerel workerd, tek süreç)

| Ölçü | Değer |
|---|---|
| Eşzamanlı kullanıcı | 1000 (60 sn artış, 120 sn tepe) |
| Toplam istek | 9 870, sunucu hatası 0 |
| Giriş medyan / p95 | 536 ms / 1,03 sn |
| Okuma medyan / p95 / p99 | 72 ms / 1,94 sn / 4,34 sn |
| Taslak kaydı medyan / p95 | 10 ms / 982 ms |

Okuma: hata yok, ortanca istekler hızlı. Kuyruk (p95-p99) artış sırasında uzuyor: her yeni ziyaretçinin ilk isteği
kendi alanını örnek veriyle kurar (`server/vitrin.mjs` seed: 3 örnek teslim, dosya yükleme, değerlendirme ve tarih
güncellemesi, ~30 sorgu). Alanlar kurulduktan sonraki ikinci ölçümde işlem başına p95 0,4-0,7 sn'ye indi.
Canlıda Workers istekleri ayrı izolelerde çalıştırdığından tek süreçteki bu sıra beklemesi olmaz; darboğaz orada D1'e
yazılan kurulum sorgularıdır.

**Önerilen iyileştirme (sırada):** örnek alan kurulumundaki sorguları `db.batch` ile tek seferde göndermek ya da
örnekleri hazır satırlar olarak kopyalamak. Beklenen etki: ilk isteğin süresi ve D1 yazma sayısı birkaç kat azalır.

## Ajan

Senaryo seçicileri iki genişlikte (390 ve 1280 px) üç rolde tam geçti. Ajanın tam raporu iş akışının artefaktında
(`yuk-ve-ajan` → `sonuc/ajan/rapor.json`).
