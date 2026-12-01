import { describe, expect, it } from 'vitest';
import { simpleInterest, compoundInterest, emiAmount, calculateAgeFromDob, monthDate, makeWinnerSchedule, paymentStatus, memberBalanceSheet, localDateISO, validateChittiPayment, resolveChittiMemberDetails } from '../src/extras.js';
describe('calculator formulas', () => {
  it('calculates simple interest', () => expect(simpleInterest(10000, 10, 2)).toEqual({ interest: 2000, total: 12000 }));
  it('calculates compound interest and zero rate', () => { expect(compoundInterest(10000, 10, 2, 1).total).toBeCloseTo(12100); expect(compoundInterest(10000, 0, 2, 12).total).toBe(10000); });
  it('calculates EMI at zero and positive rates', () => { expect(emiAmount(12000, 0, 12)).toBe(1000); expect(emiAmount(12000, 12, 12)).toBeCloseTo(1066.19, 2); });
});
describe('chitti schedule and member statement', () => {
  it('creates serial winners and timezone-stable month dates', () => { expect(monthDate('2026-01-31', 2)).toBe('2026-02-28'); expect(monthDate('2024-01-31', 2)).toBe('2024-02-29'); expect(monthDate('2026-12-31', 2)).toBe('2027-01-31'); expect(monthDate('2026-02-30', 1)).toBe(''); expect(makeWinnerSchedule(['a','b','c'], 3, '2026-01-01').map(x=>x.memberId)).toEqual(['a','b','c']); });
  it('tracks paid, partial, and pending installments', () => { expect(paymentStatus(1000,1000)).toBe('paid'); expect(paymentStatus(1000,250)).toBe('partial'); expect(paymentStatus(1000,0)).toBe('pending'); expect(paymentStatus(null,0)).toBe('rule-required'); });
  it('keeps taker old and revised obligation distinct and requires rule if missing', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'auto',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:1000,takerMonthly:null,payments:[{monthSerial:1,amount:1000},{monthSerial:2,amount:1000},{monthSerial:3,amount:1000}]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.oldObligation).toBe(3000); expect(sheet.oldRemaining).toBe(0); expect(sheet.remainingInstallments).toBe(9); expect(sheet.postRemaining).toBeNull(); expect(sheet.totalOutstanding).toBeNull(); });
  it('shows old installment before taking and revised installment after taking', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'auto',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:null,takerMonthly:800,payments:[]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.history[1].monthlyDue).toBe(1000); expect(sheet.history[2].monthlyDue).toBe(1000); expect(sheet.history[3].monthlyDue).toBe(800); });
  it('shows rule required for post-taking dues until configured', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'auto',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:null,takerMonthly:null,payments:[]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.history[3].monthlyDue).toBeNull(); expect(sheet.history[3].status).toBe('rule-required'); expect(sheet.totalOutstanding).toBeNull(); });
  it('uses manual monthly override for old obligation', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'manual',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:900,takerMonthly:800,payments:[]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.oldObligation).toBe(2700); expect(sheet.nonTakerObligation).toBe(10800); });
  it('keeps the pre-taking installment snapshot if the current override changes later', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'manual',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01',oldMonthly:1000}],members:[{id:'a',monthlyOverride:900,takerMonthly:800,payments:[{monthSerial:1,amount:1000},{monthSerial:2,amount:1000},{monthSerial:3,amount:1000}]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.oldMonthly).toBe(1000); expect(sheet.oldObligation).toBe(3000); expect(sheet.history[0].monthlyDue).toBe(1000); expect(sheet.nonTakerObligation).toBe(10800); expect(sheet.postTakingObligation).toBe(7200); });
  it('calculates taker revised installments only when configured', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'auto',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:1000,takerMonthly:800,payments:[{monthSerial:1,amount:1000},{monthSerial:2,amount:1000},{monthSerial:3,amount:1000}]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.postTakingObligation).toBe(7200); expect(sheet.postRemaining).toBe(7200); expect(sheet.totalOutstanding).toBe(7200); });
  it('counts completed Auto installments instead of partial-payment months', () => { const chit={value:1200,duration:3,startDate:'2026-01-01',mode:'auto',members:[{id:'m',payments:[{monthSerial:1,amount:100,status:'partial'},{monthSerial:2,amount:200,status:'partial'},{monthSerial:2,amount:200,status:'partial'},{monthSerial:3,amount:0,status:'pending'}]}]}; const sheet=memberBalanceSheet(chit,'m'); expect(sheet.paidMonths).toBe(1); expect(sheet.history.map(row=>row.status)).toEqual(['partial','paid','pending']); });
  it('honors manually overridden installment statuses for completed count', () => { const chit={value:900,duration:3,startDate:'2026-01-01',mode:'manual',members:[{id:'m',monthlyOverride:300,payments:[{monthSerial:1,amount:300,status:'paid'},{monthSerial:2,amount:0,status:'pending'},{monthSerial:3,amount:150,status:'partial'}]}]}; const sheet=memberBalanceSheet(chit,'m'); expect(sheet.paidMonths).toBe(1); expect(sheet.history.map(row=>row.status)).toEqual(['paid','pending','partial']); });
});

