// POST { username, password } -> { access_token, refresh_token }
// POST { create: true, username, password, name } -> same, for a new account
// Lets customers sign in with their Qlockit username instead of their email.
// New username-only accounts get a private sign-in address <username>@users.qlockit.in
// that is never emailed (it is confirmed here, so no inbox is needed).
// The password is checked by Supabase Auth itself; this only looks up which account
// the username belongs to. The same answer is given for a wrong username and a wrong
// password, so it does not reveal which usernames exist.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { admin, cors, json } from '../_shared/common.ts';

const WRONG = 'Wrong username or password';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json();
    const { username, password } = body;
    const name = String(username ?? '').trim().toLowerCase();
    const db = admin();

    if (body.create) {
      if (!/^[a-z0-9_.]{3,20}$/.test(name)) return json({ error: 'Username: 3–20 letters, numbers, dots or underscores' }, 400);
      if (typeof password !== 'string' || password.length < 6) return json({ error: 'Password: at least 6 characters' }, 400);
      const { data: free } = await db.rpc('username_available', { p_username: name });
      if (!free) return json({ error: 'This username is taken. Try another one.' }, 409);
      const { error } = await db.auth.admin.createUser({
        email: `${name}@users.qlockit.in`,
        password,
        email_confirm: true,
        user_metadata: { name: String(body.name ?? '').trim().slice(0, 60), username: name },
      });
      if (error) return json({ error: 'Could not create the account. Try another username.' }, 400);
    } else if (!/^[a-z0-9_.]{3,20}$/.test(name) || typeof password !== 'string' || !password) {
      return json({ error: WRONG }, 400);
    }

    const { data: profile } = await db.from('profiles').select('id').eq('username', name).maybeSingle();
    if (!profile) return json({ error: WRONG }, 400);
    const { data: user } = await db.auth.admin.getUserById(profile.id);
    const email = user?.user?.email;
    if (!email) return json({ error: WRONG }, 400);

    const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error || !data.session) return json({ error: WRONG }, 400);
    return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch {
    return json({ error: WRONG }, 400);
  }
});
