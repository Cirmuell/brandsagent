import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const resendApiKey = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { email, inviteLink, orgName, inviterName } = await req.json()

    if (!email || !inviteLink || !orgName) {
      throw new Error("Missing required fields");
    }

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>You've been invited to join ${orgName}!</h2>
        <p>${inviterName ? `${inviterName} has` : 'You have been'} invited you to join their workspace on Brandsagent.</p>
        <div style="margin: 30px 0;">
          <a href="${inviteLink}" style="background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
            Accept Invitation
          </a>
        </div>
        <p style="color: #666; font-size: 14px;">If you didn't expect this invitation, you can ignore this email.</p>
      </div>
    `;

    // Only attempt to send if RESEND_API_KEY is configured
    if (resendApiKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${resendApiKey}`
        },
        body: JSON.stringify({
          from: 'Brandsagent <onboarding@resend.dev>',
          to: [email],
          subject: `You've been invited to join ${orgName}`,
          html: html
        })
      });

      if (!res.ok) {
        const err = await res.text();
        console.error("Resend API error:", err);
        throw new Error("Failed to send email via Resend");
      }
    } else {
      console.log("No RESEND_API_KEY provided. Would have sent:", inviteLink);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Function error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    )
  }
})
