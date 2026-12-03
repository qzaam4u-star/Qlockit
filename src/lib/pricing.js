// Checkout maths, following qlockit.in: apply the coupon first, then the Qlockit
// Wallet balance on what is left. Platform fee = 2% payment gateway charge + 18% GST on that charge.

export const GATEWAY_RATE = 0.02;
export const GST_RATE = 0.18;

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
  const afterCoupon = round2(itemTotal - discount);
  const gatewayFee = round2(afterCoupon * GATEWAY_RATE);
  const gst = round2(gatewayFee * GST_RATE);
  const total = round2(afterCoupon + gatewayFee + gst);
  const walletUsed = useWallet ? round2(Math.min(walletBalance, total)) : 0;
  const payable = round2(total - walletUsed);
  return {
    itemTotal,
    savedOnMenu: round2(Math.max(0, mrpTotal - itemTotal)),
    discount,
    gatewayFee,
    gst,
    total,
    walletUsed,
    payable,
  };
}
