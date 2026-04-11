import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { projectId, messages, customProvider } = await req.json()

    // Resolve AI provider
    let aiUrl: string
    let aiHeaders: Record<string, string>
    let aiModel: string

    if (customProvider?.apiKey && customProvider?.provider && customProvider?.model) {
      const { provider, apiKey, model } = customProvider
      aiModel = model
      if (provider === 'openai') {
        aiUrl = 'https://api.openai.com/v1/chat/completions'
        aiHeaders = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
      } else if (provider === 'google') {
        aiUrl = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
        aiHeaders = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
      } else if (provider === 'anthropic') {
        aiUrl = 'https://api.anthropic.com/v1/messages'
        aiHeaders = { 'x-api-key': apiKey, 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01' }
      } else {
        throw new Error(`Unsupported provider: ${provider}`)
      }
    } else {
      const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
      if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')
      aiUrl = 'https://ai.gateway.lovable.dev/v1/chat/completions'
      aiHeaders = { 'Authorization': `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' }
      aiModel = 'google/gemini-2.5-flash'
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Fetch strategy context
    let strategyContext = ''
    if (projectId) {
      const { data: strategy } = await supabase
        .from('strategies')
        .select('*')
        .eq('project_id', projectId)
        .maybeSingle()

      if (strategy) {
        strategyContext = `Current Brand Strategy:
- Vision: ${strategy.vision || 'Not set'}
- Mission: ${strategy.mission || 'Not set'}
- Values: ${strategy.values?.join(', ') || 'Not set'}
- Target Audience: ${strategy.audience || 'Not set'}
- Primary Archetype: ${strategy.archetype_primary || 'Not set'}
- Secondary Archetype: ${strategy.archetype_secondary || 'Not set'}`
      }
    }

    // Fetch knowledge base
    const { data: kb } = await supabase
      .from('knowledge_base')
      .select('content')
      .limit(10)

    const kbContext = kb?.map(d => d.content).filter(Boolean).join('\n---\n') || ''

    const systemPrompt = `You are a Senior Brand Strategist with 20+ years at top agencies. You help refine brand identities through conversation.

${strategyContext ? strategyContext + '\n\n' : ''}
${kbContext ? 'Expert Knowledge Base:\n' + kbContext.substring(0, 3000) + '\n\n' : ''}

Guidelines:
- Be concise and actionable
- Reference the existing strategy when relevant
- Suggest specific improvements with rationale
- If the user wants to change strategy elements, explain the impact
- Keep responses under 200 words`

    const response = await fetch(aiUrl, {
      method: 'POST',
      headers: aiHeaders,
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages,
        ],
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('AI error:', response.status, errorText)
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again shortly.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits depleted.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      throw new Error(`AI error: ${response.status}`)
    }

    const result = await response.json()
    const reply = result.choices?.[0]?.message?.content || 'I could not generate a response. Please try again.'

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('refine-brand error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
