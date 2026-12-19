export const MAX_WISH_INR = 5000;
export const MONTHLY_WISH_MESSAGE =
  "🎅 Santa’s keeping an eye on that eager wishlist! One wish per month—let someone else have a turn. Come back next month.";

// Calendar months follow India time, including at the UTC month boundary.
export function wishMonth(now = new Date()) {
  const india = new Date(now.getTime() + 330 * 60 * 1000);
  const year = india.getUTCFullYear();
  const month = india.getUTCMonth();
  return {
    key: `${year}-${String(month + 1).padStart(2, "0")}`,
    start: new Date(Date.UTC(year, month, 1) - 330 * 60 * 1000),
    end: new Date(Date.UTC(year, month + 1, 1) - 330 * 60 * 1000),
  };
}
export function wishAmountStatus(amount: number) {
  if (!amount)
    return "✉️ What’s on your letter to Santa? Choose an amount up to ₹5,000.";
  if (!Number.isInteger(amount) || amount < 1)
    return "🧐 Santa counts in whole rupees. Enter a whole amount from ₹1 to ₹5,000.";
  if (amount > MAX_WISH_INR)
    return "🛷 Easy there! Santa’s sleigh has a ₹5,000 limit per wish.";
  if (amount === MAX_WISH_INR)
    return "🎅 A full sleigh! Your wish is right at the ₹5,000 limit.";
  return "🎁 That fits in Santa’s sack. One thoughtful wish, ready for its letter.";
}
