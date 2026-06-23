import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { brief, projectId, customProvider } = await req.json()

    if (!brief?.brand_name || !brief?.industry) {
      return new Response(JSON.stringify({ error: 'Brand name and industry are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Resolve AI provider: custom (user's own key) or Lovable AI default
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

    const { data: knowledgeData } = await supabase
      .from('knowledge_base')
      .select('content')
      .limit(20)

    const trainingContext = knowledgeData?.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    const systemPrompt = `You are an expert brand strategist grounded in academic brand theory and research.

${trainingContext ? `You have been trained with the following evidence-based brand knowledge. You MUST reference and apply these frameworks (Aaker, Keller, Mark & Pearson, Labrecque & Milne) in your recommendations:\n\n${trainingContext}\n\n` : ''}

When generating a brand identity, your recommendations must be:
- Grounded in the archetype framework (Mark & Pearson, 2001) — identify primary and secondary archetypes with rationale
- Color recommendations derived from color psychology research (Labrecque & Milne, 2012; Singh, 2006) — not arbitrary hex codes
- Typography matched to brand personality dimensions (Doyle & Bottomley, 2006)
- Positioning informed by competitive differentiation (Ries & Trout)
- Values that are specific, ownable, and actionable (Aaker's brand identity model)`

    const userPrompt = `Generate a complete brand identity for:

Brand Name: ${brief.brand_name}
Industry: ${brief.industry}
Description: ${brief.description || 'Not provided'}
Target Audience: ${brief.target_audience || 'Not provided'}
Competitors: ${brief.competitors || 'Not provided'}
Tone: ${brief.tone?.join(', ') || 'Not specified'}
Key Differentiator: ${brief.differentiator || 'Not provided'}

Generate the full brand identity. For colors, DERIVE appropriate hues from the archetype's emotional territory and color psychology — do not use a hardcoded lookup table.

NAMING ENGINE — Apply the 7 Essentials (Meaningful, Memorable, Relevant, Sayable, Spellable, Positive, Protectable):
- Provide 5 name options using these strategies: Lexical (wordplay/portmanteau), Metaphorical (symbolic association), and Invented (coined neologism).
- For each, score against the 7 Essentials (1-5 scale) and explain the strategy used.

TAGLINE ENGINE — Rule of 3:
- Provide exactly 3 taglines:
  1. One SUPERLATIVE tagline (claims best-in-class, e.g., "The Ultimate Driving Machine")
  2. One IMPERATIVE tagline (commands action, e.g., "Just Do It")
  3. One VISIONARY tagline (paints a future, e.g., "Think Different")`

    const response = await fetch(aiUrl, {
      method: 'POST',
      headers: aiHeaders,
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'generate_brand_identity',
            description: 'Generate a complete brand identity with strategy and visual direction',
            parameters: {
              type: 'object',
              properties: {
                positioning: { type: 'string', description: 'A clear positioning statement using the standard format: For [audience] who [need], [Brand] is the [category] that [benefit] because [reason]' },
                mission: { type: 'string', description: 'The brand mission statement' },
                vision: { type: 'string', description: 'The brand vision statement' },
                values: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '4-6 specific, ownable brand values (not generic platitudes)'
                },
                archetype: { type: 'string', description: 'Primary brand archetype with explanation grounded in Mark & Pearson framework' },
                visual_direction: {
                  type: 'object',
                  properties: {
                    logo_direction: { type: 'string', description: 'Logo type classification and visual concept' },
                    color_palette: {
                      type: 'array',
                      items: { type: 'string' },
                      description: '5 hex color codes derived from archetype color psychology and brand personality dimensions'
                    },
                    typography: { type: 'string', description: 'Specific Google Fonts pairing with rationale' },
                    imagery_style: { type: 'string', description: 'Photography and illustration style direction' }
                  },
                  required: ['logo_direction', 'color_palette', 'typography', 'imagery_style'],
                  additionalProperties: false,
                },
                messaging: {
                  type: 'object',
                  properties: {
                    tagline: { type: 'string', description: 'A memorable brand tagline' },
                    elevator_pitch: { type: 'string', description: 'A 30-second elevator pitch' },
                    tone_of_voice: { type: 'string', description: 'Brand voice description mapped to archetype communication style' }
                  },
                  required: ['tagline', 'elevator_pitch', 'tone_of_voice'],
                  additionalProperties: false,
                },
                naming_options: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string', description: 'The proposed brand name' },
                      strategy: { type: 'string', description: 'Naming strategy used: Lexical, Metaphorical, or Invented' },
                      rationale: { type: 'string', description: 'Why this name works for the brand' },
                      score: { type: 'number', description: 'Overall score (1-5) across the 7 Essentials' },
                    },
                    required: ['name', 'strategy', 'rationale', 'score'],
                    additionalProperties: false,
                  },
                  description: '5 alternative brand name options scored against the 7 Essentials',
                },
                tagline_options: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      tagline: { type: 'string', description: 'The tagline text' },
                      type: { type: 'string', description: 'Type: Superlative, Imperative, or Visionary' },
                      rationale: { type: 'string', description: 'Why this tagline works for the brand' },
                    },
                    required: ['tagline', 'type', 'rationale'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 3 taglines: one Superlative, one Imperative, one Visionary',
                },
              },
              required: ['positioning', 'mission', 'vision', 'values', 'archetype', 'visual_direction', 'messaging', 'naming_options', 'tagline_options'],
              additionalProperties: false,
            }
          }
        }],
        tool_choice: { type: 'function', function: { name: 'generate_brand_identity' } },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('AI Gateway error:', response.status, errorText)
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add funds in Settings > Workspace > Usage.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      throw new Error(`AI gateway error: ${response.status}`)
    }

    const aiResult = await response.json()
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
    
    if (!toolCall?.function?.arguments) {
      throw new Error('AI did not return structured data. Please try again.')
    }

    const brandIdentity = JSON.parse(toolCall.function.arguments)

    // Don't auto-save to strategies — let user apply via StrategyDiffDialog

    return new Response(JSON.stringify(brandIdentity), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('generate-brand error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
