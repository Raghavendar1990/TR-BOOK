import { describe, expect, it } from 'vitest';
import {
  simpleInterest,
  compoundInterest,
  emiAmount,
  calculateAgeFromDob,
  monthDate,
  makeWinnerSchedule,
  paymentStatus,
  memberBalanceSheet,
  validateChittiPayment,
  resolveChittiMemberDetails
} from './extras.js';

describe('TR ACCOUNTANT finance helpers', () => {
  it('calculates simple interest without compounding', () => {
    expect(simpleInterest(10000, 12, 2)).toEqual({ interest: 2400, total: 12400 });
  });

  it('calculates annual compound interest', () => {
    const result = compoundInterest(10000, 10, 2);
    expect(result.total).toBeCloseTo(12100, 8);
    expect(result.interest).toBeCloseTo(2100, 8);
  });

  it('calculates EMI and handles zero interest', () => {
    expect(emiAmount(12000, 0, 12)).toBe(1000);
    expect(emiAmount(12000, 12, 12)).toBeCloseTo(1066.185, 2);
    expect(emiAmount(12000, 12, 0)).toBe(0);
  });

  it('validates DOB and calculates age before and after birthday', () => {
    expect(calculateAgeFromDob('2000-12-05', new Date(2026, 11, 4))).toBe(25);
    expect(calculateAgeFromDob('2000-12-05', new Date(2026, 11, 5))).toBe(26);
    expect(calculateAgeFromDob('2027-02-30', new Date(2026, 0, 1))).toBe('');
  });
});

describe('TR ACCOUNTANT Chitti schedule and obligations', () => {
  it('creates calendar-correct monthly dates including month-end clamping', () => {
    expect(monthDate('2026-01-31', 1)).toBe('2026-01-31');
    expect(monthDate('2026-01-31', 2)).toBe('2026-02-28');
    expect(monthDate('2026-01-31', 3)).toBe('2026-03-31');
    expect(monthDate('2026-02-30', 1)).toBe('');
  });

  it('creates one serial schedule row per duration month', () => {
    const rows = makeWinnerSchedule(['a', 'b'], 3, '2026-01-15');
    expect(rows.map(row => row.serial)).toEqual([1, 2, 3]);
    expect(rows.map(row => row.memberId)).toEqual(['a', 'b', 'a']);
    expect(rows[1].expectedDate).toBe('2026-02-15');
    expect(rows.every(row => row.takenDate === '')).toBe(true);
  });

  it('classifies paid, partial, pending and unknown-rule dues distinctly', () => {
    expect(paymentStatus(3000, 3000)).toBe('paid');
    expect(paymentStatus(3000, 1000)).toBe('partial');
    expect(paymentStatus(3000, 0)).toBe('pending');
    expect(paymentStatus(null, 0)).toBe('rule-required');
  });

  it('separates pre-taking and post-taking obligations in the member balance sheet', () => {
    const chit = {
      value: 60000,
      duration: 20,
      mode: 'auto',
      startDate: '2026-01-01',
      schedule: [{ serial: 1, memberId: 'm1', takenDate: '2026-01-01', oldMonthly: 3000 }],
      members: [{
        id: 'm1',
        monthlyOverride: null,
        takerMonthly: 3500,
        payments: [
          { monthSerial: 1, amount: 3000, date: '2026-01-01' },
          { monthSerial: 2, amount: 3500, date: '2026-02-01' }
        ]
      }]
    };
    const sheet = memberBalanceSheet(chit, 'm1');
    expect(sheet.takenSerial).toBe(1);
    expect(sheet.oldObligation).toBe(3000);
    expect(sheet.oldRemaining).toBe(0);
    expect(sheet.remainingInstallments).toBe(19);
    expect(sheet.postTakingObligation).toBe(66500);
    expect(sheet.paidBeforeTaking).toBe(3000);
    expect(sheet.paidAfterTaking).toBe(3500);
    expect(sheet.postRemaining).toBe(63000);
    expect(sheet.totalOutstanding).toBe(63000);
    expect(sheet.history[1].monthlyDue).toBe(3500);
  });

  it('does not invent a post-taking installment when its rule is missing', () => {
    const chit = {
      value: 60000, duration: 20, mode: 'auto', startDate: '2026-01-01',
      schedule: [{ serial: 1, memberId: 'm1', takenDate: '2026-01-01', oldMonthly: 3000 }],
      members: [{ id: 'm1', payments: [] }]
    };
    const sheet = memberBalanceSheet(chit, 'm1');
    expect(sheet.takerMonthly).toBeNull();
    expect(sheet.postTakingObligation).toBeNull();
    expect(sheet.history[1].monthlyDue).toBeNull();
    expect(sheet.history[1].status).toBe('rule-required');
  });

  it('validates manual payment states and requires the auto post-taking rule', () => {
    expect(validateChittiPayment({ mode: 'manual', status: 'pending', amount: '0', monthlyDue: 3000 })).toBeNull();
    expect(validateChittiPayment({ mode: 'manual', status: 'pending', amount: '100', monthlyDue: 3000 })).toBe('pending-amount');
    expect(validateChittiPayment({ mode: 'manual', status: 'partial', amount: '3000', monthlyDue: 3000 })).toBe('partial-not-less');
    expect(validateChittiPayment({ mode: 'manual', status: 'paid', amount: '2000', monthlyDue: 3000 })).toBe('paid-under');
    expect(validateChittiPayment({ mode: 'auto', status: 'paid', amount: '', monthlyDue: 3500, afterTaking: true, takerMonthly: null })).toBe('rule-required');
  });

  it('resolves a selected person while preserving explicitly edited draft values', () => {
    const people = [{ id: 'p1', name: 'Existing Person', phone: '9876543210' }];
    expect(resolveChittiMemberDetails({ personId: 'p1' }, people)).toEqual({
      name: 'Existing Person', phone: '9876543210', personId: 'p1'
    });
    expect(resolveChittiMemberDetails({ personId: 'p1', name: 'Edited Name', phone: '9123456780' }, people)).toEqual({
      name: 'Edited Name', phone: '9123456780', personId: 'p1'
    });
  });
});
