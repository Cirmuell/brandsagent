// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { strategyId, customProvider } = await req.json()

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

    if (!strategyId) {
      return new Response(JSON.stringify({ error: 'strategyId is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Fetch strategy
    const { data: strategy } = await supabase.from('strategies').select('*').eq('id', strategyId).maybeSingle()
    if (!strategy) {
      return new Response(JSON.stringify({ error: 'Strategy not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Fetch preferred visual identity concept for this strategy
    const { data: preferredConcept } = await supabase
      .from('design_concepts')
      .select('colors, typography, vector_data')
      .eq('project_id', strategy.project_id)
      .eq('type', 'logo')
      .eq('status', 'selected')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    const colors = preferredConcept?.colors || []
    const typography = preferredConcept?.typography || {}
    const vectorData = preferredConcept?.vector_data || {}

    const archetype = strategy.archetype_primary || 'Not defined'

    const systemPrompt = `You are a Full-Stack UI Engineer specializing in design systems and Tailwind CSS.

Your task: Convert a Brand Style Guide into a production-ready Tailwind CSS configuration.

ARCHETYPE-TO-UI MAPPING RULES:
- Innocent/Caregiver: rounded-xl borders, soft shadows, warm spacing
- Sage/Ruler: sharp corners (rounded-none or rounded-sm), structured grids, minimal shadows
- Explorer/Outlaw: asymmetric layouts, bold shadows, dynamic spacing
- Hero/Magician: medium radius (rounded-md), prominent CTAs, strong shadows
- Lover/Creator: organic shapes (rounded-2xl), elegant shadows, generous whitespace
- Jester/Everyman: playful radius (rounded-lg), colorful accents, relaxed spacing

EXECUTION RULES:
1. Color Naming: Map the 60-30-10 colors to bg-main, text-brand, and btn-accent
2. Typography Scale: Set header scale to 1.618 (golden ratio) of the base body size
3. Archetype Styling: Apply border radius and shadow rules based on the archetype
4. Generate BOTH a tailwind.config.js extension AND a Tailwind v4 @theme block`

    const userPrompt = `Generate a Tailwind CSS configuration for this brand:

Brand: ${strategy.name || 'Unnamed'}
Archetype: ${archetype}
Secondary Archetype: ${strategy.archetype_secondary || 'None'}
Brand Personality: ${strategy.brand_personality || 'Not defined'}

Preferred Visual Concept Details:
${vectorData.visual_elements ? `- Visual Elements: ${vectorData.visual_elements}` : ''}
${vectorData.shape_psychology ? `- Shape Psychology: ${vectorData.shape_psychology}` : ''}

Color Palette:
${Array.isArray(colors) ? colors.map((c: any) => `- ${c.name || 'Color'}: ${c.hex} (${c.role})`).join('\n') : 'No palette generated yet — derive from archetype'}

Typography:
- Header Font: ${typography.display || 'Not specified'}
- Body Font: ${typography.body || 'Not specified'}

Generate the complete Tailwind configuration with semantic token mapping, typography scale, and styling that perfectly matches the shape psychology of the preferred concept.`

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
            name: 'generate_ui_config',
            description: 'Generate Tailwind CSS configuration from brand strategy',
            parameters: {
              type: 'object',
              properties: {
                tailwind_config: { type: 'string', description: 'Complete tailwind.config.js extend block as valid JavaScript code' },
                theme_css: { type: 'string', description: 'Tailwind v4 @theme CSS block with custom properties' },
                color_tokens: {
                  type: 'object',
                  properties: {
                    primary: { type: 'string', description: 'Primary color hex (60%)' },
                    secondary: { type: 'string', description: 'Brand/secondary color hex (30%)' },
                    accent: { type: 'string', description: 'Accent color hex (10%)' },
                  },
                  required: ['primary', 'secondary', 'accent'],
                  additionalProperties: false,
                },
                typography_tokens: {
                  type: 'object',
                  properties: {
                    header_font: { type: 'string' },
                    body_font: { type: 'string' },
                    base_size: { type: 'string', description: 'Base font size (e.g., 16px)' },
                    scale_ratio: { type: 'string', description: 'Typography scale ratio (e.g., 1.618)' },
                  },
                  required: ['header_font', 'body_font', 'base_size', 'scale_ratio'],
                  additionalProperties: false,
                },
                border_radius: { type: 'string', description: 'Default border radius class mapped to archetype' },
                shadow_style: { type: 'string', description: 'Default shadow style mapped to archetype' },
                handoff_note: { type: 'string', description: 'A 3-sentence explanation of why these specific UI tokens were chosen for this archetype' },
              },
              required: ['tailwind_config', 'theme_css', 'color_tokens', 'typography_tokens', 'border_radius', 'shadow_style', 'handoff_note'],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'generate_ui_config' } },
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

    const uiConfig = JSON.parse(toolCall.function.arguments)

    return new Response(JSON.stringify(uiConfig), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('generate-ui-config error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
