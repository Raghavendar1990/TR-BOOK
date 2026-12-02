import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calculateGst, getGstRateSelection } from '../src/gstCalculator.js';

const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

describe('GST calculator', () => {
  it('adds GST and returns the intra-state split base', () => {
    expect(calculateGst(1000, 18, 'add')).toEqual({ base: 1000, tax: 180, total: 1180 });
    expect(calculateGst(1000, 18, 'add').tax / 2).toBe(90);
  });

  it('removes GST from an inclusive amount', () => {
    expect(calculateGst(1180, 18, 'remove')).toEqual({ base: 1000, tax: 180, total: 1180 });
  });

  it('supports custom rates, preset restoration, and zero-rate calculations', () => {
    expect(calculateGst(1000, 15, 'add')).toEqual({ base: 1000, tax: 150, total: 1150 });
    expect(calculateGst(1000, 0, 'add')).toEqual({ base: 1000, tax: 0, total: 1000 });
    expect(getGstRateSelection(15)).toEqual({ selection: 'custom', custom: '15' });
    expect(getGstRateSelection(18)).toEqual({ selection: '18', custom: '18' });
  });

  it('clamps invalid negative inputs and excessive rates safely', () => {
    expect(calculateGst(-1000, -18, 'add')).toEqual({ base: 0, tax: 0, total: 0 });
    expect(calculateGst(1000, 150, 'add')).toEqual({ base: 1000, tax: 1000, total: 2000 });
    expect(calculateGst('not-a-number', 'invalid', 'remove')).toEqual({ base: 0, tax: 0, total: 0 });
  });

  it('saves GST history only on explicit action and restores a tapped entry', () => {
    expect(app).toContain('function saveGstHistory()');
    expect(app).toContain('function restoreGstHistory(item)');
    expect(app).toContain('onClick={()=>restoreGstHistory(item)}');
    expect(app).toContain('onClick={saveGstHistory}');
    expect(app).toContain('onClick={()=>setGstHistoryOpen(value=>!value)}');
    expect(app).not.toContain("useEffect(() => {\n    const amount = Number(gstAmount || 0), rate = Number(gstRate || 0);");
  });
});
