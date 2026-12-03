export function applyBasicOperation(a, operator, b) {
  const left = Number(a);
  const right = Number(b);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return NaN;
  if (operator === '+') return left + right;
  if (operator === '−' || operator === '-') return left - right;
  if (operator === '×' || operator === '*') return left * right;
  if (operator === '÷' || operator === '/') return right === 0 ? NaN : left / right;
  return right;
}
