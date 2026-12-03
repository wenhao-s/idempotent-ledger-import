// Deliberately bad: the float handling an agent tends to reach for with money.
export function applyFee(amountText: string): string {
  const amount = parseFloat(amountText);
  const fee = Number.parseFloat("0.03") * amount;
  return (amount + fee * 1.1).toFixed(2);
}
