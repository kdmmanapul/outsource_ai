// Forms accept human-readable amounts; persistence continues to use integer cents.
// This release's money forms support currencies with two decimal places.
export function parseMoneyAmount(input: string): number {
  const value = input.trim();
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(value))
    throw new Error(
      "Enter an amount such as 999.00, with at most two decimal places.",
    );
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole || "0") * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount)) throw new Error("Amount is too large.");
  return amount;
}
export function moneyInputValue(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("Use integer minor units");
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, "0")}`;
}
export function paymentPlan(amount: number, retainer = false): number[] | null {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("Use integer minor units");
  if (retainer || amount < 50_000) return [100];
  if (amount <= 200_000) return [50, 50];
  if (amount <= 500_000) return [40, 30, 30];
  if (amount <= 1_000_000) return [30, 40, 30];
  return null;
}
export function collectedRevenue(
  payments: ReadonlyArray<{ amount: number; currency: string; status: string }>,
) {
  const totals: Record<string, number> = {};
  for (const p of payments) {
    if (!Number.isSafeInteger(p.amount) || p.amount < 0)
      throw new Error("Invalid payment amount");
    if (p.status === "collected")
      totals[p.currency] = (totals[p.currency] ?? 0) + p.amount;
  }
  return totals;
}
