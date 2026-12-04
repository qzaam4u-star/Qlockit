// POST { amount, returnUrl? } -> { url }
// Creates a Razorpay Payment Link to add money to the Qlockit Wallet.
// The wallet is credited only by the razorpay-webhook function after Razorpay confirms payment.
import { admin, callbackUrl, callerId, cors, createPaymentLink, json, safeReturnUrl } from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = admin();
    const uid = await callerId(req, db);
    if (!uid) return json({ error: 'Please sign in again' }, 401);
    const { amount, returnUrl } = await req.json();
    const rupees = Math.round(Number(amount));
    if (!Number.isFinite(rupees) || rupees < 10 || rupees > 10000) return json({ error: 'Enter ₹10 to ₹10,000' }, 400);

    const { data: profile } = await db.from('profiles').select('name').eq('id', uid).maybeSingle();
    const params: Record<string, string> = { topup: '1' };
    const back = safeReturnUrl(returnUrl);
    if (back) params.return = back;

    const link = await createPaymentLink({
      amountRupees: rupees,
      description: 'Qlockit Wallet top-up',
      referenceId: `TOPUP-${Date.now()}-${uid.slice(0, 8)}`,
      customerName: profile?.name || undefined,
      notes: { kind: 'topup', user_id: uid },
      callbackUrl: callbackUrl(params),
    });
    return json({ url: link.short_url });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
