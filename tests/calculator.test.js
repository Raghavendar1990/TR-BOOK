import { describe, expect, it } from 'vitest';
import { applyBasicOperation } from '../src/calculator.js';

describe('basic calculator running operations', () => {
  it('applies the supported operators', () => {
    expect(applyBasicOperation(63, '+', 36)).toBe(99);
    expect(applyBasicOperation(99, '−', 12)).toBe(87);
    expect(applyBasicOperation(12, '×', 3)).toBe(36);
    expect(applyBasicOperation(36, '÷', 4)).toBe(9);
    expect(Number.isNaN(applyBasicOperation(36, '÷', 0))).toBe(true);
  });
  it('supports chained running totals', () => {
    const first = applyBasicOperation(63, '+', 36);
    const second = applyBasicOperation(first, '+', 12);
    expect(second).toBe(111);
  });
});
