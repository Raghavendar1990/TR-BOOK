import { describe, expect, it } from 'vitest';
import { simpleInterest, compoundInterest, emiAmount, monthDate, makeWinnerSchedule, paymentStatus, memberBalanceSheet } from '../src/extras.js';
describe('calculator formulas', () => {
  it('calculates simple interest', () => expect(simpleInterest(10000, 10, 2)).toEqual({ interest: 2000, total: 12000 }));
  it('calculates compound interest and zero rate', () => { expect(compoundInterest(10000, 10, 2, 1).total).toBeCloseTo(12100); expect(compoundInterest(10000, 0, 2, 12).total).toBe(10000); });
  it('calculates EMI at zero and positive rates', () => { expect(emiAmount(12000, 0, 12)).toBe(1000); expect(emiAmount(12000, 12, 12)).toBeCloseTo(1066.19, 2); });
});
describe('chitti schedule and member statement', () => {
  it('creates serial winners and month dates', () => { expect(monthDate('2026-01-31', 2)).toBe('2026-02-28'); expect(makeWinnerSchedule(['a','b','c'], 3, '2026-01-01').map(x=>x.memberId)).toEqual(['a','b','c']); });
  it('tracks paid, partial, and pending installments', () => { expect(paymentStatus(1000,1000)).toBe('paid'); expect(paymentStatus(1000,250)).toBe('partial'); expect(paymentStatus(1000,0)).toBe('pending'); });
  it('keeps taker old and revised obligation distinct and requires rule if missing', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'auto',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:1000,takerMonthly:null,payments:[{monthSerial:1,amount:1000},{monthSerial:2,amount:1000},{monthSerial:3,amount:1000}]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.oldObligation).toBe(3000); expect(sheet.oldRemaining).toBe(0); expect(sheet.remainingInstallments).toBe(9); expect(sheet.postRemaining).toBeNull(); expect(sheet.totalOutstanding).toBeNull(); });
  it('calculates taker revised installments only when configured', () => { const chit={value:12000,duration:12,startDate:'2026-01-01',mode:'auto',schedule:[{serial:3,memberId:'a',takenDate:'2026-03-01'}],members:[{id:'a',monthlyOverride:1000,takerMonthly:800,payments:[{monthSerial:1,amount:1000},{monthSerial:2,amount:1000},{monthSerial:3,amount:1000}]}]}; const sheet=memberBalanceSheet(chit,'a'); expect(sheet.postTakingObligation).toBe(7200); expect(sheet.postRemaining).toBe(7200); expect(sheet.totalOutstanding).toBe(7200); });
});
