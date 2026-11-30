export function balanceSignFor(value) {
  return Number(value) < 0 ? '-' : '';
}
export function balanceFor(history = []) {
  return history.reduce((balance, tx) => balance + (tx.type === 'given' ? Number(tx.amount || 0) : -Number(tx.amount || 0)), 0);
}
export function totalsFor(people = []) {
  return people.reduce((totals, person) => {
    for (const tx of person.history || []) {
      if (tx.type === 'given') totals.given += Number(tx.amount || 0);
      if (tx.type === 'received') totals.received += Number(tx.amount || 0);
    }
    return totals;
  }, { given: 0, received: 0 });
}
const allowedProofTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const maxProofDataUrlLength = 960_000;
function isValidProof(proof) {
  if (proof == null) return true;
  if (typeof proof !== 'object' || typeof proof.name !== 'string' || proof.name.length > 255 ||
      !allowedProofTypes.has(proof.mime) || typeof proof.dataUrl !== 'string' ||
      proof.dataUrl.length > maxProofDataUrlLength) return false;
  const prefix = 'data:' + proof.mime + ';base64,';
  if (!proof.dataUrl.startsWith(prefix)) return false;
  return /^[A-Za-z0-9+/]*={0,2}$/.test(proof.dataUrl.slice(prefix.length));
}
export function isValidBackup(value) {
  return Boolean(value && typeof value === 'object' && Array.isArray(value.people) && value.people.every(p =>
    p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim().length > 0 && Array.isArray(p.history) &&
    p.history.every(tx => tx && (tx.type === 'given' || tx.type === 'received') && Number.isFinite(Number(tx.amount)) && Number(tx.amount) > 0 && isValidProof(tx.proof))
  ));
}
export function normalizePeople(list = []) {
  return list.map(person => {
    const history = Array.isArray(person.history) ? person.history : [];
    if (history.length || !Number(person.balance)) return { ...person, history };
    const legacyAmount = Math.abs(Number(person.balance));
    return { ...person, history: [{
      id: `migration-${person.id}`,
      type: Number(person.balance) >= 0 ? 'given' : 'received',
      amount: legacyAmount,
      date: new Date(0).toISOString(),
      note: 'Imported opening balance'
    }] };
  });
}
