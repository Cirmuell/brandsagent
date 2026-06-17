import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const resendApiKey = Deno.env.get("RESEND_API_KEY");
const FROM_ADDRESS = Deno.env.get("RESEND_FROM") || "Brandsagent <onboarding@resend.dev>";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { email, inviteLink, orgName, inviterName } = await req.json()

    if (!email || !inviteLink || !orgName) {
      return json({ success: false, error: "Missing required fields" }, 400);
    }

    if (!resendApiKey) {
      return json({
        success: false,
        emailSent: false,
        error: "RESEND_API_KEY is not configured. Share the invite link manually.",
      });
    }

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>You've been invited to join ${orgName}!</h2>
        <p>${inviterName ? `${inviterName} has` : 'You have been'} invited you to join their workspace on Brandsagent.</p>
        <div style="margin: 30px 0;">
          <a href="${inviteLink}" style="background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; font-weight: bold;">
            Accept Invitation
          </a>
        </div>
        <p style="color: #666; font-size: 14px;">Or copy this link: ${inviteLink}</p>
        <p style="color: #666; font-size: 14px;">If you didn't expect this invitation, you can ignore this email.</p>
      </div>
    `;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resendApiKey}`
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [email],
        subject: `You've been invited to join ${orgName}`,
        html,
      })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("Resend API error:", res.status, data);
      let hint = data?.message || `Resend HTTP ${res.status}`;

      // Most common cause when using onboarding@resend.dev
      if (res.status === 403 && /testing emails/i.test(hint)) {
        hint = "Resend test mode only allows sending to your own account email. Verify a domain at resend.com/domains and set RESEND_FROM to use it, or share the invite link manually.";
      } else if (res.status === 401 || res.status === 403) {
        hint = "Resend rejected the API key (unauthorized). Check RESEND_API_KEY.";
      } else if (res.status === 422) {
        hint = data?.message || "Resend validation error (check the from/to addresses).";
      }

      return json({ success: false, emailSent: false, error: hint, providerStatus: res.status }, 200);
    }

    return json({ success: true, emailSent: true, id: data?.id ?? null });
  } catch (error) {
    console.error("Function error:", error);
    return json({ success: false, error: (error as Error).message }, 500);
  }
})
