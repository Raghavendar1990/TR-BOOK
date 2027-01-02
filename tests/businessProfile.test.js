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

  it('keeps item-wise GST and the PDF invoice flow intact', () => {
    expect(business).toContain("calculateInvoiceTotals(invoice.gstMode==='without'?invoiceItems.map(item=>({...item,gstRate:'0'})):invoiceItems,invoice.supplyType)");
    expect(business).toContain(">With GST</button>");
    expect(business).toContain(">CGST + SGST</button>");
    expect(business).toContain(">IGST</button>");
    expect(business).toContain("gstSelection==='with'");
    expect(business).toContain("gstSelection==='intra'");
    expect(business).toContain("gstSelection==='inter'");
    expect(business).toContain('GST Invoice');
    expect(business).toContain('generateInvoicePdf');
    expect(business).toContain('company.signature');
    expect(business).toContain('company.logo');
  });
});
