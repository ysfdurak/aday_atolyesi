// Mülakat soruları sayfaları (web/mulakat-sorulari/), web/sitemap.xml ve web/robots.txt içerikten üretilir:
// içerik değişip sayfalar yeniden üretilmediyse hata verir. Düzeltme: node tools/build-mulakat-sayfalari.cjs
const { spawnSync } = require('node:child_process');
const r = spawnSync(process.execPath, ['tools/build-mulakat-sayfalari.cjs', '--kontrol'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
