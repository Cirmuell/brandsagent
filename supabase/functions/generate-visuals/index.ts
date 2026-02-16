import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { projectId } = await req.json()
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Fetch strategy data
    let strategy: any = null
    if (projectId && projectId !== 'default') {
      const { data } = await supabase
        .from('strategies')
        .select('*')
        .eq('project_id', projectId)
        .maybeSingle()
      strategy = data
    }

    // Fetch knowledge base for expert context
    const { data: knowledgeData } = await supabase
      .from('knowledge_base')
      .select('content')
      .limit(15)

    const trainingContext = knowledgeData?.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist with 20+ years of experience at agencies like Pentagram, Wolff Olins, and Landor. You combine deep strategic thinking with exceptional visual craft.

${trainingContext ? `You have been trained with the following expert knowledge on brand strategy and design:\n\n${trainingContext}\n\n` : ''}

Your task is to generate a comprehensive visual identity direction based on the brand's strategy. Every recommendation must be strategically justified — explain HOW and WHY each element reinforces the brand positioning, archetype, and audience.

For logo concepts:
- Generate 5 DISTINCT directions, each with a different logo classification type
- Each must include a clear description of the visual mark, not just abstract ideas
- Reference specific design principles (golden ratio, negative space, geometric construction, etc.)

For color palette:
- Choose colors that psychologically align with the brand archetype
- Ensure WCAG AA contrast compliance between text and background pairs
- Consider industry conventions and how to stand out within them

For typography:
- Suggest specific Google Fonts that are freely available
- Explain why the pairing works for this specific brand`

    const userPrompt = `Generate a complete visual identity direction for this brand:

${strategy ? `
Vision: ${strategy.vision || 'Not defined'}
Mission: ${strategy.mission || 'Not defined'}
Values: ${strategy.values?.join(', ') || 'Not defined'}
Target Audience: ${strategy.audience || 'Not defined'}
Primary Archetype: ${strategy.archetype_primary || 'Not defined'}
Secondary Archetype: ${strategy.archetype_secondary || 'Not defined'}
` : 'No strategy defined yet. Generate a versatile, modern identity direction.'}

Provide 5 logo concepts, a 5-color palette, and typography pairing. Each recommendation must include strategic rationale.`

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'generate_visual_identity',
            description: 'Generate a complete visual identity with logo concepts, color palette, and typography',
            parameters: {
              type: 'object',
              properties: {
                concepts: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string', description: 'Short concept name (e.g., "The Beacon")' },
                      logo_type: { type: 'string', description: 'Logo classification: Monogram, Wordmark, Pictorial, Abstract, Mascot, Combo, or Emblem' },
                      description: { type: 'string', description: 'Visual description of the logo mark — shapes, composition, style' },
                      rationale: { type: 'string', description: 'Strategic reasoning: how this concept embodies the brand values, archetype, and positioning' },
                    },
                    required: ['title', 'logo_type', 'description', 'rationale'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 5 distinct logo concept directions',
                },
                palette: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      hex: { type: 'string', description: 'Hex color code (e.g., #2D3436)' },
                      name: { type: 'string', description: 'Color name (e.g., "Midnight Charcoal")' },
                      role: { type: 'string', description: 'Role in the palette: Primary, Secondary, Accent, Neutral, or Background' },
                    },
                    required: ['hex', 'name', 'role'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 5 colors for the brand palette',
                },
                typography: {
                  type: 'object',
                  properties: {
                    display: { type: 'string', description: 'Display/heading font name (Google Fonts)' },
                    body: { type: 'string', description: 'Body text font name (Google Fonts)' },
                    rationale: { type: 'string', description: 'Why this pairing works for the brand' },
                  },
                  required: ['display', 'body', 'rationale'],
                  additionalProperties: false,
                },
              },
              required: ['concepts', 'palette', 'typography'],
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'generate_visual_identity' } },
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
        return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      throw new Error(`AI gateway error: ${response.status}`)
    }

    const aiResult = await response.json()
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]

    if (!toolCall?.function?.arguments) {
      throw new Error('AI did not return structured visual data. Please try again.')
    }

    const visuals = JSON.parse(toolCall.function.arguments)

    // Save palette and typography to design_concepts if project exists
    if (projectId && projectId !== 'default') {
      await supabase.from('design_concepts').insert({
        project_id: projectId,
        type: 'palette',
        title: 'Generated Palette',
        colors: visuals.palette,
        status: 'draft',
      })
      await supabase.from('design_concepts').insert({
        project_id: projectId,
        type: 'typography',
        title: 'Generated Typography',
        typography: visuals.typography,
        status: 'draft',
      })
    }

    return new Response(JSON.stringify(visuals), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('generate-visuals error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
