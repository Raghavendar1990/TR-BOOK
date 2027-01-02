import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const business = readFileSync(new URL('../src/Business.jsx', import.meta.url), 'utf8');

describe('TR BUSINESS company profile', () => {
  it('supports multiple additional office phone numbers', () => {
    expect(business).toContain("officePhones:Array.isArray(data.company?.officePhones)?data.company.officePhones:[]");
    expect(business).toContain('company.officePhones.map');
    expect(business).toContain('Add office number');
    expect(business).toContain('company.officePhones.filter');
  });

  it('prints the main and additional company phone numbers on the GST invoice', () => {
    expect(business).toContain('const officePhones=[company.phone,...(Array.isArray(company.officePhones)?company.officePhones:[])]');
    expect(business).toContain("doc.text('Phone: '+officePhones.join(' / '),companyX,y)");
  });

  it('keeps item-wise GST and the A4 PDF invoice flow intact', () => {
    expect(business).toContain("calculateInvoiceTotals(invoice.gstMode==='without'?invoiceItems.map(item=>({...item,gstRate:'0'})):invoiceItems,invoice.supplyType)");
    expect(business).toContain("t('ఇన్వాయిస్ తయారు చేయి','Generate Invoice')");
    expect(business).toContain("t('GST లేకుండా','Without GST')");
    expect(business).toContain("t('GST జోడించు','Add GST')");
    expect(business).toContain('A4 GST Invoice');
    expect(business).toContain('generateInvoicePdf');
    expect(business).toContain('company.signature');
    expect(business).toContain('company.logo');
  });
});
