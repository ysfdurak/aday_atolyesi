// Hesaba otomatik kayıt (isteğe bağlı).
// Kullanıcı bir kez açtığında bu cihazdaki hazırlık kaydı, değiştiğinde hesaba gönderilir.
// Çakışma güvenliği: sunucudaki kayıt sürümü bu cihazın bildiği sürümden farklıysa
// (başka cihazda kayıt yapıldıysa) üzerine yazılmaz; otomatik kayıt durur ve kullanıcıya sorulur.
// Elle kayıt ve otomatik kaydı açma da aynı yoldan (push) geçer: bilinmeyen sürüm sorulur,
// boş cihaz dolu hesabın yerine geçmez, başka hesapla yapılmış çalışma bu hesaba gönderilmez.
// İlke: cihazdaki çalışmanın sahibi ya da girişli hesabın kimliği kesin değilse hiçbir şey kendiliğinden
// gönderilmez, sorulur. Otomatik kayıt onayı cihaza değil hesaba (owner) bağlıdır; sunucu da gelen kaydın
// girişli hesap için hazırlandığını (userId) ayrıca doğrular.
(function (root) {
  'use strict';
  const KEY = 'aa-autosync-v1',
    INTERVAL = 2 * 60 * 1000;
  const CAKISMA =
    'Başka bir cihazda daha yeni bir kayıt var. Otomatik kayıt durduruldu; Hesabım ekranından kaydı yükle veya bu cihazdakini gönder.';
  let busy = false,
    lastError = '';

  function settings() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || { on: false };
    } catch {
      return { on: false };
    }
  }
  function store(next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* depolama kapalıysa otomatik kayıt kullanılamaz */
    }
    root.dispatchEvent(new Event('account-sync'));
  }
  // Hesaba gönderilecek kayıt: CV metni ve Mizaç yanıtları hiçbir zaman gönderilmez.
  function hazirla() {
    const AA = root.AA;
    const values = AA.records(localStorage);
    AA.deviceOnly.forEach(k => delete values[k]);
    if (!values[AA.KEY]) values[AA.KEY] = JSON.stringify(AA.blank());
    const st = JSON.parse(values[AA.KEY]);
    st.cv = {};
    values[AA.KEY] = JSON.stringify(st);
    return { schema: 'aday-atolyesi-backup-v1', values };
  }
  function payload() {
    const out = hazirla();
    root.AA.validateBackup(out);
    return out;
  }
  // Vaka çalışmasını denetlemek için vakaların tam metni gerekir; açılış ekranı yalnız özetini indirir. Tam metin ancak
  // gönderilecek bir değişiklik varsa ve kayıtta vaka çalışması varsa iner.
  async function gonderilecek() {
    const st = JSON.parse(hazirla().values[root.AA.KEY]);
    if (Object.keys(st.assessments || {}).length) await root.CaseContent?.load?.();
    return payload();
  }
  function fingerprint(p) {
    // Küçük, kararlı bir özet: yalnız değişiklik olup olmadığını anlamak için.
    const s = JSON.stringify(p.values);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(36) + ':' + s.length;
  }
  async function call(method, body) {
    let r;
    try {
      r = await fetch('/api/pilot?op=save', {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw Error('Bağlantı kurulamadı. Çalışman bu cihazda duruyor; tekrar dene.');
    }
    const b = await r.json().catch(() => null);
    if (!r.ok || !b)
      throw Object.assign(Error(b?.error || 'Sunucudan yanıt alınamadı. Tekrar dene.'), {
        status: r.status,
        code: b?.code,
      });
    return b;
  }
  const uid = () => root.PilotProgress?.userId?.() || null;
  const deviceHasWork = () => root.AA.hasWork(root.AA.records(localStorage));
  /** Cihazdaki çalışmanın bu hesapla ilişkisi: mine, other (başka hesap) ya da unknown (girişsiz veya eski sürüm). */
  function ownership(id = uid()) {
    const { owner } = settings();
    if (!id || !deviceHasWork() || owner === id) return 'mine';
    return owner ? 'other' : 'unknown';
  }
  const foreign = id => ownership(id) === 'other';
  const isOn = () => {
    const s = settings();
    return !!s.on && !!s.owner && s.owner === uid();
  };
  // Boş cihazda bundan sonraki çalışma girişli kullanıcınındır. Dolu cihazın sahibi tahmin edilmez.
  function claim() {
    const s = settings(),
      id = uid();
    if (root.PilotProgress?.status() === 'guest') {
      // Çıkış yapılmış boş cihazda girişsiz başlanan çalışma önceki hesaba yazılmasın.
      if (s.owner && !deviceHasWork()) store({ on: false });
      return;
    }
    if (!id || s.owner === id) return;
    if (!deviceHasWork()) {
      lastError = '';
      store({ on: false, owner: id });
    } else if (!s.owner && s.on) {
      lastError =
        'Otomatik kayıt durduruldu: bu cihazdaki çalışmanın hangi hesaba ait olduğu bilinmiyor. Seninse otomatik kaydı yeniden aç.';
      store({ on: false });
    }
  }
  /** Yükleme sonrası bu cihazın bildiği sürümü ve sahibini yazar. Onay başka hesabınsa kapanır. */
  function remember(server) {
    const s = settings();
    let hash;
    try {
      hash = fingerprint(hazirla());
    } catch {
      /* geçersiz yerel kayıt: bir sonraki denemede yeniden hesaplanır */
    }
    lastError = '';
    known({ on: !!s.on && s.owner === server.userId, owner: server.userId, hash }, server);
  }
  function known(next, server) {
    root.PilotProgress?.noteSave?.(next.owner, server);
    store({ ...next, revision: server.revision, at: new Date().toISOString() });
  }
  /** Cihazdaki kayıtlar silindiğinde: sonraki çalışma yeni sahibine yazılır. */
  function reset() {
    lastError = '';
    store({ on: false });
    claim();
  }
  /** Kullanıcı kendi yedeğini yüklediğinde: kayıt artık girişli hesabındır. */
  function adopt() {
    const s = settings(),
      id = uid();
    if (id && s.owner !== id) store({ on: false, owner: id });
    else if (!id && s.owner) store({ on: false });
  }
  // Yanıtı kaybolan bir gönderimden sonra hesaptaki kayıt bu cihazın kendi kaydı olabilir.
  const ours = (server, hash) =>
    !!server.payload && [hash, ...(settings().pending || [])].includes(fingerprint(server.payload));
  async function send(p, revision, id) {
    // Yanıtı gelmeyen gönderimler; başarılı kayıtta liste silinir.
    const now = settings();
    store({ ...now, pending: [...(now.pending || []), fingerprint(p)].slice(-5) });
    return call('PUT', { revision, userId: id, payload: p });
  }
  /**
   * Bu cihazdaki kaydı hesaba yazar. ask(server, 'owner') sahibi bilinmeyen çalışmayı, ask(server, 'replace')
   * hesaptaki bilinmeyen kaydı sorar; olumsuz yanıtta null döner ve hiçbir şey gönderilmez.
   * expected: ekranda görünen hesabın kimliği. turnOn: otomatik kayıt onayı bu işlemle veriliyor.
   */
  async function push(ask, expected = uid(), turnOn = false) {
    while (busy) await new Promise(done => setTimeout(done, 50));
    busy = true;
    try {
      const server = await call('GET'),
        id = server.userId;
      if (!id || (expected && expected !== id))
        throw Error('Girişli hesap doğrulanamadı ya da değişti; hiçbir şey gönderilmedi. Sayfayı yenile.');
      if (ownership(id) === 'other')
        throw Error(
          'Bu cihazdaki çalışma başka bir hesapla yapılmış; bu hesaba gönderilmedi. Kendi çalışmansa Hedef ve kayıtlar ekranından yedeğini indirip geri yükle, değilse cihazdaki kayıtları sil.'
        );
      const p = await gonderilecek(),
        hash = fingerprint(p),
        full = root.AA.hasWork(server.payload?.values);
      if (!root.AA.hasWork(p.values)) {
        if (full)
          throw Error(
            'Bu cihazda hesaba kaydedilecek çalışma yok; ' +
              root.AA.when(server.updated) +
              ' tarihli hesap kaydın korundu. Önce “Hesabımdaki çalışmayı bu cihaza yükle” düğmesini kullan.'
          );
        if (!turnOn)
          throw Error(
            'Hesaba gönderilecek çalışma yok. CV metni ve Mizaç yanıtları yalnız bu cihazda kalır.'
          );
      }
      if (ownership(id) === 'unknown') {
        if (!(await ask?.(server, 'owner'))) return null;
        store({ on: false, owner: id });
      }
      const s = settings(),
        on = turnOn || (!!s.on && s.owner === id);
      if (!root.AA.hasWork(p.values)) {
        lastError = '';
        store({ on, owner: id, revision: server.revision });
        return server.revision;
      }
      const mine = ours(server, hash);
      if (full && !mine && server.revision !== s.revision && !(await ask?.(server, 'replace'))) return null;
      const saved =
        server.payload && fingerprint(server.payload) === hash
          ? server
          : await send(p, server.revision || 0, id);
      lastError = '';
      known({ on, owner: id, hash }, saved);
      return saved.revision;
    } finally {
      busy = false;
    }
  }
  /** Otomatik kaydı açar; açılıştaki ilk kayıt da push kurallarına uyar. */
  const enable = (ask, expected) => push(ask, expected, true);
  function disable() {
    lastError = '';
    store({ ...settings(), on: false, cakisma: undefined });
  }
  function fail(message) {
    if (message === lastError) return;
    lastError = message;
    root.dispatchEvent(new Event('account-sync'));
  }
  async function tick() {
    const s = settings(),
      id = uid();
    if (!s.on || busy || root.AA_STATIC) return;
    if (root.PilotProgress?.status() !== 'ready') return;
    if (!id || s.owner !== id) return;
    let p, hash;
    busy = true;
    try {
      p = hazirla();
      hash = fingerprint(p);
      if (hash === s.hash || !root.AA.hasWork(p.values)) {
        busy = false;
        return fail('');
      }
      p = await gonderilecek();
      hash = fingerprint(p);
    } catch (err) {
      // Hazırlanamayan kayıt gitmez: ekran bunu söyler, "açık" demez.
      busy = false;
      console.error(err);
      fail(
        'Otomatik kayıt yapılamıyor: ' +
          (err.name === 'Error' ? err.message : 'Kayıt okunamadı.') +
          ' Çalışman bu cihazda duruyor; yedeğini indir.'
      );
      return;
    }
    // Vaka metni inerken hesap değişmiş ya da otomatik kayıt kapatılmış olabilir.
    if (uid() !== id || !isOn()) {
      busy = false;
      return;
    }
    // Yanıt beklenirken kullanıcı ayarı kapatmış ya da cihazı silmiş olabilir; o seçim korunur.
    const done = saved => {
      const now = settings();
      lastError = '';
      if (now.owner === id) known({ on: !!now.on, owner: id, hash }, saved);
    };
    try {
      done(await send(p, s.revision || 0, id));
    } catch (err) {
      let stop = err.status === 409 ? err : null;
      if (stop && stop.code !== 'account') {
        // Çakışma gerçekten başka cihazdan mı, yoksa yanıtı kaybolan kendi gönderimimizden mi?
        try {
          const server = await call('GET');
          if (server.userId === id && (!server.payload || ours(server, hash))) {
            done(
              server.payload && fingerprint(server.payload) === hash
                ? server
                : await send(p, server.revision || 0, id)
            );
            stop = null;
          }
        } catch {
          /* ikinci deneme de olmadı: aşağıda durdurulur ve sorulur */
        }
      }
      if (stop?.code === 'account')
        lastError = 'Bu tarayıcıda başka hesaba geçilmiş; otomatik kayıt gönderilmedi. Sayfayı yenile.';
      else if (stop) {
        lastError = CAKISMA;
        if (settings().owner === id) store({ ...settings(), on: false, cakisma: true });
      } else if (err.status !== 409)
        lastError =
          err.status >= 400 && err.status < 500
            ? 'Otomatik kayıt gönderilemedi: ' + err.message + ' Çalışman bu cihazda duruyor.'
            : 'Son otomatik kayıt gönderilemedi; bağlantı gelince yeniden denenecek.';
      root.dispatchEvent(new Event('account-sync'));
    } finally {
      busy = false;
    }
  }
  // Çakışma nedeni cihazda durur: sayfa yenilenince de söylenir, kayıt yapılınca ya da kapatılınca kalkar.
  const sonHata = () => lastError || (settings().cakisma && settings().owner === uid() ? CAKISMA : '');
  function label() {
    const s = settings();
    if (sonHata()) return sonHata();
    if (!isOn()) return 'Otomatik kayıt kapalı.';
    return s.at
      ? 'Otomatik kayıt açık · son gönderim ' +
          new Date(s.at).toLocaleTimeString('tr-TR', {
            timeZone: 'Europe/Istanbul',
            hour: '2-digit',
            minute: '2-digit',
          })
      : 'Otomatik kayıt açık.';
  }
  setInterval(tick, INTERVAL);
  root.addEventListener('pilot-progress', () => {
    claim();
    tick();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tick();
  });
  root.AccountSync = {
    enable,
    disable,
    push,
    remember,
    tick,
    label,
    settings,
    payload,
    foreign,
    ownership,
    isOn,
    error: sonHata,
    deviceHasWork,
    reset,
    adopt,
  };
})(window);
