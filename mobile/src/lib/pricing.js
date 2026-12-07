// Checkout maths: apply the coupon first, then Qlockit Cash on what is left.
// (The server repeats this in place_order; the app never decides the final bill.)
//
// The customer sees ONE amount, "Platform Fee". Internally it covers the Razorpay
// payment gateway charge on the food bill plus GST on that charge. The rates below
// are never shown in the app. Admin can change them here (later from the admin panel).

export const PLATFORM_FEE_RATE = 0.02; // Razorpay gateway charge on the food bill after discount
export const PLATFORM_FEE_GST_RATE = 0.18; // GST on the gateway charge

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

// cashAvailable: Qlockit Cash usable at this restaurant. cashAmount: how much the
// customer chose to apply (empty = as much as possible).
export function computeBill({ lines, coupon, cashAvailable = 0, useCash = false, cashAmount = null }) {
  const itemTotal = round2(lines.reduce((s, l) => s + l.unitPrice * l.qty, 0));
  const mrpTotal = round2(lines.reduce((s, l) => s + (l.mrp ?? l.unitPrice) * l.qty, 0));
  const discount = couponDiscount(coupon, itemTotal);
  const foodBill = round2(itemTotal - discount);
  const gatewayCharge = round2(foodBill * PLATFORM_FEE_RATE);
  const gatewayGst = round2(gatewayCharge * PLATFORM_FEE_GST_RATE);
  const platformFee = round2(gatewayCharge + gatewayGst); // the only fee the customer sees
  const total = round2(foodBill + platformFee);
  const wanted = cashAmount != null && cashAmount > 0 ? cashAmount : total;
  let cashUsed = useCash ? round2(Math.min(cashAvailable, total, wanted)) : 0;
  let payable = round2(total - cashUsed);
  // Online payments need at least ₹1 (same rule as the server).
  if (payable > 0 && payable < 1) {
    cashUsed = round2(total - 1);
    payable = 1;
  }
  return {
    itemTotal, // food subtotal (menu prices)
    savedOnMenu: round2(Math.max(0, mrpTotal - itemTotal)),
    discount, // coupon
    foodBill, // what the restaurant receives
    platformFee, // single "Platform Fee" shown to the customer
    platformFeeIncludesTax: true,
    gatewayCharge, // internal accounting only, never displayed
    gatewayGst, // internal accounting only, never displayed
    total,
    cashUsed, // Qlockit Cash applied
    payable,
  };
}

// The single Platform Fee amount, for new and older saved orders.
export function platformFeeOf(bill) {
  if (bill.platformFeeIncludesTax) return bill.platformFee;
  return round2((bill.platformFee ?? bill.gatewayFee ?? 0) + (bill.gst ?? 0));
}

// Qlockit Cash used on an order (older orders may show balance used before Qlockit Cash).
export const cashUsedOf = (bill) => bill?.cashUsed ?? 0;
export const earlierBalanceOf = (bill) => bill?.walletUsed ?? 0;
