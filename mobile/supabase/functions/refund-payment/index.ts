// POST {} -> { processed, failed }
// Sends queued refunds (payment_refunds) back to each customer's original payment method
// through Razorpay. Money is never refunded as Qlockit Cash.
// Called every minute by a Supabase cron job (header x-cron-secret = REFUNDS_CRON_SECRET),
// or by a Qlockit admin from the app.
import { admin, callerId, cors, json, refundPayment } from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = admin();
  const secret = Deno.env.get('REFUNDS_CRON_SECRET');
  const fromCron = !!secret && req.headers.get('x-cron-secret') === secret;
  if (!fromCron) {
    const uid = await callerId(req, db);
    if (!uid) return json({ error: 'Please sign in again' }, 401);
    const { data: me } = await db.from('profiles').select('role').eq('id', uid).maybeSingle();
    if (me?.role !== 'admin') return json({ error: 'Only the Qlockit team can do this' }, 403);
  }

  const { data: batch, error } = await db.rpc('claim_refunds', { p_limit: 10 });
  if (error) return json({ error: error.message }, 500);
  let processed = 0;
  let failed = 0;
  for (const r of batch ?? []) {
    try {
      const refundId = await refundPayment(r.payment_id, Number(r.amount), `qlk-${r.id}`.slice(0, 40), {
        order_id: r.order_id,
        reason: String(r.reason).slice(0, 200),
      });
      await db.rpc('finish_refund', { p_id: r.id, p_ok: true, p_refund_id: refundId, p_error: null });
      processed++;
    } catch (e) {
      await db.rpc('finish_refund', { p_id: r.id, p_ok: false, p_refund_id: null, p_error: (e as Error).message });
      failed++;
    }
  }
  return json({ processed, failed });
});
