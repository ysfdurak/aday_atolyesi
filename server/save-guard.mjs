// Hesap kaydı koruması. Kural web/core.js → AA.hasWork ile aynıdır (tests/check-save-guard.mjs karşılaştırır).
const filled = v =>
  Array.isArray(v)
    ? v.length > 0
    : v && typeof v === 'object'
      ? Object.values(v).some(filled)
      : typeof v === 'string'
        ? !!v.trim()
        : v === true;
const keyed = v => !!v && typeof v === 'object' && Object.keys(v).length > 0;

/** Bu cihazdan hiç çıkmaması gereken kayıtlar. Eski sekmeler gönderse de sunucu saklamaz. */
export const DEVICE_ONLY = ['mizac-v2'];

/** Kayıtta kaybedilecek bir çalışma var mı? Yalnız açılmış ekranların boş kayıtları çalışma sayılmaz. */
export function hasWork(values) {
  const get = k => {
    try {
      return JSON.parse(values?.[k] ?? 'null') || {};
    } catch {
      return { okunamadi: true };
    }
  };
  const st = get('aa-state-v1'),
    z = get('zp-data-v1'),
    s = get('zp-session-v1'),
    m = get('mizac-v2'),
    r = get('rol-atolyesi-v1');
  return (
    [
      st.profile,
      st.examples,
      st.checks,
      st.assessments,
      st.drafts,
      st.fileEvidence,
      st.rehearsal,
      st.growth,
      st.cv,
      z.answers,
      z.sessions,
      z.reports,
      z.errorReviews,
      s.questions,
    ].some(filled) ||
    [m.answers, m.scenarios, m.motives, m.preferenceEvidence, r.answers, r.reasoning].some(keyed) ||
    [st, z, s, m, r].some(x => x.okunamadi === true)
  );
}
