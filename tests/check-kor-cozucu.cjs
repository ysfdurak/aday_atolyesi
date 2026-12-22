// Şık metni cevabı ele vermesin (Aralık 2026 geri bildirimi: "yapay zekâ yazdığı belli").
// Konuyu bilmeyen çözücü eski metinde soruların %83'ünü biliyordu: doğru şık hep "ölçüt, sınır, birlikte" diye konuşuyordu.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const { olc, yaz } = require('./ortak/kor-cozucu.cjs');
const c = { window: {} };
vm.runInNewContext(fs.readFileSync(process.env.ADAY_ROL_ICERIK || 'web/modules/rol/content.js', 'utf8'), c);
const C = c.window.CONTENT;
const r = olc(
  C.items
    .filter(q => ['choice', 'info'].includes(q.type))
    .map(q => ({
      id: q.id,
      q: q.scene,
      o: q.options.map(o => o.text),
      a: q.options.findIndex(o => o.score === 3),
    }))
);
console.log(yaz('Rol kararları', r));
assert(r.kor <= 0.55, 'şıklar cevabı ele veriyor; en kolaylar: ' + r.eleVerenler.slice(0, 12).map(x => x.id));
assert(r.enUzun <= 0.36 && r.enKisa <= 0.36, 'doğru şık boyundan anlaşılıyor');
const say = (liste, kalip) => liste.filter(t => kalip.test(t)).length;
const sahne = C.items.map(q => q.scene),
  soru = C.dimensions.map(d => d.interview);
assert.equal(new Set(soru).size, soru.length, 'mülakat sorusu yineleniyor');
assert.equal(say(soru, /gerektiren bir iş veya proje/), 0, 'kalıp mülakat sorusu');
const son = new Map();
for (const s of sahne) {
  const k = s.split(/(?<=[.!?])\s+/).pop();
  son.set(k, (son.get(k) || 0) + 1);
}
const [kalip, adet] = [...son].sort((a, b) => b[1] - a[1])[0];
assert(adet <= sahne.length * 0.25, `senaryoların ${adet} tanesi aynı soruyla bitiyor: ${kalip}`);
const neden = new Map();
for (const q of C.items) for (const o of q.options || []) neden.set(o.why, (neden.get(o.why) || 0) + 1);
assert(Math.max(...neden.values()) <= 3, 'aynı açıklama birçok soruda yineleniyor');
console.log('PASS: şıklar cevabı ele vermiyor, soru kalıbı yinelenmiyor.');
