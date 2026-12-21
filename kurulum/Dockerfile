# Aday Atölyesi · kendi sunucusunda çalıştırma imajı (kurulum/KURULUM.md → Yol B).
# Derleme kökten yapılır:  docker build -f kurulum/Dockerfile -t aday .
# Hazır imaj: ghcr.io/ysfdurak/aday_atolyesi:<sürüm>  (Actions → "Kurulum kiti" üretir)
#
# Çalışma zamanı: Cloudflare'in açık kaynak Workers çalışma zamanı workerd, wrangler'ın yerel kipiyle (İvme ile aynı yol).
# Veritabanı D1 (SQLite) ve dosyalar R2 (dosya sistemi) /veri biriminde durur. Kimliği kurumun ters vekili doğrular.

FROM node:26.15.1-bookworm-slim AS derleme
WORKDIR /kaynak
ENV CI=true
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci --no-audit --no-fund
COPY . .
# Kurum ayarlarıyla derlenir: vitrin, örnek veri ve gece sıfırlaması kapalı (wrangler.jsonc → env.kurum).
RUN CLOUDFLARE_ENV=kurum npm run build \
 && node -e "const w=require('./dist/server/wrangler.json');if(w.vars.AA_VITRIN!=='0'||(w.triggers?.crons||[]).length)throw Error('kurum ayarı değil')"

FROM node:26.15.1-bookworm-slim
LABEL org.opencontainers.image.title="Aday Atölyesi" \
      org.opencontainers.image.source="https://github.com/ysfdurak/aday_atolyesi" \
      org.opencontainers.image.licenses="LicenseRef-PolyForm-Shield-1.0.0" \
      org.opencontainers.image.documentation="https://github.com/ysfdurak/aday_atolyesi/blob/main/kurulum/KURULUM.md"
# ca-certificates: workerd'nin "internet" servisi açılışta sistem kök sertifikalarını yükler; yoksa çalışma zamanı başlamaz.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /uygulama
COPY --from=derleme /kaynak/node_modules ./node_modules
COPY --from=derleme /kaynak/dist ./dist
COPY --from=derleme /kaynak/drizzle ./drizzle
COPY --from=derleme /kaynak/package.json /kaynak/LICENSE.md /kaynak/CHANGELOG.md ./
COPY kurulum/baslat.sh ./kurulum/
RUN mkdir -p /veri /uygulama/dist/server/.wrangler \
 && chown -R node:node /veri /uygulama/dist/server/.wrangler \
 && chmod 0755 kurulum/baslat.sh
USER node
ENV NODE_ENV=production VERI_DIZINI=/veri PORT=8787 AYAR_DOSYASI=/tmp/aday-ayar.env UYGULAMA_DIZINI=/uygulama
VOLUME ["/veri"]
EXPOSE 8787
# Sağlık: /healthz veritabanına SELECT 1 gönderir, ayaktaysa 200 {"ok":true} döner (server/saglik.mjs).
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/healthz').then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/uygulama/kurulum/baslat.sh"]
