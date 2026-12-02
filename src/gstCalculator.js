const roundMoney = value => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

export function calculateGst(amount, rate, mode = 'add') {
  const rawAmount = Number(amount);
  const rawRate = Number(rate);
  const safeAmount = Number.isFinite(rawAmount) ? Math.max(0, rawAmount) : 0;
  const safeRate = Number.isFinite(rawRate) ? Math.min(100, Math.max(0, rawRate)) : 0;
  if (mode === 'remove') {
    const base = safeAmount / (1 + safeRate / 100);
    return { base: roundMoney(base), tax: roundMoney(safeAmount - base), total: roundMoney(safeAmount) };
  }
  const tax = roundMoney(safeAmount * safeRate / 100);
  return { base: roundMoney(safeAmount), tax, total: roundMoney(safeAmount + tax) };
}

export function getGstRateSelection(rate) {
  const value = Number(rate);
  const normalized = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  const presets = [0, 3, 5, 12, 18, 28];
  return presets.includes(normalized)
    ? { selection: String(normalized), custom: String(normalized) }
    : { selection: 'custom', custom: String(normalized) };
}
