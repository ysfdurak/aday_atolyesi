#!/bin/sh
# Aday Atölyesi konteyner başlatıcısı (kurulum/Dockerfile). Kendi sunucusunda çalıştırma: kurulum/KURULUM.md → Yol B.
# 1) Zorunlu ayarları denetler: ilk yönetici e-postası ve ters vekil sırrı (vekil atlanırsa sahte kimlik kabul edilmesin).
# 2) İzin verilen ortam değişkenlerini Worker ayarı olarak tek dosyaya yazar (yalnız bu süreç okur).
# 3) Veritabanı tablolarını kurar ya da günceller (drizzle göçleri; veri korunur).
# 4) Uygulamayı Cloudflare'in açık kaynak çalışma zamanı workerd ile (wrangler, yerel kip) başlatır.
set -eu
UYGULAMA="${UYGULAMA_DIZINI:-/uygulama}"
VERI="${VERI_DIZINI:-/veri}"
AYAR="${AYAR_DOSYASI:-/tmp/aday-ayar.env}"
PORT="${PORT:-8787}"

case "${PILOT_OWNER_EMAIL:-}" in
  *@*) ;;
  *) echo "HATA: PILOT_OWNER_EMAIL (ilk yöneticinin e-postası) gerekli (kurulum/.env)." >&2; exit 1 ;;
esac
sir="${AUTH_PROXY_SECRET:-}"
if [ "${#sir}" -lt 24 ]; then
  echo "HATA: AUTH_PROXY_SECRET en az 24 karakter olmalı (kurulum/.env). Ters vekil bunu x-aday-vekil-anahtari başlığıyla gönderir." >&2
  exit 1
fi
# Kimlik başlığı: ters vekilin doğruladığı e-postayı yazdığı başlık (varsayılan x-aday-eposta).
: "${AUTH_EMAIL_HEADER:=x-aday-eposta}"
: "${AUTH_USER_ID_HEADER:=$AUTH_EMAIL_HEADER}"
export AUTH_EMAIL_HEADER AUTH_USER_ID_HEADER

umask 077
: > "$AYAR"
# Yalnız bu adlar Worker'a geçer; konteynerin diğer ortam değişkenleri (PATH, HOSTNAME…) geçmez.
for ad in PILOT_OWNER_EMAIL AUTH_PROXY_SECRET AUTH_EMAIL_HEADER AUTH_USER_ID_HEADER; do
  eval "deger=\${$ad-__YOK__}"
  [ "$deger" = "__YOK__" ] && continue
  deger=$(printf '%s' "$deger" | tr -d '\r\n' | sed 's/\$/\\$/g')
  case "$deger" in
    *"'"*|*'"'*|*'\'*) echo "HATA: $ad değerinde tırnak ya da ters bölü olamaz." >&2; exit 1 ;;
    *) printf "%s='%s'\n" "$ad" "$deger" >> "$AYAR" ;;
  esac
done

cd "$UYGULAMA"
# Çalışma zamanının kendiliğinden dışarıya bağlanmaması ve geliştirme araçlarının kapalı olması için (İvme ile aynı):
#  X_LOCAL_EXPLORER=false          yerel veritabanı gezgini (/cdn-cgi/local/explorer) kapalı: veriye arka kapı olmaz
#  X_LOCAL_OBSERVABILITY=false     yerel gözlem paneli kapalı
#  WRANGLER_SEND_METRICS=false     wrangler kullanım istatistiği gönderilmez
#  CLOUDFLARE_CF_FETCH_ENABLED=false  workers.cloudflare.com/cf.json indirilmez
#  npm_config_registry=…127.0.0.1  wrangler'ın "yeni sürüm var mı" sorusu dışarı çıkmadan düşer
export X_LOCAL_EXPLORER=false X_LOCAL_OBSERVABILITY=false WRANGLER_SEND_METRICS=false \
  CLOUDFLARE_CF_FETCH_ENABLED=false npm_config_registry=http://127.0.0.1:9/
WR="node ./node_modules/wrangler/bin/wrangler.js"
echo "Veritabanı tabloları denetleniyor…"
WRANGLER_LOG="${LOG_DUZEYI:-warn}" $WR d1 migrations apply DB --local --persist-to "$VERI" --config dist/server/wrangler.json </dev/null
exec $WR dev \
  --config dist/server/wrangler.json --local --persist-to "$VERI" \
  --ip 0.0.0.0 --port "$PORT" --inspector-port 0 \
  --env-file "$AYAR" --show-interactive-dev-session=false --log-level "${LOG_DUZEYI:-info}"
