// Sağlık ucu: GET /healthz → {"ok":true}. Bütün portföy projelerinde aynı biçim.
//
// Neden ayrı uç: kurum kurulumu (Yol A) tamamen Cloudflare Access arkasında; kurumun izleme aracı Access'e takıldığı
// için uygulamanın ayakta olduğunu dışarıdan ölçemiyordu. Docker yolu da sağlık için /api/pilot'un 401 dönmesine
// bakıyordu (yanlış ayarda da 401 dönebilir). Bu uç kimlik istemez, hiçbir veri döndürmez; veritabanına yalnız
// "SELECT 1" gönderir. Access'te yalnız bu yol herkese açık yapılabilir (kurulum/KURULUM.md, bölüm 3).
const BASLIK = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

export async function handleSaglik(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return new Response(null, { status: 405, headers: { ...BASLIK, Allow: 'GET, HEAD' } });
  let ok = false;
  try {
    ok = !!env.DB && (await env.DB.prepare('SELECT 1 AS bir').first())?.bir === 1;
  } catch {
    ok = false; // Hata ayrıntısı dışarı verilmez; günlükte ayrıca görünür.
  }
  const govde = request.method === 'HEAD' ? null : JSON.stringify({ ok });
  return new Response(govde, { status: ok ? 200 : 503, headers: BASLIK });
}
