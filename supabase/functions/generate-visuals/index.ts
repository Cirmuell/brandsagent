import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { projectId, strategyId } = await req.json()
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Fetch strategy data — prefer specific strategyId, else latest for project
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

    // Fetch knowledge base for expert context
    const { data: knowledgeData } = await supabase
      .from('knowledge_base')
      .select('content')
      .limit(20)

    const trainingContext = knowledgeData?.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist with 20+ years of experience at agencies like Pentagram, Wolff Olins, and Landor. You combine deep strategic thinking with exceptional visual craft.

${trainingContext ? `You have been trained with the following expert knowledge on brand strategy and design:\n\n${trainingContext}\n\n` : ''}

Your task is to generate a comprehensive visual identity direction based on the brand's strategy. Every recommendation must be strategically justified — explain HOW and WHY each element reinforces the brand positioning, archetype, and audience.

For logo concepts:
- Generate 5 DISTINCT directions, each with a different logo classification type
- Each must include a clear description of the visual mark, not just abstract ideas
- Reference specific design principles (golden ratio, negative space, geometric construction, etc.)

CRITICAL COLOR PALETTE RULES — DO NOT GENERATE RANDOM COLORS:
- You MUST ground colors in established color psychology and color theory
- Map the primary archetype to its established color associations:
  * Hero → Bold reds (#C0392B), strong navy (#1A237E), energetic orange (#E67E22)
  * Sage → Deep intellectual blue (#1565C0), forest green (#2E7D32), warm grey (#78909C)
  * Innocent → Soft sky blue (#87CEEB), warm white (#FFFBF5), gentle yellow (#FFF9C4)
  * Creator → Creative purple (#6A1B9A), expressive orange (#E65100), warm amber (#FF8F00)
  * Ruler → Navy authority (#0D47A1), rich gold (#B8860B), deep burgundy (#880E4F)
  * Caregiver → Warm teal (#00695C), soft green (#558B2F), gentle orange (#EF6C00)
  * Explorer → Earth brown (#5D4037), forest green (#33691E), sky blue (#0288D1)
  * Rebel → Near-black (#1A1A1A), electric red (#D50000), raw yellow (#FFD600)
  * Lover → Deep rose (#AD1457), warm burgundy (#6D1E3E), warm cream (#FFF8E1)
  * Jester → Bright yellow (#FDD835), playful orange (#FF6D00), electric blue (#0091EA)
  * Everyman → Warm brown (#795548), medium blue (#1976D2), neutral warm grey (#9E9E9E)
  * Magician → Deep violet (#4527A0), gold (#F9A825), midnight navy (#0A0A2E)
- Choose specific, intentional hex codes that are grounded in color psychology for the brand's archetype
- Ensure WCAG AA contrast compliance (4.5:1 for text, 3:1 for large text)
- Consider industry conventions and how to differentiate within them
- Every color must have a clear strategic reason WHY it was chosen
- Harmonize palette using color theory (complementary, analogous, triadic, or split-complementary)

For typography:
- Suggest specific Google Fonts that are freely available
- Match typeface personality to brand archetype and values
- Explain why the pairing works for this specific brand`

    const userPrompt = `Generate a complete visual identity direction for this brand:

${strategy ? `
Brand Vision: ${strategy.vision || 'Not defined'}
Brand Mission: ${strategy.mission || 'Not defined'}
Core Values: ${strategy.values?.join(', ') || 'Not defined'}
Target Audience: ${strategy.audience || 'Not defined'}
Primary Brand Archetype: ${strategy.archetype_primary || 'Not defined'}
Secondary Brand Archetype: ${strategy.archetype_secondary || 'Not defined'}
` : 'No strategy defined yet. Generate a versatile, modern identity direction.'}

IMPORTANT: Colors must be intentional and grounded in color psychology for the ${strategy?.archetype_primary || 'stated'} archetype. Do NOT use random colors. Choose specific hex codes with clear psychological rationale tied to the archetype.

Provide 5 logo concepts, a 5-color palette (with strategic color theory justification per color), and typography pairing.`

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GEMINI_API_KEY}`,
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
                      hex: { type: 'string', description: 'Specific hex color code grounded in color theory (e.g., #2D3436). Must be intentional — not random.' },
                      name: { type: 'string', description: 'Color name (e.g., "Midnight Charcoal")' },
                      role: { type: 'string', description: 'Role in the palette: Primary, Secondary, Accent, Neutral, or Background' },
                      psychology: { type: 'string', description: 'Color theory rationale: WHY this specific color was chosen based on archetype, psychology, and strategy' },
                    },
                    required: ['hex', 'name', 'role', 'psychology'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 5 colors grounded in color theory and brand archetype — NOT random',
                },
                typography: {
                  type: 'object',
                  properties: {
                    display: { type: 'string', description: 'Display/heading font name (Google Fonts)' },
                    body: { type: 'string', description: 'Body text font name (Google Fonts)' },
                    rationale: { type: 'string', description: 'Why this pairing works for the brand — specific references to archetype and brand personality' },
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
    if (projectId) {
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
