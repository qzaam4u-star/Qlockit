// Shared helpers for the Qlockit Edge Functions.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

// Service client: bypasses row level security. Only used on the server.
export function admin(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// The signed-in user who called the function, or null.
export async function callerId(req: Request, db: SupabaseClient): Promise<string | null> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return null;
  const { data, error } = await db.auth.getUser(jwt);
  return error ? null : data.user?.id ?? null;
}

// Only send people back to our own app after paying (no open redirects).
export function safeReturnUrl(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 300) return null;
  return /^(qlockit|exp|exps):\/\//.test(url) || url.startsWith(Deno.env.get('SITE_URL') ?? '\u0000') ? url : null;
}

export function callbackUrl(params: Record<string, string>): string | undefined {
  const site = Deno.env.get('SITE_URL');
  if (!site) return undefined;
  return `${site.replace(/\/$/, '')}/payment-done?${new URLSearchParams(params)}`;
}

type LinkInput = {
  amountRupees: number;
  description: string;
  referenceId: string;
  customerName?: string;
  notes: Record<string, string>;
  callbackUrl?: string;
};

// Creates a Razorpay Payment Link and returns { id, short_url }.
export async function createPaymentLink(input: LinkInput): Promise<{ id: string; short_url: string }> {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) throw new Error('Payments are not set up yet (Razorpay keys missing).');
  const body: Record<string, unknown> = {
    amount: Math.round(input.amountRupees * 100), // paise
    currency: 'INR',
    accept_partial: false,
    description: input.description.slice(0, 2048),
    reference_id: input.referenceId.slice(0, 40),
    expire_by: Math.floor(Date.now() / 1000) + 30 * 60, // 30 minutes, same as the order hold
    reminder_enable: false,
    notify: { sms: false, email: false },
    notes: input.notes,
  };
  if (input.customerName) body.customer = { name: input.customerName.slice(0, 60) };
  if (input.callbackUrl) {
    body.callback_url = input.callbackUrl;
    body.callback_method = 'get';
  }
  const res = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.description ?? 'Could not create the payment link');
  return { id: data.id, short_url: data.short_url };
}

function razorpayAuth(): string {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) throw new Error('Payments are not set up yet (Razorpay keys missing).');
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

// Refunds a captured payment to the customer's original payment method. Returns the refund id.
// receipt makes a retry return the same refund instead of refunding twice.
export async function refundPayment(paymentId: string, amountRupees: number, receipt: string, notes: Record<string, string>) {
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: razorpayAuth() },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), speed: 'normal', receipt: receipt.slice(0, 40), notes }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.description ?? 'Refund failed');
  return data.id as string;
}
