// Hesaba otomatik kayıt (isteğe bağlı).
// Kullanıcı bir kez açtığında bu cihazdaki hazırlık kaydı, değiştiğinde hesaba gönderilir.
// Çakışma güvenliği: sunucudaki kayıt sürümü bu cihazın bildiği sürümden farklıysa
// (başka cihazda kayıt yapıldıysa) üzerine yazılmaz; otomatik kayıt durur ve kullanıcıya sorulur.
// Elle kayıt ve otomatik kaydı açma da aynı yoldan (push) geçer: bilinmeyen sürüm sorulur,
// boş cihaz dolu hesabın yerine geçmez, başka hesapla yapılmış çalışma bu hesaba gönderilmez.
(function (root) {
  'use strict';
  const KEY = 'aa-autosync-v1',
    INTERVAL = 2 * 60 * 1000;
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
  function payload() {
    const AA = root.AA;
    const values = AA.records(localStorage);
    AA.deviceOnly.forEach(k => delete values[k]);
    if (!values[AA.KEY]) values[AA.KEY] = JSON.stringify(AA.blank());
    const st = JSON.parse(values[AA.KEY]);
    st.cv = {};
    values[AA.KEY] = JSON.stringify(st);
    const out = { schema: 'aday-atolyesi-backup-v1', values };
    AA.validateBackup(out);
    return out;
  }
  function fingerprint(p) {
    // Küçük, kararlı bir özet: yalnız değişiklik olup olmadığını anlamak için.
    const s = JSON.stringify(p.values);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(36) + ':' + s.length;
  }
  async function call(method, body) {
    const r = await fetch('/api/pilot?op=save', {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(b.error || 'Kayıt gönderilemedi.'), { status: r.status });
    return b;
  }
  /** Manuel kayıt veya yükleme sonrası bu cihazın bildiği sürümü günceller. */
  function remember(revision) {
    const s = settings();
    let hash = s.hash;
    try {
      hash = fingerprint(payload());
    } catch {
      /* geçersiz yerel kayıt: bir sonraki denemede yeniden hesaplanır */
    }
    store({ ...s, revision, hash, owner: uid() || s.owner, at: new Date().toISOString() });
  }
  const uid = () => root.PilotProgress?.userId?.() || null;
  const deviceHasWork = () => root.AA.hasWork(root.AA.records(localStorage));
  /** Bu cihazdaki çalışma başka bir hesapla girişliyken mi yapıldı? */
  const foreign = () => {
    const { owner } = settings(),
      id = uid();
    return !!owner && !!id && owner !== id && deviceHasWork();
  };
  // Girişli kullanıcı bu cihazdaki çalışmanın sahibi olarak yazılır; dolu ve sahibi belli kayda dokunulmaz.
  function claim() {
    const s = settings(),
      id = uid();
    if (!id || s.owner === id || foreign()) return;
    store(s.owner ? { on: false, owner: id } : { ...s, owner: id });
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
  /**
   * Bu cihazdaki kaydı hesaba yazar. Hesapta bu cihazın bilmediği bir kayıt varsa ask(server) sorulur;
   * olumsuz yanıtta null döner ve hiçbir şey gönderilmez.
   */
  async function push(ask, on = settings().on) {
    if (foreign())
      throw Error(
        'Bu cihazdaki çalışma başka bir hesapla yapılmış; bu hesaba gönderilmedi. Kendi çalışmansa Hedef ve kayıtlar ekranından yedeğini indirip geri yükle, değilse cihazdaki kayıtları sil.'
      );
    const server = await call('GET'),
      p = payload(),
      full = root.AA.hasWork(server.payload?.values);
    if (full && !root.AA.hasWork(p.values))
      throw Error(
        'Bu cihazda hesaba kaydedilecek çalışma yok; ' +
          root.AA.when(server.updated) +
          ' tarihli hesap kaydın korundu. Önce “Hesabımdaki çalışmayı bu cihaza yükle” düğmesini kullan.'
      );
    if (full && server.revision !== settings().revision && !(await ask?.(server))) return null;
    const saved = await call('PUT', { revision: server.revision || 0, payload: p });
    lastError = '';
    store({
      on,
      revision: saved.revision,
      hash: fingerprint(p),
      owner: uid() || settings().owner,
      at: new Date().toISOString(),
    });
    return saved.revision;
  }
  /** Otomatik kaydı açar; açılıştaki ilk kayıt da push kurallarına uyar. */
  const enable = ask => push(ask, true);
  function disable() {
    store({ ...settings(), on: false });
  }
  async function tick() {
    const s = settings();
    if (!s.on || busy || root.AA_STATIC) return;
    if (root.PilotProgress?.status() !== 'ready') return;
    if (foreign()) return;
    let p;
    try {
      p = payload();
    } catch {
      return;
    }
    const hash = fingerprint(p);
    if (hash === s.hash || !root.AA.hasWork(p.values)) return;
    busy = true;
    try {
      const saved = await call('PUT', { revision: s.revision || 0, payload: p });
      lastError = '';
      store({ ...s, revision: saved.revision, hash, at: new Date().toISOString() });
    } catch (err) {
      if (err.status === 409) {
        lastError =
          'Başka bir cihazda daha yeni bir kayıt var. Otomatik kayıt durduruldu; Hesabım ekranından kaydı yükle veya bu cihazdakini gönder.';
        store({ ...s, on: false });
      } else lastError = 'Son otomatik kayıt gönderilemedi; bağlantı gelince yeniden denenecek.';
      root.dispatchEvent(new Event('account-sync'));
    } finally {
      busy = false;
    }
  }
  function label() {
    const s = settings();
    if (lastError) return lastError;
    if (!s.on) return 'Otomatik kayıt kapalı.';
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
    deviceHasWork,
    reset,
    adopt,
  };
})(window);
