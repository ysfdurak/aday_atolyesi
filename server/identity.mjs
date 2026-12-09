// Kimlik katmanı: pilot servisi kullanıcıyı yalnız bu modül üzerinden okur.
// Varsayılan başlıklar mevcut barındırma ağ geçidinindir. Başka bir ağ geçidi
// (ör. Cloudflare Access, kendi OAuth proxy'niz) kullanılacaksa Worker ortamında
// AUTH_USER_ID_HEADER ve AUTH_EMAIL_HEADER değişkenlerini tanımlamanız yeterlidir.
// Ağ geçidi istemciden gelen aynı adlı başlıkları silip kendi doğruladığı değerleri eklemelidir.
export const DEFAULT_HEADERS = {
  id: 'oai-authenticated-user-id',
  email: 'oai-authenticated-user-email',
};

export function identityHeaders(env = {}) {
  return {
    id: env.AUTH_USER_ID_HEADER?.trim().toLowerCase() || DEFAULT_HEADERS.id,
    email: env.AUTH_EMAIL_HEADER?.trim().toLowerCase() || DEFAULT_HEADERS.email,
  };
}

// Kendi sunucusunda (Docker, kurulum/KURULUM.md → Yol B) kimliği kurumun ters vekili (Caddy + SSO, oauth2-proxy, IIS)
// doğrular ve başlığa yazar. AUTH_PROXY_SECRET tanımlıysa başlıklar yalnız bu sırrı taşıyan isteklerde geçerlidir:
// vekil atlanıp konteynere doğrudan ulaşılsa bile sahte "e-posta" başlığıyla giriş yapılamaz.
export const PROXY_SECRET_HEADER = 'x-aday-vekil-anahtari';

function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let fark = 0;
  for (let i = 0; i < a.length; i++) fark |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return fark === 0;
}

/** Doğrulanmış kullanıcıyı döndürür; giriş yoksa null. */
export function readIdentity(request, env) {
  const secret = env?.AUTH_PROXY_SECRET?.trim();
  if (secret && !sameSecret(request.headers.get(PROXY_SECRET_HEADER) || '', secret)) return null;
  const names = identityHeaders(env);
  const id = request.headers.get(names.id),
    email = request.headers.get(names.email);
  return id && email ? { id, email } : null;
}
