import { describe, expect, it } from 'vitest';
import { calculateInvoiceTotals } from '../src/businessInvoice.js';

describe('TR BUSINESS item-wise GST invoice totals', () => {
  it('splits intra-state GST equally into CGST and SGST', () => {
    const result = calculateInvoiceTotals([
      { description: 'Item A', quantity: 2, rate: 100, gstRate: 18 }
    ], 'intra');
    expect(result.taxableTotal).toBe(200);
    expect(result.cgst).toBe(18);
    expect(result.sgst).toBe(18);
    expect(result.igst).toBe(0);
    expect(result.grandTotal).toBe(236);
  });

  it('uses IGST for inter-state supplies', () => {
    const result = calculateInvoiceTotals([
      { description: 'Service', quantity: 1, rate: 1000, gstRate: 15 }
    ], 'inter');
    expect(result.taxableTotal).toBe(1000);
    expect(result.igst).toBe(150);
    expect(result.cgst).toBe(0);
    expect(result.sgst).toBe(0);
    expect(result.grandTotal).toBe(1150);
  });

  it('supports different GST percentages for each invoice item', () => {
    const result = calculateInvoiceTotals([
      { description: 'Item A', quantity: 1, rate: 100, gstRate: 5 },
      { description: 'Item B', quantity: 3, rate: 200, gstRate: 18 },
      { description: 'Item C', quantity: 2, rate: 50, gstRate: 10 }
    ], 'intra');
    expect(result.taxableTotal).toBe(800);
    expect(result.gstTotal).toBe(123);
    expect(result.grandTotal).toBe(923);
  });

  it('clamps invalid negative amounts and caps the GST rate at 100 percent', () => {
    const result = calculateInvoiceTotals([
      { description: 'Invalid', quantity: -2, rate: -10, gstRate: 150 }
    ], 'inter');
    expect(result.taxableTotal).toBe(0);
    expect(result.gstTotal).toBe(0);
    expect(result.grandTotal).toBe(0);
  });

  it('rounds line taxes and grand totals to two decimal places', () => {
    const result = calculateInvoiceTotals([
      { description: 'Fractional', quantity: 3, rate: 33.333, gstRate: 18 }
    ], 'intra');
    expect(result.rows[0].taxable).toBe(100);
    expect(result.rows[0].tax).toBe(18);
    expect(result.grandTotal).toBe(118);
  });
});
