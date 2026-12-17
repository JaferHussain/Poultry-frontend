export const AMOUNT_TOLERANCE = 0.005;

export function isZeroAmount(amount: number) {
  return Math.abs(amount) < AMOUNT_TOLERANCE;
}

export function absoluteAmount(amount: number) {
  return Math.abs(amount);
}

export function lineAmount(line: { debit: number; credit: number }) {
  return Math.max(Math.abs(line.debit), Math.abs(line.credit));
}
