import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { provider, apiKey, model } = await req.json()

    if (!provider || !apiKey || !model) {
      return new Response(JSON.stringify({ error: 'Provider, API key, and model are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const testMessage = [{ role: 'user', content: 'Say "Connection successful" in exactly 2 words.' }]
    let url: string
    let headers: Record<string, string>
    let body: string

    if (provider === 'openai') {
      url = 'https://api.openai.com/v1/chat/completions'
      headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
      body = JSON.stringify({ model, messages: testMessage, max_tokens: 10 })
    } else if (provider === 'google') {
      url = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
      headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
      body = JSON.stringify({ model, messages: testMessage, max_tokens: 10 })
    } else if (provider === 'anthropic') {
      url = 'https://api.anthropic.com/v1/messages'
      headers = {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      }
      body = JSON.stringify({ model, messages: testMessage, max_tokens: 10 })
    } else if (provider === 'alibaba') {
      url = 'https://ws-ckvgdwocbxeum3it.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions'
      headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
      body = JSON.stringify({ model, messages: testMessage, max_tokens: 10 })
    } else {
      return new Response(JSON.stringify({ error: `Unknown provider: ${provider}` }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const response = await fetch(url, { method: 'POST', headers, body })

    if (!response.ok) {
      const errText = await response.text()
      console.error('Test connection error:', response.status, errText)
      if (response.status === 401 || response.status === 403) {
        return new Response(JSON.stringify({ success: false, error: 'Invalid API key. Please check your key and try again.' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ success: false, error: `Provider returned ${response.status}. Check your key and model.` }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('test-ai-connection error:', error)
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
