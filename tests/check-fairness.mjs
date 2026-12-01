// İK değerlendirme adaleti korkulukları (denetim GH-031).
// Aday Atölyesi aday SIRALAMAZ ve otomatik puan üretmez; değerlendirici her ölçüt için 0–3 seviye seçer.
// Bu kontrol, o tasarımın sessizce bozulmamasını sağlar:
//  1. Ölçüt seviyeleri tek bir toplam puana dönüşmez (doğrulama çıktısında toplam/ortalama/sıra alanı yok).
//  2. Her ölçüt işle ilişkili ve açıklanabilir: dayanak (evidence) metni ve 4 seviye çapası var; kişisel özellik
//     (yaş, cinsiyet, okul, mizaç, kişilik) değerlendirme ölçütü olamaz.
//  3. Adayın öz değerlendirmesi (Mizaç, Zihin Parkuru, kayıtlı hazırlık) değerlendiriciye gitmez:
//     pilot_saves yalnız isteği yapanın kimliğiyle okunur.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, validateCriteria } from '../server/review-model.mjs';

const catalog = JSON.parse(readFileSync('server/pilot-review-catalog.json', 'utf8'));
assert.equal(LEVELS.length, 4);

// 1. Toplam puan yok
const rubric = catalog[0].rubric;
const out = validateCriteria(
  rubric.map((_, i) => ({ level: i % 4, note: '' })),
  rubric,
  { publish: true }
);
for (const c of out)
  assert.deepEqual(
    Object.keys(c).sort(),
    ['level', 'name', 'note'],
    'ölçüt çıktısına toplam/sıra alanı eklenmiş'
  );
const kaynak =
  readFileSync('server/review-model.mjs', 'utf8') + readFileSync('server/pilot-service.mjs', 'utf8');
assert.ok(
  !/\b(totalScore|toplamPuan|rank|siralama|sıralama|ORDER BY[^"']*level)\b/i.test(kaynak),
  'sunucuda aday sıralama/toplam puan kodu bulundu'
);

// 2. Ölçütler işle ilişkili ve açıklanabilir
const YASAK =
  /\b(yaş|yaşı|cinsiyet|kadın|erkek|evli|bekâr|bekar|üniversite(si)? adı|okul(u)? prestij|mizaç|kişilik|dindar|etnik|engel(li)?|hamile|askerlik)\b/i;
for (const vaka of catalog) {
  assert.ok(vaka.rubric.length >= 2, `${vaka.id}: ölçüt yok`);
  for (const k of vaka.rubric) {
    assert.ok(
      String(k.evidence || '').trim().length >= 20,
      `${vaka.id} / ${k.name}: dayanak metni yok ya da çok kısa`
    );
    assert.equal((k.anchors || []).length, 4, `${vaka.id} / ${k.name}: 4 seviye çapası olmalı`);
    assert.ok(
      !YASAK.test(`${k.name} ${k.evidence} ${(k.anchors || []).join(' ')}`),
      `${vaka.id} / ${k.name}: kişisel özellik içeren ölçüt`
    );
  }
}

// 3. Öz değerlendirme yalnız sahibine
const saves = [...kaynak.matchAll(/FROM pilot_saves WHERE user_id=\?'\)\s*\.bind\((\w+)\)/g)].map(m => m[1]);
assert.ok(saves.length >= 2, 'pilot_saves okuma noktaları bulunamadı (desen değiştiyse bu testi güncelle)');
assert.ok(
  saves.every(v => v === 'uid'),
  'pilot_saves isteği yapan dışında birinin kimliğiyle okunuyor: ' + saves.join(',')
);

console.log(
  `Fairness guard passed: ${catalog.length} vaka, ${catalog.reduce((a, v) => a + v.rubric.length, 0)} ölçüt; toplam puan yok, öz değerlendirme yalnız sahibinde.`
);
