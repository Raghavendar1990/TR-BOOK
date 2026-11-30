import { describe, expect, it } from 'vitest';
import { balanceFor, totalsFor, isValidBackup, normalizePeople } from '../src/ledger.js';
describe('ledger calculations', () => {
  it('calculates due as given minus received', () => {
    expect(balanceFor([{ type: 'given', amount: 100 }, { type: 'received', amount: 35 }])).toBe(65);
  });
  it('reports gross totals separately', () => {
    expect(totalsFor([{ history: [{ type: 'given', amount: 100 }, { type: 'received', amount: 20 }] }]))
      .toEqual({ given: 100, received: 20 });
  });
  it('rejects malformed backup entries', () => {
    expect(isValidBackup({ people: [{ id: '1', name: 'A', history: [{ type: 'given', amount: -1 }] }] })).toBe(false);
    expect(isValidBackup({ people: [{ id: '1', name: 'A', history: [] }] })).toBe(true);
  });
  it('migrates old balance-only records', () => {
    const result = normalizePeople([{ id: '1', name: 'Old', balance: -42 }]);
    expect(balanceFor(result[0].history)).toBe(-42);
  });
});
