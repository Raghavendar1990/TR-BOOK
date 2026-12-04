import {describe,expect,it} from 'vitest';
import {calculateEmi,calculateInterestResult} from '../src/financeCalculations.js';
describe('interest calculator formulas',()=>{
 it('calculates simple annual and monthly interest',()=>{
  expect(calculateInterestResult({principal:10000,rate:12,duration:1}).total).toBeCloseTo(11200,8);
  expect(calculateInterestResult({principal:10000,rate:2,duration:3,durationUnit:'month',rateUnit:'month'}).total).toBeCloseTo(10600,8);
 });
 it('uses extra days only for month-based durations',()=>{
  expect(calculateInterestResult({principal:10000,rate:12,duration:1,durationUnit:'year',days:30}).total).toBeCloseTo(11200,8);
  const partial=calculateInterestResult({principal:10000,rate:12,duration:6,durationUnit:'month',days:15});
  expect(partial.total).toBeGreaterThan(10600); expect(partial.total).toBeLessThan(10700);
 });
 it('calculates compound interest for selected frequency',()=>{
  expect(calculateInterestResult({principal:10000,rate:12,duration:1,mode:'compound',frequency:4}).total).toBeCloseTo(11255.088,2);
  expect(calculateInterestResult({principal:10000,rate:2,duration:3,durationUnit:'month',rateUnit:'month',mode:'compound',frequency:12}).total).toBeCloseTo(10612.08,1);
 });
 it('calculates reducing-balance and zero-interest EMI',()=>{
  expect(calculateEmi({principal:100000,annualRate:12,months:12}).monthly).toBeCloseTo(8884.8789,3);
  expect(calculateEmi({principal:12000,annualRate:0,months:12})).toEqual({monthly:1000,totalPayment:12000,totalInterest:0,months:12});
 });
 it('uses whole months and clamps negative inputs',()=>{
  expect(calculateEmi({principal:12000,annualRate:0,months:12.8}).months).toBe(12);
  expect(calculateEmi({principal:-12000,annualRate:-5,months:12})).toEqual({monthly:0,totalPayment:0,totalInterest:0,months:12});
 });
});
