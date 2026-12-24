// 200 kişiden ve 200 teslimden sonra (denetim ADY-01, ADY-02; 24 Aralık 2026): değerlendirici atama kutusundan,
// en uzun bekleyen teslim kuyruktan düşüyordu.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handlePilot } from '../server/pilot-service.mjs';

const sqlite = new DatabaseSync(':memory:');
for (const f of readdirSync('drizzle')
  .filter(f => f.endsWith('.sql'))
  .sort())
  sqlite.exec(readFileSync('drizzle/' + f, 'utf8').replaceAll('--> statement-breakpoint', ''));
const env = {
  PILOT_OWNER_EMAIL: 'admin@example.test',
  BUCKET: {},
  DB: {
    prepare(sql) {
      let args = [];
      const s = sqlite.prepare(sql);
      return {
        bind(...a) {
          args = a;
          return this;
        },
        first: async () => s.get(...args) || null,
        all: async () => ({ results: s.all(...args) }),
        run: async () => ({ meta: { changes: Number(s.run(...args).changes) } }),
      };
    },
  },
};
const call = async (user, op, body) => {
  const r = await handlePilot(
    new Request('https://pilot.test/api/pilot?op=' + op, {
      method: body ? 'POST' : 'GET',
      headers: {
        origin: 'https://pilot.test',
        'oai-authenticated-user-id': user,
        'oai-authenticated-user-email': user + '@example.test',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env
  );
  return { status: r.status, body: await r.json() };
};
const at = i => new Date(Date.now() - 90 * 86400000 + i * 60000).toISOString();
for (const u of ['admin', 'ik', 'ik2']) await call(u, 'me');
await call('admin', 'role', { id: 'ik', role: 'reviewer' });
await call('admin', 'role', { id: 'ik2', role: 'reviewer' });
const cases = (await call('admin', 'me')).body.cases;
const member = sqlite.prepare("INSERT INTO pilot_members(id,email,role,created) VALUES (?,?,'candidate',?)"),
  submission = sqlite.prepare(
    'INSERT INTO pilot_submissions(id,user_id,case_id,version,name,file_key,size,mime,created,revision_note,reviewer_id,outputs) VALUES (?,?,?,?,?,?,1,?,?,?,?,?)'
  ),
  review = sqlite.prepare(
    'INSERT INTO pilot_reviews(id,submission_id,reviewer_id,payload,created) VALUES (?,?,?,?,?)'
  );
const N = 1500;
sqlite.exec('BEGIN');
for (let i = 0; i < N; i++) {
  member.run(`aday${i}`, `aday${i}@example.test`, new Date(Date.now() + 1000 + i).toISOString());
  // Her üç teslimden biri bekliyor; en eskisi (0) bekliyor. Bekleyenlerin yarısı ik'ye atanmış.
  submission.run(
    `T-${i}`,
    `aday${i}`,
    cases[i % cases.length].id,
    '1',
    `cevap-${i}.docx`,
    'k',
    'm',
    at(i),
    '',
    i % 3 ? 'ik' : i % 2 ? 'ik' : null,
    '[]'
  );
  if (i % 3) review.run(`R-${i}`, `T-${i}`, 'ik', '{}', at(i + 5));
}
sqlite.exec('COMMIT');

const uyeler = (await call('admin', 'members')).body;
sqlite.exec("UPDATE pilot_members SET email='ILKNUR.IPEK@example.test' WHERE id='aday9'");
assert.equal(
  (await call('admin', 'members&q=ILKNUR.IPEK')).body.total,
  1,
  'büyük I ile yazılan e-posta bulunur'
);
assert.deepEqual(
  uyeler.reviewers.map(m => m.id).sort(),
  ['admin', 'ik', 'ik2'],
  'atama kutusunda bütün değerlendiriciler'
);
assert.equal(uyeler.reviewers.find(m => m.id === 'ik').pending, 250);
assert.equal(uyeler.total, N + 3);
assert.equal(uyeler.people.length, 50);
assert.ok(
  uyeler.people.slice(0, 3).every(m => m.role !== 'candidate'),
  'yetkililer başta'
);
const bul = (await call('admin', 'members&q=ADAY1499@EXAMPLE.TEST')).body;
assert.deepEqual(
  bul.people.map(m => m.id),
  ['aday1499']
);
assert.equal((await call('admin', "members&q=' OR 1=1 --")).body.total, 0);

const bas = performance.now(),
  ilk = (await call('admin', 'submissions&liste=1')).body;
assert.ok(performance.now() - bas < 1000, 'kuyruk bekletmez');
assert.equal(ilk.rows[0].id, 'T-0', 'en uzun bekleyen en başta');
assert.deepEqual(ilk.counts, { total: N, pending: 500, unassigned: 250, mine: 0, late: 500 });
const hepsi = [...ilk.rows];
while (hepsi.length < N) {
  const s = (await call('admin', 'submissions&liste=1&offset=' + hepsi.length)).body.rows;
  assert.ok(s.length, 'sayfa boş gelmez');
  hepsi.push(...s);
}
assert.equal(new Set(hepsi.map(r => r.id)).size, N, 'sayfalar örtüşmez, teslim kaybolmaz');
assert.ok(
  hepsi.slice(0, 500).every(r => !r.feedback) && hepsi.slice(500).every(r => r.feedback),
  'bekleyenler önce'
);
assert.deepEqual(
  (await call('admin', 'submissions&liste=1&q=Aday1201@')).body.rows.map(r => r.id),
  ['T-1201']
);

const ik = (await call('ik', 'submissions&liste=1')).body;
assert.deepEqual([ik.counts.total, ik.counts.pending, ik.counts.mine, ik.counts.late], [1250, 250, 250, 250]);
assert.ok(ik.rows.every(r => r.reviewer_id === 'ik'));
assert.equal(
  (await call('ik', 'submissions&liste=1&q=aday3@')).body.rows.length,
  200,
  'değerlendirici kişi adıyla arayamaz (kör değerlendirme)'
);
assert.equal(
  (await call('aday7', 'submissions&liste=1')).body.length,
  1,
  'aday yalnız kendi teslimini, eski biçimde görür'
);
assert.equal((await call('aday7', 'members')).status, 403);
const gun = /const TARGET_DAYS = (\d+)/.exec(readFileSync('web/review-ui.js', 'utf8'))[1];
assert.ok(
  readFileSync('server/pilot-service.mjs', 'utf8').includes(`TARGET_DAYS = ${gun};`),
  'hedef gün iki yerde aynı'
);
console.log('Kuyruk: 1.500 aday ve teslimle değerlendirici ve en uzun bekleyen kaybolmuyor.');
