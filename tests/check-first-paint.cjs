// Açılış hızı (21 Aralık 2026): önceden çizilmiş ilk ekran güncel mi, gösterme kararı bütün kayıt anahtarlarını tanıyor mu,
// sonradan inen ekran betikleri açılış listesinden çıkmış ve hepsi yükleyicide mi.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  { execFileSync } = require('node:child_process');

execFileSync(process.execPath, ['tools/build-first-paint.cjs', '--check'], { stdio: 'pipe' });

const html = fs.readFileSync('web/index.html', 'utf8');
assert(html.indexOf('src="ilk-cizim.js"') < html.indexOf('<body'), 'ilk-cizim.js gövdeden önce çalışmalı');

// Kayıt anahtarı olan ziyaretçide önceden çizim gösterilmez: core.js AA.keys ve otomatik kayıt anahtarı kalıba uymalı.
const w = { localStorage: { getItem: () => null } };
w.window = w;
vm.createContext(w);
for (const f of ['position-context.js', 'case-index.js', 'core.js']) vm.runInContext(fs.readFileSync('web/' + f, 'utf8'), w);
const pattern = /\/\^\((.+?)\)\//.exec(fs.readFileSync('web/ilk-cizim.js', 'utf8'));
assert(pattern, 'ilk-cizim.js anahtar kalıbı bulunamadı');
const re = new RegExp('^(' + pattern[1] + ')');
const sync = /const KEY = '([^']+)'/.exec(fs.readFileSync('web/account-sync.js', 'utf8'))[1];
for (const k of [...w.AA.keys, sync]) assert(re.test(k), k + ' anahtarı ilk-cizim.js kalıbına uymuyor');

// Sonradan inen betikler açılış listesinde olmamalı ve yükleyicide (content-loader.js) tam olmalı.
const c = { window: null, document: {} };
c.window = c;
vm.createContext(c);
vm.runInContext(fs.readFileSync('web/content-loader.js', 'utf8'), c);
const later = c.WorkspaceModules.later;
for (const p of later) {
  assert(fs.existsSync('web' + p), p + ' yok');
  assert(!html.includes('src="' + p.slice(1) + '"'), p + ' açılışta da yükleniyor');
}
const listed = [...html.matchAll(/<script[^>]*src="([^"]+\.js)"/g)].map(m => '/' + m[1]);
for (const f of ['case-ui', 'learning-ui', 'pilot-ui', 'growth-ui', 'rehearsal-ui', 'file-work-ui', 'review-ui', 'calibration-ui', 'rubric-examples'])
  assert(listed.includes('/' + f + '.js') || later.includes('/' + f + '.js'), f + '.js hiç yüklenmiyor');
console.log('İlk çizim güncel; ' + later.length + ' ekran betiği ilk çizimden sonra iner.');
