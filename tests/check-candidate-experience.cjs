const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
function context(index = false) {
  const c = { window: null, crypto: require('node:crypto').webcrypto };
  c.window = c;
  vm.createContext(c);
  for (const f of index
    ? [
        'case-index',
        'case-engine',
        'learning-engine',
        'position-context',
        'module-contracts',
        'core',
        'preparation-plan',
        'evidence-engine',
      ]
    : [
        'case-archive-v1',
        'case-data',
        'case-engine',
        'learning-engine',
        'position-context',
        'module-contracts',
        'core',
        'preparation-plan',
        'evidence-engine',
      ])
    vm.runInContext(fs.readFileSync('web/' + f + '.js', 'utf8'), c);
  return c;
}
const c = context(),
  idx = context(true),
  E = c.Evidence,
  A = c.AA,
  CE = c.CaseEngine,
  L = c.CaseLearning,
  cat = c.CASE_CATALOG,
  plain = x => JSON.parse(JSON.stringify(x));
const example = {
  id: 'qa1',
  title: 'Rapor tanımı',
  topic: 'Veri analizi',
  kind: 'project',
  date: '2026-11-04',
  situation: 'İki tanım farklıydı.',
  action: 'Kaynağı karşılaştırdım.',
  result: 'Aynı tanıma bağlandı.',
};
assert(E.validExample(example));
assert.deepEqual(
  Array.from(E.prompts(example), p => p.id),
  ['source', 'alternative', 'learning']
);
assert(!E.validExample({ ...example, kind: 'unknown' }));
assert(!E.validExample({ ...example, source: 'x'.repeat(3001) }));
const st = {
  ...A.blank(),
  profile: {
    role: 'analyst',
    title: 'Analist',
    positionId: 'data_analyst',
    seniority: 'entry',
    start: '2026-11-01',
    deadline: '2026-11-18',
    minutes: 45,
    people: false,
    employed: false,
    job: 'PRIVATE JOB',
  },
  examples: [example, { ...example, id: 'private2', title: 'PRIVATE EXAMPLE' }],
  cv: { text: 'PRIVATE CV' },
  drafts: { example: { title: 'PRIVATE DRAFT' } },
  dossier: { exampleIds: ['qa1'], caseKeys: [], includeModules: false },
};
const snap = {
  z: { answers: [], sessions: [] },
  m: { answers: {}, complete: false },
  r: { activeAnswered: 0, activeTotal: 24 },
  report: null,
};
let doc = E.build(st, snap, cat, '2026-11-04T12:00Z');
assert.equal(doc.examples.length, 1);
assert.equal(doc.examples[0].sourceType, 'Proje · aday beyanı');
assert(!JSON.stringify(doc).includes('PRIVATE'));
assert.equal(doc.modules, null);
assert.equal(doc.examples[0].openQuestions.length, 3);
let case1 = cat[0],
  a = CE.blank(case1);
a.answers = Object.fromEntries(case1.tasks.map((_, i) => ['task' + i, 'Dayanaklı çıktı ' + i]));
a = CE.submit(case1, a, '2026-11-04T10:00Z');
const makeReview = s => ({
  schema: 'aa-human-review-v1',
  caseId: case1.id,
  caseVersion: case1.version,
  submissionId: L.sid(s),
  reviewer: 'QA Reviewer',
  at: '2026-11-04T11:00Z',
  summary: 'Yalnız bu teslime ait görüş.',
  items: case1.rubric.map((r, i) => ({
    index: i,
    rating: 2,
    quote: 'Dayanaklı çıktı 0',
    observation: 'Ölçütün dayanağı var.',
    next: 'Varsayımı belirt.',
  })),
});
a = L.attach(case1, a, makeReview(a.submitted));
st.assessments[CE.keyFor(case1)] = a;
st.dossier.caseKeys = [CE.keyFor(case1)];
doc = E.build(st, snap, cat);
assert.equal(doc.cases[0].humanFeedback.length, 1);
assert.equal(doc.cases[0].humanFeedback[0].items[0].criterion, case1.rubric[0].name);
assert.equal(doc.cases[0].outputs.length, case1.tasks.length);
a.answers.task0 += ' Düzelttim.';
a.learning = { revisionNote: 'Varsayım eklendi.' };
a = CE.submit(case1, a, '2026-11-04T12:00Z');
st.assessments[CE.keyFor(case1)] = a;
doc = E.build(st, snap, cat);
assert.equal(
  doc.cases[0].humanFeedback.length,
  0,
  'older feedback must not appear attached to revised answer'
);
assert.equal(doc.cases[0].submissionCount, 2);
assert(doc.cases[0].outputs[0].answer.endsWith('Düzelttim.'));
assert.equal(doc.cases[0].revisionNote, 'Varsayım eklendi.');
const partial = CE.blank(cat[1]);
partial.answers.task0 = 'Unsubmitted';
st.assessments[CE.keyFor(cat[1])] = partial;
st.dossier.caseKeys.push(CE.keyFor(cat[1]));
assert.equal(E.build(st, snap, cat).cases.length, 1);
st.dossier.includeModules = true;
snap.report = { sample: false, overall: { correct: 12, total: 36, answered: 30 }, at: 1 };
doc = E.build(st, snap, cat);
assert.equal(doc.modules.exam.correct, 12);
assert.equal(doc.modules.role.answered, 0);
assert(!('score' in doc));
// Slim metadata produces the same daily plan and case stage; it has no answer references.
assert.equal(idx.CASE_CATALOG.length, 20);
assert(idx.CASE_CATALOG.every(c => !c.docs && !c.solution && !c.numbers && !c.learning.drills));
assert(fs.statSync('web/case-index.js').size < 70000);
for (const role of Object.keys(A.roles))
  for (const minutes of [15, 30, 45, 60, 90]) {
    const state = { ...A.blank(), profile: { ...st.profile, role, minutes } };
    assert.deepEqual(
      plain(A.tasks(state, snap, '2026-11-05')),
      plain(idx.AA.tasks(state, snap, '2026-11-05'))
    );
  }
