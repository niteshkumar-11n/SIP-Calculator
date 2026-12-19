export const DEFAULTS = Object.freeze({ amount: 5000, rate: 12, years: 10 });
export const LIMITS = Object.freeze({
  amount: { min: 100, max: 1000000, step: 100 },
  rate: { min: 0, max: 30, step: 0.1 },
  years: { min: 1, max: 40, step: 1 },
});
export function validateSip(input) {
  const errors = {};
  for (const [key, range] of Object.entries(LIMITS)) {
    const n = input?.[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < range.min || n > range.max) {
      errors[key] = `Enter a value from ${range.min.toLocaleString('en-IN')} to ${range.max.toLocaleString('en-IN')}.`;
    } else if (key !== 'rate' && !Number.isInteger(n)) {
      errors[key] = 'Please enter a whole number.';
    }
  }
  return errors;
}
export function calculateSip(input) {
  const errors = validateSip(input);
  if (Object.keys(errors).length) throw new TypeError('Invalid SIP parameters');
  const { amount, rate, years } = input;
  const monthlyRate = rate / 1200;
  const months = years * 12;
  const invested = amount * months;
  // Annuity due: contribution is made at the beginning of every month.
  const total = monthlyRate === 0 ? invested :
    amount * Math.expm1(months * Math.log1p(monthlyRate)) / monthlyRate * (1 + monthlyRate);
  const roundedTotal = Math.round(total);
  return { invested, returns: roundedTotal - invested, total: roundedTotal };
}
export const formatINR = value => new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', maximumFractionDigits:0 }).format(value);
export function compactINR(value) {
  if (value >= 1e7) return '₹' + (value / 1e7).toLocaleString('en-IN', {maximumFractionDigits:1}) + ' Cr';
  if (value >= 1e5) return '₹' + (value / 1e5).toLocaleString('en-IN', {maximumFractionDigits:1}) + ' L';
  if (value >= 1000) return '₹' + (value / 1000).toLocaleString('en-IN', {maximumFractionDigits:1}) + 'k';
  return formatINR(value);
}
