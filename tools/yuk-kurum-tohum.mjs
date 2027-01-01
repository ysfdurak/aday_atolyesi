// Kurum kipi testinin (PR'da senaryo duman ve rol × ekran) kullanıcılarını kurar: ilk yönetici (PILOT_OWNER_EMAIL =
// yuk-yonetici@kurum.test) değerlendiriciyi uygulamanın kendi rol atama ucuyla atar, aday ilk girişte aday olur.
// Kurumda da böyle başlanır (kurulum/KURULUM.md → 5. İlk giriş ve roller): veritabanına elle yazılmaz.
//   YUK_ADRES=http://127.0.0.1:8788/ YUK_VEKIL_SIRRI='…' node tools/yuk-kurum-tohum.mjs
// Sunucu Yol B ayarlarıyla açık olmalı (CLOUDFLARE_ENV=kurum derleme, AUTH_EMAIL_HEADER=x-aday-eposta, AUTH_PROXY_SECRET).
const adres = (process.env.YUK_ADRES || 'http://127.0.0.1:8788/').replace(/\/?$/, '/');
const sir = process.env.YUK_VEKIL_SIRRI || '';
if (sir.length < 24) {
  console.error('YUK_VEKIL_SIRRI (sunucunun AUTH_PROXY_SECRET değeri, en az 24 karakter) gerekli.');
  process.exit(1);
}
const kimlik = (rol) => ({ 'x-aday-eposta': `yuk-${rol}@kurum.test`, 'x-aday-vekil-anahtari': sir });
async function oku(rol) {
  const r = await fetch(adres + 'api/pilot', { headers: kimlik(rol) });
  if (!r.ok) throw Error(`${rol} girişi ${r.status}: ${await r.text()}`);
  return (await r.json()).user;
}

const yonetici = await oku('yonetici');
if (yonetici?.role !== 'admin') throw Error('İlk yönetici admin açılmadı (PILOT_OWNER_EMAIL yuk-yonetici@kurum.test mi?): ' + JSON.stringify(yonetici));
await oku('degerlendirici'); // ilk giriş: aday olarak açılır
const r = await fetch(adres + 'api/pilot?op=role', {
  method: 'POST',
  headers: { ...kimlik('yonetici'), Origin: adres.replace(/\/$/, ''), 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: 'yuk-degerlendirici@kurum.test', role: 'reviewer' }),
});
if (!r.ok) throw Error(`Değerlendirici atanamadı: ${r.status} ${await r.text()}`);
const roller = { yonetici: 'admin', degerlendirici: 'reviewer', aday: 'candidate' };
for (const [rol, beklenen] of Object.entries(roller)) {
  const u = await oku(rol);
  if (u?.role !== beklenen) throw Error(`${rol} rolü ${u?.role}, beklenen ${beklenen}`);
}
console.log('Kurum kullanıcıları hazır: yuk-yonetici (admin), yuk-degerlendirici (reviewer), yuk-aday (candidate) @kurum.test');
