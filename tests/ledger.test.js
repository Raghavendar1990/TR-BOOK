import { describe, expect, it } from 'vitest';
import { balanceFor, balanceSignFor, totalsFor, isValidBackup, normalizePeople } from '../src/ledger.js';
describe('ledger calculations', () => {
  it('keeps advance balances visibly negative in statements', () => {
    expect(balanceSignFor(45)).toBe('');
    expect(balanceSignFor(0)).toBe('');
    expect(balanceSignFor(-45)).toBe('-');
  });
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
  it('validates supported proof attachments and their data URLs', () => {
    const proof = { name: 'receipt.png', mime: 'image/png', dataUrl: 'data:image/png;base64,AAAA' };
    expect(isValidBackup({ people: [{ id: '1', name: 'A', history: [{ type: 'given', amount: 10, proof }] }] })).toBe(true);
    expect(isValidBackup({ people: [{ id: '1', name: 'A', history: [{ type: 'given', amount: 10, proof: { ...proof, mime: 'text/html' } }] }] })).toBe(false);
    expect(isValidBackup({ people: [{ id: '1', name: 'A', history: [{ type: 'given', amount: 10, proof: { ...proof, dataUrl: 'javascript:alert(1)' } }] }] })).toBe(false);
    expect(isValidBackup({ people: [{ id: '1', name: 'A', history: [{ type: 'given', amount: 10, proof: { ...proof, dataUrl: 'data:image/png;base64,' + 'A'.repeat(960001) } }] }] })).toBe(false);
  });
  it('migrates old balance-only records', () => {
    const result = normalizePeople([{ id: '1', name: 'Old', balance: -42 }]);
    expect(balanceFor(result[0].history)).toBe(-42);
  });
});
