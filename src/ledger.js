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
export function isValidBackup(value) {
  return Boolean(value && typeof value === 'object' && Array.isArray(value.people) && value.people.every(p =>
    p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.history) &&
    p.history.every(tx => tx && (tx.type === 'given' || tx.type === 'received') && Number.isFinite(Number(tx.amount)) && Number(tx.amount) > 0)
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