describe('device-local date formatting', () => {
  it('uses the device calendar date instead of the UTC date', () => {
    const previousTz = process.env.TZ;
    process.env.TZ = 'Asia/Kolkata';
    try {
      const justAfterMidnightInIndia = new Date('2026-11-30T19:00:00.000Z');
      expect(localDateISO(justAfterMidnightInIndia)).toBe('2026-12-01');
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });
  it('pads month and day with zeroes', () => {
    expect(localDateISO(new Date(2026, 0, 2, 12))).toBe('2026-01-02');
  });
});


describe('profile age calculation', () => {
  const today = new Date(2026, 11, 1);
  it('calculates age from DOB and respects whether the birthday has passed', () => {
    expect(calculateAgeFromDob('1990-12-01', today)).toBe(36);
    expect(calculateAgeFromDob('1990-12-02', today)).toBe(35);
  });
  it('rejects missing, invalid, and future birth dates', () => {
    expect(calculateAgeFromDob('', today)).toBe('');
    expect(calculateAgeFromDob('2026-02-30', today)).toBe('');
    expect(calculateAgeFromDob('2027-01-01', today)).toBe('');
  });
});


describe('Chitti payment validation', () => {
  it('requires the configured post-taking installment before Auto payments', () => {
    expect(validateChittiPayment({mode:'auto',status:'paid',amount:'',monthlyDue:null,afterTaking:true,takerMonthly:null})).toBe('rule-required');
    expect(validateChittiPayment({mode:'auto',status:'paid',amount:'',monthlyDue:800,afterTaking:true,takerMonthly:800})).toBe(null);
  });
  it('rejects invalid amounts and mismatched Manual payment statuses', () => {
    expect(validateChittiPayment({mode:'manual',status:'paid',amount:'500',monthlyDue:1000})).toBe('paid-under');
    expect(validateChittiPayment({mode:'manual',status:'partial',amount:'1000',monthlyDue:1000})).toBe('partial-not-less');
    expect(validateChittiPayment({mode:'manual',status:'partial',amount:'',monthlyDue:1000})).toBe('partial-amount');
    expect(validateChittiPayment({mode:'manual',status:'pending',amount:'5',monthlyDue:1000})).toBe('pending-amount');
    expect(validateChittiPayment({mode:'manual',status:'paid',amount:'',monthlyDue:null})).toBe('rule-amount');
  });
  it('accepts valid Manual partial, paid, and pending entries', () => {
    expect(validateChittiPayment({mode:'manual',status:'partial',amount:'400',monthlyDue:1000})).toBe(null);
    expect(validateChittiPayment({mode:'manual',status:'paid',amount:'1000',monthlyDue:1000})).toBe(null);
    expect(validateChittiPayment({mode:'manual',status:'paid',amount:'1200',monthlyDue:null})).toBe(null);
    expect(validateChittiPayment({mode:'manual',status:'pending',amount:'',monthlyDue:1000})).toBe(null);
  });
});


describe('Chitti member entry prefill and edits', () => {
  const people = [{id:'p1',name:'Original name',phone:'9999999999'}];
  it('uses edited name and phone rather than overwriting them from the linked account', () => {
    expect(resolveChittiMemberDetails({personId:'p1',name:'Edited name',phone:'8888888888'},people)).toEqual({name:'Edited name',phone:'8888888888',personId:'p1'});
  });
  it('prefills from the linked account when draft fields are empty', () => {
    expect(resolveChittiMemberDetails({personId:'p1',name:'',phone:''},people)).toEqual({name:'Original name',phone:'9999999999',personId:'p1'});
  });
  it('keeps manually entered new member details', () => {
    expect(resolveChittiMemberDetails({name:'New person',phone:'1234567890'},people)).toEqual({name:'New person',phone:'1234567890',personId:''});
  });
});
