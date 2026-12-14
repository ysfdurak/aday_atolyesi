// Sağlık ucu (/healthz): kimliksiz çalışır, yalnız {"ok":…} döner, veritabanı yoksa 503.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleSaglik } from '../server/saglik.mjs';

const db = (sonuc) => ({ prepare: (sql) => ({ first: async () => { assert.equal(sql, 'SELECT 1 AS bir'); if (sonuc instanceof Error) throw sonuc; return sonuc; } }) });
const istek = (method = 'GET') => new Request('https://aday.kurum.test/healthz', { method });

let r = await handleSaglik(istek(), { DB: db({ bir: 1 }) });
assert.equal(r.status, 200);
assert.deepEqual(await r.json(), { ok: true }, 'gövde yalnız ok alanı taşımalı');
assert.equal(r.headers.get('cache-control'), 'no-store');

r = await handleSaglik(istek(), {});
assert.equal(r.status, 503, 'veritabanı bağlı değilse 503');
assert.deepEqual(await r.json(), { ok: false });

r = await handleSaglik(istek(), { DB: db(new Error('D1_ERROR: gizli ayrıntı')) });
assert.equal(r.status, 503);
assert.ok(!(await r.text()).includes('gizli'), 'hata ayrıntısı dışarı sızmamalı');

r = await handleSaglik(istek('HEAD'), { DB: db({ bir: 1 }) });
assert.equal(r.status, 200);
assert.equal(await r.text(), '');

r = await handleSaglik(istek('POST'), { DB: db({ bir: 1 }) });
assert.equal(r.status, 405);

// Worker /healthz'i uygulama yollarından önce karşılamalı; Docker sağlık denetimi bu uca bakmalı.
const worker = readFileSync(new URL('../worker/index.ts', import.meta.url), 'utf8');
assert.match(worker, /pathname === '\/healthz'\) return handleSaglik\(request, env\)/);
const docker = readFileSync(new URL('../kurulum/Dockerfile', import.meta.url), 'utf8');
assert.match(docker, /HEALTHCHECK[\s\S]*\/healthz[\s\S]*r\.status===200/);
console.log('PASS: /healthz kimliksiz {"ok":true}, veritabanı yoksa 503, ayrıntı sızmaz; Worker ve Docker bağlı.');
