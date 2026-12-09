// Kendi sunucusunda kurulum (Yol B): ters vekil sırrı tanımlıysa kimlik başlıkları yalnız sırla geçerli.
import assert from 'node:assert/strict';
import { readIdentity, PROXY_SECRET_HEADER } from '../server/identity.mjs';

const env = { AUTH_USER_ID_HEADER: 'x-aday-eposta', AUTH_EMAIL_HEADER: 'x-aday-eposta' };
const istek = (h) => new Request('https://aday.kurum.test/', { headers: h });
const SIR = 'vekil-sirri-en-az-yirmi-dort-karakter';

// Sır tanımlı değilse eski davranış (Cloudflare Access yolu)
assert.deepEqual(readIdentity(istek({ 'x-aday-eposta': 'a@kurum.test' }), env), { id: 'a@kurum.test', email: 'a@kurum.test' });

const e2 = { ...env, AUTH_PROXY_SECRET: SIR };
assert.equal(readIdentity(istek({ 'x-aday-eposta': 'a@kurum.test' }), e2), null, 'sırsız başlık kabul edildi');
assert.equal(readIdentity(istek({ 'x-aday-eposta': 'a@kurum.test', [PROXY_SECRET_HEADER]: SIR.slice(0, -1) + 'x' }), e2), null, 'yanlış sır kabul edildi');
assert.equal(readIdentity(istek({ 'x-aday-eposta': 'a@kurum.test', [PROXY_SECRET_HEADER]: SIR + 'x' }), e2), null, 'uzun sır kabul edildi');
assert.deepEqual(readIdentity(istek({ 'x-aday-eposta': 'a@kurum.test', [PROXY_SECRET_HEADER]: SIR }), e2), { id: 'a@kurum.test', email: 'a@kurum.test' });
assert.equal(readIdentity(istek({ [PROXY_SECRET_HEADER]: SIR }), e2), null, 'e-postasız istek kabul edildi');
console.log('PASS: ters vekil sırrı (Yol B): sırsız, yanlış ve eksik başlıklar reddedilir.');
