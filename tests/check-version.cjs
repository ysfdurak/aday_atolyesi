// Kenar çubuğundaki sürüm (web/app.js AA_VERSION) ve README'deki sürüm package.json ile aynı olmalı.
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const app = fs.readFileSync('web/app.js', 'utf8').match(/const AA_VERSION = '([^']+)'/);
assert(app, 'web/app.js içinde AA_VERSION bulunamadı.');
assert.equal(app[1], version, 'web/app.js AA_VERSION package.json sürümüyle aynı değil.');
assert.match(
  fs.readFileSync('README.md', 'utf8'),
  new RegExp('Uygulama sürümü ' + version.replace(/\./g, '\\.') + '\\]'),
  "README'deki sürüm package.json ile aynı değil."
);
// Doğrulama kaydı (GH-030): otomatik bölüm package.json sürümüne ait olmalı.
if (!process.env.AA_DOGRULAMA_YAZIYOR) {
  const ver = fs.readFileSync('docs/VERIFICATION.md', 'utf8').match(/## Otomatik doğrulama: (\S+)/);
  assert(
    ver,
    'docs/VERIFICATION.md otomatik doğrulama bölümü yok: node scripts/verification-report.mjs çalıştır.'
  );
  assert.equal(
    ver[1],
    version,
    'docs/VERIFICATION.md başka bir sürümün doğrulamasını gösteriyor: node scripts/verification-report.mjs çalıştır.'
  );
}
console.log('Version check passed: ' + version);
