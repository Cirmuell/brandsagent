import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    let body: any = {}
    try {
      body = await req.json()
    } catch {
      // ignore
    }
    const { url, type } = body
    if (!url || typeof url !== 'string') {
      return new Response(JSON.stringify({ error: 'URL is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Validate URL
    let parsedUrl: URL
    try {
      parsedUrl = new URL(url)
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid URL format' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Fetch the page content
    const pageResponse = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BrandAgent/1.0)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    })

    if (!pageResponse.ok) {
      return new Response(JSON.stringify({ error: `Could not fetch URL (HTTP ${pageResponse.status})` }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const html = await pageResponse.text()

    // Extract text content from HTML (strip tags, scripts, styles)
    const textContent = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .substring(0, 50000)

    if (!textContent || textContent.length < 20) {
      return new Response(JSON.stringify({ error: 'Could not extract meaningful content from URL' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Use AI to summarize and extract brand-relevant content
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    let summary = textContent.substring(0, 10000)

    if (LOVABLE_API_KEY) {
      try {
        const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash-lite',
            messages: [{
              role: 'user',
              content: `Extract and summarize all brand-relevant information from this web page content. Focus on: brand values, mission, vision, products/services, target audience, tone of voice, visual style descriptions, and any unique selling points.\n\nURL: ${url}\n\nContent:\n${textContent.substring(0, 15000)}`,
            }],
          }),
        })

        if (aiResponse.ok) {
          const result = await aiResponse.json()
          summary = result.choices?.[0]?.message?.content || summary
        }
      } catch (e) {
        console.error('AI summarization failed, using raw content:', e)
      }
    }

    // Sanitize
    const sanitized = summary
      .replace(/\x00/g, '')
      .replace(/\\u[dD][89a-fA-F][0-9a-fA-F]{2}/g, '')

    // Store in knowledge_base
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { error: insertError } = await supabase.from('knowledge_base').insert({
      content: sanitized,
      metadata: { source_url: url, hostname: parsedUrl.hostname, type: type || 'url_import' },
      file_path: null,
      media_type: 'text/html',
    })

    if (insertError) throw new Error(`DB insert failed: ${insertError.message}`)

    return new Response(JSON.stringify({ success: true, summary: sanitized.substring(0, 200) + '...' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('embed-url error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
