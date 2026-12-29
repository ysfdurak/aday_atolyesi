const PROTOCOL = {
  version: '0.2',
  status: 'Uzman ve saha doğrulaması bekliyor',
  population: '18+ Türkçe okuyan, iş veya eğitim/proje deneyimini esas alabilen gönüllüler',
  purpose: 'Çalışma tercihlerinin araştırılması ve gelişim görüşmesi tasarımı; eleme/sıralama yok',
  phases: [
    [
      'İş ve kapsam analizi',
      'İK + rol uzmanı + iş/örgüt psikoloğu',
      'Her boyut için tanım, hariç tutulan kavramlar ve 3 kritik iş olayı. Kapsamda olmayan bir özellik için yorum üretilmez.',
      'Başlamadı',
    ],
    [
      'Uzman içerik incelemesi',
      'Ölçme uzmanı koordinasyonunda bağımsız değerlendiriciler',
      '96 maddeyi ilgililik, açıklık, tek anlam ve yanlılık açısından inceleme; değişiklik gerekçesi ve ikinci inceleme kaydı.',
      'Form hazır; inceleme yapılmadı',
    ],
    [
      'Bilişsel görüşme',
      'Araştırmacı + hedef katılımcılar',
      'Başlangıç planı 12–20 kişi; maddeyi nasıl anladığını sesli anlatma. Bu sayı güvenirlik veya geçerlik için yeterli değildir.',
      'Başlamadı',
    ],
    [
      'İlk saha pilotu',
      'Psikometrist + araştırma sorumlusu',
      'Başlangıç bütçesi 150–250 gönüllü; madde dağılımları ve işleyiş sorunları. Kesin örneklem büyüklüğü model ve güç/simülasyon analiziyle belirlenir.',
      'Analiz ekranı hazır; gerçek veri yok',
    ],
    [
      'Yapı ve tekrarlanabilirlik',
      'Psikometrist',
      'Ayrı keşif ve doğrulama örneklemleri; faktör analizi, omega, yeniden ölçüm. Planlama için toplam 500+ düşünülebilir; bu bir yeterlilik garantisi değildir. Yeniden ölçüm için 2–4 hafta aralığı taslağı.',
      'Başlamadı',
    ],
    [
      'İşle ilişki ve adalet',
      'İK araştırması + psikometrist',
      'Bağımsız iş ölçütleri, kör değerlendiriciler, ayrı doğrulama verisi; ölçüm eşdeğerliği/DIF ve olumsuz etki incelemesi. Hassas grup verileri ancak ayrı yetkili araştırma sürecinde ele alınır.',
      'Başlamadı',
    ],
    [
      'Kullanım kararı ve teknik el kitabı',
      'Yetkili uzmanlar + ürün sorumlusu',
      'Her kullanım amacı için kanıtın yeterliliği, örneklem kapsamı, sınırlamalar, veri saklama ve sürüm onayı. Pilot puanlarından otomatik yayın onayı üretilmez.',
      'Başlamadı',
    ],
  ],
};
const JOBMAP = {
  plan: [
    'Ara teslimleri olan rapor / proje',
    'Birden fazla bağımlı işin önceliklendirilmesi',
    'Kişilikten ayrı: gerçek bir görev planı hazırlatma',
  ],
  detail: [
    'Hata maliyeti yüksek veri teslimi',
    'Kritik alanları kontrol etme',
    'Kişilikten ayrı: hatalı örnek kayıtta kontrol görevi',
  ],
  voice: [
    'Paydaşla farklı görüşü tartışma',
    'Çekincesini açıkça iletme',
    'Kişilikten ayrı: rol canlandırması veya iş örneği',
  ],
  collab: [
    'Bölümler arası bilgi akışı',
    'Bağımlı işlerde paylaşım düzeni',
    'Kişilikten ayrı: ortak görevde gözlenebilir davranış',
  ],
  initiative: [
    'Yetki içindeki istisnayı başlatma',
    'Belirsiz sorumluluk alanını netleştirme',
    'Kişilikten ayrı: yetki sınırı tanımlı vaka',
  ],
  evidence: [
    'Kaynağı belirsiz veriyi inceleme',
    'Alternatifleri ve varsayımları kontrol etme',
    'Kişilikten ayrı: veri yorumlama görevi',
  ],
  change: [
    'Yöntem veya araç değişikliği',
    'Deneme sonucu yöntemi uyarlama',
    'Kişilikten ayrı: yeni yöntemi öğrenme örneği',
  ],
  pace: [
    'İlk çıktı ve geri bildirim döngüsü',
    'Geri alınabilir bir ilk adım',
    'Kişilikten ayrı: süreli iş örneği; envanterde hız ölçülmez',
  ],
};
function expandedReport(s, scores) {
  const facets = facetScores(s.answers);
  return `<section class="card section"><span class="eyebrow">Ayrıntılı İK okuması · 0.2</span><h2>Tercih, kanıt ve belirsizlik ayrı gösterilir.</h2><p>Bu rapor yalnızca katılımcının işaretlediği yanıtları özetler. Rol uygunluğu, yönetici potansiyeli, dürüstlük veya performans hakkında doğrulanmış sonuç üretmez.</p><div class="tablewrap" tabindex="0"><table><tr><th>Bilgi türü</th><th>Mevcut dayanak</th><th>Henüz bilinmeyen</th></tr><tr><td>Öz bildirim</td><td>96 ifade, 16 kavramsal alt başlık</td><td>Ölçüm hatası, norm konumu, zaman içi kararlılık</td></tr><tr><td>Senaryo</td><td>6 durumda tercih edilen ilk yaklaşım</td><td>Davranışın gerçekten uygulanıp uygulanmadığı</td></tr><tr><td>İşle ilişki</td><td>Görüşme için taslak görev bağlamı</td><td>İş performansıyla ampirik ilişki</td></tr><tr><td>Güven aralığı</td><td>Hesaplanmadı</td><td>Uygun örneklemden güvenirlik ve standart hata gerektirir</td></tr></table></div></section><section class="section"><h2>16 alt başlık ve madde dağılımları</h2><p class="muted">Alt başlıklar araştırma tasarımıdır. Ayrı faktörler oldukları veya tek bir ortak boyut ölçtükleri henüz doğrulanmadı. İki alt başlık aynı puana sahip olsa da yanıt dağılımları farklı olabilir.</p><div class="two">${scores
    .map(d => {
      const fs = facets.filter(f => f.dim === d.id),
        rows = ITEMS.filter(q => q.dim === d.id),
        v = rows.map(q => (q.reverse ? 6 - s.answers[q.id] : s.answers[q.id]));
      const spread = Math.max(...v) - Math.min(...v);
      return `<article class="card"><h3>${d.name}</h3><p class="muted">${d.definition}</p>${fs.map(f => `<div class="pref"><div class="row"><b>${f.name}</b><span>${f.score}/100 · ${f.n} madde</span></div><div class="bar"><i style="width:${f.score}%"></i></div></div>`).join('')}<p><b>Yanıt kapsamı:</b> ${d.n}/12 madde. Ters kodlama sonrası aralık ${Math.min(...v)}–${Math.max(...v)} / 5.</p><p><b>Yorum hassasiyeti:</b> ${Math.min(Math.abs(d.score - 35), Math.abs(d.score - 65)) <= 5 ? 'Puan geçici yorum eşiğine yakın. Küçük bir yanıt değişikliği bant metnini değiştirebilir; kategorik etiket olarak okumayın.' : 'Geçici bant metni özetleme amacı taşır. Bant içindeki farkların pratik anlamı bilinmiyor.'}</p><p><b>Dağılım:</b> ${spread >= 3 ? 'Yanıtlar boyut içinde farklılaşıyor; görev veya ifade farklarını konuşun. Bu, tek başına tutarsızlık kanıtı değildir.' : 'Yanıtlar bu maddeler arasında daha dar bir aralıkta. Bu, doğruluk veya yüksek güvenirlik kanıtı değildir.'}</p><p><b>Görüşme:</b> ${d.q}</p><p><b>İş örneği:</b> ${JOBMAP[d.id][2]}</p></article>`;
    })
    .join(
      ''
    )}</div></section><section class="card section"><span class="eyebrow">Görüşmeci çalışma sayfası</span><h2>Öz bildirimi gerçek örnekle sınayın.</h2><p>Aynı rol için aynı çekirdek sorular, aynı takip sırası ve aynı değerlendirme çıpaları kullanılmalı. Aşağıdaki boş alanlar yazdırılıp doldurulabilir; görüşme notları bu prototipte kaydedilmez.</p><div class="tablewrap" tabindex="0"><table><tr><th>Başlık</th><th>Gözlenebilir kanıt / not</th></tr><tr><td>Durum ve görev</td><td>_________________________________________________</td></tr><tr><td>Adayın kendi eylemi</td><td>_________________________________________________</td></tr><tr><td>Sonuç / doğrulanabilir çıktı</td><td>_________________________________________________</td></tr><tr><td>Tercihin işe yaramadığı karşı örnek</td><td>_________________________________________________</td></tr><tr><td>İş örneğiyle doğrulama ihtiyacı</td><td>_________________________________________________</td></tr></table></div><p>Tercih ve beceri puanlarını birleştiren bir toplam uygunluk puanı yoktur. İnsan değerlendirmesi de işle ilgili açık ölçütlere dayanmalıdır.</p></section><section class="card section"><span class="eyebrow">Gelişim görüşmesi · 30 günlük taslak</span><h2>Küçük bir davranışı deneyip gözlemleyin.</h2><ol><li><b>1. hafta:</b> Katılımcı bir çalışma tercihini seçer; kolaylaştırdığı ve zorlaştırdığı iki gerçek durumu yazar.</li><li><b>2. hafta:</b> Karşı kutba yakın, geri alınabilir küçük bir yöntem dener. Örn. erken taslak veya ek kontrol noktası.</li><li><b>3. hafta:</b> Aynı görev türünde tekrarlar; süre, hata veya iletişim tekrarını göreve uygun biçimde gözlemler.</li><li><b>4. hafta:</b> Hangi koşulda hangi yaklaşımın işe yaradığını yönetici / mentor ile konuşur. Envanter puanını yükseltmek hedef değildir.</li></ol></section>`;
}
// Excel'in formül sanmaması için =, +, -, @, sekme veya satır başıyla başlayan metne kesme işareti eklenir (sayılar olduğu gibi kalır).
function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && !/^[-+]?\d[\d.,]*%?$/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function downloadText(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  const u = URL.createObjectURL(new Blob([text], { type }));
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function downloadKit(kind) {
  if (kind === 'items') {
    const head = [
      'version',
      'item_id',
      'dimension',
      'facet',
      'reverse',
      'text',
      'relevance_1_4',
      'clarity_1_4',
      'single_meaning_1_4',
      'bias_concern',
      'expert_comment',
    ];
    downloadText(
      'mizac-02-uzman-madde-formu.csv',
      '\uFEFF' +
        [
          head,
          ...ITEMS.map(q => [
            q.version,
            q.id,
            q.dim,
            FACETS[q.dim][q.facet],
            q.reverse,
            q.text,
            '',
            '',
            '',
            '',
            '',
          ]),
        ]
          .map(r => r.map(csvCell).join(','))
          .join('\n'),
      'text/csv;charset=utf-8'
    );
  }
  if (kind === 'pilot') {
    downloadText(
      'mizac-02-pilot-sablonu.csv',
      '\uFEFF' + ['participant_id', 'form_version', ...ITEMS.map(q => q.id)].join(',') + '\n',
      'text/csv;charset=utf-8'
    );
  }
  if (kind === 'manual') {
    downloadText(
      'mizac-02-teknik-protokol.json',
      JSON.stringify(
        {
          protocol: PROTOCOL,
          constructs: DIMS.map(d => ({
            id: d.id,
            name: d.name,
            definition: d.definition,
            facets: FACETS[d.id],
            jobMap: JOBMAP[d.id],
          })),
          items: ITEMS,
          scoring: 'reverse = 6-x; score=(mean-1)*25; complete case only',
          provisionalBands: [35, 65],
          researchDesign:
            'Özgün, doğrulanmamış Türkçe iş tercihi madde havuzu. IPIP formu veya normu kullanılmadı.',
          sources: [
            'https://www.apa.org/ed/accreditation/about/policies/personnel-selection-procedures.pdf',
            'https://www.intestcom.org/files/guideline_test_adaptation_2ed.pdf',
            'https://ipip.ori.org/newPermission.htm',
          ],
        },
        null,
        2
      ),
      'application/json'
    );
  }
  if (kind === 'job') {
    downloadText(
      'mizac-02-is-analizi-formu.csv',
      '\uFEFF' +
        [
          [
            'role',
            'critical_task',
            'critical_incident',
            'observable_behavior',
            'consequence',
            'dimension_hypothesis',
            'importance_1_5',
            'frequency',
            'SME_code',
            'rationale',
          ],
        ]
          .map(r => r.join(','))
          .join('\n') +
        '\n',
      'text/csv;charset=utf-8'
    );
  }
}
function research() {
  el.innerHTML = `<span class="eyebrow">Araştırma merkezi · model 0.2</span><h1>Envantere giden kanıt zinciri.</h1><div class="notice"><b>İK danışmanı değerlendirmesi:</b> İlk form bir görüşme prototipiydi. Yeni sürüm araştırmaya hazır içerik ve araçlar sunuyor; bilimsel doğrulama tamamlanmadı. 96 maddeye çıkmak ölçüm kalitesi garantisi değildir. Gereksiz ve benzer maddeler pilot sonrasında çıkarılmalıdır.</div><section class="two"><div class="card"><h2>Ürün kararı</h2><p>Çalışma tercihi envanteri, işe özgü beceri / durumsal yargı testi ve görüşme değerlendirmesi ayrı katmanlar olarak tutulur. Mevcut senaryolar yalnızca tercih sorularıdır.</p><p>8 boyut, 16 kavramsal alt başlık ve 96 madde: kapsamı incelemek için bir araştırma havuzu. Genel kişiliğin tümünü kapsadığı iddia edilmez; Big Five veya klinik bir ölçek değildir.</p><p>Özgün modelin doğrulanması mümkün olmazsa açık lisanslı bir ölçek uyarlaması veya lisanslı bir envanter entegrasyonu ayrı ürün kararı olarak değerlendirilir.</p></div><div class="card"><h2>Araştırma paketi</h2><div class="options"><button onclick="downloadKit('items')">96 maddelik uzman inceleme formu · CSV ↓</button><button onclick="downloadKit('job')">Rol / kritik olay iş analizi formu · CSV ↓</button><button onclick="downloadKit('pilot')">Pilot cevap veri şablonu · CSV ↓</button><button onclick="downloadKit('manual')">Teknik protokol + tanımlar + madde anahtarı · JSON ↓</button><button onclick="window.print()">Bu planı yazdır / PDF</button></div></div></section><section class="card section"><h2>Doğrulama aşamaları ve sorumlular</h2><p class="muted">Aşağıdaki sayılar başlangıç bütçeleme varsayımlarıdır; istatistiksel yeterlilik veya standart zorunluluğu olarak sunulmaz. Araştırma tasarımını sorumlu psikometrist kesinleştirmelidir.</p><div class="tablewrap" tabindex="0"><table><tr><th>Aşama</th><th>Sorumlu</th><th>Beklenen kanıt / çıkış ölçütü</th><th>Gerçek durum</th></tr>${PROTOCOL.phases.map(x => `<tr>${x.map(y => `<td>${y}</td>`).join('')}</tr>`).join('')}</table></div></section><section class="card section"><h2>Boyutların kapsamı</h2><div class="tablewrap" tabindex="0"><table><tr><th>Boyut</th><th>Alt başlıklar</th><th>İş bağlamı hipotezi</th><th>Ölçülmeyen</th></tr>${DIMS.map(d => `<tr><td>${d.name}</td><td>${FACETS[d.id].join('<br>')}</td><td>${JOBMAP[d.id][0]}<br>${JOBMAP[d.id][1]}</td><td>Yetenek, başarı, dürüstlük, sağlık veya kesin davranış</td></tr>`).join('')}</table></div></section><section class="card section"><span class="eyebrow">Pilot veri laboratuvarı · yerel analiz</span><h2>Gerçek yanıtlar geldiğinde inceleyin.</h2><p>Tamamlanmış rapordaki “Pilot satırı · CSV” ile tek katılımcı kaydı indirilebilir. Aynı başlık altındaki kayıtları birleştirerek bu şablona aktarın. Kurgusal örnek rapor pilot verisine aktarılamaz. Şablonun her satırı bir gönüllü; <code>form_version</code> = <code>0.2</code>, her madde 1–5 tam sayı. Yalnız anonim katılımcı kodları kullanın. Ad, e-posta, personel numarası veya hassas bilgi yüklemeyin. Dosya sunucuya gönderilmez.</p><label for="pilot-file">Pilot cevap CSV dosyası</label><input id="pilot-file" type="file" accept=".csv,text/csv" onchange="analyzeFile(this.files[0])"><p class="muted">En çok 5 MB / 10.000 satır. Eksik/geçersiz yanıtlı veya yinelenen kodlu kayıtlar analizden çıkarılır ve sayısı gösterilir. İlgisiz sütunlar kabul edilmez.</p><div id="pilot-results" aria-live="polite"></div></section><section class="card section"><h2>Analizin yapabildikleri ve yapamadıkları</h2><p>Gerçek dosya için boyut ortalaması, standart sapma, madde varyansı, uç yanıt yoğunluğu, düzeltilmiş madde-toplam korelasyonu ve klasik ham puan Cronbach alfa hesaplanır. Bunlar ilk inceleme istatistikleridir; tek başına geçerlik kanıtı değildir.</p><p>Likert maddeleri için ordinal yöntemler ve omega, faktör analizi, test-tekrar test, DIF, grup eşdeğerliği, ölçüt geçerliği ve uygun güven aralıkları bu ekranda hesaplanmaz. Düşük madde korelasyonu tek başına otomatik madde silme nedeni değildir. Eksiksiz kayıtlarla analiz, eksik veriye bağlı yanlılık yaratabilir.</p><p>Norm ve hata tahmini olmadan yüzdelik dilim, güven aralığı, işe uygunluk eşiği veya başarı olasılığı oluşturulmaz. Analizden sonra bile otomatik “doğrulandı” işareti açılmaz.</p></section><section class="card section"><h2>Kaynak ve ölçek stratejisi</h2><p>IPIP'nin kamu malı maddeleri ticari kullanıma açıktır. Bu form IPIP maddelerini veya normlarını kullanmaz; özgün maddelerin kaynak kaydı teknik pakette tutulur. İleride açık bir ölçek uyarlanırsa tam form, kaynak anahtarı ve Türkçe uyarlama çalışması ayrı sürüm olarak yönetilmelidir.</p><p>ITC rehberi dil ve kültürler arası uyarlamada eşdeğerlik ve ampirik kanıtın belgelenmesini; SIOP rehberi puan yorumlarının önerilen kullanım amacı için gerekçelendirilmesini esas alır.</p><ul><li><a href="https://www.apa.org/ed/accreditation/about/policies/personnel-selection-procedures.pdf" target="_blank" rel="noopener">SIOP / APA — Seçim araçlarının doğrulanması</a></li><li><a href="https://www.intestcom.org/files/guideline_test_adaptation_2ed.pdf" target="_blank" rel="noopener">ITC — Test çevirisi ve uyarlaması, 2. baskı</a></li><li><a href="https://ipip.ori.org/newPermission.htm" target="_blank" rel="noopener">IPIP — Kullanım koşulları</a></li></ul><p><b>Veri ve sürüm:</b> v0.1 yanıtları v0.2 ile birleştirilmez; eski kayıtlar kendi sürümünde kalır. Pilot şablonunun form sürümü analizde denetlenir. Kurumsal veri toplama öncesi sorumlu kuruluşun erişim, bilgilendirme ve saklama süreçleri tanımlanmalıdır.</p></section>`;
}
/**
 * Pilot dosyasının baytları → satırlar. Kodlama, ayraç (Türkçe Excel ";" yazar) ve tırnak kuralı ortak pakette
 * (web/ice-aktarma.js); burada ayrı CSV kodu tutulmaz.
 */
async function pilotDosyasi(baytlar) {
  const { metinCoz, satirlariOku, alanSayisiDenetle, uyariMetni } = await import('../../ice-aktarma.js');
  // Kapanmayan tırnak hata verir; yanlış yerdeki tırnağın yuttuğu satır sayısıyla söylenir (eskiden katılımcılar sessizce eksiliyordu).
  const { satirlar, ayrac, uyarilar } = satirlariOku(metinCoz(baytlar).metin);
  const bas = satirlar.findIndex(r => r.some(x => x.trim()));
  if (bas < 0) return [];
  const rows = satirlar.filter(r => r.some(x => x.trim()));
  rows.uyarilar = [...uyarilar, ...alanSayisiDenetle(satirlar, bas, ayrac).uyarilar].map(u => uyariMetni(u));
  return rows;
}
function variance(x) {
  if (x.length < 2) return null;
  const m = x.reduce((a, b) => a + b, 0) / x.length;
  return x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1);
}
function correlation(x, y) {
  const vx = variance(x),
    vy = variance(y);
  if (!vx || !vy) return null;
  const mx = x.reduce((a, b) => a + b, 0) / x.length,
    my = y.reduce((a, b) => a + b, 0) / y.length;
  return x.reduce((a, b, i) => a + (b - mx) * (y[i] - my), 0) / (x.length - 1) / Math.sqrt(vx * vy);
}
function analyzeMatrix(matrix) {
  return DIMS.map(d => {
    const qs = ITEMS.filter(q => q.dim === d.id),
      xs = matrix.map(a => qs.map(q => (q.reverse ? 6 - a[q.id] : a[q.id])));
    const totals = xs.map(r => r.reduce((a, b) => a + b, 0)),
      tv = variance(totals),
      ivs = qs.map((_, i) => variance(xs.map(r => r[i])));
    const alpha =
      tv && matrix.length >= 3
        ? (qs.length / (qs.length - 1)) * (1 - ivs.reduce((a, b) => a + b, 0) / tv)
        : null;
    const scores = totals.map(t => (t / qs.length - 1) * 25);
    return {
      id: d.id,
      name: d.name,
      n: matrix.length,
      mean: scores.reduce((a, b) => a + b, 0) / scores.length,
      sd: Math.sqrt(variance(scores) || 0),
      alpha,
      items: qs.map((q, i) => {
        const raw = matrix.map(r => r[q.id]);
        return {
          id: q.id,
          variance: ivs[i],
          correctedR: correlation(
            xs.map(r => r[i]),
            totals.map((t, j) => t - xs[j][i])
          ),
          endpointRate: raw.filter(x => x === 1 || x === 5).length / raw.length,
        };
      }),
    };
  });
}
function pilotRows(rows) {
  if (!rows.length) throw Error('Dosya boş.');
  const head = rows[0].map(x => x.replace(/^\uFEFF/, '').trim());
  const expected = ['participant_id', 'form_version', ...ITEMS.map(q => q.id)];
  if (
    head.length !== expected.length ||
    new Set(head).size !== head.length ||
    expected.some(x => !head.includes(x))
  )
    throw Error('Sütunlar v0.2 şablonuyla tam eşleşmeli. Şablonu indirip kullanın.');
  const ids = new Set(),
    matrix = [];
  let invalid = 0,
    duplicate = 0,
    wrongVersion = 0;
  for (const r of rows.slice(1)) {
    const map = Object.fromEntries(head.map((h, i) => [h, String(r[i] ?? '').trim()]));
    // Türkçe Excel 0.2'yi 0,2 olarak kaydeder; ikisi de aynı sürümdür.
    if (map.form_version.replace(',', '.') !== '0.2') {
      wrongVersion++;
      continue;
    }
    if (r.length !== head.length || !map.participant_id || ITEMS.some(q => !/^[1-5]$/.test(map[q.id]))) {
      invalid++;
      continue;
    }
    if (ids.has(map.participant_id)) {
      duplicate++;
      continue;
    }
    ids.add(map.participant_id);
    matrix.push(Object.fromEntries(ITEMS.map(q => [q.id, Number(map[q.id])])));
  }
  return { matrix, total: rows.length - 1, invalid, duplicate, wrongVersion };
}
async function analyzeFile(file) {
  const out = document.getElementById('pilot-results');
  out.innerHTML = '';
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw Error('Dosya 5 MB sınırını aşıyor.');
    const rows = await pilotDosyasi(new Uint8Array(await file.arrayBuffer()));
    if (rows.length > 10001) throw Error('En çok 10.000 katılımcı satırı kabul edilir.');
    const data = pilotRows(rows);
    if (data.matrix.length < 3)
      throw Error(
        `En az 3 tam, benzersiz v0.2 kayıt gerekir. Kabul: ${data.matrix.length}; geçersiz/eksik: ${data.invalid}; yinelenen: ${data.duplicate}; sürüm dışı: ${data.wrongVersion}. Üç kayıt yalnız hesabın yapılmasını sağlar, yeterli örneklem anlamına gelmez.`
      );
    const stats = analyzeMatrix(data.matrix),
      fmt = x => (x === null ? 'Hesaplanamaz' : x.toFixed(3));
    out.innerHTML = `<div class="notice">Yalnız yüklenen dosyanın betimsel analizi. Örneklemin gerçekliğini, temsil gücünü veya katılımcı onamını yazılım doğrulayamaz. Bu sonuçlar envanteri doğrulamaz.</div><p>Toplam ${data.total}; kabul ${data.matrix.length}; eksik/geçersiz ${data.invalid}; yinelenen ${data.duplicate}; sürüm dışı ${data.wrongVersion}.</p>${rows.uyarilar.map(u => `<p class="error">${esc(u)}</p>`).join('')}<div class="tablewrap" tabindex="0"><table><tr><th>Boyut</th><th>N</th><th>Ortalama /100</th><th>SS</th><th>Ham alfa</th></tr>${stats.map(s => `<tr><td>${s.name}</td><td>${s.n}</td><td>${fmt(s.mean)}</td><td>${fmt(s.sd)}</td><td>${fmt(s.alpha)}</td></tr>`).join('')}</table></div>${stats.map(s => `<details><summary>${s.name} · madde incelemesi</summary><div class="tablewrap" tabindex="0"><table><tr><th>Madde</th><th>Kodlanmış varyans</th><th>Düzeltilmiş madde-toplam r</th><th>1/5 yanıt oranı</th></tr>${s.items.map(i => `<tr><td>${i.id}</td><td>${fmt(i.variance)}</td><td>${fmt(i.correctedR)}</td><td>${(i.endpointRate * 100).toFixed(1)}%</td></tr>`).join('')}</table></div></details>`).join('')}<p>Alfa negatif veya yüksek olabilir; tek bir “geçti/kaldı” eşiği kullanılmaz. Sıfır varyansta korelasyon ve alfa hesaplanamaz.</p>`;
  } catch (e) {
    out.innerHTML = '<p class="error">' + esc(e.message) + '</p>';
  }
}
if (typeof module !== 'undefined')
  module.exports = { pilotDosyasi, variance, correlation, analyzeMatrix, pilotRows, PROTOCOL };

function exportPilotRow(isDemo) {
  if (isDemo) {
    alert(
      'Kurgusal örnek gerçek pilot verisine aktarılamaz. Kendi tamamlanmış araştırma formunuzu kullanın.'
    );
    return;
  }
  if (!state.complete) return;
  const code = state.alias || 'ANONIM_KOD_GIRIN';
  downloadText(
    'mizac-02-tek-katilimci.csv',
    '\uFEFF' +
      [
        ['participant_id', 'form_version', ...ITEMS.map(q => q.id)],
        [code, '0.2', ...ITEMS.map(q => state.answers[q.id])],
      ]
        .map(r => r.map(csvCell).join(','))
        .join('\n'),
    'text/csv;charset=utf-8'
  );
}
