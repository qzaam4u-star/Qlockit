// Razorpay calls this when a Payment Link is paid (event: payment_link.paid).
// The signature is checked with RAZORPAY_WEBHOOK_SECRET before anything changes.
import { admin } from '../_shared/common.ts';

async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return new Response('webhook secret not set', { status: 500 });

  const raw = await req.text();
  const given = req.headers.get('X-Razorpay-Signature') ?? '';
  if (!sameText(await hmacHex(secret, raw), given)) return new Response('bad signature', { status: 401 });

  const event = JSON.parse(raw);
  if (event.event !== 'payment_link.paid') return new Response('ignored', { status: 200 });

  const link = event.payload?.payment_link?.entity ?? {};
  const payment = event.payload?.payment?.entity ?? {};
  const notes = link.notes ?? {};
  const amount = Number(link.amount_paid ?? payment.amount ?? 0) / 100;
  const db = admin();

  if (notes.kind === 'order' && notes.order_id) {
    const { error } = await db.rpc('mark_order_paid', {
      p_order: notes.order_id, p_payment_id: payment.id, p_link_id: link.id, p_amount: amount,
    });
    if (error) return new Response(error.message, { status: 500 }); // Razorpay retries
  } else if (notes.kind === 'topup' && notes.user_id) {
    const { error } = await db.rpc('wallet_topup_paid', { p_user: notes.user_id, p_amount: amount, p_payment_id: payment.id });
    if (error) return new Response(error.message, { status: 500 });
  }
  return new Response('ok', { status: 200 });
});
