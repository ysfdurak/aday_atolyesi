// Soru üreticilerinin bastığı her öğe, nitelik ve sınıf izinli listede olmalı: olmazsa kayıttan açılan oturumda şekil eksilir.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const r = createRequire(import.meta.url);
for (const f of ['numeric', 'verbal', 'spatial', 'engine', 'coach', 'discovery', 'guvenli-html'])
  r('../web/modules/zihin/' + f + '.js');
const { OGELER, SINIFLAR } = globalThis.GuvenliHtml;
let n = 0;
const gez = x => {
  if (typeof x === 'string') {
    assert(/[<&]/.test(x) || !x.includes('"'), 'öğesiz metinde tırnak: ' + x);
    for (const m of x.matchAll(/<([a-zA-Z]+)((?:"[^"]*"|[^">])*)>/g)) {
      n++;
      assert(Object.hasOwn(OGELER, m[1]), 'izinli listede olmayan öğe: ' + m[0]);
      for (const a of m[2].matchAll(/([\w:-]+)="([^"]*)"/g))
        assert(
          a[1] === 'class'
            ? a[2].split(/\s+/).every(s => !s || SINIFLAR.has(s) || /^[a-zA-Z]?\d*$/.test(s))
            : OGELER[m[1]][a[1].toLowerCase()]?.test(a[2]),
          'izinli listede olmayan nitelik: ' + m[0]
        );
    }
  } else if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) {
      gez(k);
      gez(v);
    }
};
for (const c of Engine.cats)
  for (let t = 0; t < Engine.typeNames[c.id].length; t++)
    for (let l = 1; l <= 3; l++) for (let i = 0; i < 60; i++) gez(Engine.question(c.id, t, l));
for (const s of Discovery.catalog)
  for (let l = 1; l <= 3; l++) for (let i = 0; i < 20; i++) gez(Discovery.create(s.id, l));
assert(n > 5000);
console.log('PASS: izinli HTML listesi üreticilerin ' + n + ' öğesini kapsıyor.');
