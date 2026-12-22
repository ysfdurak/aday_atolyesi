// Üretilen dosya elle düzeltilmesin: rol bankası ve vaka verisi kaynaktan yeniden üretilince aynı çıkmalı.
// Neden (23 Aralık 2026): şıklar doğrudan web/modules/rol/content.js'te düzeltilmişti; bir sonraki üretim
// hepsini geri alacak, mülakat sayfaları da eski metni gösterecekti.
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'aday-uretim-'));
try {
  for (const d of ['content', 'tools', 'web/modules/rol', 'web/cases'])
    fs.cpSync(d, path.join(gecici, d), { recursive: true });
  execFileSync(process.execPath, ['tools/build-role-bank.cjs'], { cwd: gecici });
  execFileSync('python3', ['tools/build-cases.py'], { cwd: gecici });
  for (const [f, komut] of [
    ['web/modules/rol/content.js', 'node tools/build-role-bank.cjs'],
    ['web/case-data.js', 'python3 tools/build-cases.py'],
  ])
    assert(
      fs.readFileSync(f, 'utf8') === fs.readFileSync(path.join(gecici, f), 'utf8'),
      `${f} kaynağından farklı. Düzeltmeyi content/ altındaki kaynağa yaz, sonra: ${komut}`
    );
} finally {
  fs.rmSync(gecici, { recursive: true, force: true });
}
console.log('PASS: rol bankası ve vaka verisi kaynağından aynı üretiliyor.');