assert.equal(
  A.casePhase(st, case1).id,
  idx.AA.casePhase(
    st,
    idx.CASE_CATALOG.find(x => x.id === case1.id)
  ).id
);
// New and legacy experience fields round-trip; malformed added fields are rejected.
assert(A.validateBackup({ schema: 'aday-atolyesi-backup-v1', values: { [A.KEY]: JSON.stringify(st) } }));
for (const field of ['source', 'alternative', 'learning']) {
  const bad = plain(st);
  bad.examples[0][field] = { bad: true };
  assert.throws(() =>
    A.validateBackup({ schema: 'aday-atolyesi-backup-v1', values: { [A.KEY]: JSON.stringify(bad) } })
  );
}
const bad = plain(st);
bad.dossier.exampleIds = [{}];
assert.throws(() =>
  A.validateBackup({ schema: 'aday-atolyesi-backup-v1', values: { [A.KEY]: JSON.stringify(bad) } })
);
// Candidate views escape editable content and export only the selected fields.
c.localStorage = { getItem: () => null };
c.state = st;
vm.runInContext(fs.readFileSync('web/workspace-ux.js', 'utf8'), c);
const hostile = {
  ...st,
  examples: [{ ...example, title: '<img src=x onerror=alert(1)>' }],
  dossier: { ...st.dossier, exampleIds: ['qa1'] },
};
const html = c.WorkspaceUX.dossier(hostile, snap);
assert(!html.includes('<img'));
assert(html.includes('&lt;img'));
assert(!html.includes('PRIVATE CV'));
assert(html.includes('Kendi katkın'));
console.log(
  'PASS: selected-only dossier, draft/CV/job exclusion, current-submission feedback, simulation labels, follow-up gaps, old/new backup validation, HTML escaping, and identical metadata/full-data plans for 25 role/time combinations.'
);
// Exercise actual filter event handlers without a browser/network dependency.
const filterNodes = new Map(
  [
    'caseSearch',
    'caseStatus',
    'caseLevel',
    'caseKind',
    'caseRole',
    'caseCount',
    'caseResetFilters',
    'caseList',
  ].map(id => [id, { value: '', textContent: '' }])
);
const cards = [
  {
    dataset: {
      search: 'şube konumu raporu',
      status: 'draft',
      level: '1',
      kind: 'Stratejik karar',
      roles: 'analyst,custom',
    },
  },
  {
    dataset: {
      search: 'nakit planı',
      status: 'submitted',
      level: '2',
      kind: 'Veri analizi',
      roles: 'analyst,lead',
    },
  },
  {
    dataset: {
      search: 'şube kalite akışı',
      status: 'new',
      level: '3',
      kind: 'Veri analizi',
      roles: 'operations',
    },
  },
];
filterNodes.get('caseList').append = el => filterNodes.set(el.id, el);
c.document = {
  getElementById: id => filterNodes.get(id) || null,
  querySelectorAll: selector => (selector === '[data-case-card]' ? cards : []),
  createElement: () => ({
    remove() {
      filterNodes.delete(this.id);
    },
  }),
};
c.location = { hash: '#cases' };
c.state = st;
vm.runInContext(fs.readFileSync('web/ortak-metin.js', 'utf8'), c);
vm.runInContext(fs.readFileSync('web/case-ui.js', 'utf8'), c);
c.CaseUI.bind();
filterNodes.get('caseSearch').value = 'ŞUBE'.toLocaleLowerCase('tr-TR');
filterNodes.get('caseRole').value = 'analyst';
filterNodes.get('caseSearch').oninput();
assert.deepEqual(
  cards.map(c => !c.hidden),
  [true, false, false]
);
assert.equal(filterNodes.get('caseCount').textContent, '1 vaka');
filterNodes.get('caseSearch').value = 'olmayan';
filterNodes.get('caseSearch').oninput();
assert(filterNodes.has('case-filter-empty'));
filterNodes.get('caseResetFilters').onclick();
assert(cards.every(c => !c.hidden));
assert(!filterNodes.has('case-filter-empty'));
filterNodes.get('caseStatus').value = 'submitted';
filterNodes.get('caseStatus').onchange();
assert.deepEqual(
  cards.map(c => !c.hidden),
  [false, true, false]
);
console.log('PASS: actual case text/role/status filters, no-results message, counts and reset handlers.');
