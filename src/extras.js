export function simpleInterest(principal, rate, years) {
  const p = Number(principal) || 0; const r = Number(rate) || 0; const y = Number(years) || 0;
  const interest = p * r * y / 100; return { interest, total: p + interest };
}
export function compoundInterest(principal, rate, years, frequency = 1) {
  const p = Number(principal) || 0; const r = Number(rate) || 0; const y = Number(years) || 0; const n = Math.max(1, Number(frequency) || 1);
  const total = p * Math.pow(1 + r / (100 * n), n * y); return { interest: total - p, total };
}
export function emiAmount(principal, annualRate, months) {
  const p = Number(principal) || 0; const m = Math.max(0, Math.floor(Number(months) || 0)); if (m <= 0) return 0;
  const rate = (Number(annualRate) || 0) / 1200; if (rate === 0) return p / m;
  return p * rate * Math.pow(1 + rate, m) / (Math.pow(1 + rate, m) - 1);
}
export function calculateAgeFromDob(dob, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dob || ''));
  if (!match) return '';
  const year = Number(match[1]); const month = Number(match[2]); const day = Number(match[3]);
  const birth = new Date(year, month - 1, day);
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) return '';
  const current = today instanceof Date ? today : new Date(today);
  if (!Number.isFinite(current.getTime())) return '';
  const currentDay = new Date(current.getFullYear(), current.getMonth(), current.getDate());
  if (birth > currentDay) return '';
  let age = current.getFullYear() - year;
  if (current.getMonth() < month - 1 || (current.getMonth() === month - 1 && current.getDate() < day)) age -= 1;
  return age >= 0 ? age : '';
}
export function localDateISO(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function monthDate(startDate, serial) {
  // Work in UTC calendar components so the returned YYYY-MM-DD is identical
  // on Android (local timezone), browsers, and the UTC GitHub Actions runner.
  const match = /^\d{4}-\d{2}-\d{2}$/.test(String(startDate || ''))
    ? String(startDate).split('-').map(Number)
    : null;
  if (!match) return '';
  const [startYear, startMonth, startDay] = match;
  const base = new Date(Date.UTC(startYear, startMonth - 1, startDay));
  if (base.getUTCFullYear() !== startYear || base.getUTCMonth() !== startMonth - 1 || base.getUTCDate() !== startDay) return '';
  const monthOffset = Math.max(0, Math.floor(Number(serial) || 1) - 1);
  const monthIndex = startMonth - 1 + monthOffset;
  const year = startYear + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  const day = Math.min(startDay, new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return [year, String(month + 1).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}
export function makeWinnerSchedule(memberIds, duration, startDate) {
  const ids = Array.isArray(memberIds) ? memberIds : []; const count = Math.max(0, Math.floor(Number(duration) || 0));
  return Array.from({ length: count }, (_, i) => ({ serial: i + 1, memberId: ids.length ? ids[i % ids.length] : '', expectedDate: monthDate(startDate, i + 1), takenDate: '', oldMonthly: null, discountAmount: '', takerMonthly: '' }));
}
export function paymentStatus(monthlyDue, paidAmount) {
  if (monthlyDue == null || !Number.isFinite(Number(monthlyDue))) return 'rule-required';
  const due = Math.max(0, Number(monthlyDue) || 0); const paid = Math.max(0, Number(paidAmount) || 0); if (due === 0 || paid >= due) return 'paid'; if (paid > 0) return 'partial'; return 'pending';
}
export function memberBalanceSheet(chit, memberId) {
  const member = (chit?.members || []).find(m => m.id === memberId); if (!member) return null;
  const duration = Math.max(0, Number(chit.duration) || 0); const baseMonthly = Math.max(0, Number(chit.value) || 0) / Math.max(1, duration); const monthly = Math.max(0, Number(member.monthlyOverride ?? baseMonthly) || 0);
  const payments = (member.payments || []).slice(); const totalPaid = payments.reduce((s, p) => s + Math.max(0, Number(p.amount) || 0), 0);
  const takenRow = (chit.schedule || []).find(row => row.memberId === memberId && row.takenDate); const takenSerial = takenRow ? Number(takenRow.serial) : 0; const oldMonthly = takenSerial && takenRow?.oldMonthly != null && takenRow.oldMonthly !== '' ? Math.max(0, Number(takenRow.oldMonthly) || 0) : monthly;
  const paidBeforeTaking = takenSerial ? payments.filter(p => Number(p.monthSerial) <= takenSerial).reduce((s,p)=>s+Number(p.amount||0),0) : 0;
  const paidAfterTaking = takenSerial ? payments.filter(p => Number(p.monthSerial) > takenSerial).reduce((s,p)=>s+Number(p.amount||0),0) : 0;
  const oldObligation = takenSerial ? oldMonthly * takenSerial : 0; const oldRemaining = takenSerial ? Math.max(0, oldObligation - paidBeforeTaking) : 0;
  const remainingInstallments = takenSerial ? Math.max(0, duration - takenSerial) : duration; const takerMonthly = takenSerial && member.takerMonthly != null && member.takerMonthly !== '' ? Math.max(0, Number(member.takerMonthly) || 0) : null;
  const postTakingObligation = takerMonthly == null ? null : takerMonthly * remainingInstallments; const postRemaining = postTakingObligation == null ? null : Math.max(0, postTakingObligation - paidAfterTaking);
  const nonTakerObligation = monthly * duration; const nonTakerRemaining = Math.max(0, nonTakerObligation - totalPaid); const totalOutstanding = takenSerial ? (postRemaining == null ? null : oldRemaining + postRemaining) : nonTakerRemaining;

  const history = Array.from({ length: duration }, (_, i) => { const serial = i + 1; const ruleUnknown = Boolean(takenSerial && serial > takenSerial && takerMonthly == null); const monthlyDue = ruleUnknown ? null : takenSerial && serial > takenSerial && takerMonthly != null ? takerMonthly : takenSerial && serial <= takenSerial ? oldMonthly : monthly; const paid = payments.filter(p => Number(p.monthSerial) === serial).reduce((s,p)=>s+Number(p.amount||0),0); const explicit = chit.mode === 'manual' ? payments.filter(p=>Number(p.monthSerial)===serial).map(p=>p.status).filter(Boolean).pop() : null; return { serial, date: monthDate(chit.startDate, serial), monthlyDue, paid, status: explicit || paymentStatus(monthlyDue, paid) }; });
  const paidMonths = history.filter(row => row.status === 'paid').length;
  return { member, duration, baseMonthly, monthly, oldMonthly, totalPaid, paidMonths, takenRow, takenSerial, paidBeforeTaking, paidAfterTaking, oldObligation, oldRemaining, remainingInstallments, takerMonthly, postTakingObligation, postRemaining, nonTakerObligation, nonTakerRemaining, totalOutstanding, history };
}

export function validateChittiPayment({ mode, status, amount, monthlyDue, afterTaking, takerMonthly }) {
  const hasAmount = amount !== '' && amount !== null && amount !== undefined;
  const numericAmount = hasAmount ? Number(amount) : 0;
  if (mode === 'auto' && afterTaking && (takerMonthly == null || takerMonthly === '')) return 'rule-required';
  if (hasAmount && (!Number.isFinite(numericAmount) || numericAmount < 0)) return 'amount';
  if (mode !== 'manual') return null;
  if (status === 'pending') return hasAmount && numericAmount > 0 ? 'pending-amount' : null;
  if (status === 'partial') {
    if (!hasAmount || numericAmount <= 0) return 'partial-amount';
    if (monthlyDue != null && Number.isFinite(Number(monthlyDue)) && numericAmount >= Number(monthlyDue)) return 'partial-not-less';
    return null;
  }
  if (status === 'paid') {
    if (monthlyDue == null && !hasAmount) return 'rule-amount';
    if (monthlyDue != null && hasAmount && numericAmount < Number(monthlyDue)) return 'paid-under';
  }
  return null;
}

export function resolveChittiMemberDetails(draftMember, people = []) {
  const person = people.find(candidate => candidate.id === draftMember?.personId);
  return {
    name: String(draftMember?.name || person?.name || '').trim(),
    phone: String(draftMember?.phone || person?.phone || ''),
    personId: draftMember?.personId || ''
  };
}
