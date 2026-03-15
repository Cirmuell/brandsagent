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

    // Fetch strategy data
    let strategy: any = null
    if (strategyId) {
      const { data } = await supabase.from('strategies').select('*').eq('id', strategyId).maybeSingle()
      strategy = data
    } else if (projectId) {
      const { data } = await supabase.from('strategies').select('*').eq('project_id', projectId).order('updated_at', { ascending: false }).limit(1).maybeSingle()
      strategy = data
    }

    // Fetch knowledge base for expert context
    const { data: knowledgeData } = await supabase.from('knowledge_base').select('content').limit(30)
    const trainingContext = knowledgeData?.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    const archetype = strategy?.archetype_primary || 'Not defined'
    const secondaryArchetype = strategy?.archetype_secondary || 'Not defined'

    const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist with 20+ years of experience at agencies like Pentagram, Wolff Olins, and Landor.

${trainingContext ? `You have been trained with the following expert knowledge on brand strategy and design. USE THIS DATA to inform every decision — colors, typography, and concepts MUST align with principles found in this training data:\n\n${trainingContext}\n\n` : ''}

Your task: Generate a comprehensive visual identity direction. Every single recommendation must be DEEPLY GROUNDED in:
1. The brand's strategy data (archetype, values, audience, positioning)
2. The expert training data provided above
3. Established color psychology and color theory principles

CONCEPT GENERATION RULES:
- Generate exactly 5 DISTINCT logo concept directions
- CRITICAL: Each concept MUST use a DIFFERENT logo_type. You MUST include one of each from this list:
  1. Wordmark (text-only logo, e.g., Google, Coca-Cola)
  2. Monogram/Lettermark (initials-based, e.g., IBM, HBO)
  3. Pictorial Mark (icon/symbol, e.g., Apple, Twitter bird)
  4. Combination Mark (icon + text, e.g., Adidas, Burger King)
  5. One of: Abstract Mark, Emblem, or Mascot (choose the best fit for this brand)
- Do NOT generate more than one Abstract concept. Variety is essential.
- Each must have a detailed visual description (shapes, composition, negative space, geometric construction)
- Explain the psychological impact on the target audience
- Describe specific use cases where this concept excels
- Reference design principles (golden ratio, rule of thirds, gestalt principles, etc.)

