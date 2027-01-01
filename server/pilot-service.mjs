import { readIdentity } from './identity.mjs';
import { rubricFor, validateCriteria } from './review-model.mjs';
import { fileWorkspace, fileAccess } from './file-workspace.mjs';
import { SAMPLES } from './vitrin-samples.mjs';
import reviewCatalog from './pilot-review-catalog.json' with { type: 'json' };
import { inflateRawSync } from 'node:zlib';
// Runtime-independent catalog: no solution/rubric is sent through this service.
import catalog from './pilot-catalog.json' with { type: 'json' };
import learningCatalog from './pilot-learning-catalog.json' with { type: 'json' };
import { validateObservations, summarizeObservations } from './pilot-feedback-model.mjs';
import { cycleState } from './cycle-model.mjs';
import { DEVICE_ONLY, hasWork } from './save-guard.mjs';
import { anonymizeFile } from './anonymize.mjs';
const MAX = 10 * 1024 * 1024;
const keys = [
  'aa-state-v1',
  'aa-position-v1',
  'zp-data-v1',
  'zp-session-v1',
  'zp-previous-session',
  'mizac-v2',
  'rol-atolyesi-v1',
  'rol-atolyesi-profile-events-v1',
];
export const types = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
function fail(message, status = 400, code) {
  throw Object.assign(new Error(message), { status, code });
}
function reply(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
async function bounded(request, max) {
  if (Number(request.headers.get('content-length')) > max)
    fail('Dosya veya kayıt boyutu sınırı aşıldı.', 413);
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  let size = 0,
    parts = [];
  for (;;) {
    let { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      fail('Dosya veya kayıt boyutu sınırı aşıldı.', 413);
    }
    parts.push(value);
  }
  let out = new Uint8Array(size),
    i = 0;
  for (let part of parts) {
    out.set(part, i);
    i += part.length;
  }
  return out;
}
async function json(request, max = 500000) {
  let value;
  try {
    value = JSON.parse(new TextDecoder().decode(await bounded(request, max)));
  } catch (e) {
    if (e.status) throw e;
  }
  // "null" ya da düz sayı da geçerli JSON'dur; alanlarına bakılınca sunucu hatası veriyordu.
  if (!value || typeof value !== 'object') fail('Kayıt okunamadı.');
  return value;
}
function text(v, n = 4000) {
  if (typeof v !== 'string' || !v.trim() || v.length > n)
    fail('Gerekli alanları ve uzunluklarını kontrol et.');
  return v.trim();
}
export function validateFile(bytes, name) {
  const ext = name.toLowerCase().split('.').at(-1);
  if (!types[ext]) fail('Yalnız PDF, DOCX veya XLSX kabul edilir.');
  if (bytes.length < 20) fail('Dosya boş ya da bozuk görünüyor.');
  if (bytes.length > MAX) fail('Dosya 10 MB sınırını aşıyor.');
  if (ext === 'pdf') {
    const raw = new TextDecoder('latin1').decode(bytes);
    if (
      !raw.startsWith('%PDF-') ||
      !raw.slice(-2048).includes('%%EOF') ||
      /\/(Encrypt|JavaScript|JS|Launch|EmbeddedFile|RichMedia)\b/.test(raw)
    )
      fail('PDF okunamıyor veya şifreli. Şifresiz bir PDF yükle.');
    return types[ext];
  }
  // Inspect the central directory, not just a renamed ZIP signature. Bound expansion before inflating.
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) fail('Office dosyası okunamıyor.');
  const count = v.getUint16(end + 10, true),
    start = v.getUint32(end + 16, true);
  if (count > 2000 || count < 3) fail('Office dosyası desteklenmiyor.');
  let at = start,
    total = 0,
    entries = new Map();
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || v.getUint32(at, true) !== 0x02014b50) fail('Office dosyası bozuk.');
    const flags = v.getUint16(at + 8, true),
      method = v.getUint16(at + 10, true),
      compressed = v.getUint32(at + 20, true),
      size = v.getUint32(at + 24, true),
      n = v.getUint16(at + 28, true),
      extra = v.getUint16(at + 30, true),
      comment = v.getUint16(at + 32, true),
      offset = v.getUint32(at + 42, true);
    if (at + 46 + n + extra + comment > bytes.length) fail('Office dosyası bozuk.');
    const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + n));
    total += size;
    if (
      flags & 1 ||
      total > 40 * 1024 * 1024 ||
      size > 12 * 1024 * 1024 ||
      ![0, 8].includes(method) ||
      entries.has(path) ||
      path.includes('..') ||
      /vbaProject|embeddings\/|activeX\//i.test(path)
    )
      fail('Şifreli, makrolu veya gömülü çalıştırılabilir içerikli dosya kabul edilmiyor.');
    entries.set(path, { offset, compressed, size, method });
    at += 46 + n + extra + comment;
  }
  const read = path => {
    const e = entries.get(path);
    if (!e) fail('Dosya uzantısı ile içerik eşleşmiyor.');
    if (e.offset + 30 > bytes.length || v.getUint32(e.offset, true) !== 0x04034b50)
      fail('Office dosyası bozuk.');
    const begin = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
    if (begin + e.compressed > bytes.length) fail('Office dosyası bozuk.');
    let data = bytes.subarray(begin, begin + e.compressed);
    if (e.method === 8)
      data = inflateRawSync(data, {
        maxOutputLength: Math.min(Math.max(e.size + 65536, 65536), 12 * 1024 * 1024),
      });
    if (data.length !== e.size) fail('Office dosyası bozuk.');
    return new TextDecoder().decode(data);
  };
  const content = read('[Content_Types].xml');
  if (/macroEnabled|vbaProject/i.test(content)) fail('Makrolu dosya kabul edilmiyor.');
  if (ext === 'docx') {
    if (!content.includes('wordprocessingml.document.main+xml')) fail('Geçerli bir Word dosyası yükle.');
    read('word/document.xml');
  } else {
    if (!content.includes('spreadsheetml.sheet.main+xml')) fail('Geçerli bir Excel dosyası yükle.');
    read('xl/workbook.xml');
  }
  return types[ext];
}
export function validateSave(b) {
  if (
    !b ||
    b.schema !== 'aday-atolyesi-backup-v1' ||
    !b.values ||
    Array.isArray(b.values) ||
    !b.values['aa-state-v1']
  )
    fail('Hazırlık kaydı geçersiz.');
  for (const k of DEVICE_ONLY) delete b.values[k];
  for (const [k, v] of Object.entries(b.values)) {
    if (!keys.includes(k) || typeof v !== 'string') fail('Kayıt alanı desteklenmiyor.');
    let obj;
    try {
      obj = JSON.parse(v);
    } catch {
      fail('Kayıt geçersiz.');
    }
    if (k === 'aa-state-v1') {
      if (obj.schema !== 1 || !Array.isArray(obj.examples) || !obj.checks) fail('Aday kaydı geçersiz.');
      obj.cv = {};
      b.values[k] = JSON.stringify(obj);
    }
  }
  return b;
}
async function progress(db, uid) {
  const files = (
    await db
      .prepare(
        'SELECT s.rowid AS sequence,s.id,s.case_id,s.version,s.parent_id,s.created,r.created AS reviewed FROM pilot_submissions s LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE s.user_id=? ORDER BY s.created,s.rowid'
      )
      .bind(uid)
      .all()
  ).results;
  const notes = (
    await db
      .prepare('SELECT case_id,version,payload,revision FROM pilot_learning WHERE user_id=?')
      .bind(uid)
      .all()
  ).results;
  return learningCatalog
    .map(c => {
      const first = cycleState(c, files);
      if (!first) return null;
      const n = notes.find(
        n => n.case_id === c.id && n.version === c.version && JSON.parse(n.payload).rootId === first.rootId
      );
      const s = cycleState(c, files, n ? JSON.parse(n.payload) : {});
      return s ? { ...s, revision: n?.revision || 0 } : null;
    })
    .filter(Boolean);
}
// Vitrin (AA_VITRIN=1): her ziyaretçinin aday, değerlendirici ve yönetici hesapları aynı rastgele
// kimlikle biter (ör. vitrin-yonetici-<uuid>). Bu son ek "alan"dır; yönetici dahil herkes yalnız
// kendi alanındaki kayıtları görür. Vitrin dışında alan boştur ve hiçbir şey değişmez.
const SCOPE = /-([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/;
export function vitrinScope(env, uid) {
  if (String(env?.AA_VITRIN ?? '0') !== '1') return '';
  // Alanı olmayan kimlik vitrinde hiçbir kaydı eşleştiremez.
  return SCOPE.exec(String(uid))?.[1] || 'alan-yok';
}
const settingKey = (key, scope) => (scope ? key + ':' + scope : key);
// Kör değerlendirme: açıkken değerlendiriciler (yönetici hariç) başkasının teslimlerinde
// e-posta, kullanıcı kimliği ve dosya adı yerine sabit bir takma ad görür.
async function blindReview(db, scope = '') {
  const row = await db
    .prepare('SELECT value FROM pilot_settings WHERE key=?')
    .bind(settingKey('blind_review', scope))
    .first();
  return row?.value === '1';
}
// Takma ad, kurulumun kendi gizli anahtarıyla (HMAC) üretilir. Tur 2 (19 Aralık 2026): eskiden yalnız sabit bir önekle
// SHA-256 alınıyordu; kurum kurulumunda kullanıcı kimliği e-postadır (AUTH_USER_ID_HEADER varsayılanı), değerlendirici
// şirket rehberindeki e-postaların takma adını kendisi hesaplayıp kör değerlendirmedeki adayı bulabiliyordu.
// Anahtar ilk kullanımda rastgele üretilir ve pilot_settings'te durur; istemciye hiç gitmez.
async function loadPseudonymKey(db) {
  const random = [...crypto.getRandomValues(new Uint8Array(32))]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  await db
    .prepare('INSERT INTO pilot_settings(key,value,updated) VALUES (?,?,?) ON CONFLICT(key) DO NOTHING')
    .bind('pseudonym_key', random, new Date().toISOString())
    .run();
  const row = await db.prepare('SELECT value FROM pilot_settings WHERE key=?').bind('pseudonym_key').first();
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(row.value),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
}
async function pseudonym(key, id) {
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('aday-atolyesi:' + id));
  return (
    'A-' +
    [...new Uint8Array(digest).slice(0, 3)]
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}
/**
 * Kör değerlendirme yöneticiyi de kapsar (ADY-04, 24 Aralık 2026): küçük kurumda yönetici aynı zamanda İK değerlendiricisidir.
 * Yönetici bir teslimi kendine atayınca o vaka zinciri, geri bildirim verilene kadar onda da takma adla görünür.
 * SQL parçası arama içindir: dış sorgudaki pilot_submissions s satırına bakar; iki parametresi de yöneticinin kimliğidir.
 */
const ADMIN_BLIND =
  'EXISTS(SELECT 1 FROM pilot_submissions b LEFT JOIN pilot_reviews br ON br.submission_id=b.id WHERE b.reviewer_id=? AND br.id IS NULL AND b.user_id<>? AND b.user_id=s.user_id AND b.case_id=s.case_id AND b.version=s.version)';
const maskedName = name => 'teslim.' + String(name).toLowerCase().split('.').at(-1);
const ownerEmail = (env, email) =>
  !!env.PILOT_OWNER_EMAIL?.trim() &&
  String(email).trim().toLowerCase() === env.PILOT_OWNER_EMAIL.trim().toLowerCase();
const PAGE = 200,
  TARGET_DAYS = 3; // web/review-ui.js ile aynı (tests/check-kuyruk-buyuk.mjs denetler)
/** Liste isteğinin arama metni ve başlangıcı. q Türkçe küçük harf; ascii, SQLite lower() gibi I → i. */
const paging = url => {
  const q = String(url.searchParams.get('q') || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .slice(0, 80);
  return {
    q,
    ascii: q.replaceAll('ı', 'i'),
    offset: Math.min(1e6, Math.max(0, Math.floor(Number(url.searchParams.get('offset')) || 0))),
  };
};
export async function handlePilot(request, env) {
  try {
    const url = new URL(request.url),
      op = url.searchParams.get('op') || 'me',
      method = request.method;
    if (!['GET', 'PUT', 'POST'].includes(method)) fail('İşlem desteklenmiyor.', 405);
    if (method !== 'GET' && request.headers.get('origin') !== url.origin)
      fail('İşlem kaynağı doğrulanamadı.', 403);
    const identity = readIdentity(request, env);
    // Misafir kullanıcı için durum sorgusu hata değil, beklenen bir durumdur.
    if (!identity && op === 'progress' && method === 'GET') return reply({ guest: true });
    if (!identity) fail('Devam etmek için hesabınla giriş yap.', 401);
    const { id: uid, email } = identity;
    if (!env.DB || !env.BUCKET) fail('Hesap ve dosya hizmeti henüz hazır değil.', 503);
    const db = env.DB,
      now = new Date().toISOString();
    await db
      .prepare(
        'INSERT INTO pilot_members (id,email,role,created) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING'
      )
      .bind(uid, email, ownerEmail(env, email) ? 'admin' : 'candidate', now)
      .run();
    // Kurulum ayarındaki yönetici her girişte denetlenir (ADY-03, 24 Aralık 2026): yönetici ayrılınca BT ayarı değiştirir ve daha
    // önce aday olarak girmiş yeni kişi yönetici olur. Eskiden yalnız ilk girişte bakılıyordu; tek çözüm veritabanına elle yazmaktı.
    if (ownerEmail(env, email))
      await db.prepare("UPDATE pilot_members SET role='admin' WHERE id=? AND role<>'admin'").bind(uid).run();
    const member = await db.prepare('SELECT id,email,role FROM pilot_members WHERE id=?').bind(uid).first();
    const scope = vitrinScope(env, uid);
    member.scope = scope;
    const admin = member.role === 'admin',
      canReview = ['reviewer', 'admin'].includes(member.role);
    /**
     * Değerlendirme kapısı (karar 19 Aralık 2026): kişi kendi teslimini değerlendiremez (kör değerlendirme ve kalibrasyon
     * bozulmasın); değerlendirici yalnız kendine atananı, yönetici atanmamış ya da kendine atanmış teslimi değerlendirir.
     * Başkasına atanmış teslimi yönetici önce kendine atar: "başkası adına onay yok, önce devral" (atama izi kalır).
     */
    // Yalnız ayara bakan uçlar sorar (yük testi, 25 Aralık 2026): her istekte okunurken ilerleme ve kayıt uçları da boşuna
    // bir veritabanı gidişi daha yapıyordu. İstek içinde bir kez okunur.
    let blindAsked;
    const blindOn = () => (blindAsked ??= blindReview(db, scope));
    /** Bu satırın sahibi, isteği yapan değerlendiriciden (yönetici dahil) gizlenir mi? */
    const chainKey = r => JSON.stringify([r.user_id, r.case_id, r.version]);
    let adminBlind;
    const hidden = async row => {
      if (row.user_id === uid || !(await blindOn())) return false;
      if (!admin) return true;
      adminBlind ??= new Set(
        (
          await db
            .prepare(
              'SELECT DISTINCT b.user_id,b.case_id,b.version FROM pilot_submissions b LEFT JOIN pilot_reviews br ON br.submission_id=b.id WHERE b.reviewer_id=? AND br.id IS NULL AND b.user_id<>?'
            )
            .bind(uid, uid)
            .all()
        ).results.map(chainKey)
      );
      return adminBlind.has(chainKey(row));
    };
    const reviewGate = async row => {
      if (!row) fail('Bu teslim için yetkin yok.', 403);
      if (row.user_id === uid)
        fail(
          'Kendi teslimini değerlendiremezsin; başka bir değerlendiriciye atanmalı.',
          403,
          'own_submission'
        );
      if (!canReview) fail('Değerlendirme yetkin yok.', 403);
      if (row.reviewer_id === uid) return;
      // Kör değerlendirmede yönetici de önce kendine atar; atanmamış teslimi kimliği görerek puanlayamaz.
      if (admin && !row.reviewer_id && (await blindOn()))
        fail(
          'Kör değerlendirme açık. Değerlendirmek için teslimi önce kendine ata; aday kimliği sende de gizlenir.',
          409,
          'assign_first'
        );
      if (admin && !row.reviewer_id) return;
      if (admin)
        fail(
          'Bu teslim başka bir değerlendiriciye atanmış. Değerlendirmek için önce kendine ata.',
          409,
          'assign_first'
        );
      fail('Bu teslim için yetkin yok.', 403);
    };
    const logAssignment = (submissionId, reviewerId, previous) =>
      db
        .prepare(
          'INSERT INTO pilot_assignments(id,submission_id,reviewer_id,previous_reviewer_id,assigned_by,created) VALUES (?,?,?,?,?,?)'
        )
        .bind(crypto.randomUUID(), submissionId, reviewerId, previous || null, uid, now)
        .run();
    if (op === 'file-workspace')
      return await fileWorkspace(
        request,
        db,
        member,
        method === 'POST' ? await json(request) : Object.fromEntries(url.searchParams),
        now,
        catalog,
        reviewCatalog,
        { maskName: async row => ((await hidden(row)) ? maskedName : null) }
      );
    if (op === 'settings' && method === 'POST') {
      if (!admin) fail('Yetkin yok.', 403);
      const b = await json(request);
      if (typeof b.blindReview !== 'boolean') fail('Ayar geçersiz.');
      await db
        .prepare(
          'INSERT INTO pilot_settings(key,value,updated) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated=excluded.updated'
        )
        .bind(settingKey('blind_review', scope), b.blindReview ? '1' : '0', now)
        .run();
      return reply({ blindReview: b.blindReview });
    }
    if (op === 'me' && method === 'GET')
      return reply({
        user: { ...member, scope: undefined },
        cases: catalog,
        vitrin: String(env.AA_VITRIN ?? '0') === '1',
        // Vitrinde yalnız bu vakaların hazır kurgusal cevap dosyası teslim edilebilir.
        ...(scope ? { vitrinCases: SAMPLES.map(x => x.case) } : {}),
        // Ölçütler yalnız değerlendirme yetkisi olanlara gönderilir.
        ...(canReview ? { rubrics: reviewCatalog } : {}),
        blindReview: await blindOn(),
        maxBytes: MAX,
        maxFiles: 100,
        maxStorageBytes: 262144000,
      });
    if (op === 'save' && method === 'GET') {
      const row = await db
        .prepare('SELECT payload,revision,updated FROM pilot_saves WHERE user_id=?')
        .bind(uid)
        .first();
      return reply({
        userId: uid,
        ...(row ? { ...row, payload: JSON.parse(row.payload) } : { revision: 0, payload: null }),
      });
    }
    if (op === 'save' && method === 'PUT') {
      const input = await json(request, 12 * 1024 * 1024);
      if (!Number.isInteger(input.revision) || input.revision < 0) fail('Kayıt sürümü geçersiz.');
      // Kayıt hangi hesap için hazırlandıysa yalnız ona yazılır: başka sekmede hesap değişmiş olabilir.
      if (typeof input.userId !== 'string')
        fail('Bu sekme eski sürümde kalmış. Sayfayı yenileyip yeniden dene.', 409, 'account');
      if (input.userId !== uid)
        fail('Bu tarayıcıda başka hesaba geçilmiş; kayıt gönderilmedi. Sayfayı yenile.', 409, 'account');
      const save = validateSave(input.payload),
        payload = JSON.stringify(save);
      // Boş cihaz dolu hesabı silemez: sürüm doğru olsa da reddedilir (eski sekmeler bu denetimi bilmez).
      if (!hasWork(save.values)) {
        const old = await db.prepare('SELECT payload FROM pilot_saves WHERE user_id=?').bind(uid).first();
        if (old && hasWork(JSON.parse(old.payload).values))
          fail('Bu cihazda çalışma yok; hesabındaki kayıt korundu. Önce hesap kaydını bu cihaza yükle.', 409);
      }
      let result;
      if (input.revision === 0)
        result = await db
          .prepare(
            'INSERT INTO pilot_saves(user_id,payload,revision,updated) VALUES (?,?,1,?) ON CONFLICT(user_id) DO NOTHING'
          )
          .bind(uid, payload, now)
          .run();
      else
        result = await db
          .prepare(
            'UPDATE pilot_saves SET payload=?,revision=revision+1,updated=? WHERE user_id=? AND revision=?'
          )
          .bind(payload, now, uid, input.revision)
          .run();
      if (result.meta.changes !== 1)
        fail('Başka bir cihazda yeni kayıt var. Önce hesap kaydını incele ve yükle.', 409);
      return reply({ revision: input.revision + 1, updated: now });
    }
    if (op === 'progress' && method === 'GET')
      return reply({
        userId: uid,
        save:
          (await db.prepare('SELECT revision,updated FROM pilot_saves WHERE user_id=?').bind(uid).first()) ||
          null,
        cases: (await progress(db, uid)).map(({ data, ...s }) => s),
        checked: now,
      });
    if (op === 'learning') {
      const b = method === 'POST' ? await json(request) : Object.fromEntries(url.searchParams),
        c = learningCatalog.find(c => c.id === b.case && c.version === b.version);
      if (!c) fail('Vaka sürümü bulunamadı.');
      const s = (await progress(db, uid)).find(s => s.caseId === c.id && s.version === c.version);
      if (!s) fail('Önce vaka dosyanı teslim et.');
      if (method === 'GET')
        return reply({
          state: s,
          drills: s.reviewed
            ? c.learning.drills.map((d, i) => ({
                title: d.title,
                prompt: d.prompt,
                reference: s.data.practice?.[i] ? d.reference : null,
              }))
            : [],
          sections: s.reviewed ? c.learning.sections : [],
          update:
            s.revised && s.reviewed
              ? {
                  title: c.update.title,
                  text: c.update.text,
                  reference: s.data.defenseSubmissionId === s.latestId ? c.update.reference : null,
                }
              : null,
          transfer: c.learning.transfer,
        });
      if (method !== 'POST') fail('İşlem desteklenmiyor.', 405);
      if (b.revision !== s.revision || b.rootId !== s.rootId || b.latestId !== s.latestId)
        fail('Bu çalışma başka cihazda veya yeni teslimle değişti. Yenileyip tekrar dene.', 409);
      const data = { ...s.data, rootId: s.rootId };
      if (b.action === 'practice') {
        if (!s.reviewed) fail('Önce değerlendirici geri bildirimini bekle.');
        if (!Number.isInteger(b.index) || !c.learning.drills[b.index]) fail('Alıştırma bulunamadı.');
        data.practice = { ...data.practice, [b.index]: text(b.answer, 8000) };
      } else if (b.action === 'defense') {
        if (!s.reviewed || !s.revised || !Object.values(data.practice || {}).some(x => x.trim()))
          fail('Savunmadan önce geri bildirim, alıştırma ve revizyon gerekir.');
        data.defense = text(b.answer, 8000);
        data.defenseSubmissionId = s.latestId;
      } else if (b.action === 'transfer') {
        if (!['transfer', 'new-context', 'complete'].includes(s.phase))
          fail('Önce yeni bilgi karşısında kararını savun.');
        if (!data.transfer || data.transfer.submissionId !== s.latestId) {
          const existing = (
            await db
              .prepare('SELECT id FROM pilot_submissions WHERE user_id=? AND case_id=?')
              .bind(uid, c.learning.transfer)
              .all()
          ).results;
          data.transfer = {
            caseId: c.learning.transfer,
            at: now,
            submissionId: s.latestId,
            existingIds: existing.map(r => r.id),
          };
        }
      } else fail('Çalışma adımı bulunamadı.');
      const key = uid + '/' + c.id + '@' + c.version + '/' + s.rootId;
      let result;
      if (!s.revision)
        result = await db
          .prepare(
            'INSERT INTO pilot_learning(id,user_id,case_id,version,payload,revision,updated) VALUES (?,?,?,?,?,1,?) ON CONFLICT(id) DO NOTHING'
          )
          .bind(key, uid, c.id, c.version, JSON.stringify(data), now)
          .run();
      else
        result = await db
          .prepare(
            'UPDATE pilot_learning SET payload=?,revision=revision+1,updated=? WHERE id=? AND revision=?'
          )
          .bind(JSON.stringify(data), now, key, s.revision)
          .run();
      if (result.meta.changes !== 1) fail('Çalışma başka cihazda değişti. Yenileyip tekrar dene.', 409);
      return reply({ ok: true });
    }
    if (op === 'pilotfeedback' && method === 'GET') {
      const row = await db
        .prepare('SELECT payload,updated FROM pilot_feedback WHERE user_id=?')
        .bind(uid)
        .first();
      return reply({ feedback: row ? JSON.parse(row.payload) : null, updated: row?.updated });
    }
    if (op === 'pilotfeedback' && method === 'POST') {
      const b = await json(request);
      if (
        !Number.isInteger(b.ease) ||
        b.ease < 1 ||
        b.ease > 5 ||
        !['yes', 'no', 'unsure'].includes(b.repeat)
      )
        fail('Kullanım puanını ve tekrar kullanma seçimini kontrol et.');
      let observations;
      try {
        observations = validateObservations(b.observations);
      } catch (err) {
        fail(err.message);
      }
      const payload = {
        ...(observations ? { observations } : {}),
        ease: b.ease,
        repeat: b.repeat,
        useful: text(b.useful, 3000),
        difficulty: text(b.difficulty, 3000),
        suggestion:
          typeof b.suggestion === 'string' && b.suggestion.length <= 3000 ? b.suggestion.trim() : '',
      };
      await db
        .prepare(
          'INSERT INTO pilot_feedback(user_id,payload,updated) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload,updated=excluded.updated'
        )
        .bind(uid, JSON.stringify(payload), now)
        .run();
      return reply({ ok: true });
    }
    if (op === 'pilotfeedback-summary' && method === 'GET') {
      if (!admin) fail('Yetkin yok.', 403);
      const rows = (
        await db.prepare("SELECT payload FROM pilot_feedback WHERE user_id LIKE '%' || ?").bind(scope).all()
      ).results;
      return reply(summarizeObservations(rows.map(r => ({ payload: JSON.parse(r.payload) }))));
    }
    if (op === 'pilotfeedback-all' && method === 'GET') {
      if (!admin) fail('Yetkin yok.', 403);
      const rows = (
        await db
          .prepare(
            "SELECT m.email,f.payload,f.updated FROM pilot_feedback f JOIN pilot_members m ON m.id=f.user_id WHERE f.user_id LIKE '%' || ? ORDER BY f.updated DESC LIMIT 200"
          )
          .bind(scope)
          .all()
      ).results;
      return reply(rows.map(r => ({ ...r, payload: JSON.parse(r.payload) })));
    }
    if (op === 'export' && method === 'GET') {
      const saved = await db
        .prepare('SELECT payload,revision,updated FROM pilot_saves WHERE user_id=?')
        .bind(uid)
        .first();
      const files = (
        await db
          .prepare(
            'SELECT s.id,s.case_id,s.version,s.name,s.size,s.created,s.parent_id,s.revision_note,s.outputs,r.payload AS feedback,r.created AS reviewed FROM pilot_submissions s LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE s.user_id=? ORDER BY s.created'
          )
          .bind(uid)
          .all()
      ).results;
      const learning = (
        await db
          .prepare('SELECT case_id,version,payload,revision,updated FROM pilot_learning WHERE user_id=?')
          .bind(uid)
          .all()
      ).results;
      return reply({
        schema: 'aday-atolyesi-account-export-v1',
        at: now,
        account: { email: member.email },
        pilotFeedback: await db
          .prepare('SELECT payload,updated FROM pilot_feedback WHERE user_id=?')
          .bind(uid)
          .first(),
        preparation: saved ? { ...saved, payload: JSON.parse(saved.payload) } : null,
        submissions: files.map(f => ({
          ...f,
          outputs: JSON.parse(f.outputs),
          feedback: f.feedback ? JSON.parse(f.feedback) : null,
        })),
        fileNotes: (
          await db
            .prepare('SELECT submission_id,payload,updated FROM pilot_file_work WHERE user_id=?')
            .bind(uid)
            .all()
        ).results.map(r => ({ ...r, payload: JSON.parse(r.payload) })),
        learning: learning.map(l => ({ ...l, payload: JSON.parse(l.payload) })),
        withdrawals: (
          await db
            .prepare(
              'SELECT submission_id,case_id,version,submitted,created FROM pilot_withdrawals WHERE user_id=? ORDER BY created'
            )
            .bind(uid)
            .all()
        ).results,
        note: 'Özgün dosyalar ayrıca Teslimlerim alanından indirilebilir. Bu dosya cihaz yedeği yerine doğrudan içe aktarılmaz.',
      });
    }
    if (op === 'metrics' && method === 'GET') {
      if (!admin) fail('Yetkin yok.', 403);
      return reply(
        await db
          .prepare(
            "SELECT (SELECT COUNT(*) FROM pilot_members WHERE role='candidate' AND id LIKE '%' || ?1) AS candidates,(SELECT COUNT(*) FROM pilot_saves WHERE user_id LIKE '%' || ?1) AS saved,(SELECT COUNT(DISTINCT user_id) FROM pilot_submissions WHERE user_id LIKE '%' || ?1) AS submitters,(SELECT COUNT(*) FROM pilot_submissions WHERE user_id LIKE '%' || ?1) AS submissions,(SELECT COUNT(*) FROM pilot_reviews r JOIN pilot_submissions s ON s.id=r.submission_id WHERE s.user_id LIKE '%' || ?1) AS reviews,(SELECT COUNT(*) FROM pilot_submissions WHERE parent_id IS NOT NULL AND user_id LIKE '%' || ?1) AS revisions,(SELECT COALESCE(SUM(size),0) FROM pilot_submissions WHERE user_id LIKE '%' || ?1) AS bytes"
          )
          .bind(scope)
          .first()
      );
    }
    if (op === 'reviewdraft') {
      const b = method === 'POST' ? await json(request) : Object.fromEntries(url.searchParams),
        row = await db
          .prepare("SELECT * FROM pilot_submissions WHERE id=? AND user_id LIKE '%' || ?")
          .bind(text(b.id, 100), scope)
          .first();
      await reviewGate(row);
      const key = uid + '/' + row.id;
      if (method === 'GET') {
        const draft = await db
          .prepare('SELECT payload FROM pilot_review_drafts WHERE id=?')
          .bind(key)
          .first();
        return reply({ draft: draft ? JSON.parse(draft.payload) : null });
      }
      const done = await db
        .prepare('SELECT id FROM pilot_reviews WHERE submission_id=?')
        .bind(row.id)
        .first();
      if (done) fail('Geri bildirim zaten yayımlandı.', 409);
      const outputs = JSON.parse(row.outputs);
      if (!Array.isArray(b.items) || b.items.length !== outputs.length) fail('Taslak alanları eksik.');
      const safe = v => {
        if (typeof v !== 'string' || v.length > 4000) fail('Taslak alanı çok uzun.');
        return v;
      };
      let criteria;
      try {
        criteria = validateCriteria(b.criteria, rubricFor(reviewCatalog, row.case_id, row.version), {
          publish: false,
        });
      } catch (err) {
        fail(err.message);
      }
      const payload = {
        summary: safe(b.summary),
        items: b.items.map(i => ({
          observation: safe(i.observation),
          evidence: safe(i.evidence),
          next: safe(i.next),
        })),
        ...(criteria ? { criteria } : {}),
      };
      // WHERE: aday bu sırada teslimi geri çektiyse sahipsiz taslak kalmaz.
      const kept = await db
        .prepare(
          'INSERT INTO pilot_review_drafts(id,reviewer_id,submission_id,payload,updated) SELECT ?1,?2,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM pilot_submissions WHERE id=?3) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated=excluded.updated'
        )
        .bind(key, uid, row.id, JSON.stringify(payload), now)
        .run();
      if (kept.meta.changes !== 1) fail('Aday bu teslimi geri çekti. Teslimleri yenile.', 409, 'withdrawn');
      return reply({ ok: true });
    }
    if (op === 'members' && method === 'GET') {
      if (!admin) fail('Yetkin yok.', 403);
      // Atama kutusunun kişileri (değerlendirici, yönetici) ayrı ve sınırsız gelir. Tek listede son 200 kişi dönerken
      // 200 aday kaydolunca ilk kaydolan İK kişileri düşüyor, teslim kimseye atanamıyordu (denetim ADY-01).
      const reviewers = (
        await db
          .prepare(
            "SELECT m.id,m.email,m.role,(SELECT COUNT(*) FROM pilot_submissions s LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE s.reviewer_id=m.id AND r.id IS NULL) AS pending FROM pilot_members m WHERE m.id LIKE '%' || ? AND m.role IN ('reviewer','admin') ORDER BY m.email"
          )
          .bind(scope)
          .all()
      ).results;
      const { ascii: q, offset } = paging(url),
        where = "id LIKE '%' || ?1 AND (?2='' OR instr(lower(email),?2)>0)";
      const people = (
        await db
          .prepare(
            `SELECT id,email,role FROM pilot_members WHERE ${where} ORDER BY role='candidate',created DESC,id LIMIT 50 OFFSET ?3`
          )
          .bind(scope, q, offset)
          .all()
      ).results;
      const { n } = await db
        .prepare(`SELECT COUNT(*) AS n FROM pilot_members WHERE ${where}`)
        .bind(scope, q)
        .first();
      return reply({ reviewers, people, total: n });
    }
    if (op === 'role' && method === 'POST') {
      if (!admin) fail('Yetkin yok.', 403);
      const b = await json(request);
      if (b.id === uid) fail('Kendi rolünü değiştiremezsin; başka bir yönetici değiştirir.');
      if (!['candidate', 'reviewer', 'admin'].includes(b.role)) fail('Yetki değişikliği geçersiz.');
      // Ortak demo kurulumlarında belirli hesapların (PROTECTED_MEMBERS) rolü düşürülemez.
      const protectedIds = String(env.PROTECTED_MEMBERS || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      if (protectedIds.includes(b.id) && b.role !== 'reviewer')
        fail('Bu demo hesabının rolü değiştirilemez.');
      // Değerlendiriciliği biten kişiye atanmış, geri bildirimi verilmemiş teslimler sayılır: ekran yöneticiye
      // bunları söyler ve atanmamış listesine alır (atama kaydı silinmez, kimin üzerindeydi izi kalır).
      const pending =
        b.role === 'candidate'
          ? (
              await db
                .prepare(
                  "SELECT COUNT(*) AS n FROM pilot_submissions s LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE s.reviewer_id=? AND r.id IS NULL AND s.user_id LIKE '%' || ?"
                )
                .bind(text(b.id, 200), scope)
                .first()
            ).n
          : 0;
      const target = await db
        .prepare("SELECT email FROM pilot_members WHERE id=? AND id LIKE '%' || ?")
        .bind(text(b.id, 200), scope)
        .first();
      if (!target) fail('Kullanıcı bulunamadı.', 404);
      if (b.role !== 'admin' && ownerEmail(env, target.email))
        fail('Bu kişi kurulum ayarındaki yönetici (PILOT_OWNER_EMAIL). Önce BT ayarı değiştirmeli.', 409);
      // Son yönetici düşürülemez: iki yönetici aynı anda birbirini düşürse de koşul veritabanında bakılır.
      const done = await db
        .prepare(
          "UPDATE pilot_members SET role=?1 WHERE id=?2 AND id LIKE '%' || ?3 AND (?1='admin' OR role<>'admin' OR (SELECT COUNT(*) FROM pilot_members WHERE role='admin' AND id LIKE '%' || ?3)>1)"
        )
        .bind(b.role, text(b.id, 200), scope)
        .run();
      if (!done.meta.changes) fail('Son yöneticinin rolü değiştirilemez.', 409);
      return reply({ ok: true, pending });
    }
    // This endpoint is always own-only, including administrators and reviewers.
    if (op === 'my-feedback' && method === 'GET') {
      const rows = await db
        .prepare(
          'SELECT s.rowid AS sequence,s.id,s.case_id,s.version,s.name,s.created,s.parent_id,r.payload AS feedback,r.created AS reviewed FROM pilot_submissions s LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE s.user_id=? ORDER BY s.created DESC,s.rowid DESC LIMIT 200'
        )
        .bind(uid)
        .all();
      return reply({
        userId: uid,
        rows: rows.results.map(r => ({ ...r, feedback: r.feedback ? JSON.parse(r.feedback) : null })),
      });
    }
    if (op === 'submissions' && method === 'GET') {
      // Kuyruk (liste=1): bekleyenler önce ve en eskisi başta; liste kesilirse toplam da söylenir. Yeniden eskiye
      // kesilen 200 satırda en uzun bekleyen aday kuyruktan düşüyordu (denetim ADY-02).
      const blind = await blindOn(),
        paged = canReview && url.searchParams.get('liste') === '1',
        { q, ascii, offset } = paging(url),
        search = paged && admin ? q : '',
        cases = search
          ? catalog.filter(c => c.title.toLocaleLowerCase('tr-TR').includes(search)).map(c => c.id)
          : [];
      const visible = `s.user_id LIKE '%' || ? ${admin ? '' : 'AND (s.user_id=? OR (s.reviewer_id=? AND ?=1))'}`,
        visibleArgs = [scope, ...(admin ? [] : [uid, uid, canReview ? 1 : 0])],
        // Gizlenen teslim ad ya da e-posta aranınca çıkmaz; yoksa arama kimliği ele verir.
        found = search
          ? ` AND ((${blind ? `NOT ${ADMIN_BLIND} AND ` : ''}(instr(lower(m.email),?)>0 OR instr(lower(s.name),?)>0)) OR lower(s.id)=?${cases.length ? ` OR s.case_id IN (${cases.map(() => '?').join(',')})` : ''})`
          : '',
        foundArgs = search ? [...(blind ? [uid, uid] : []), ascii, ascii, search, ...cases] : [];
      const rows = await db
        .prepare(
          `SELECT s.rowid AS sequence,s.id,s.user_id,s.case_id,s.version,s.name,s.size,s.created,s.parent_id,s.revision_note,s.reviewer_id,rv.role AS reviewer_role,s.outputs,m.email,r.payload AS feedback,r.created AS reviewed${admin ? ',(SELECT pm.email FROM pilot_assignments a LEFT JOIN pilot_members pm ON pm.id=a.previous_reviewer_id WHERE a.submission_id=s.id AND a.previous_reviewer_id IS NOT NULL ORDER BY a.created DESC,a.rowid DESC LIMIT 1) AS previous_reviewer_email' : ''} FROM pilot_submissions s JOIN pilot_members m ON m.id=s.user_id LEFT JOIN pilot_members rv ON rv.id=s.reviewer_id LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE ${visible}${found} ORDER BY ${canReview ? 'r.id IS NOT NULL,CASE WHEN r.id IS NULL THEN s.created END,' : ''}s.created DESC,s.rowid DESC LIMIT ${PAGE} OFFSET ${offset}`
        )
        .bind(...visibleArgs, ...foundArgs)
        .all();
      const key = blind ? await loadPseudonymKey(db) : null;
      const list = await Promise.all(
        rows.results.map(async r => {
          const out = {
            ...r,
            outputs: JSON.parse(r.outputs),
            feedback: r.feedback ? JSON.parse(r.feedback) : null,
          };
          if (!(await hidden(r))) return out;
          const alias = await pseudonym(key, r.user_id);
          return { ...out, user_id: alias, email: 'Aday ' + alias, name: maskedName(r.name), blind: true };
        })
      );
      if (!paged) return reply(list);
      // Sayaçlar yüklenen satırlardan değil veritabanından: 206 bekleyen varken "200 bekliyor" yazmasın.
      const late = new Date(Date.now() - TARGET_DAYS * 86400000).toISOString(),
        orphan = "(s.reviewer_id IS NULL OR rv.id IS NULL OR rv.role NOT IN ('reviewer','admin'))",
        mine = admin ? '1=1' : 's.reviewer_id=?';
      const counts = await db
        .prepare(
          `SELECT COUNT(*) AS total,COALESCE(SUM(r.id IS NULL),0) AS pending,COALESCE(SUM(r.id IS NULL AND ${orphan}),0) AS unassigned,COALESCE(SUM(r.id IS NULL AND s.reviewer_id=?),0) AS mine,COALESCE(SUM(r.id IS NULL AND s.created<=? AND ${mine}),0) AS late FROM pilot_submissions s LEFT JOIN pilot_members rv ON rv.id=s.reviewer_id LEFT JOIN pilot_reviews r ON r.submission_id=s.id WHERE ${visible}`
        )
        .bind(uid, late, ...(admin ? [] : [uid]), ...visibleArgs)
        .first();
      return reply({ rows: list, counts, more: rows.results.length === PAGE });
    }
    if (op === 'submit' && method === 'POST') {
      const caseId = url.searchParams.get('case'),
        c = catalog.find(c => c.id === caseId);
      if (!c) fail('Vaka bulunamadı.');
      if (url.searchParams.get('version') !== c.version) fail('Vaka sürümü değişti. Sayfayı yenile.');
      if (url.searchParams.get('confirmed') !== 'yes') fail('Numaralı yanıt düzenini onayla.');
      const requestId = url.searchParams.get('request');
      if (
        requestId &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)
      )
        fail('Teslim kodu geçersiz.');
      if (requestId) {
        const prior = await db
          .prepare('SELECT id,case_id,version,name,created FROM pilot_submissions WHERE id=? AND user_id=?')
          .bind(requestId, uid)
          .first();
        if (prior) {
          if (
            prior.case_id !== c.id ||
            prior.version !== c.version ||
            prior.name !== url.searchParams.get('name')
          )
            fail('Bu teslim kodu başka bir dosya için kullanıldı.', 409);
          return reply({ id: prior.id, created: prior.created, repeated: true });
        }
      }
      const count = await db
        .prepare(
          'SELECT COUNT(*) AS count,COALESCE(SUM(size),0) AS size FROM pilot_submissions WHERE user_id=?'
        )
        .bind(uid)
        .first();
      if (count.count >= 100 || count.size >= 250 * 1024 * 1024)
        fail('Pilot teslim kotan doldu. Yöneticiyle görüş.', 429);
      const name = text(url.searchParams.get('name'), 180).replace(/[\x00-\x1f/\\]/g, '_'),
        parent = url.searchParams.get('parent') || null,
        note = (url.searchParams.get('note') || '').trim();
      if (note.length > 2000) fail('Revizyon notu çok uzun.');
      if (parent) {
        const original = await db
          .prepare('SELECT id FROM pilot_submissions WHERE id=? AND user_id=? AND case_id=? AND version=?')
          .bind(parent, uid, c.id, c.version)
          .first();
        if (!original || !note) fail('Revizyon için önceki teslimi ve değişiklik notunu seç.');
      }
      const bytes = await bounded(request, MAX);
      let mime;
      try {
        mime = validateFile(bytes, name);
      } catch (e) {
        if (e.status) throw e;
        fail('Dosya okunamıyor. Word/Excel üzerinden yeniden kaydedip dene.');
      }
      if (count.size + bytes.length > 250 * 1024 * 1024) fail('Pilot dosya kotası aşıldı.', 413);
      const id = requestId || crypto.randomUUID(),
        fileKey = `pilot/${uid}/${id}/${crypto.randomUUID()}`;
      await env.BUCKET.put(fileKey, bytes, { httpMetadata: { contentType: mime } });
      try {
        await db
          .prepare(
            'INSERT INTO pilot_submissions(id,user_id,case_id,version,name,file_key,size,mime,created,parent_id,revision_note,outputs) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM pilot_submissions WHERE user_id=?)<100 AND (SELECT COALESCE(SUM(size),0) FROM pilot_submissions WHERE user_id=?)+?<=262144000'
          )
          .bind(
            id,
            uid,
            c.id,
            c.version,
            name,
            fileKey,
            bytes.length,
            mime,
            now,
            parent,
            note,
            JSON.stringify(c.outputs),
            uid,
            uid,
            bytes.length
          )
          .run()
          .then(result => {
            if (result.meta.changes !== 1) fail('Pilot teslim kotan doldu.', 429);
          });
      } catch (e) {
        await env.BUCKET.delete(fileKey);
        const existing =
          requestId &&
          (await db
            .prepare('SELECT id,created FROM pilot_submissions WHERE id=? AND user_id=?')
            .bind(requestId, uid)
            .first());
        if (existing) return reply({ id: existing.id, created: existing.created, repeated: true });
        throw e;
      }
      return reply({ id, created: now }, 201);
    }
    // Aday yanlış dosyasını değerlendirme başlamadan geri çeker (ADY-06). Yalnız teslimin sahibi; yönetici dahil başkası çekemez.
    if (op === 'withdraw' && method === 'POST') {
      const b = await json(request),
        row = await db
          .prepare('SELECT * FROM pilot_submissions WHERE id=? AND user_id=?')
          .bind(text(b.id, 100), uid)
          .first();
      if (!row) fail('Teslim bulunamadı.', 404);
      const state = await db
        .prepare(
          'SELECT EXISTS(SELECT 1 FROM pilot_reviews WHERE submission_id=?1) AS reviewed,EXISTS(SELECT 1 FROM pilot_review_drafts WHERE submission_id=?1) AS started,EXISTS(SELECT 1 FROM pilot_submissions WHERE parent_id=?1) AS revised'
        )
        .bind(row.id)
        .first();
      if (state.reviewed) fail('Bu teslime geri bildirim verildi; geri çekilemez. Revizyon gönder.', 409);
      if (state.started)
        fail(
          'Değerlendirici bu teslim üzerinde çalışmaya başladı; geri çekilemez. Revizyon gönder.',
          409,
          'review_started'
        );
      if (state.revised) fail('Bu teslimin revizyonu var. Önce son revizyonu geri çek.', 409);
      const traceId = crypto.randomUUID();
      await db
        .prepare(
          'INSERT INTO pilot_withdrawals(id,submission_id,user_id,case_id,version,reviewer_id,submitted,created) VALUES (?,?,?,?,?,?,?,?)'
        )
        .bind(traceId, row.id, uid, row.case_id, row.version, row.reviewer_id, row.created, now)
        .run();
      // Koşullar silme sorgusunda yeniden bakılır: tam bu sırada taslak ya da revizyon gelmiş olabilir.
      const gone = await db
        .prepare(
          'DELETE FROM pilot_submissions WHERE id=?1 AND user_id=?2 AND NOT EXISTS(SELECT 1 FROM pilot_reviews WHERE submission_id=?1) AND NOT EXISTS(SELECT 1 FROM pilot_review_drafts WHERE submission_id=?1) AND NOT EXISTS(SELECT 1 FROM pilot_submissions c WHERE c.parent_id=?1)'
        )
        .bind(row.id, uid)
        .run();
      if (gone.meta.changes !== 1) {
        await db.prepare('DELETE FROM pilot_withdrawals WHERE id=?').bind(traceId).run();
        fail('Teslimin durumu bu sırada değişti. Teslimleri yenileyip tekrar bak.', 409);
      }
      await db
        .prepare('DELETE FROM pilot_file_work WHERE submission_id=? AND user_id=?')
        .bind(row.id, uid)
        .run();
      let fileDeleted = true;
      try {
        await env.BUCKET.delete(row.file_key);
      } catch {
        fileDeleted = false;
        console.error('Withdrawn file could not be deleted', row.id);
      }
      return reply({ ok: true, fileDeleted });
    }
    if (op === 'withdrawals' && method === 'GET') {
      if (!admin) fail('Yetkin yok.', 403);
      const rows = await db
        .prepare(
          "SELECT w.submission_id,m.email,w.case_id,w.version,w.submitted,w.created FROM pilot_withdrawals w JOIN pilot_members m ON m.id=w.user_id WHERE w.user_id LIKE '%' || ? ORDER BY w.created DESC LIMIT 200"
        )
        .bind(scope)
        .all();
      return reply(rows.results);
    }
    if (op === 'file' && method === 'GET') {
      const row = await db
        .prepare("SELECT * FROM pilot_submissions WHERE id=? AND user_id LIKE '%' || ?")
        .bind(text(url.searchParams.get('id'), 100), scope)
        .first();
      if (!(await fileAccess(db, member, row))) fail('Dosya bulunamadı.', 404);
      const file = await env.BUCKET.get(row.file_key);
      if (!file) fail('Dosya bulunamadı.', 404);
      const blind = await hidden(row),
        downloadName = blind
          ? maskedName(row.name).replace(
              'teslim.',
              'teslim-' + (await pseudonym(await loadPseudonymKey(db), row.user_id)) + '.'
            )
          : row.name;
      // Kör değerlendirmede dosyanın özelliklerindeki yazar adı da gitmez; saklanan özgün dosya değişmez.
      const body = blind
        ? anonymizeFile(new Uint8Array(await new Response(file.body).arrayBuffer()), row.mime)
        : file.body;
      return new Response(body, {
        headers: {
          'Content-Type': row.mime,
          'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(downloadName).replaceAll("'", '%27')}`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    if (op === 'assign' && method === 'POST') {
      if (!admin) fail('Yetkin yok.', 403);
      const b = await json(request),
        target = await db
          .prepare(
            "SELECT id FROM pilot_members WHERE id=? AND role IN ('reviewer','admin') AND id LIKE '%' || ?"
          )
          .bind(text(b.reviewer, 200), scope)
          .first();
      if (!target) fail('Değerlendirici bulunamadı.');
      const sub = await db
        .prepare("SELECT id,user_id,reviewer_id FROM pilot_submissions WHERE id=? AND user_id LIKE '%' || ?")
        .bind(text(b.id, 100), scope)
        .first();
      if (!sub) fail('Teslim bulunamadı.', 404);
      // Teslimin sahibi kendi teslimine değerlendirici olamaz (yönetici de).
      if (sub.user_id === target.id)
        fail('Teslimin sahibi kendi teslimine değerlendirici atanamaz.', 400, 'own_submission');
      const has = await db.prepare('SELECT id FROM pilot_reviews WHERE submission_id=?').bind(sub.id).first();
      if (has) fail('Geri bildirim verilmiş teslimin değerlendiricisi değiştirilemez.');
      if (sub.reviewer_id === target.id) return reply({ ok: true });
      const moved = await db
        .prepare("UPDATE pilot_submissions SET reviewer_id=? WHERE id=? AND user_id LIKE '%' || ?")
        .bind(target.id, sub.id, scope)
        .run();
      if (!moved.meta.changes) fail('Teslim bulunamadı.', 404);
      await logAssignment(sub.id, target.id, sub.reviewer_id);
      return reply({ ok: true });
    }
    if (op === 'review' && method === 'POST') {
      const b = await json(request),
        row = await db
          .prepare("SELECT * FROM pilot_submissions WHERE id=? AND user_id LIKE '%' || ?")
          .bind(text(b.id, 100), scope)
          .first();
      await reviewGate(row);
      const outputs = JSON.parse(row.outputs);
      if (!Array.isArray(b.items) || b.items.length !== outputs.length)
        fail('Her çıktı için geri bildirim yaz.');
      // Ölçüt seviyeleri: yeni arayüz her zaman gönderir; eski istemcilerle uyum için alan yoksa kabul edilir.
      let criteria;
      try {
        criteria =
          b.criteria === undefined
            ? undefined
            : validateCriteria(b.criteria, rubricFor(reviewCatalog, row.case_id, row.version), {
                publish: true,
              });
      } catch (err) {
        fail(err.message);
      }
      const feedback = {
        summary: text(b.summary),
        items: b.items.map((i, n) => ({
          output: outputs[n],
          observation: text(i.observation),
          evidence: text(i.evidence),
          next: text(i.next),
        })),
        ...(criteria ? { criteria } : {}),
      };
      try {
        const published = await db
          .prepare(
            'INSERT INTO pilot_reviews(id,submission_id,reviewer_id,payload,created) SELECT ?1,?2,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM pilot_submissions WHERE id=?2)'
          )
          .bind(crypto.randomUUID(), row.id, uid, JSON.stringify(feedback), now)
          .run();
        if (published.meta.changes !== 1)
          fail('Aday bu teslimi geri çekti. Teslimleri yenile.', 409, 'withdrawn');
        // Yönetici atanmamış teslimi değerlendirdiyse atama da ona yazılır: değerlendiren ile atanan aynı kişi kalır.
        if (!row.reviewer_id) {
          await db
            .prepare('UPDATE pilot_submissions SET reviewer_id=? WHERE id=? AND reviewer_id IS NULL')
            .bind(uid, row.id)
            .run();
          await logAssignment(row.id, uid, null);
        }
      } catch (e) {
        if (/UNIQUE/.test(e.message)) fail('Bu teslim zaten değerlendirildi.', 409);
        throw e;
      }
      return reply({ ok: true }, 201);
    }
    fail('İşlem bulunamadı.', 404);
  } catch (e) {
    if (!e.status) console.error('Pilot service failed', e.name);
    return reply(
      {
        error: e.status ? e.message : 'İşlem tamamlanamadı. Kaydını koruyup tekrar dene.',
        ...(e.status && typeof e.code === 'string' ? { code: e.code } : {}),
      },
      e.status || 500
    );
  }
}
