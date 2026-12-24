(function (root) {
  'use strict';
  let me = null,
    rows = [],
    members = [], // atama kutusu: bütün değerlendirici ve yöneticiler
    people = [], // Pilot kullanıcıları listesinin yüklenen kısmı
    peopleTotal = 0,
    peopleSearch = '',
    counts = null, // kuyruk sayaçları sunucudan (aday için yok)
    loaded = 0,
    busy = false,
    bindTicket = 0;
  let queueSearch = '',
    queueStatus = 'all';
  const e = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const api = async (op, body, method) => {
    const ctrl = new AbortController(),
      timer = setTimeout(() => ctrl.abort(), 15000);
    let r;
    try {
      r = await fetch('/api/pilot?op=' + op, {
        signal: ctrl.signal,
        method: method || (body ? 'POST' : 'GET'),
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw Error('Bağlantı kurulamadı. Yazdıkların ekranda korunuyor; tekrar dene.');
    } finally {
      clearTimeout(timer);
    }
    let b;
    try {
      b = await r.json();
    } catch {
      throw Error('Sunucu yanıtı okunamadı. Tekrar dene.');
    }
    if (!r.ok) throw Object.assign(Error(b.error || 'İşlem tamamlanamadı.'), { status: r.status });
    return b;
  };
  const STATIC_NOTE =
    'Bu sürüm sunucusuz çalışan statik bir demodur. Hazırlık planı, atölyeler, vaka çalışmaları ve mülakat hazırlığı açıktır; çalışmaların bu tarayıcıda saklanır. Sunucu gerektiren hesap, dosya teslimi, İK değerlendirmesi ve otomatik hesap kaydı bu sürümde kapalıdır.';
  const view = () =>
    `<div id="pilot-hero"><span class="eyebrow">Davetli pilot / Hesap ve teslim</span><h1>Çalışmanı koru.<br><em>Geri bildirimle ilerle.</em></h1><p class="muted">Buradaki hesap işlemleri ve dosyalar sunucuda saklanır. Atölyelerdeki çalışma kayıtları cihazında devam eder; aşağıdan hesabına kaydedebilir veya başka cihazdaki kaydını yükleyebilirsin. Yapay zekâya gönderim yapılmaz. Dosya teslimlerin, geri bildirimlerin ve gelişim adımların hazırlık planına yansır.</p></div><div id="pilot-message" role="status" aria-live="polite"></div><div id="pilot-content"><p>Hesap kontrol ediliyor…</p></div>`;
  function message(s) {
    const n = document.getElementById('pilot-message');
    if (n) n.textContent = s;
  }
  function feedback(r) {
    if (!r.feedback) return '<span class="tag">Geri bildirim bekleniyor</span>';
    return `<details><summary>Geri bildirimi incele · ${e(AA.day(r.reviewed))}</summary>${root.ReviewUI.feedback(r.feedback)}</details>`;
  }
  /** Geri çekme düğmesi: kendi teslimi, geri bildirim verilmemiş ve üstüne revizyon gönderilmemiş. Başlamış değerlendirmeyi sunucu bilir. */
  const canWithdraw = r => r.user_id === me.user.id && !r.feedback && !rows.some(n => n.parent_id === r.id);
  // Değerlendirici ve yönetici aday metinleri yerine kendi işlerine uygun bir başlık görür.
  function heroFor(role) {
    const hero = document.getElementById('pilot-hero');
    if (!hero || role === 'candidate') return;
    hero.innerHTML =
      role === 'admin'
        ? '<span class="eyebrow">Pilot yönetimi</span><h1>Teslimleri ata.<br><em>Süreyi izle.</em></h1><p class="muted">Bekleyen teslimleri değerlendiricilere dağıt, hedef süreyi aşanları gör ve kör değerlendirmeyi yönet. Kendi hazırlık kayıtların aşağıda ayrı bölümde.</p>'
        : '<span class="eyebrow">Değerlendirici çalışma alanı</span><h1>Teslimi incele.<br><em>Ölçütle geri bildir.</em></h1><p class="muted">Sana atanan teslimler en eskiden başlayarak sıralanır. Dosyayı ekranda aç, her ölçüt için seviye seç ve çıktı bazında dayanaklı not yaz.</p>';
    const top = document.querySelector('.main .top span');
    if (top) top.textContent = role === 'admin' ? 'Pilot yöneticisi' : 'Değerlendirici';
  }
  function draw() {
    const n = document.getElementById('pilot-content');
    if (!n || !me) return;
    const canReview = ['reviewer', 'admin'].includes(me.user.role),
      admin = me.user.role === 'admin';
    heroFor(me.user.role);
    const list = canReview ? root.ReviewUI.sortQueue(rows) : rows,
      pending = rows.filter(r => !r.feedback),
      unassigned = pending.filter(r => root.ReviewUI.needsReviewer(r)),
      mine = pending.filter(r => r.reviewer_id === me.user.id),
      late = (admin ? pending : mine).filter(r => root.ReviewUI.ageDays(r) >= root.ReviewUI.TARGET_DAYS),
      say = counts || {
        total: rows.length,
        pending: pending.length,
        mine: mine.length,
        late: late.length,
        unassigned: unassigned.length,
      },
      missing = say.total - rows.length;
    const vitrinNote = me.vitrin
      ? `<div class="static-banner vitrin-note" role="note"><b>Canlı demo · ${e({ candidate: 'Aday', reviewer: 'İK değerlendiricisi', admin: 'Pilot yöneticisi' }[me.user.role] || '')} olarak girişlisin.</b> Bu alan sana özel: üç rol de bu tarayıcıya ait; başka ziyaretçiler kayıtlarını görmez. Teslim için hazır kurgusal örnek dosyalar kullanılır, kendi dosyan yüklenmez. Bütün kayıtlar her gece 03.00'te (TSİ) silinir. <a href="/signin-with-chatgpt" target="_top">Rolü değiştir</a></div>`
      : '';
    n.innerHTML = `${vitrinNote}${canReview ? `<section class="card"><div class="sectionhead"><h2>${e(me.user.email)}</h2><a class="btn" href="/signout-with-chatgpt?return_to=%2Fworkspace.html%23pilot" target="_top">Çıkış yap</a></div><p>Atanmış teslimleri aşağıdan incele. Kendi hazırlık araçlarını istersen açabilirsin.</p><p><a class="btn" href="#kalibrasyon">Değerlendirici kalibrasyonu ↗</a> <span class="muted">İki değerlendirici aynı sentetik teslimi puanlar; fark hangi ölçütten geliyor görürsün.</span></p></section><details class="pilot-personal"><summary>Kendi hazırlık kayıtlarım ve dosya teslimim</summary>` : ''}<section class="card"><div class="sectionhead"><h2>${e(me.user.email)}</h2><a class="btn" href="/signout-with-chatgpt?return_to=%2Fworkspace.html%23pilot" target="_top">Çıkış yap</a></div><p>Hesap türü: ${e({ admin: 'Yönetici', reviewer: 'Değerlendirici', candidate: 'Aday' }[me.user.role])}</p><p class="muted">Pilot kotası: ${me.maxFiles} dosya · toplam ${Math.round(me.maxStorageBytes / 1048576)} MB. Dosya başına 10 MB.</p><div class="note" id="pilot-foreign" role="note" hidden><span id="pilot-foreign-text"></span> <button type="button" class="danger" id="pilot-foreign-clear">Cihazdaki çalışmayı sil</button></div><h3>Hazırlık kaydım</h3><p>Hedef, deneyim örnekleri, vaka, Zihin Parkuru ve Rol Atölyesi kayıtları dahil edilir. CV metni ve Mizaç yanıtları dahil edilmez; yalnız bu cihazda kalır. Hesaptan yükleme bu cihazdaki çalışma kayıtlarını değiştirir; önce mevcut yedeğini indir.</p><div class="actions"><button id="pilot-save">Bu cihazdaki çalışmayı hesabıma kaydet</button><button id="pilot-load">Hesabımdaki çalışmayı bu cihaza yükle</button><button id="pilot-account-export">Hesap kayıtlarımı indir</button><a class="btn" href="#settings">Cihaz yedeği indir</a></div><label class="check autosync"><input type="checkbox" id="pilot-autosync" ${root.AccountSync?.isOn() ? 'checked' : ''}> Bu cihazdaki çalışmayı hesabıma otomatik kaydet</label><p class="muted" id="pilot-autosync-status" aria-live="polite">${e(root.AccountSync?.label() || '')}</p><p class="muted">Açıkken değişiklikler birkaç dakikada bir gönderilir. Başka bir cihazda daha yeni kayıt varsa üzerine yazılmaz; otomatik kayıt durur ve sana sorulur.</p></section>
<section class="card" style="margin-top:20px"><h2>Vaka dosyamı teslim et</h2><p>Önce vaka belgelerini ve senden beklenen çıktıları incele. Yanıtlarını tek dosyada, çıktılarla aynı numaraları kullanarak hazırla.</p><form id="pilot-submit"><label class="field">Vaka<select name="case" id="pilot-case">${me.cases
      .filter(c => !me.vitrin || (me.vitrinCases || []).includes(c.id))
      .map(c => `<option value="${e(c.id)}">${e(c.title)}</option>`)
      .join(
        ''
      )}</select></label><div id="pilot-outputs"></div><label class="field">Teslim biçimi<select name="parent" id="pilot-parent"><option value="">Yeni çalışma</option></select></label><label class="field">Revizyonda neleri değiştirdin?<textarea name="note" maxlength="2000" rows="3"></textarea></label>${me.vitrin ? `<div class="note vitrin-file" role="note"><b>Teslim dosyası: hazır kurgusal örnek.</b> Canlı demoda kendi dosyanı yükleyemezsin; seçtiğin vakanın örnek cevabı gönderilir. <a href="#" id="pilot-sample-link" download>Örnek dosyayı indir</a><label class="field local-check">Kendi dosyanı yalnız bu tarayıcıda kontrol et (hiçbir yere gönderilmez) · PDF / DOCX / XLSX<input type="file" id="pilot-local-check" accept=".pdf,.docx,.xlsx"></label><div id="pilot-local-result" aria-live="polite"></div></div>` : `<label class="field">Tek yanıt dosyası · PDF / DOCX / XLSX · En fazla 10 MB<input name="file" type="file" accept=".pdf,.docx,.xlsx" required></label>`}<label class="check"><input name="confirmed" type="checkbox" required> Beklenen tüm çıktıları dosyamda aynı numaralarla yanıtladım.</label><p class="muted">Dosya biçimi ve boyutu kontrol edilir. Numaralı yanıtların içeriği insan tarafından incelenir. Şifresiz, makrosuz dosya kullan. Dosyanı sen, yönetici ve atanmış değerlendirici görebilir.</p><button class="primary">Dosyamı teslim et</button></form></section>
${canReview ? '</details>' : ''}${
      canReview
        ? `<section class="card queue-summary" style="margin-top:20px"><div class="stats"><div><strong>${admin ? say.pending : say.mine}</strong><span>${admin ? 'geri bildirim bekleyen teslim' : 'sana atanmış, bekleyen teslim'}</span></div><div><strong class="${say.late ? 'late-text' : ''}">${say.late}</strong><span>${root.ReviewUI.TARGET_DAYS} günlük hedefi aşan</span></div>${admin ? `<div><strong>${say.unassigned}</strong><span>atanmamış teslim</span></div>` : ''}</div>${
            me.blindReview && !admin
              ? '<p class="muted">Kör değerlendirme açık: değerlendiriciler aday e-postasını ve dosya adını görmez.</p>'
              : ''
          }${
            admin
              ? `<div class="admin-tools"><label class="check"><input type="checkbox" id="pilot-blind" ${me.blindReview ? 'checked' : ''}> Kör değerlendirme · değerlendiriciler aday kimliğini görmesin</label><p class="muted">Yönetici de kapsanır: kendine atadığın teslimde aday, geri bildirimi yayımlayana kadar sende de gizlenir. E-posta, dosya adı ve dosya özellikleri (yazar, başlık, konu, açıklama, anahtar sözcük) ile yorumların yazarı gizlenir. Gizlenemeyenler: belgenin ve kapağın içine yazılmış ad, sayfa adı, resim, PDF yorumu ve sıkıştırılmış PDF özellikleri.</p>${
                  unassigned.length
                    ? `<form id="pilot-bulk-assign" class="inline-form"><label class="field">Atanmamış ${unassigned.length} teslimi ata<select name="reviewer">${members
                        .filter(m => ['reviewer', 'admin'].includes(m.role))
                        .map(m => `<option value="${e(m.id)}">${e(m.email)}</option>`)
                        .join(
                          ''
                        )}<option value="__balance">Değerlendiricilere eşit dağıt</option></select></label><button>Toplu ata</button></form>`
                    : ''
                }</div>`
              : ''
          }</section>`
        : ''
    }<section class="card" style="margin-top:20px"><div class="sectionhead"><h2>${canReview ? 'Teslimler ve incelemeler' : 'Teslimlerim'}</h2><button id="pilot-refresh">Teslimleri yenile</button></div><label class="field">Teslimlerde ara<input id="pilot-search" type="search" placeholder="Vaka, dosya veya kişi"></label><label class="field">Görüş durumu<select id="pilot-status-filter"><option value="all">Tümü</option><option value="pending">Geri bildirim bekleyen</option><option value="reviewed">Geri bildirim verilen</option></select></label><p id="pilot-list-count" role="status"></p>${
      missing > 0
        ? `<div class="actions" id="pilot-more-box"><button type="button" id="pilot-more">Sonraki ${Math.min(200, missing)} teslimi yükle</button>${admin ? '<button type="button" id="pilot-search-all">Aranan metni bütün teslimlerde ara</button>' : ''}</div>`
        : ''
    }${
      rows.length
        ? list
            .map(
              r =>
                `<article class="pilot-delivery" data-queue-text="${e((r.name + ' ' + r.email + ' ' + (me.cases.find(c => c.id === r.case_id)?.title || r.case_id)).toLocaleLowerCase('tr-TR'))}" data-reviewed="${r.feedback ? 'yes' : 'no'}"><h3>${e(me.cases.find(c => c.id === r.case_id)?.title || r.case_id)}</h3><p>${e(r.email)} · ${e(AA.when(r.created))} · ${e(r.version)}${r.parent_id ? ' · Revizyon' : ''} ${canReview ? root.ReviewUI.waitLabel(r) : ''}</p><p>Teslim kodu: <code>${e(r.id)}</code></p><button type="button" data-preview="${e(r.id)}">Ekranda aç</button><a class="btn" href="/api/pilot?op=file&id=${encodeURIComponent(r.id)}">${e(r.name)} · İndir</a>${`<a class="btn" href="#file-work/${e(r.id)}">${r.user_id === me.user.id ? 'Dosya karşılaştırması ve görüşme özeti' : 'Teslim zincirini ve ölçütleri incele'} →</a>`}${canWithdraw(r) ? ` <button type="button" class="danger" data-withdraw="${e(r.id)}">Teslimi geri çek</button>` : ''}${r.revision_note ? `<p>Değişiklik notu: ${e(r.revision_note)}</p>` : ''}${feedback(r)}${r.user_id === me.user.id && !rows.some(n => n.user_id === r.user_id && n.case_id === r.case_id && n.version === r.version && (n.created > r.created || (n.created === r.created && ((n.sequence || 0) > (r.sequence || 0) || ((n.sequence || 0) === (r.sequence || 0) && n.id > r.id))))) ? `<details data-cycle="${e(r.case_id)}" data-version="${e(r.version)}"><summary>Gelişim adımlarım</summary><div data-cycle-content>Yüklemek için aç.</div></details>` : ''}${
                  admin && !r.feedback
                    ? `<form data-assignment="${e(r.id)}">${r.reviewer_id && root.ReviewUI.needsReviewer(r) ? '<p class="late-text">Atanan kişi artık değerlendirici değil; bu teslim yeni bir değerlendirici bekliyor.</p>' : ''}<label class="field">Değerlendirici<select name="reviewer">${root.ReviewUI.needsReviewer(r) ? '<option value="" selected disabled>Değerlendirici seç</option>' : ''}${members
                        .filter(m => ['reviewer', 'admin'].includes(m.role) && m.id !== r.user_id)
                        .map(
                          m =>
                            `<option value="${e(m.id)}" ${m.id === r.reviewer_id ? 'selected' : ''}>${e(m.email)}</option>`
                        )
                        .join(
                          ''
                        )}</select></label><button>Değerlendirici ata</button>${r.previous_reviewer_email ? `<p class="muted">Atama izi: önceki değerlendirici ${e(r.previous_reviewer_email)}</p>` : ''}</form>`
                    : ''
                }${canReview && !r.feedback && r.user_id !== me.user.id && admin && r.reviewer_id !== me.user.id && (r.reviewer_id || me.blindReview) ? `<p class="muted">${r.reviewer_id ? 'Bu teslim başka bir değerlendiriciye atanmış. Onun yerine değerlendirmek için önce kendine ata; atama izi kalır.' : 'Kör değerlendirme açık. Değerlendirmek için önce kendine ata; aday kimliği sende de gizlenir.'} <button type="button" data-self-assign="${e(r.id)}">Kendime ata</button></p>` : ''}${canReview && !r.feedback && r.user_id !== me.user.id && (r.reviewer_id === me.user.id || (admin && !r.reviewer_id && !me.blindReview)) ? `<details class="review-details"><summary>Geri bildirim hazırla</summary><p class="muted">Önce dosyayı “Ekranda aç” ile incele. Ölçüt seviyeleri ve çıktı notları adaya açılır; tek bir uygunluk puanı oluşmaz.</p>${root.ReviewUI.form(r, me)}</details>` : ''}<div class="preview-box" data-preview-box="${e(r.id)}"></div></article>`
            )
            .join('')
        : '<p>Henüz teslim yok.</p>'
    }</section>${
      admin
        ? `<section class="card" style="margin-top:20px"><details id="pilot-withdrawals"><summary>Geri çekilen teslimler</summary><div data-withdrawals>Yüklemek için aç.</div></details></section><section class="card" style="margin-top:20px"><h2>Pilot kullanıcıları</h2><p>Burada yalnız uygulamaya giriş yapmış kişiler görünür. Rol atamak, sitenin erişim iznini değiştirmez. Yönetici bütün teslimleri ve kullanıcıları görür; izin ya da ayrılık için ikinci bir yönetici ata.</p>${`<form id="pilot-people-search" class="inline-form"><label class="field">Kullanıcı ara<input type="search" name="q" value="${e(peopleSearch)}" placeholder="E-postanın bir parçası"></label><button>Ara</button></form><p role="status" id="pilot-people-count">${people.length} / ${peopleTotal} kullanıcı gösteriliyor. Değerlendirici ve yöneticiler başta.</p>`}${
            people
              .filter(m => m.id !== me.user.id)
              .map(
                m =>
                  `<form data-role="${e(m.id)}"><span>${e(m.email)}</span><label class="field">Rol<select name="role"><option value="candidate" ${m.role === 'candidate' ? 'selected' : ''}>Aday</option><option value="reviewer" ${m.role === 'reviewer' ? 'selected' : ''}>Değerlendirici</option><option value="admin" ${m.role === 'admin' ? 'selected' : ''}>Yönetici</option></select></label><button>Rolü kaydet</button></form>`
              )
              .join('') ||
            (peopleSearch
              ? '<p>Aramana uyan kullanıcı yok.</p>'
              : '<p>Diğer pilot kullanıcıları henüz giriş yapmadı.</p>')
          }${people.length < peopleTotal ? '<button type="button" id="pilot-people-more">Daha fazla kullanıcı göster</button>' : ''}</section>`
        : ''
    }`;
    const target = location.hash.split('/')[1];
    if (target && [...document.getElementById('pilot-case').options].some(o => o.value === target))
      document.getElementById('pilot-case').value = target;
    wire();
  }
  /** Kendi dosyasının tarayıcıda kontrolü: biçim, boyut ve Word'de her beklenen çıktının numarasıyla başlayan bir bölüm. */
  async function localFileCheck(f, c) {
    const ext = (f.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase(),
      items = [];
    if (!['pdf', 'docx', 'xlsx'].includes(ext)) throw Error('PDF, DOCX veya XLSX seç.');
    const size =
      f.size < 1048576
        ? Math.max(1, Math.round(f.size / 1024)) + ' KB'
        : (f.size / 1048576).toFixed(1) + ' MB';
    items.push([f.size <= me.maxBytes, `Boyut ${size} (sınır ${Math.round(me.maxBytes / 1048576)} MB)`]);
    if (ext === 'docx') {
      const m = await root.ReviewUI.loadMammoth(),
        text = (await m.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value || '';
      c.outputs.forEach((o, i) => {
        const n = i + 1,
          found = new RegExp(`(^|\\n)\\s*(çıktı\\s*)?${n}\\s*[.):\\-–]`, 'i').test(text);
        items.push([
          found,
          `${n}. çıktı (${o.length > 60 ? o.slice(0, 57) + '…' : o}): ${found ? 'numarasıyla başlayan bölüm var' : 'bulunamadı; cevabı “' + n + '.” ile başlat'}`,
        ]);
      });
      const words = (text.match(/\S+/g) || []).length;
      items.push([words >= 80, `${words.toLocaleString('tr-TR')} kelime`]);
    } else
      items.push([
        true,
        'PDF ve Excel’de çıktı numaralarını kendin kontrol et; bu kontrol yalnız Word’de yapılır.',
      ]);
    const okAll = items.every(x => x[0]);
    return `<div class="note ${okAll ? '' : 'warn'}"><b>${okAll ? 'Dosyan teslime hazır görünüyor.' : 'Teslimden önce şunlara bak:'}</b><ul>${items
      .map(([ok, t]) => `<li>${ok ? '✓' : '✗'} ${e(t)}</li>`)
      .join(
        ''
      )}</ul><p class="muted">Bu kontrol yalnız bu tarayıcıda yapıldı; dosya gönderilmedi. Canlı demoda teslim yine hazır örnek dosyayla yapılır; kendi dosyanı kendi kurulumunda teslim edebilirsin.</p></div>`;
  }
  function selected() {
    return me.cases.find(c => c.id === document.getElementById('pilot-case').value);
  }
  function outputs() {
    const c = selected();
    const sampleLink = document.getElementById('pilot-sample-link');
    if (sampleLink) sampleLink.href = '/vitrin-ornek?case=' + encodeURIComponent(c.id);
    document.getElementById('pilot-outputs').innerHTML =
      `<p><a href="#cases/${e(c.id)}">Vaka dosyasını incele ↗</a> · <a href="${e(c.wordFile)}">Word dosyasını indir</a> · <a href="${e(c.excelFile)}">Excel dosyasını indir</a></p><h3>Senden beklenen çıktılar</h3><ol>${c.outputs.map(o => `<li>${e(o)}</li>`).join('')}</ol>`;
    document.getElementById('pilot-parent').innerHTML =
      '<option value="">Yeni çalışma</option>' +
      rows
        .filter(r => r.user_id === me.user.id && r.case_id === c.id && r.version === c.version)
        .map(
          r =>
            `<option value="${e(r.id)}">${e(AA.when(r.created))} · ${e(r.name)} teslimini revize et</option>`
        )
        .join('');
  }
  // Hesapta bu cihazın görmediği bir kayıt var: üzerine yazmadan önce sorulur.
  const askBeforeSend = (server, kind) =>
    confirm(
      kind === 'owner'
        ? 'Bu cihazdaki çalışma giriş yapılmadan ya da eski bir sürümde yapılmış; kime ait olduğu bilinmiyor. Ortak bir bilgisayardaysan başkasının olabilir. Bu çalışma sana mı ait? Tamam dersen ' +
            me.user.email +
            ' hesabına bağlanır.'
        : 'Hesabında bu cihazda olmayan bir kayıt var: ' +
            AA.when(server.updated) +
            ', Sürüm ' +
            server.revision +
            '. Devam edersen o kayıt silinir ve yerine bu cihazdaki geçer. Vazgeçersen önce hesaptaki kaydı yükleyebilirsin. Hesaptaki kaydın üzerine yazılsın mı?'
    );
  // Çıkışta cihazda kalan çalışma sorulur; ortak bilgisayarda sonraki kişi onu görebilir.
  function askSignOut(href) {
    document.getElementById('signout-dialog')?.remove();
    const d = document.createElement('dialog');
    d.id = 'signout-dialog';
    d.setAttribute('aria-labelledby', 'signout-title');
    d.innerHTML = `<h2 id="signout-title">Bu cihazdaki çalışman kalsın mı?</h2><p>Hedefin, deneyim örneklerin, CV metnin ve atölye yanıtların bu tarayıcıda duruyor. Ortak bir bilgisayardaysan sil; sonraki kişi bunları görebilir.</p><p class="muted">Silmeden önce hesabına kaydetmediğin değişiklikler kaybolur. CV metni ve Mizaç yanıtları hesabında bulunmaz.</p><div class="actions"><button class="primary" data-signout="keep">Kalsın ve çık</button><button class="danger" data-signout="clear">Sil ve çık</button><button data-signout="cancel">Vazgeç</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.querySelectorAll('[data-signout]').forEach(
      b =>
        (b.onclick = () => {
          const choice = b.dataset.signout;
          d.close();
          if (choice === 'cancel') return;
          if (choice === 'clear') clearDevice();
          root.top.location.href = href;
        })
    );
    d.showModal();
  }
  function clearDevice() {
    // Uygulamanın bütün kişisel kayıtları (kalibrasyon puanları dahil); arayüz tercihleri kalır.
    Object.keys(localStorage)
      .filter(k => AA.keys.includes(k) || /^(aa-|zp-|mizac|rol-atolyesi)/.test(k))
      .forEach(k => localStorage.removeItem(k));
    Object.keys(sessionStorage)
      .filter(k => k.startsWith('aa-'))
      .forEach(k => sessionStorage.removeItem(k));
  }
  function drawForeign() {
    const box = document.getElementById('pilot-foreign');
    if (!box) return;
    const owner = root.AccountSync?.ownership(me.user.id) || 'mine';
    box.hidden = owner === 'mine';
    document.getElementById('pilot-foreign-text').innerHTML =
      owner === 'unknown'
        ? '<b>Bu cihazdaki çalışmanın sahibi bilinmiyor.</b> Giriş yapılmadan ya da eski bir sürümde yapılmış. Seninse aşağıdan hesabına kaydet; kaydetmeden önce sana sorulur.'
        : '<b>Bu cihazda başka bir hesapla yapılmış çalışma var.</b> Bu hesaba gönderilmez.';
    document.getElementById('pilot-foreign-clear').onclick = () => {
      if (
        !confirm(
          'Bu cihazdaki çalışma (CV metni ve Mizaç yanıtları dahil) silinecek ve geri alınamaz. Silinsin mi?'
        )
      )
        return;
      clearDevice();
      root.AccountSync.reset();
      location.reload();
    };
  }
  async function job(fn) {
    if (busy) return;
    busy = true;
    document.querySelectorAll('#pilot-content button').forEach(b => (b.disabled = true));
    try {
      await fn();
    } catch (err) {
      message(err.message);
    } finally {
      busy = false;
      document.querySelectorAll('#pilot-content button').forEach(b => (b.disabled = false));
    }
  }
  async function refresh() {
    const target = document.getElementById('pilot-content');
    await root.PilotProgress?.refresh(true);
    const canReview = ['reviewer', 'admin'].includes(me.user.role),
      [queue, people_] = await Promise.all([
        api(canReview ? 'submissions&liste=1' : 'submissions'),
        me.user.role === 'admin' ? api('members&q=' + encodeURIComponent(peopleSearch)) : null,
      ]);
    if (!target?.isConnected || target !== document.getElementById('pilot-content')) return;
    // Bu istek sürerken rol değiştiyse sunucu eski biçimi (dizi) döndürür
    rows = Array.isArray(queue) ? queue : queue.rows;
    counts = Array.isArray(queue) ? null : queue.counts;
    loaded = rows.length;
    members = people_?.reviewers || [];
    people = people_?.people || [];
    peopleTotal = people_?.total || 0;
    draw();
  }
  /** Yüklenmiş listeye ekler; aynı teslim iki kez görünmez. */
  function addRows(more) {
    const have = new Set(rows.map(r => r.id));
    rows = rows.concat(more.filter(r => !have.has(r.id)));
  }
  /** Liste yeniden çizilince açık formdaki yazı kaybolur; önce sorulur. */
  const mayRedraw = () =>
    !document.querySelector('#pilot-content .review-details[open]') ||
    confirm(
      'Açık bir değerlendirme formun var. Kaydetmediğin metin varsa önce taslağını kaydet. Devam edilsin mi?'
    );
  function wire() {
    document.querySelectorAll('[data-preview]').forEach(
      b =>
        (b.onclick = () => {
          const r = rows.find(x => x.id === b.dataset.preview),
            box = document.querySelector(`[data-preview-box="${CSS.escape(r.id)}"]`);
          if (box.dataset.open) {
            box.innerHTML = '';
            delete box.dataset.open;
            b.textContent = 'Ekranda aç';
            return;
          }
          box.dataset.open = '1';
          b.textContent = 'Önizlemeyi kapat';
          root.ReviewUI.preview(box, r);
        })
    );
    const blind = document.getElementById('pilot-blind');
    if (blind)
      blind.onchange = () =>
        job(async () => {
          const r = await api('settings', { blindReview: blind.checked });
          me.blindReview = r.blindReview;
          await refresh();
          message(r.blindReview ? 'Kör değerlendirme açıldı.' : 'Kör değerlendirme kapatıldı.');
        });
    const bulk = document.getElementById('pilot-bulk-assign');
    if (bulk)
      bulk.onsubmit = ev => {
        ev.preventDefault();
        job(async () => {
          const choice = new FormData(bulk).get('reviewer'),
            reviewers = members.filter(m => ['reviewer', 'admin'].includes(m.role)),
            pool = reviewers.filter(m => m.role === 'reviewer').length
              ? reviewers.filter(m => m.role === 'reviewer')
              : reviewers,
            load = Object.fromEntries(pool.map(m => [m.id, m.pending])),
            targets = root.ReviewUI.sortQueue(rows.filter(r => root.ReviewUI.needsReviewer(r)));
          if (!pool.length) throw Error('Önce bir kullanıcıya değerlendirici rolü ver.');
          let skipped = 0;
          for (const r of targets) {
            // Eşit dağıtımda en az bekleyen işi olan değerlendirici seçilir; teslimin sahibi kendi teslimine atanmaz.
            const free = Object.entries(load).filter(([id]) => id !== r.user_id);
            const id = choice === '__balance' ? free.sort((a, b) => a[1] - b[1])[0]?.[0] : choice;
            if (!id || id === r.user_id) {
              skipped++;
              continue;
            }
            await api('assign', { id: r.id, reviewer: id });
            if (id in load) load[id]++;
          }
          await refresh();
          message(
            targets.length -
              skipped +
              ' teslim atandı.' +
              (skipped ? ' ' + skipped + ' teslim seçilen kişinin kendi teslimi olduğu için atanmadı.' : '')
          );
        });
      };
    document.getElementById('pilot-refresh').onclick = () =>
      job(async () => {
        if (
          !confirm(
            'Kaydetmediğin değerlendirme veya alıştırma metni varsa önce taslağını kaydet. Teslim listesi yenilensin mi?'
          )
        )
          return;
        await refresh();
        message('Teslimler ve geri bildirimler güncellendi.');
      });
    const on = (id, fn) => {
      const b = document.getElementById(id);
      if (b) b.onclick = () => mayRedraw() && job(fn);
    };
    on('pilot-more', async () => {
      const r = await api('submissions&liste=1&offset=' + loaded);
      loaded += r.rows.length;
      counts = r.counts;
      addRows(r.rows);
      draw();
    });
    on('pilot-search-all', async () => {
      const q = document.getElementById('pilot-search').value.trim();
      if (!q) throw Error('Önce “Teslimlerde ara” alanına vaka, dosya ya da kişi yaz.');
      const r = await api('submissions&liste=1&q=' + encodeURIComponent(q));
      addRows(r.rows);
      draw();
      message(
        r.rows.length
          ? r.rows.length +
              ' teslim bulundu.' +
              (r.more ? ' Aramayı daralt; yalnız ilk 200 sonuç geldi.' : '')
          : 'Bütün teslimlerde arandı; uyan yok.'
      );
    });
    on('pilot-people-more', async () => {
      const r = await api('members&q=' + encodeURIComponent(peopleSearch) + '&offset=' + people.length),
        have = new Set(people.map(m => m.id));
      people = people.concat(r.people.filter(m => !have.has(m.id)));
      peopleTotal = r.total;
      draw();
    });
    const peopleForm = document.getElementById('pilot-people-search');
    if (peopleForm)
      peopleForm.onsubmit = ev => {
        ev.preventDefault();
        if (!mayRedraw()) return;
        const q = new FormData(peopleForm).get('q').trim();
        job(async () => {
          const r = await api('members&q=' + encodeURIComponent(q));
          peopleSearch = q;
          people = r.people;
          peopleTotal = r.total;
          draw();
          document.querySelector('#pilot-people-search input')?.focus();
        });
      };
    let requestId = AA.uuid();
    const search = document.getElementById('pilot-search'),
      statusSelect = document.getElementById('pilot-status-filter');
    search.value = queueSearch;
    statusSelect.value = queueStatus;
    const filterQueue = () => {
      queueSearch = search.value;
      queueStatus = statusSelect.value;
      const q = queueSearch.trim().toLocaleLowerCase('tr-TR'),
        status = queueStatus,
        cards = [...document.querySelectorAll('.pilot-delivery')];
      let count = 0;
      for (const card of cards) {
        card.hidden =
          (!!q && !card.dataset.queueText.includes(q)) ||
          (status === 'pending' && card.dataset.reviewed === 'yes') ||
          (status === 'reviewed' && card.dataset.reviewed === 'no');
        if (!card.hidden) count++;
      }
      document.getElementById('pilot-list-count').textContent =
        count +
        ' / ' +
        cards.length +
        ' teslim gösteriliyor.' +
        (counts && counts.total > cards.length
          ? ' Toplam ' + counts.total + ' teslim var; bekleyenler en eskiden başlayarak yüklendi.'
          : '') +
        (count ? '' : ' Filtreleri değiştirerek diğer teslimleri görebilirsin.');
    };
    document.getElementById('pilot-search').oninput = filterQueue;
    document.getElementById('pilot-status-filter').onchange = filterQueue;
    filterQueue();
    drawForeign();
    document.querySelectorAll('a[href^="/signout-with-chatgpt"]').forEach(
      a =>
        (a.onclick = ev => {
          if (!root.AccountSync?.deviceHasWork() && !localStorage.getItem('aa-kalibrasyon-v1')) {
            // Boş cihazda sahip bilgisi kalmaz; girişsiz başlanacak çalışma kimseye yazılmaz.
            localStorage.removeItem('aa-autosync-v1');
            return;
          }
          ev.preventDefault();
          askSignOut(a.href);
        })
    );
    outputs();
    wireCycles();
    wireDrafts();
    wireFeedback();
    document.getElementById('pilot-case').onchange = () => {
      requestId = AA.uuid();
      outputs();
    };
    // Vitrin: kendi dosyası sunucuya gitmez; biçim, boyut ve (Word'de) çıktı numaraları tarayıcıda kontrol edilir.
    const localCheck = document.getElementById('pilot-local-check');
    if (localCheck)
      localCheck.onchange = async () => {
        const out = document.getElementById('pilot-local-result'),
          f = localCheck.files?.[0],
          c = selected();
        if (!f) return;
        out.innerHTML = '<p class="muted">Kontrol ediliyor…</p>';
        try {
          out.innerHTML = await localFileCheck(f, c);
        } catch (err) {
          out.innerHTML = `<p class="danger">${e(err.message || 'Dosya okunamadı.')}</p>`;
        } finally {
          localCheck.value = '';
        }
      };
    const fileInput = document.querySelector('#pilot-submit input[name=file]');
    if (fileInput) fileInput.onchange = () => (requestId = AA.uuid());
    document.getElementById('pilot-account-export').onclick = () =>
      job(async () => {
        const data = await api('export'),
          url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
          a = document.createElement('a');
        a.href = url;
        a.download = 'aday-atolyesi-hesap-kayitlari.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        message('Hesap kayıtların indirildi. Özgün dosyalarını teslim listesinden ayrıca indirebilirsin.');
      });
    document.getElementById('pilot-save').onclick = () =>
      job(async () => {
        if (
          !confirm(
            'Bu cihazdaki hazırlık kayıtların hesabına gönderilecek. CV metni ve Mizaç yanıtları gönderilmez. Devam edilsin mi?'
          )
        )
          return;
        const saved = await root.AccountSync.push(askBeforeSend, me.user.id);
        if (saved === null) {
          message('Kayıt gönderilmedi; hesabındaki kayıt duruyor.');
          return;
        }
        message('Hazırlık kaydın hesabına kaydedildi. Sürüm ' + saved + '.');
      });
    const auto = document.getElementById('pilot-autosync');
    if (auto)
      auto.onchange = () =>
        job(async () => {
          if (!auto.checked) {
            root.AccountSync.disable();
            message('Otomatik kayıt kapatıldı.');
            return;
          }
          if (
            !confirm(
              'Bu cihazdaki hazırlık kaydı hesabına gönderilecek ve sonraki değişiklikler otomatik kaydedilecek. CV metni ve Mizaç yanıtları gönderilmez. Devam edilsin mi?'
            )
          ) {
            auto.checked = false;
            return;
          }
          let saved = null;
          try {
            saved = await root.AccountSync.enable(askBeforeSend, me.user.id);
          } finally {
            if (saved === null) auto.checked = false;
          }
          message(
            saved === null
              ? 'Otomatik kayıt açılmadı; hesabındaki kayıt duruyor.'
              : 'Otomatik kayıt açıldı.' + (saved ? ' Sürüm ' + saved + '.' : '')
          );
        });
    if (!root.__aaSyncListener) {
      root.__aaSyncListener = true;
      root.addEventListener('account-sync', () => {
        const out = document.getElementById('pilot-autosync-status'),
          box = document.getElementById('pilot-autosync');
        if (out) out.textContent = root.AccountSync.label();
        if (box) box.checked = root.AccountSync.isOn();
      });
    }
    document.getElementById('pilot-load').onclick = () =>
      job(async () => {
        const b = await api('save');
        if (!b.payload) throw Error('Hesabında henüz hazırlık kaydı yok.');
        const values = AA.validateBackup(b.payload);
        if (b.userId !== me.user.id) throw Error('Girişli hesap değişmiş. Sayfayı yenile.');
        const owner = root.AccountSync.ownership(b.userId),
          other = owner === 'other';
        if (
          owner === 'unknown' &&
          !confirm(
            'Bu cihazdaki çalışma giriş yapılmadan ya da eski bir sürümde yapılmış. Sana mı ait? Değilse Vazgeç’e bas ve önce “Cihazdaki çalışmayı sil” düğmesini kullan.'
          )
        )
          return;
        if (
          root.AccountSync.deviceHasWork() &&
          !confirm(
            other
              ? 'Bu cihazda başka bir hesapla yapılmış çalışma var; CV metni ve Mizaç yanıtlarıyla birlikte silinip yerine senin hesap kaydın gelecek. Devam edilsin mi?'
              : 'Bu cihazdaki çalışmalar hesap kaydıyla değiştirilecek. CV metnin ve Mizaç yanıtların korunur. Önce cihaz yedeğini indir. Devam edilsin mi?'
          )
        )
          return;
        const loaded = JSON.parse(values[AA.KEY]);
        loaded.cv = other ? {} : AA.read(localStorage, AA.KEY, AA.blank()).cv;
        values[AA.KEY] = JSON.stringify(loaded);
        // Yalnız cihazda duran kayıtlar hesap kaydında bulunmaz; yüklemek onları silmemeli.
        if (!other)
          for (const k of AA.deviceOnly)
            if (localStorage.getItem(k) !== null) values[k] = localStorage.getItem(k);
        applyRecords(localStorage, AA.keys, values);
        root.AccountSync.remember(b);
        try {
          sessionStorage.setItem(
            'aa-loaded',
            'Hesabındaki ' + AA.when(b.updated) + ' tarihli kayıt bu cihaza yüklendi.'
          );
        } catch {
          /* ileti gösterilemezse yükleme yine de tamamdır */
        }
        location.reload();
      });
    document.getElementById('pilot-submit').onsubmit = ev => {
      ev.preventDefault();
      const form = ev.currentTarget;
      job(async () => {
        const f = new FormData(form),
          c = selected();
        let file = f.get('file');
        if (me.vitrin) {
          if (!(me.vitrinCases || []).includes(c.id))
            throw Error('Bu vaka için hazır örnek dosya yok. Canlı demoda örneği olan bir vaka seç.');
          const res = await fetch('/vitrin-ornek?case=' + encodeURIComponent(c.id));
          if (!res.ok) throw Error('Örnek dosya alınamadı. Biraz sonra tekrar dene.');
          const name =
            /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || 'ornek.docx';
          file = new File([await res.blob()], name);
        }
        if (!file?.size) throw Error('Seçtiğin dosya boş.');
        if (file.size > me.maxBytes) throw Error('Dosyan en fazla 10 MB olabilir.');
        if (!/\.(pdf|docx|xlsx)$/i.test(file.name)) throw Error('PDF, DOCX veya XLSX yükle.');
        if (f.get('parent') && !String(f.get('note')).trim())
          throw Error('Revizyonda nelerin değiştiğini yaz.');
        const params = new URLSearchParams({
          op: 'submit',
          request: requestId,
          case: c.id,
          version: c.version,
          name: file.name,
          parent: f.get('parent'),
          note: f.get('note'),
          confirmed: f.get('confirmed') === 'on' ? 'yes' : 'no',
        });
        const ctrl = new AbortController(),
          timer = setTimeout(() => ctrl.abort(), 60000);
        let r;
        try {
          r = await fetch('/api/pilot?' + params, {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: file,
            signal: ctrl.signal,
          });
        } catch {
          throw Error(
            'Teslim bağlantısı kesildi. Dosyan ekranda duruyor. Yeniden denemede aynı teslim kodu kullanılır.'
          );
        } finally {
          clearTimeout(timer);
        }
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        const receipt = 'Teslimin alındı. Teslim kodu: ' + b.id;
        try {
          await refresh();
          message(receipt);
        } catch {
          message(receipt + ' Liste yenilenemedi. Teslimleri yenile düğmesini kullan.');
        }
      });
    };
    document.querySelectorAll('[data-role]').forEach(
      form =>
        (form.onsubmit = ev => {
          ev.preventDefault();
          job(async () => {
            const role = new FormData(form).get('role'),
              waiting = members.find(m => m.id === form.dataset.role)?.pending || 0;
            if (
              role === 'candidate' &&
              waiting &&
              !confirm(
                `Bu kişiye atanmış, geri bildirim bekleyen ${waiting} teslim var. Rolü değişirse bu teslimler atanmamış listesine düşer ve yeniden atanmaları gerekir. Devam edilsin mi?`
              )
            )
              return;
            const member = people.find(m => m.id === form.dataset.role);
            if (
              role === 'admin' &&
              member?.role !== 'admin' &&
              !confirm(
                `${member?.email || 'Bu kişi'} yönetici olacak: bütün teslimleri, kullanıcıları ve atamaları görür ve değiştirir. Devam edilsin mi?`
              )
            )
              return;
            const r = await api('role', { id: form.dataset.role, role });
            await refresh();
            message(
              r.pending
                ? `Kullanıcı rolü kaydedildi. ${r.pending} bekleyen teslim yeniden atanmayı bekliyor.`
                : 'Kullanıcı rolü kaydedildi.'
            );
          });
        })
    );
    document.querySelectorAll('[data-assignment]').forEach(
      form =>
        (form.onsubmit = ev => {
          ev.preventDefault();
          job(async () => {
            await api('assign', {
              id: form.dataset.assignment,
              reviewer: new FormData(form).get('reviewer'),
            });
            await refresh();
            message('Değerlendirici atandı.');
          });
        })
    );
    document.querySelectorAll('[data-withdraw]').forEach(
      button =>
        (button.onclick = () =>
          job(async () => {
            const r = rows.find(x => x.id === button.dataset.withdraw);
            if (
              !confirm(
                `“${r.name}” geri çekilecek: dosya silinir ve geri alınamaz. Yalnız vaka ve tarih izde kalır. Devam edilsin mi?`
              )
            )
              return;
            const done = await api('withdraw', { id: r.id });
            await refresh();
            message(
              done.fileDeleted
                ? 'Teslim geri çekildi, dosya silindi. Doğru dosyanı teslim edebilirsin.'
                : `Teslim geri çekildi ama dosyanın silinmesi tamamlanamadı. Yöneticine şu teslim kodunu ilet: ${r.id}`
            );
          }))
    );
    const withdrawn = document.getElementById('pilot-withdrawals');
    if (withdrawn)
      withdrawn.ontoggle = async () => {
        if (!withdrawn.open) return;
        const box = withdrawn.querySelector('[data-withdrawals]');
        try {
          const list = await api('withdrawals');
          box.innerHTML = list.length
            ? `<ul>${list.map(w => `<li>${e(me.cases.find(c => c.id === w.case_id)?.title || w.case_id)} · ${e(w.email)} · teslim ${e(AA.when(w.submitted))} · geri çekildi ${e(AA.when(w.created))}</li>`).join('')}</ul>`
            : '<p>Geri çekilen teslim yok.</p>';
        } catch (err) {
          box.textContent = err.message;
        }
      };
    document.querySelectorAll('[data-self-assign]').forEach(
      button =>
        (button.onclick = () =>
          job(async () => {
            const r = rows.find(x => x.id === button.dataset.selfAssign);
            if (
              !confirm(
                r?.reviewer_id
                  ? 'Bu teslim sana atanacak; önceki değerlendirici izde kalır. Devam edilsin mi?'
                  : 'Bu teslim sana atanacak ve geri bildirimi yayımlayana kadar aday kimliği sende de gizlenecek. Devam edilsin mi?'
              )
            )
              return;
            await api('assign', { id: button.dataset.selfAssign, reviewer: me.user.id });
            await refresh();
            message('Teslim sana atandı; geri bildirimi hazırlayabilirsin.');
          }))
    );
    document.querySelectorAll('[data-review]').forEach(
      form =>
        (form.onsubmit = ev => {
          ev.preventDefault();
          job(async () => {
            const r = rows.find(r => r.id === form.dataset.review);
            if (!confirm('Geri bildirim adaya açılacak ve bu teslim için sabitlenecek. Yayımlansın mı?'))
              return;
            await api('review', root.ReviewUI.collect(form, r, me));
            await refresh();
            message('Geri bildirim yayımlandı.');
          });
        })
    );
  }
  async function bind() {
    const target = document.getElementById('pilot-content'),
      ticket = ++bindTicket;
    if (!target) return;
    if (root.AA_STATIC) {
      const hero = document.getElementById('pilot-hero');
      if (hero)
        hero.innerHTML =
          '<span class="eyebrow">Statik demo / Kayıtlar</span><h1>Çalışman<br><em>bu tarayıcıda.</em></h1><p class="muted">Bu sürümde sunucu yok; hesap ve dosya teslimi kapalı. Hazırlık çalışmaların bu tarayıcıda saklanır.</p>';
      target.innerHTML = `<section class="card static-note"><span class="eyebrow">Statik demo</span><h2>Hesap ve dosya teslimi bu sürümde kapalı</h2><p>${STATIC_NOTE}</p><p>Çalışmanı korumak için <a href="#settings">Hedef ve kayıtlar</a> sekmesinden cihaz yedeğini indirebilir, başka bir tarayıcıda aynı yerden yükleyebilirsin.</p><p class="muted">Tam sürümü (hesap, dosya teslimi, İK değerlendirmesi) <a href="https://aday.ysfdurak.com/workspace.html#pilot">aday.ysfdurak.com</a> adresinde deneyebilirsin.</p></section>`;
      return;
    }
    try {
      // Misafir kullanıcıda kimlik isteği göndermeden giriş seçeneğini göster.
      if (root.PilotProgress) {
        await root.PilotProgress.refresh(true);
        if (root.PilotProgress.status() === 'guest')
          throw Object.assign(Error('Devam etmek için hesabınla giriş yap.'), { status: 401 });
      }
      const identity = await api('me');
      if (ticket !== bindTicket || !target.isConnected) return;
      me = identity;
      await refresh();
      const loaded = sessionStorage.getItem('aa-loaded');
      if (loaded) {
        sessionStorage.removeItem('aa-loaded');
        message(loaded);
      }
    } catch (err) {
      const n = document.getElementById('pilot-content');
      if (n === target && ticket === bindTicket) {
        n.innerHTML = `<section class="card"><p>${e(err.message)}</p>${err.status === 401 ? (root.AA_LOCAL_DEMO ? '<a class="btn primary" href="/signin-with-chatgpt">Demo rolünü seç</a><p>Yerel demo kayıtları sunucu kapanınca silinir.</p>' : '<a class="btn primary" href="/signin-with-chatgpt?return_to=%2Fworkspace.html%23pilot" target="_top">Giriş yap</a><p>Hesabınla giriş yaptığında teslimlerin ve geri bildirimlerin her cihazdan açılır.</p>') : '<button id="pilot-retry">Tekrar dene</button>'}</section>`;
        document.getElementById('pilot-retry')?.addEventListener('click', bind);
      }
    }
  }
  function fields(form, r) {
    return root.ReviewUI.collect(form, r, me);
  }
  function wireDrafts() {
    document.querySelectorAll('[data-review]').forEach(form => {
      const r = rows.find(r => r.id === form.dataset.review),
        details = form.closest('details');
      const local = root.WorkspaceReliability?.sessionDraft(
        form,
        'aa-review-draft:' + me.user.id + ':' + r.id
      );
      root.ReviewUI.bindForm(form, r, me);
      let loaded = false,
        dirty = !!local?.dirty();
      form.addEventListener('input', () => (dirty = true));
      details.addEventListener('toggle', async () => {
        if (!details.open || loaded) return;
        loaded = true;
        try {
          const { draft } = await api('reviewdraft&id=' + encodeURIComponent(r.id));
          if (draft && !dirty) root.ReviewUI.fill(form, draft);
        } catch (err) {
          loaded = false;
          message(err.message + ' Taslak bölümünü kapatıp açarak tekrar dene.');
        }
      });
      form.querySelector('[data-review-save]').onclick = () =>
        job(async () => {
          await api('reviewdraft', fields(form, r));
          message('Değerlendirme taslağı hesabına kaydedildi. Yayımlanıncaya kadar adaya görünmez.');
        });
    });
    if (me.user.role === 'admin')
      api('metrics')
        .then(m => {
          const n = document.getElementById('pilot-content');
          if (!n) return;
          const section = document.createElement('section');
          section.className = 'card';
          section.style.marginTop = '20px';
          section.innerHTML = `<h2>Pilot çalışma kayıtları</h2><p>${m.candidates} aday hesabı · ${m.saved} hazırlık kaydı · ${m.submitters} dosya gönderen hesap</p><p>${m.submissions} teslim · ${m.reviews} geri bildirim · ${m.revisions} revizyon · ${m.bytes < 1048576 ? Math.ceil(m.bytes / 1024) + ' KB' : (m.bytes / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB'} dosya</p><p class="muted">Bunlar işlem sayılarıdır; öğrenme kazanımı veya ticari başarı ölçümü değildir. Yönetici denemeleri teslim sayılarına dahil olabilir.</p>`;
          n.appendChild(section);
        })
        .catch(err => message(err.message));
  }
  function wireCycles() {
    document.querySelectorAll('[data-cycle]').forEach(details => {
      let loaded = false;
      const load = async () => {
        if (!details.open || loaded) return;
        loaded = true;
        const box = details.querySelector('[data-cycle-content]');
        try {
          const b = await api(
            'learning&case=' +
              encodeURIComponent(details.dataset.cycle) +
              '&version=' +
              encodeURIComponent(details.dataset.version)
          );
          drawCycle(box, b);
        } catch (err) {
          box.textContent = err.message;
          loaded = false;
        }
      };
      details.addEventListener('toggle', load);
      if (location.hash.split('/')[1] === details.dataset.cycle) {
        details.open = true;
        load();
      }
    });
  }
  function drawCycle(box, b) {
    const s = b.state;
    box.innerHTML = `<h3>${e(s.title)}</h3><p>${e(s.detail)}</p>${b.sections.length ? `<details><summary>Referans yaklaşım ve dayanaklar</summary>${b.sections.map(x => `<h4>${e(x.title)}</h4><p>${e(x.sources)} · ${e(x.text)}</p>`).join('')}</details>` : ''}${b.drills.map((d, i) => `<form data-practice="${i}"><h4>${e(d.title)}</h4><p>${e(d.prompt)}</p><label class="field">Yanıtın<textarea name="answer" required maxlength="8000">${e(s.data.practice?.[i] || '')}</textarea></label><button>Alıştırmayı kaydet</button>${d.reference ? `<details><summary>Yanıtından sonra referans</summary><p>${e(d.reference)}</p></details>` : ''}</form>`).join('')}${s.phase === 'revision' ? '<p>Üstteki teslim formunda bu vakanın önceki teslimini seç. Revize dosyanı ve değişiklik notunu gönder.</p>' : ''}${b.update ? `<form data-defense><h4>${e(b.update.title)}</h4><p>${e(b.update.text)}</p><label class="field">Yeni bilgiye göre kararın ve gerekçen<textarea name="answer" required maxlength="8000">${s.data.defenseSubmissionId === s.latestId ? e(s.data.defense || '') : ''}</textarea></label><button>Karar savunmamı kaydet</button>${b.update.reference ? `<details><summary>Savunmandan sonra referans</summary><p>${e(b.update.reference)}</p></details>` : ''}</form>` : ''}${['transfer', 'new-context', 'complete'].includes(s.phase) ? `<button data-transfer>Yeni bağlam bağlantısını kur ve vakaya geç</button>` : ''}`;
    box
      .querySelectorAll('form')
      .forEach((form, i) =>
        root.WorkspaceReliability?.sessionDraft(
          form,
          'aa-cycle-draft:' + me.user.id + ':' + s.latestId + ':' + i
        )
      );
    const send = extra =>
      job(async () => {
        await api('learning', {
          case: s.caseId,
          version: s.version,
          revision: s.revision,
          rootId: s.rootId,
          latestId: s.latestId,
          ...extra,
        });
        await refresh();
        message('Gelişim adımın kaydedildi. Hazırlık planın güncellendi.');
      });
    box.querySelectorAll('[data-practice]').forEach(
      form =>
        (form.onsubmit = ev => {
          ev.preventDefault();
          send({
            action: 'practice',
            index: Number(form.dataset.practice),
            answer: new FormData(form).get('answer'),
          });
        })
    );
    box.querySelector('[data-defense]')?.addEventListener('submit', ev => {
      ev.preventDefault();
      send({ action: 'defense', answer: new FormData(ev.currentTarget).get('answer') });
    });
    box.querySelector('[data-transfer]')?.addEventListener('click', () =>
      job(async () => {
        await api('learning', {
          case: s.caseId,
          version: s.version,
          revision: s.revision,
          rootId: s.rootId,
          latestId: s.latestId,
          action: 'transfer',
        });
        location.hash = 'pilot/' + b.transfer;
        await refresh();
        message('Yeni bağlam bağlantısı kuruldu. Yeni şirket dosyasını inceleyip yanıtını hazırla.');
      })
    );
  }
  const pilotTaskLabels = {
    source: 'Öneriyi kendi cevabımla ilişkilendirme',
    practice: 'Kısa çalışma yapma',
    revision: 'Geri bildirim sonrası revizyon',
    transfer: 'Yeni vakada uygulama',
    rehearsal: 'Seçili örnekle mülakat provası',
  };
  const taskStates = {
    not_tried: 'Henüz denemedim',
    alone: 'Yardımsız tamamladım',
    help: 'Yardımla tamamladım',
    blocked: 'Takıldım / bıraktım',
  };
  function observationForm(f) {
    const o = f.observations || {};
    return `<details><summary>Görev bazında ne yaşadın? · isteğe bağlı</summary><p>Yalnız denediğin adımları bildir. Süre kendi tahminindir; otomatik ölçüm veya beceri puanı değildir.</p><div class="formgrid"><label class="field">Hazırlık yolu<select name="obs-path"><option value="">Belirtmek istemiyorum</option>${[
      ['analyst', 'Analist'],
      ['operations', 'Operasyon'],
      ['lead', 'Ekip lideri'],
      ['other', 'Diğer'],
    ]
      .map(([v, t]) => `<option value="${v}" ${o.path === v ? 'selected' : ''}>${t}</option>`)
      .join(
        ''
      )}</select></label><label class="field">Kullandığın cihaz<select name="obs-device"><option value="">Belirtmek istemiyorum</option>${[
      ['phone', 'Telefon'],
      ['tablet', 'Tablet'],
      ['desktop', 'Bilgisayar'],
    ]
      .map(([v, t]) => `<option value="${v}" ${o.device === v ? 'selected' : ''}>${t}</option>`)
      .join('')}</select></label></div>${Object.entries(pilotTaskLabels)
      .map(
        ([id, label]) =>
          `<fieldset><legend>${label}</legend><label class="field">Durum<select name="obs-${id}">${Object.entries(
            taskStates
          )
            .map(
              ([v, t]) =>
                `<option value="${v}" ${(o.tasks?.[id]?.status || 'not_tried') === v ? 'selected' : ''}>${t}</option>`
            )
            .join(
              ''
            )}</select></label><label class="field">Yaklaşık dakika · boş bırakabilirsin<input name="minutes-${id}" type="number" min="0" max="1440" step="1" value="${e(o.tasks?.[id]?.minutes ?? '')}"></label></fieldset>`
      )
      .join(
        ''
      )}<label class="field">Benzer ihtiyacında hangi seçeneği düşünürdün?<select name="obs-nextUse"><option value="">Belirtmek istemiyorum</option>${[
      ['free', 'Ücretsiz kullanmayı'],
      ['paid', 'Kapsam ve fiyatı görünce ücretli denemeyi'],
      ['unsure', 'Henüz karar veremiyorum'],
      ['no', 'Tekrar kullanmayı düşünmem'],
    ]
      .map(([v, t]) => `<option value="${v}" ${o.nextUse === v ? 'selected' : ''}>${t}</option>`)
      .join(
        ''
      )}</select></label><p>Bu seçim satın alma, fiyat onayı veya ödeme taahhüdü değildir.</p></details>`;
  }
  function observationDisplay(o) {
    return o
      ? `<p><b>Yol / cihaz:</b> ${e(o.path || 'Belirtilmedi')} / ${e(o.device || 'Belirtilmedi')}</p><ul>${Object.entries(
          o.tasks || {}
        )
          .map(
            ([id, t]) =>
              `<li>${e(pilotTaskLabels[id])}: ${e(taskStates[t.status])}${t.minutes !== null ? ' · ' + e(t.minutes) + ' dk' : ''}</li>`
          )
          .join(
            ''
          )}</ul><p><b>Sonraki kullanım tercihi:</b> ${e({ free: 'Ücretsiz', paid: 'Fiyat ve kapsam sonrası ücretli denemeyi düşünebilir', unsure: 'Kararsız', no: 'Tekrar düşünmüyor' }[o.nextUse] || 'Belirtilmedi')} · aday beyanı, satış değildir.</p>`
      : '';
  }
  function wireFeedback() {
    const parent = document.getElementById('pilot-content');
    if (!parent) return;
    if (me.user.role === 'admin') {
      api('pilotfeedback-summary')
        .then(summary => {
          if (!parent.isConnected) return;
          const n = document.createElement('section');
          n.className = 'card';
          n.style.marginTop = '20px';
          n.innerHTML = `<h2>Pilot görev özeti</h2><p>${summary.respondents} geri bildirim sahibi · ${summary.observed} görev gözlemi bildiren kişi. Bunlar aday beyanlarıdır; katılmayanları veya tüm davetlileri kapsayan başarı oranı değildir.</p><div class="tablewrap" tabindex="0"><table><thead><tr><th>Görev</th><th>Yardımsız</th><th>Yardımla</th><th>Takıldı</th><th>Denemedi</th></tr></thead><tbody>${Object.entries(
            summary.tasks
          )
            .map(
              ([id, t]) =>
                `<tr><td>${e(pilotTaskLabels[id])}</td><td>${t.alone}</td><td>${t.help}</td><td>${t.blocked}</td><td>${t.not_tried}</td></tr>`
            )
            .join(
              ''
            )}</tbody></table></div><p>Sütunlar kişi sayısıdır; boş bırakılan eski gözlemler sayılmaz. Henüz denememek başarısızlık olarak sayılmaz.</p>`;
          parent.appendChild(n);
        })
        .catch(err => message(err.message));
      api('pilotfeedback-all')
        .then(rows => {
          if (!parent.isConnected) return;
          const section = document.createElement('section');
          section.className = 'card';
          section.style.marginTop = '20px';
          section.innerHTML = `<h2>Pilot deneyim geri bildirimleri</h2>${rows.length ? rows.map(r => `<article><h3>${e(r.email)}</h3><p>Kullanım kolaylığı: ${r.payload.ease}/5 · Tekrar kullanım: ${e({ yes: 'Evet', no: 'Hayır', unsure: 'Kararsız' }[r.payload.repeat])}</p><p><b>Fayda:</b> ${e(r.payload.useful)}</p><p><b>Zorluk:</b> ${e(r.payload.difficulty)}</p><p><b>Öneri:</b> ${e(r.payload.suggestion)}</p>${observationDisplay(r.payload.observations)}</article>`).join('') : '<p>Henüz deneyim geri bildirimi yok.</p>'}`;
          parent.appendChild(section);
        })
        .catch(err => message(err.message));
      return;
    }
    if (me.user.role !== 'candidate') return;
    api('pilotfeedback')
      .then(({ feedback: f, updated }) => {
        if (!parent.isConnected) return;
        f = f || {};
        const section = document.createElement('section');
        section.className = 'card';
        section.style.marginTop = '20px';
        section.innerHTML = `<h2>Pilot deneyimini paylaş</h2><p>Bu form ürünü geliştirmek içindir; değerlendirme sonucunu etkilemez. Yanıtlarını yönetici görür.</p><form id="pilot-feedback"><label class="field">Kullanımı ne kadar kolay buldun?<select name="ease" required><option value="">Seç</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${f.ease === n ? 'selected' : ''}>${n} · ${['Çok zor', 'Zor', 'Orta', 'Kolay', 'Çok kolay'][n - 1]}</option>`).join('')}</select></label><label class="field">En faydalı bulduğun çıktı neydi?<textarea name="useful" required maxlength="3000">${e(f.useful || '')}</textarea></label><label class="field">Nerede zorlandın? Zorlanmadıysan belirt.<textarea name="difficulty" required maxlength="3000">${e(f.difficulty || '')}</textarea></label><label class="field">Tekrar kullanmak ister misin?<select name="repeat" required><option value="">Seç</option>${[
          ['yes', 'Evet'],
          ['no', 'Hayır'],
          ['unsure', 'Kararsızım'],
        ]
          .map(([v, t]) => `<option value="${v}" ${f.repeat === v ? 'selected' : ''}>${t}</option>`)
          .join(
            ''
          )}</select></label><label class="field">Önerin · isteğe bağlı<textarea name="suggestion" maxlength="3000">${e(f.suggestion || '')}</textarea></label>${observationForm(f)}<button>Deneyim geri bildirimimi kaydet</button></form>`;
        parent.appendChild(section);
        root.WorkspaceReliability?.sessionDraft(
          section.querySelector('form'),
          'aa-pilot-experience:' + me.user.id,
          updated || null
        );
        section.querySelector('form').onsubmit = ev => {
          ev.preventDefault();
          const fields = Object.fromEntries(new FormData(ev.currentTarget));
          job(async () => {
            await api('pilotfeedback', {
              ease: Number(fields.ease),
              repeat: fields.repeat,
              useful: fields.useful,
              difficulty: fields.difficulty,
              suggestion: fields.suggestion,
              observations: {
                path: fields['obs-path'],
                device: fields['obs-device'],
                nextUse: fields['obs-nextUse'],
                tasks: Object.fromEntries(
                  Object.keys(pilotTaskLabels).map(id => [
                    id,
                    {
                      status: fields['obs-' + id],
                      minutes: fields['minutes-' + id] === '' ? null : Number(fields['minutes-' + id]),
                    },
                  ])
                ),
              },
            });
            message('Pilot deneyim geri bildirimin kaydedildi. İstersen daha sonra güncelleyebilirsin.');
          });
        };
      })
      .catch(err => message(err.message));
  }
  function applyRecords(storage, keys, values) {
    const old = Object.fromEntries(keys.map(k => [k, storage.getItem(k)]));
    try {
      keys.forEach(k => storage.removeItem(k));
      for (const [k, v] of Object.entries(values)) storage.setItem(k, v);
    } catch (err) {
      keys.forEach(k => storage.removeItem(k));
      for (const [k, v] of Object.entries(old)) if (v !== null) storage.setItem(k, v);
      throw Error('Cihazda yer yok. Önceki kayıtlar korundu.');
    }
  }
  root.PilotUI = { view, bind, applyRecords };
})(window);
