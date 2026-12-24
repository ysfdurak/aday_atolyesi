#!/usr/bin/env bash
# Docker imajı duman testi (CI'da ve elle): imajı AĞSIZ (--network none), salt okunur dosya sistemiyle başlatır.
# Denenenler: eksik ayarla açılmama, sağlık, ters vekil sırrı, ilk yönetici/aday rolleri, kapalı geliştirme uçları,
# güvenlik başlıkları ve yeniden başlatmadan sonra kalıcı veri. İnternetsiz çalıştığını da kanıtlar.
#   bash kurulum/duman-testi.sh [imaj]     (varsayılan: aday:deneme)
set -euo pipefail
IMAJ="${1:-aday:deneme}"
AD="aday-duman-$$"
SIR="duman-testi-vekil-sirri-2026-uzun"
temizle() { docker rm -f "$AD" >/dev/null 2>&1 || true; docker volume rm "$AD" >/dev/null 2>&1 || true; }
trap temizle EXIT
calistir() {
  docker run -d --name "$AD" --network none --read-only \
    --tmpfs /tmp --tmpfs /home/node:uid=1000,gid=1000 --tmpfs /uygulama/dist/server/.wrangler:uid=1000,gid=1000 \
    --cap-drop ALL --security-opt no-new-privileges:true --init -v "$AD":/veri "$@" "$IMAJ" >/dev/null
}
icinde() { docker exec "$AD" node -e "$1"; }
bekle() {
  for i in $(seq 1 60); do
    durum=$(docker inspect -f '{{.State.Health.Status}}' "$AD" 2>/dev/null || echo yok)
    [ "$durum" = healthy ] && return 0
    [ "$(docker inspect -f '{{.State.Running}}' "$AD")" = true ] || { docker logs "$AD"; echo "Konteyner durdu"; exit 1; }
    sleep 2
  done
  docker logs "$AD"; echo "Sağlıklı duruma geçmedi"; exit 1
}
temizle

# 1) Ters vekil sırrı olmadan açılmaz
calistir -e PILOT_OWNER_EMAIL=yonetici@kurum.test
sleep 3
# Çıktı önce değişkene alınır: "docker logs | grep -q" içinde grep ilk eşleşmede çıkar, docker yazamayıp hata verir ve
# pipefail doğru sonucu yanlış sayar (24 Aralık 2026).
KAYIT=$(docker logs "$AD" 2>&1 || true)
if [ "$(docker inspect -f '{{.State.Running}}' "$AD")" = true ] || ! grep -q AUTH_PROXY_SECRET <<<"$KAYIT"; then
  docker logs "$AD"; echo "Sırsız başladı ya da hata iletisi yok"; exit 1
fi
temizle
echo "✓ AUTH_PROXY_SECRET olmadan başlamıyor"

# 2) Asıl başlatma
calistir -e PILOT_OWNER_EMAIL=yonetici@kurum.test -e AUTH_PROXY_SECRET="$SIR"
bekle
echo "✓ ağsız ve salt okunur başladı, sağlık denetimi geçti"
icinde "
const u='http://127.0.0.1:8787/api/pilot', S='$SIR';
const H=(e,s=true)=>({'x-aday-eposta':e,...(s?{'x-aday-vekil-anahtari':S}:{})});
(async()=>{
  let r=await fetch('http://127.0.0.1:8787/healthz'); const sg=await r.json(); if(r.status!==200||sg.ok!==true||Object.keys(sg).length!==1) throw Error('sağlık ucu: '+r.status+' '+JSON.stringify(sg));
  r=await fetch(u,{headers:H('yonetici@kurum.test',false)}); if(r.status!==401) throw Error('sırsız kimlik kabul edildi: '+r.status);
  r=await fetch(u,{headers:{...H('yonetici@kurum.test',false),'x-aday-vekil-anahtari':'yanlis-sir-yanlis-sir-yanlis'}}); if(r.status!==401) throw Error('yanlış sır kabul edildi');
  let b=await (await fetch(u,{headers:H('yonetici@kurum.test')})).json(); if(b.user?.role!=='admin') throw Error('ilk yönetici admin değil: '+JSON.stringify(b.user));
  if(b.vitrin!==false) throw Error('vitrin açık');
  b=await (await fetch(u,{headers:H('aday1@kurum.test')})).json(); if(b.user?.role!=='candidate') throw Error('yeni kullanıcı aday değil');
  r=await fetch(u+'?op=role',{method:'POST',headers:{...H('yonetici@kurum.test'),Origin:'http://127.0.0.1:8787','Content-Type':'application/json'},body:JSON.stringify({id:'aday1@kurum.test',role:'reviewer'})});
  if(!r.ok) throw Error('rol değişmedi: '+r.status+' '+await r.text());
  for (const p of ['/cdn-cgi/local/explorer','/cdn-cgi/local/explorer/api']) { const x=await fetch('http://127.0.0.1:8787'+p); if(x.status===200) throw Error(p+' açık'); }
  const h=r.headers; if(!/default-src 'self'/.test(h.get('content-security-policy')||'')) throw Error('CSP yok');
  console.log('✓ vekil sırrı, ilk yönetici, aday rolü, rol atama, kapalı geliştirme uçları, güvenlik başlıkları');
})().catch(e=>{console.error(e.message);process.exit(1)})"

# 3) Yeniden başlatınca veri kalıcı mı: atanan değerlendirici rolü durmalı
docker restart "$AD" >/dev/null; bekle
icinde "
fetch('http://127.0.0.1:8787/api/pilot',{headers:{'x-aday-eposta':'aday1@kurum.test','x-aday-vekil-anahtari':'$SIR'}}).then(r=>r.json())
.then(b=>{if(b.user?.role!=='reviewer')throw Error('yeniden başlatınca veri kayboldu: '+JSON.stringify(b.user));console.log('✓ yeniden başlatmadan sonra veri kalıcı')})
.catch(e=>{console.error(e.message);process.exit(1)})"
echo "Duman testi geçti: $IMAJ"
