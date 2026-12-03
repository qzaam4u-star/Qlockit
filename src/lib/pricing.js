// Checkout maths, following qlockit.in: apply the coupon first, then the Qlockit
// Wallet balance on what is left.
//
// Transparent pricing: the restaurant's food bill is shown separately from Qlockit's
// platform fee. The platform fee (covers secure payments, live order tracking and
// refund protection) is a % of the food bill after the coupon, with GST on the fee.
// Admin can change these numbers here (later from the admin panel).

export const PLATFORM_FEE_RATE = 0.02; // 2% of the food bill after discount
export const PLATFORM_FEE_GST_RATE = 0.18; // 18% GST on the platform fee

// Kept for older imports.
export const GATEWAY_RATE = PLATFORM_FEE_RATE;
export const GST_RATE = PLATFORM_FEE_GST_RATE;

// Sample coupons for testing (later from the backend / admin panel).
export const coupons = [
  { code: 'QLOCK50', title: '₹50 off on orders above ₹249', type: 'flat', value: 50, minOrder: 249 },
  { code: 'SKIPQ20', title: '20% off up to ₹100', type: 'percent', value: 20, maxDiscount: 100, minOrder: 149 },
  { code: 'STREAK30', title: '₹30 off your streak order', type: 'flat', value: 30, minOrder: 99 },
];

const round2 = (n) => Math.round(n * 100) / 100;

export function lineUnitPrice(item, choices = []) {
  return item.price + choices.reduce((s, c) => s + c.price, 0);
}

export function couponDiscount(coupon, itemTotal) {
  if (!coupon || itemTotal < coupon.minOrder) return 0;
  if (coupon.type === 'flat') return Math.min(coupon.value, itemTotal);
  return Math.min(round2((itemTotal * coupon.value) / 100), coupon.maxDiscount ?? Infinity);
}

export function computeBill({ lines, coupon, walletBalance = 0, useWallet = false }) {
  const itemTotal = round2(lines.reduce((s, l) => s + l.unitPrice * l.qty, 0));
  const mrpTotal = round2(lines.reduce((s, l) => s + (l.mrp ?? l.unitPrice) * l.qty, 0));
  const discount = couponDiscount(coupon, itemTotal);
  const foodBill = round2(itemTotal - discount);
  const platformFee = round2(foodBill * PLATFORM_FEE_RATE);
  const gst = round2(platformFee * PLATFORM_FEE_GST_RATE);
  const total = round2(foodBill + platformFee + gst);
  const walletUsed = useWallet ? round2(Math.min(walletBalance, total)) : 0;
  const payable = round2(total - walletUsed);
  return {
    itemTotal, // food subtotal (menu prices)
    savedOnMenu: round2(Math.max(0, mrpTotal - itemTotal)),
    discount, // coupon
    foodBill, // what the restaurant receives
    platformFee,
    gatewayFee: platformFee, // same value, for orders saved before the rename
    gst, // tax on the platform fee
    total,
    walletUsed,
    payable,
  };
}

// Works for new and older saved orders.
export function platformFeeOf(bill) {
  return bill.platformFee ?? bill.gatewayFee ?? 0;
}
