// Doğrulama kaydının otomatik bölümünü üretir (denetim GH-030).
// Testleri ve lint'i çalıştırır; sonucu sürüm, commit ve tarihle docs/VERIFICATION.md'nin başındaki
// "otomatik" bloğuna yazar. tests/check-version.cjs bu bloktaki sürümün package.json ile aynı olduğunu denetler:
// yeni sürüm çıkarken bu betik çalıştırılmazsa CI kırmızıya düşer.
//   node scripts/verification-report.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', shell: process.platform === 'win32' });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
};
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const sha = run('git', ['rev-parse', '--short', 'HEAD']).out.trim() || 'bilinmiyor';
const kirli = run('git', [
  'status',
  '--porcelain',
  '--',
  'app',
  'server',
  'web',
  'lib',
  'worker',
  'content',
  'tests',
]).out.trim();
// check-version.cjs, bu kaydın kendisini denetler; yazılırken o adım atlanır (yoksa yumurta-tavuk).
process.env.AA_DOGRULAMA_YAZIYOR = '1';
const test = run('npm', ['test', '--silent']);
const lint = run('npm', ['run', 'lint', '--silent', '--', '--max-warnings=0']);
const office = run('python3', ['tests/check-office-packs.py']);
const sayi = (test.out.match(/(\d+) kontrol betiği geçti/) || [])[1];
const tarih = new Date().toLocaleDateString('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});
const satir = (ad, r, ok) => `| ${ad} | ${r.ok ? '✅ ' + ok : '❌ başarısız (çıktıya bak)'} |`;

const blok = `<!-- otomatik:başla (scripts/verification-report.mjs üretir; elle düzenleme) -->
## Otomatik doğrulama: ${version}

Sürüm **${version}** · commit \`${sha}\`${kirli ? ' (+ gönderilmemiş değişiklikler)' : ''} · ${tarih} · Node ${process.versions.node}

| Kontrol | Sonuç |
| --- | --- |
${satir('Node kontrol paketi (`npm test`)', test, `${sayi ?? '?'} kontrol betiği geçti`)}
${satir('Lint (`npm run lint -- --max-warnings=0`)', lint, '0 hata, 0 uyarı')}
${satir('Office paketleri (`python3 tests/check-office-packs.py`)', office, 'geçti')}

Elle yapılan kontroller (tarayıcı, Cloudflare provası, gerçek cihaz) aşağıda, yapıldıkları sürümle etiketlidir.
<!-- otomatik:bitir -->`;

const yol = 'docs/VERIFICATION.md';
const eski = readFileSync(yol, 'utf8');
const yeni = /<!-- otomatik:başla[\s\S]*?<!-- otomatik:bitir -->/.test(eski)
  ? eski.replace(/<!-- otomatik:başla[\s\S]*?<!-- otomatik:bitir -->/, blok)
  : eski.replace(/^# .*\n/, () => `# Doğrulama kaydı\n\n${blok}\n\n## Elle yapılan kontroller\n`);
writeFileSync(yol, yeni);
console.log(`${yol} güncellendi: ${version} @ ${sha}`);
if (!test.ok || !lint.ok || !office.ok) process.exit(1);
