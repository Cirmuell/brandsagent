import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { projectId, strategyId, customProvider, task, inputColors, hex, analysis, typography } = await req.json()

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

    // Fetch strategy data
    let strategy: any = null
    if (strategyId) {
      const { data } = await supabase.from('strategies').select('*').eq('id', strategyId).maybeSingle()
      strategy = data
    } else if (projectId) {
      const { data } = await supabase.from('strategies').select('*').eq('project_id', projectId).order('updated_at', { ascending: false }).limit(1).maybeSingle()
      strategy = data
    }

    // Fetch specialized logo training knowledge first
    const { data: logoKnowledge } = await supabase
      .from('knowledge_base')
      .select('content')
      .eq('metadata->>type', 'logo_training')
      .limit(20)

    // Fetch other general knowledge
    const { data: generalKnowledge } = await supabase
      .from('knowledge_base')
      .select('content')
      .not('metadata->>type', 'eq', 'logo_training')
      .limit(15)

    const allKnowledge = [...(logoKnowledge || []), ...(generalKnowledge || [])]
    const trainingContext = allKnowledge.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    const archetype = strategy?.archetype_primary || 'Not defined'
    const secondaryArchetype = strategy?.archetype_secondary || 'Not defined'

    if (task === 'complete-palette') {
      const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist.
Your task is to take a set of user-selected input colors (typically 2-3 colors) and complete the color palette to form a cohesive, professional 5-color palette for the brand.

Every single color recommendation must be grounded in:
1. The brand's strategy data (archetype, values, audience, positioning)
2. Established color psychology and color theory principles

The user has selected the following starting colors which you MUST keep in the final palette (adjusting or keeping their hex/name/role as appropriate but retaining their core identity):
${JSON.stringify(inputColors)}

Rules:
1. Return exactly 5 colors. Keep the user's input colors (usually 2 or 3) and add the remaining colors to make a total of exactly 5.
2. The added colors must harmonize beautifully with the input colors and align with the brand archetype: "${archetype}" and secondary archetype: "${secondaryArchetype}".
3. Apply a specific color harmony system (complementary, analogous, triadic, etc.) that fits the brand.
4. Ensure WCAG AA contrast compliance.
5. Provide a detailed psychological rationale for the added colors explaining how they serve the brand strategy.`

      const userPrompt = `Complete the brand color palette based on these starting colors:
${JSON.stringify(inputColors)}

Brand Strategy Context:
${strategy ? `
Archetypes: ${archetype} / ${secondaryArchetype}
Vision: ${strategy.vision || 'Not defined'}
Mission: ${strategy.mission || 'Not defined'}
Audience: ${strategy.audience || 'Not defined'}
Personality: ${strategy.brand_personality || 'Not defined'}
` : 'No strategy defined.'}
`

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
              name: 'complete_color_palette',
              description: 'Complete the color palette based on input colors and brand strategy',
              parameters: {
                type: 'object',
                properties: {
                  palette: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        hex: { type: 'string', description: 'Specific hex code' },
                        rgb: { type: 'string', description: 'RGB equivalent (e.g. 255, 255, 255)' },
                        cmyk: { type: 'string', description: 'CMYK equivalent for print (e.g. 0, 0, 0, 0)' },
                        name: { type: 'string', description: 'Evocative color name' },
                        role: { type: 'string', description: 'Role: Primary, Secondary, Accent, Neutral, or Background' },
                        psychology: { type: 'string', description: 'Detailed rationale: WHY this color fits the harmony and strategy.' },
                      },
                      required: ['hex', 'rgb', 'cmyk', 'name', 'role', 'psychology'],
                      additionalProperties: false,
                    },
                    description: 'Exactly 5 colors including the user inputs and the completed additions',
                  },
                },
                required: ['palette'],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: 'function', function: { name: 'complete_color_palette' } },
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('AI Gateway error:', response.status, errorText)
        throw new Error(`AI gateway error: ${response.status}`)
      }

      const aiResult = await response.json()
      const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
      if (!toolCall?.function?.arguments) {
        throw new Error('AI did not return structured palette data. Please try again.')
      }

      const completedData = JSON.parse(toolCall.function.arguments)
      return new Response(JSON.stringify(completedData), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (task === 'name-color') {
      const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist.
Your task is to take a single hex color code and generate:
1. An evocative, premium name for this color (e.g., "Pacific Sapphire", "Obsidian Shadow", "Vibrant Marigold").
2. A detailed psychological rationale explaining how this color serves the brand's primary archetype ("${archetype}") and secondary archetype ("${secondaryArchetype}") based on color psychology principles.

The hex color code is: ${hex}`

      const userPrompt = `Generate a name and psychological rationale for the color ${hex}.

Brand Strategy Context:
${strategy ? `
Archetypes: ${archetype} / ${secondaryArchetype}
Vision: ${strategy.vision || 'Not defined'}
Mission: ${strategy.mission || 'Not defined'}
Audience: ${strategy.audience || 'Not defined'}
Personality: ${strategy.brand_personality || 'Not defined'}
` : 'No strategy defined.'}
`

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
              name: 'name_color',
              description: 'Generate name and psychology description for a color',
              parameters: {
                type: 'object',
                properties: {
                  name: { type: 'string', description: 'Evocative color name' },
                  psychology: { type: 'string', description: 'Psychological rationale' },
                },
                required: ['name', 'psychology'],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: 'function', function: { name: 'name_color' } },
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('AI Gateway error:', response.status, errorText)
        throw new Error(`AI gateway error: ${response.status}`)
      }

      const aiResult = await response.json()
      const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
      if (!toolCall?.function?.arguments) {
        throw new Error('AI did not return color details. Please try again.')
      }

      const colorData = JSON.parse(toolCall.function.arguments)
      return new Response(JSON.stringify(colorData), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (task === 'convert-analysis-to-concept') {
      const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist with 20+ years of experience at agencies like Pentagram, Wolff Olins, and Landor.

${trainingContext ? `You have been trained with the following expert knowledge on brand strategy and design. USE THIS DATA to inform every decision — ensure the generated concept details align with principles found in this training data:\n\n${trainingContext}\n\n` : ''}

Your task: Synthesize the final concept details for a newly analyzed logo, transforming the raw logo analysis into a premium, comprehensive art-direction document for the brand.

Every single field must be DEEPLY GROUNDED in:
1. The brand's strategy data (archetype, values, audience, positioning)
2. The expert training data provided above
3. The raw logo analysis details provided in the input (which details the shapes, composition, symbols, and visual layout of the uploaded logo)
4. Established color psychology and shape psychology principles

Fields to generate:
- description: A detailed, premium visual description of the concept's designed elements, geometric construction, negative space, and visual style. Avoid third-person evaluative tone like "the analysis shows the logo has". Frame it as a description of the finished brand mark itself.
- rationale: A strategic reasoning detailing how this logo's visual construction, shapes, and color application embody the brand archetype ("${archetype}"), values, differentiators, and positioning.
- psychological_impact: An explanation of how this design's shapes and composition psychologically impact the target audience (e.g., community/unity for circles, authority/order for squares, achievement/direction for triangles).
- use_cases: A list of recommendations detailing where this concept works best across digital, print, and physical mediums.`

      const userPrompt = `Synthesize the concept details using the raw logo analysis and brand strategy context.

Raw Logo Analysis:
${JSON.stringify(analysis)}

Brand Strategy Context:
${strategy ? `
Archetypes: ${archetype} / ${secondaryArchetype}
Vision: ${strategy.vision || 'Not defined'}
Mission: ${strategy.mission || 'Not defined'}
Audience: ${strategy.audience || 'Not defined'}
Personality: ${strategy.brand_personality || 'Not defined'}
` : 'No strategy defined.'}
`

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
              name: 'convert_fields',
              description: 'Convert analysis fields to concept detail fields',
              parameters: {
                type: 'object',
                properties: {
                  description: { type: 'string', description: 'Rewritten visual deconstruction as a concept description' },
                  rationale: { type: 'string', description: 'Rewritten strategic rationale' },
                  psychological_impact: { type: 'string', description: 'Rewritten psychological impact' },
                  use_cases: { type: 'string', description: 'Rewritten best use cases' },
                },
                required: ['description', 'rationale', 'psychological_impact', 'use_cases'],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: 'function', function: { name: 'convert_fields' } },
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('AI Gateway error:', response.status, errorText)
        throw new Error(`AI gateway error: ${response.status}`)
      }

      const aiResult = await response.json()
      const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
      if (!toolCall?.function?.arguments) {
        throw new Error('AI did not return converted fields. Please try again.')
      }

      const convertedData = JSON.parse(toolCall.function.arguments)
      return new Response(JSON.stringify(convertedData), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (task === 'explain-typography') {
      const systemPrompt = `You are a Senior Art Director and Typography Specialist.
Your task is to take a specific font pairing and recommended tracking, and write a detailed typography rationale (about 2-3 sentences) explaining why this pairing works for the brand based on its primary archetype ("${archetype}") and secondary archetype ("${secondaryArchetype}").

Typography pairing details:
- Display/Heading font: ${typography.display} (Weight: ${typography.display_weight})
- Body/Reading font: ${typography.body} (Weight: ${typography.body_weight})
- Recommended tracking: ${typography.tracking}`

      const userPrompt = `Write a typography rationale for this pairing:
Display: ${typography.display} (${typography.display_weight})
Body: ${typography.body} (${typography.body_weight})
Tracking: ${typography.tracking}

Brand Strategy Context:
${strategy ? `
Archetypes: ${archetype} / ${secondaryArchetype}
Vision: ${strategy.vision || 'Not defined'}
Mission: ${strategy.mission || 'Not defined'}
Audience: ${strategy.audience || 'Not defined'}
Personality: ${strategy.brand_personality || 'Not defined'}
` : 'No strategy defined.'}
`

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
              name: 'explain_typography_pairing',
              description: 'Generate rationale explanation for typography pairing',
              parameters: {
                type: 'object',
                properties: {
                  rationale: { type: 'string', description: 'Typography pairing rationale explanation' },
                },
                required: ['rationale'],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: 'function', function: { name: 'explain_typography_pairing' } },
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('AI Gateway error:', response.status, errorText)
        throw new Error(`AI gateway error: ${response.status}`)
      }

      const aiResult = await response.json()
      const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
      if (!toolCall?.function?.arguments) {
        throw new Error('AI did not return typography rationale. Please try again.')
      }

      const typoData = JSON.parse(toolCall.function.arguments)
      return new Response(JSON.stringify(typoData), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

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

SHAPE PSYCHOLOGY — Apply these rules to visual elements and logo construction:
- Circles / Curves → Unity, community, harmony. Best for Social archetypes (Everyman, Lover, Jester, Caregiver).
- Squares / Rectangles → Stability, trust, order. Best for Order archetypes (Ruler, Caregiver, Creator).
- Triangles / Angular shapes → Power, achievement, direction. Best for Achievement archetypes (Hero, Magician, Explorer, Outlaw).
- For each concept, explain which primary shapes are used and WHY based on the brand's archetype alignment.

- Each must have a detailed visual description (shapes, composition, negative space, geometric construction)
- Explain the psychological impact on the target audience
- Describe specific use cases where this concept excels
- Reference design principles (golden ratio, rule of thirds, gestalt principles, etc.)

CRITICAL COLOR PALETTE RULES — COLORS MUST BE DERIVED FROM BRAND STRATEGY, NOT HARDCODED:
You MUST follow this evidence-based process (reference: Labrecque & Milne 2012, Itten 1961, Mark & Pearson 2001):

1. Identify the primary archetype: "${archetype}" and its emotional territory from the training data
2. Identify the secondary archetype: "${secondaryArchetype}" and how it modifies the primary
3. Determine the brand personality dimensions (sincerity, excitement, competence, sophistication, ruggedness) from the strategy data
4. Apply color psychology research from the training data:
   - Hue selection: Choose hues whose psychological associations match the archetype's core desire and emotional territory
   - Saturation: Higher saturation = more excitement/energy. Lower saturation = more sincerity/sophistication
   - Value/Lightness: Lighter = sincerity/innocence. Darker = sophistication/authority
5. Consider the INDUSTRY and COMPETITIVE CONTEXT — what colors are overused by competitors? Choose differentiation
6. Apply a specific color harmony system (complementary, analogous, triadic, or split-complementary) from Itten's framework
7. Ensure WCAG AA contrast compliance (4.5:1 for normal text, 3:1 for large text)
8. Every color MUST have a detailed rationale explaining:
   - Which archetype emotional territory it serves
   - What color psychology research supports the choice (cite Labrecque & Milne or Singh findings from training data)
   - How it differs from obvious/generic competitor colors
   - Its role in the overall harmony system chosen

DO NOT use a predefined lookup table of archetype→hex. DERIVE each color from first principles using the brand's unique combination of archetype, values, audience, and competitive context.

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

CRITICAL: Colors MUST be derived from first principles using the brand's unique archetype combination, values, audience, and competitive context. Reference Labrecque & Milne (2012) and Itten (1961) color harmony from the training data. Do NOT use a hardcoded archetype-to-hex lookup table. Do NOT generate random colors.`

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
                      shape_psychology: { type: 'string', description: 'Primary shapes used (circles, squares, triangles) and WHY based on archetype alignment — reference shape psychology principles' },
                      psychological_impact: { type: 'string', description: 'How this design psychologically impacts the target audience — trust, energy, sophistication, etc.' },
                      use_cases: { type: 'string', description: 'Where this concept works best: digital, print, signage, app icon, embroidery, etc.' },
                      color_application: { type: 'string', description: 'Specifically how the brand colors should be applied to this mark (e.g., primary navy base with a pop of electric yellow)' },
                      typography_treatment: { type: 'string', description: 'How the typography pairs with this logo mark (e.g., tight kerning, lowercase only, heavy bold)' },
                    },
                    required: ['title', 'logo_type', 'description', 'rationale', 'visual_elements', 'shape_psychology', 'psychological_impact', 'use_cases', 'color_application', 'typography_treatment'],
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
                      rgb: { type: 'string', description: 'RGB equivalent (e.g. 255, 255, 255)' },
                      cmyk: { type: 'string', description: 'CMYK equivalent for print (e.g. 0, 0, 0, 0)' },
                      name: { type: 'string', description: 'Evocative color name (e.g., "Authority Navy")' },
                      role: { type: 'string', description: 'Role: Primary, Secondary, Accent, Neutral, or Background' },
                      psychology: { type: 'string', description: 'Detailed rationale: WHY this color for this archetype + brand + audience. Reference color theory and training data.' },
                    },
                    required: ['hex', 'rgb', 'cmyk', 'name', 'role', 'psychology'],
                    additionalProperties: false,
                  },
                  description: 'Exactly 5 colors grounded in archetype color psychology and training data',
                },
                typography: {
                  type: 'object',
                  properties: {
                    display: { type: 'string', description: 'Display/heading font name (Google Fonts)' },
                    display_weight: { type: 'string', description: 'Recommended font weight for Display (e.g., 800 or Black)' },
                    body: { type: 'string', description: 'Body text font name (Google Fonts)' },
                    body_weight: { type: 'string', description: 'Recommended font weight for Body (e.g., 400 or Regular)' },
                    tracking: { type: 'string', description: 'Recommended letter spacing/tracking (e.g., Tightly kerned (-2%), Loose (5%))' },
                    hierarchy_example: { type: 'string', description: 'A short sentence demonstrating hierarchy approach (e.g. All-caps headings, sentence-case body)' },
                    rationale: { type: 'string', description: 'Why this pairing works — archetype alignment, readability, personality match' },
                  },
                  required: ['display', 'display_weight', 'body', 'body_weight', 'tracking', 'hierarchy_example', 'rationale'],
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
