// Ortak ölçüm her HTML sayfasında yüklenmeli. Hata defteri (Aday #40, Aralık 2026): Zihin, Mizaç ve Rol ayrı sayfa
// olduğu için olcum.js yalnız ana sayfada kalmış, bu modüllerde ne ziyaret ne süre ölçülmüştü. Yeni sayfa eklenince de
// unutulmasın diye web/ altındaki bütün .html dosyalarına bakılır.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const sayfalar = [];
(function gez(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) gez(p);
    else if (e.name.endsWith('.html')) sayfalar.push(p);
  }
})('web');
assert.ok(sayfalar.length >= 4, 'web/ altında sayfa bulunamadı');
const eksik = sayfalar.filter(p => !/<script[^>]+src="[^"]*olcum\.js"/.test(fs.readFileSync(p, 'utf8')));
assert.deepEqual(eksik, [], 'olcum.js yüklemeyen sayfa: ' + eksik.join(', '));
console.log(`PASS: ${sayfalar.length} sayfanın hepsi olcum.js yüklüyor.`);
