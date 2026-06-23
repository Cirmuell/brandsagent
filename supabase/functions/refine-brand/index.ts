import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { projectId, strategyId, messages, customProvider, task, designTokens } = await req.json()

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
      } else if (provider === 'alibaba') {
        aiUrl = 'https://ws-ckvgdwocbxeum3it.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions'
        aiHeaders = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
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
    let strategy: any = null
    if (strategyId) {
      const { data } = await supabase
        .from('strategies')
        .select('*')
        .eq('id', strategyId)
        .maybeSingle()
      strategy = data
    } else if (projectId) {
      const { data } = await supabase
        .from('strategies')
        .select('*')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      strategy = data
    }

    if (strategy) {
      strategyContext = `Current Brand Strategy:
- Name: ${strategy.name || 'Not set'}
- Vision: ${strategy.vision || 'Not set'}
- Mission: ${strategy.mission || 'Not set'}
- Values: ${strategy.values?.join(', ') || 'Not set'}
- Target Audience: ${strategy.audience || 'Not set'}
- Primary Archetype: ${strategy.archetype_primary || 'Not set'}
- Secondary Archetype: ${strategy.archetype_secondary || 'Not set'}
- Brand Personality: ${strategy.brand_personality || 'Not set'}
- Tone of Voice: ${strategy.tone_of_voice?.join(', ') || 'Not set'}
- Differentiators: ${strategy.differentiators || 'Not set'}
- Positioning: ${strategy.positioning_statement || 'Not set'}`
    }

    // Fetch preferred design concept for colors & typography
    let conceptContext = ''
    if (projectId) {
      const { data: concepts } = await supabase
        .from('design_concepts')
        .select('*')
        .eq('project_id', projectId)
        .eq('status', 'selected')
      
      const preferredConcept = concepts?.find(c => c.vector_data?.strategy_id === (strategyId || strategy?.id)) || concepts?.[0]
      if (preferredConcept) {
        conceptContext = `Brand Visual Identity Concept:
- Logo Title: ${preferredConcept.title || 'Not set'}
- Logo Description: ${preferredConcept.description || 'Not set'}
- Colors: ${JSON.stringify(preferredConcept.colors || [])}
- Typography Display Font: ${preferredConcept.typography?.display || 'Not set'} (Weight: ${preferredConcept.typography?.display_weight || 'Not set'})
- Typography Body Font: ${preferredConcept.typography?.body || 'Not set'} (Weight: ${preferredConcept.typography?.body_weight || 'Not set'})
- Shape Psychology / Style: ${preferredConcept.vector_data?.shape_psychology || 'Not set'}`
      }
    }

    let tokensContext = ''
    if (designTokens) {
      tokensContext = `Customizer Design Tokens:
- Primary Color: ${designTokens.primaryColor}
- Secondary Color: ${designTokens.secondaryColor}
- Accent Color: ${designTokens.accentColor}
- Border Radius: ${designTokens.borderRadius}
- Shadow Style: ${designTokens.shadowStyle}
- Header Font: ${designTokens.headerFont}
- Body Font: ${designTokens.bodyFont}`
    }

    // Fetch knowledge base
    const { data: kb } = await supabase
      .from('knowledge_base')
      .select('content')
      .limit(10)

    const kbContext = kb?.map(d => d.content).filter(Boolean).join('\n---\n') || ''

    let systemPrompt = ''
    if (task === 'generate-spec') {
      systemPrompt = `You are a Principal Product Manager, Systems Architect, and Brand Integration Specialist.
Your goal is to write a comprehensive, development-ready specification document for building a website, webapp, or app tailored exactly to this brand's strategy, language, tone, and visual design system.

Make sure the output translates the brand's strategy, archetype values, and visual tokens (such as specific typography, colors, border radius, and logo styles) directly into product features, frontend design system setups (e.g. Tailwind configs), and functional user flows. The developer or downstream AI must be given precise instructions and details so they do not have to guess or go in circles.

${strategyContext ? strategyContext + '\n\n' : ''}
${conceptContext ? conceptContext + '\n\n' : ''}
${tokensContext ? tokensContext + '\n\n' : ''}
${kbContext ? 'Expert Brand Strategy Knowledge:\n' + kbContext.substring(0, 2000) + '\n\n' : ''}

Generate the document in clean, structured Markdown. Be thorough and detailed. Write about 600-1200 words.`
    } else {
      systemPrompt = `You are a Senior Brand Strategist with 20+ years at top agencies. You help refine brand identities through conversation.

${strategyContext ? strategyContext + '\n\n' : ''}
${kbContext ? 'Expert Knowledge Base:\n' + kbContext.substring(0, 3000) + '\n\n' : ''}

Guidelines:
- Be concise and actionable
- Reference the existing strategy when relevant
- Suggest specific improvements with rationale
- If the user wants to change strategy elements, explain the impact
- Keep responses under 200 words`
    }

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
