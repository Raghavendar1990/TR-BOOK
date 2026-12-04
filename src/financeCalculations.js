const nonNegative = value => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
};
export function calculateInterestResult({principal=0,rate=0,duration=0,durationUnit='year',rateUnit='year',days=0,mode='simple',frequency=1}={}) {
  const p=nonNegative(principal), enteredRate=nonNegative(rate)/100, amount=nonNegative(duration);
  const extraDays=durationUnit==='month'?Math.min(30,nonNegative(days)):0;
  const months=(durationUnit==='month'?amount:amount*12)+extraDays/30.4375;
  const years=months/12, annualRate=rateUnit==='month'?enteredRate*12:enteredRate;
  const periods=rateUnit==='month'?months:years, n=Math.max(1,Math.floor(nonNegative(frequency)||1));
  const total=mode==='compound'?p*Math.pow(1+annualRate/n,n*years):p*(1+enteredRate*periods);
  const safeTotal=Number.isFinite(total)?total:p;
  return {principal:p,interest:Math.max(0,safeTotal-p),total:safeTotal,months,years,periods,annualRate};
}
export function calculateEmi({principal=0,annualRate=0,months=0}={}) {
  const p=nonNegative(principal), annualPercent=nonNegative(annualRate), n=Math.min(600,Math.floor(nonNegative(months)));
  if(!n||!p)return {monthly:0,totalPayment:0,totalInterest:0,months:n};
  const monthlyRate=annualPercent/1200;
  const monthly=monthlyRate===0?p/n:p*monthlyRate*Math.pow(1+monthlyRate,n)/(Math.pow(1+monthlyRate,n)-1);
  const totalPayment=monthly*n;
  return {monthly,totalPayment,totalInterest:Math.max(0,totalPayment-p),months:n};
}