CRITICAL COLOR PALETTE RULES — COLORS MUST BE INTENTIONAL, NOT RANDOM:
You MUST follow this exact process:
1. Identify the primary archetype: "${archetype}"
2. Map to established archetype-color associations:
   * Hero → Bold reds (#C0392B), strong navy (#1A237E), energetic orange (#E67E22)
   * Sage → Deep intellectual blue (#1565C0), forest green (#2E7D32), warm grey (#78909C)
   * Innocent → Soft sky blue (#87CEEB), warm white (#FFFBF5), gentle yellow (#FFF9C4)
   * Creator → Creative purple (#6A1B9A), expressive orange (#E65100), warm amber (#FF8F00)
   * Ruler → Navy authority (#0D47A1), rich gold (#B8860B), deep burgundy (#880E4F)
   * Caregiver → Warm teal (#00695C), soft green (#558B2F), gentle orange (#EF6C00)
   * Explorer → Earth brown (#5D4037), forest green (#33691E), sky blue (#0288D1)
   * Outlaw → Near-black (#1A1A1A), electric red (#D50000), raw yellow (#FFD600)
   * Lover → Deep rose (#AD1457), warm burgundy (#6D1E3E), warm cream (#FFF8E1)
   * Jester → Bright yellow (#FDD835), playful orange (#FF6D00), electric blue (#0091EA)
   * Everyman → Warm brown (#795548), medium blue (#1976D2), neutral warm grey (#9E9E9E)
   * Magician → Deep violet (#4527A0), gold (#F9A825), midnight navy (#0A0A2E)
3. Blend with the secondary archetype "${secondaryArchetype}" for uniqueness
4. Cross-reference with the training data for industry-specific color guidance
5. Apply color harmony theory (complementary, analogous, triadic, or split-complementary)
6. Ensure WCAG AA contrast compliance
7. Every color MUST have a detailed psychology explanation linking to archetype + brand values + audience

For typography:
- Suggest specific Google Fonts
- Match typeface personality to brand archetype and values
- Explain why the pairing works for this specific brand`

    const userPrompt = `Generate a complete visual identity direction for this brand:

${strategy ? `
Brand Vision: ${strategy.vision || 'Not defined'}
Brand Mission: ${strategy.mission || 'Not defined'}
Core Values: ${strategy.values?.join(', ') || 'Not defined'}
Target Audience: ${strategy.audience || 'Not defined'}
Primary Brand Archetype: ${archetype}
Secondary Brand Archetype: ${secondaryArchetype}
Brand Personality: ${strategy.brand_personality || 'Not defined'}
Tone of Voice: ${strategy.tone_of_voice?.join(', ') || 'Not defined'}
Positioning Statement: ${strategy.positioning_statement || 'Not defined'}
Brand Promise: ${strategy.brand_promise || 'Not defined'}
Tagline: ${strategy.tagline || 'Not defined'}
Competitors: ${strategy.competitors || 'Not defined'}
Differentiators: ${strategy.differentiators || 'Not defined'}
Elevator Pitch: ${strategy.elevator_pitch || 'Not defined'}
` : 'No strategy defined yet. Generate a versatile, modern identity direction.'}

CRITICAL: Colors MUST be intentional and psychologically grounded for the ${archetype} archetype blended with ${secondaryArchetype}. Reference training data for guidance. Do NOT generate random colors.`

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GEMINI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemini-2.5-flash',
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
                      description: { type: 'string', description: 'Detailed visual description — shapes, composition, negative space, geometric construction, style treatment' },
                      rationale: { type: 'string', description: 'Strategic reasoning: how this concept embodies the brand values, archetype, positioning, and differentiators' },
                      visual_elements: { type: 'string', description: 'Specific design elements used: geometry, line weight, symmetry, golden ratio, negative space techniques, etc.' },
                      psychological_impact: { type: 'string', description: 'How this design psychologically impacts the target audience — trust, energy, sophistication, etc.' },
                      use_cases: { type: 'string', description: 'Where this concept works best: digital, print, signage, app icon, embroidery, etc.' },
                    },
                    required: ['title', 'logo_type', 'description', 'rationale', 'visual_elements', 'psychological_impact', 'use_cases'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 5 distinct logo concept directions',
                },
                palette: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      hex: { type: 'string', description: 'Specific hex code grounded in archetype color psychology — NOT random' },
                      name: { type: 'string', description: 'Evocative color name (e.g., "Authority Navy")' },
                      role: { type: 'string', description: 'Role: Primary, Secondary, Accent, Neutral, or Background' },
                      psychology: { type: 'string', description: 'Detailed rationale: WHY this color for this archetype + brand + audience. Reference color theory and training data.' },
                    },
                    required: ['hex', 'name', 'role', 'psychology'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 5 colors grounded in archetype color psychology and training data',
                },
                typography: {
                  type: 'object',
                  properties: {
                    display: { type: 'string', description: 'Display/heading font name (Google Fonts)' },
                    body: { type: 'string', description: 'Body text font name (Google Fonts)' },
                    rationale: { type: 'string', description: 'Why this pairing works — archetype alignment, readability, personality match' },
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
      throw new Error(`AI gateway error: ${response.status}`)
    }

    const aiResult = await response.json()
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]

    if (!toolCall?.function?.arguments) {
      throw new Error('AI did not return structured visual data. Please try again.')
    }

    const visuals = JSON.parse(toolCall.function.arguments)

    // Save palette and typography
    if (projectId) {
      await supabase.from('design_concepts').insert({
        project_id: projectId, type: 'palette', title: 'Generated Palette',
        colors: visuals.palette, status: 'draft',
      })
      await supabase.from('design_concepts').insert({
        project_id: projectId, type: 'typography', title: 'Generated Typography',
        typography: visuals.typography, status: 'draft',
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
