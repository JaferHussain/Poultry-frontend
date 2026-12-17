/** Total amount of weight × rate, rounded to whole rupees. */
export function roundProduct(weight: number, rate: number) {
  const product = weight * rate;
  return Math.round(product + Number.EPSILON);
}

/** True when weight or rate differ by more than the input precision. */
export function amountsChanged(weight: number, rate: number, previousWeight: number, previousRate: number) {
  return Math.abs(weight - previousWeight) > 0.0005 || Math.abs(rate - previousRate) > 0.0005;
}
