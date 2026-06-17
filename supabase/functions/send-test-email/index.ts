import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BodySchema = z.object({
  to: z.string().trim().toLowerCase().max(255).regex(EMAIL_RE, 'Invalid email address'),
  subject: z.string().trim().max(200).optional(),
  html: z.string().max(10_000).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // --- Auth ---
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
  const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return json({ error: 'Unauthorized' }, 401);
  const user = userData.user;

  // --- Validate body ---
  let parsed;
  try {
    parsed = BodySchema.safeParse(await req.json());
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  if (!parsed.success) {
    return json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors }, 400);
  }
  const { to, subject, html } = parsed.data;

  // --- Authorization: only allow sending to allowlisted addresses ---
  const allowlist = (Deno.env.get('ALLOWED_TEST_RECIPIENTS') ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const userEmail = user.email?.toLowerCase();
  const isAllowed = to === userEmail || allowlist.includes(to);
  if (!isAllowed) {
    return json(
      { error: 'Forbidden recipient. Test emails can only be sent to your own account email or an allowlisted address.' },
      403,
    );
  }

  // --- Check Resend key ---
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
  if (!RESEND_API_KEY || RESEND_API_KEY.trim().length < 10) {
    const msg = 'RESEND_API_KEY is missing or invalid. Add it in the backend secrets.';
    await adminClient.from('test_email_logs').insert({
      user_id: user.id,
      recipient: to,
      status: 'failure',
      error_message: msg,
    });
    return json({ error: msg }, 500);
  }

  // --- Send via Resend ---
  let providerId: string | null = null;
  let errorMessage: string | null = null;
  let status: 'success' | 'failure' = 'failure';
  let httpStatus = 500;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: 'Brand Agent <onboarding@resend.dev>',
        to: [to],
        subject: subject || 'Test email from Brand Strategy Agent',
        html: html || '<h1>It works.</h1><p>This is a test email sent via Resend.</p>',
      }),
    });

    const data = await resp.json().catch(() => ({}));

    if (resp.ok && data?.id) {
      status = 'success';
      providerId = data.id;
      httpStatus = 200;
    } else {
      httpStatus = resp.status || 502;
      // Resend returns { name, message, statusCode } on error
      if (resp.status === 401 || resp.status === 403) {
        errorMessage = 'RESEND_API_KEY was rejected by Resend (unauthorized). Check the key value.';
      } else if (resp.status === 422) {
        errorMessage = data?.message || 'Resend rejected the request (validation error).';
      } else {
        errorMessage = data?.message || `Resend error (HTTP ${resp.status})`;
      }
    }
  } catch (err) {
    errorMessage = `Network error contacting Resend: ${(err as Error).message}`;
  }

  // --- Log result ---
  const { error: logErr } = await adminClient.from('test_email_logs').insert({
    user_id: user.id,
    recipient: to,
    status,
    provider_id: providerId,
    error_message: errorMessage,
  });
  if (logErr) console.error('Failed to write test_email_logs:', logErr);

  if (status === 'success') {
    return json({ success: true, id: providerId, recipient: to });
  }
  return json({ success: false, error: errorMessage }, httpStatus);
});
