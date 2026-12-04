// POST { orderId, returnUrl? } -> { url }
// Creates (or reuses) the Razorpay Payment Link for an order waiting for payment.
import { admin, callbackUrl, callerId, cors, createPaymentLink, json, safeReturnUrl } from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = admin();
    const uid = await callerId(req, db);
    if (!uid) return json({ error: 'Please sign in again' }, 401);
    const { orderId, returnUrl } = await req.json();

    const { data: order, error } = await db.from('orders').select('*').eq('id', orderId).eq('customer_id', uid).maybeSingle();
    if (error || !order) return json({ error: 'Order not found' }, 404);
    if (order.status !== 'pending_payment') return json({ error: 'This order does not need payment' }, 409);
    if (order.payment?.url && order.payment?.status === 'created') return json({ url: order.payment.url });

    const params: Record<string, string> = { order: order.id };
    const back = safeReturnUrl(returnUrl);
    if (back) params.return = back;

    const link = await createPaymentLink({
      amountRupees: Number(order.bill.payable),
      description: `Qlockit order ${order.token} · ${order.restaurant_name}`,
      referenceId: `${order.token}-${Date.now()}`,
      customerName: order.customer_name,
      notes: { kind: 'order', order_id: order.id },
      callbackUrl: callbackUrl(params),
    });
    await db.from('orders').update({ payment: { link_id: link.id, url: link.short_url, status: 'created' } }).eq('id', order.id);
    return json({ url: link.short_url });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
