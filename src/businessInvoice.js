const roundMoney = value => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

export function calculateInvoiceTotals(items = [], supplyType = 'intra') {
  const rows = (Array.isArray(items) ? items : []).map((item, index) => {
    const quantity = Math.max(0, Number(item?.quantity) || 0);
    const rate = Math.max(0, Number(item?.rate) || 0);
    const gstRate = Math.min(100, Math.max(0, Number(item?.gstRate) || 0));
    const taxable = roundMoney(quantity * rate);
    const tax = roundMoney(taxable * gstRate / 100);
    return {
      index,
      description: String(item?.description || '').trim(),
      quantity,
      rate,
      gstRate,
      taxable,
      tax,
      total: roundMoney(taxable + tax)
    };
  });
  const taxableTotal = roundMoney(rows.reduce((sum, row) => sum + row.taxable, 0));
  const gstTotal = roundMoney(rows.reduce((sum, row) => sum + row.tax, 0));
  const interState = supplyType === 'inter';
  const cgst = interState ? 0 : roundMoney(gstTotal / 2);
  const sgst = interState ? 0 : roundMoney(gstTotal - cgst);
  const igst = interState ? gstTotal : 0;
  return {
    rows,
    taxableTotal,
    gstTotal,
    cgst,
    sgst,
    igst,
    grandTotal: roundMoney(taxableTotal + gstTotal)
  };
}
