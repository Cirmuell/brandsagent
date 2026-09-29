import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { conceptId, imageUrl, projectId, action, existingAnalysis } = await req.json()
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    let conceptData: any = null
    if (conceptId) {
      const { data } = await supabase.from('design_concepts').select('*').eq('id', conceptId).maybeSingle()
      conceptData = data
    }

    let strategy: any = null
    if (projectId) {
      const { data } = await supabase.from('strategies').select('*').eq('project_id', projectId).order('updated_at', { ascending: false }).limit(1).maybeSingle()
      strategy = data
    }

    const { data: knowledgeData } = await supabase.from('knowledge_base').select('content').limit(20)
    const trainingContext = knowledgeData?.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    // Action: Convert existing analysis into presentation / brand guidelines tone
    if (action === 'convert_to_presentation_tone' && existingAnalysis) {
      const convertSystemPrompt = `You are a Senior Design Director and Brand Identity Partner at a world-class branding consultancy (such as Pentagram, Wolff Olins, COLLINS, or Landor).

${trainingContext ? `Expert training data:\n${trainingContext}\n\n` : ''}

Your task: Transform raw, critique-toned logo analysis pointers into an elevated, confident, authoritative **PRESENTATION / BRAND GUIDELINES SPECIFICATION**.
These pointers will be used DIRECTLY in the official Brand Guidelines Document (Brand Book), Style Guide PDF, and client presentation deck.

CRITICAL TONE & WRITING REQUIREMENTS:
1. STRICT PROHIBITION OF CRITIQUE / EVALUATIVE / TENTATIVE TONE:
   - Eliminate all tentative or critical phrases such as: "attempts to", "tries to", "an interesting attempt", "could be more refined", "might struggle", "would likely perceive", "feels somewhat disconnected", "lacks perfect symmetry", "appears to be", "could be made more intentional".
   - DO NOT write like an external auditor grading a draft.
   - DO write authoritatively about the brand identity as an intentional, accomplished, and distinguished design system. Every visual decision is purposeful, masterfully executed, and strategically grounded.

2. PRESENTATION REQUIREMENTS FOR EACH POINTER:
   - deconstruction (Brand Mark Architecture): Describe the mark's geometry, proportions, line weights, and deliberate negative space as an architectural asset. Explain what the forms symbolize.
   - color_analysis: For each color, preserve hex, provide an evocative name, strategic role (e.g. Primary Signature Accent, Structural Neutral, Spatial Canvas), and an inspiring psychological rationale written in presentation tone.
   - typography_analysis: Frame typography as an authoritative system detailing typeface characteristics, editorial harmony, and hierarchy.
   - typography: Ensure Google Fonts pairing with a compelling typography rationale in presentation tone.
   - strategic_rationale: An authoritative narrative explaining how the visual identity embodies the brand's values, mission, archetype, and market positioning.
   - psychological_impact: Frame audience perception in terms of instant credibility, emotional resonance, and executive prestige.
   - strengths: Detail hallmark brand equities and distinctive market assets.
   - refinement_suggestions: TRANSFORM COMPLETELY from a list of criticisms into **Brand Execution & Reproduction Standards** (such as clear space rules, optical scaling guidelines, minimum sizes, contrast rules on light/dark backgrounds, and vector reproduction fidelity).
   - use_cases: Present an expansive, premium application ecosystem (luxury print collateral, architectural signage, executive digital presence, bespoke packaging, branded environments).
   - overall_score: Maintain or calibrate score between 75 and 98 based on brand alignment.`

      const convertUserPrompt = `Rewrite these logo analysis pointers into authoritative Presentation / Brand Guidelines Tone for the brand manual:

Raw Analysis Input:
${JSON.stringify(existingAnalysis, null, 2)}
${conceptData ? `\nOriginal concept brief:\n- Title: ${conceptData.title}\n- Description: ${conceptData.description}\n- Rationale: ${conceptData.rationale}` : ''}
${strategy ? `\nBrand context:\n- Archetype: ${strategy.archetype_primary || 'N/A'} × ${strategy.archetype_secondary || 'N/A'}\n- Values: ${strategy.values?.join(', ') || 'N/A'}\n- Audience: ${strategy.audience || 'N/A'}\n- Positioning: ${strategy.positioning_statement || 'N/A'}` : ''}`

      const convertResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GEMINI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gemini-2.5-flash',
          messages: [
            { role: 'system', content: convertSystemPrompt },
            { role: 'user', content: convertUserPrompt },
          ],
          tools: [{
            type: 'function',
            function: {
              name: 'logo_presentation_specification',
              description: 'Brand Identity Specification rewritten in presentation tone for Brand Guidelines',
              parameters: {
                type: 'object',
                properties: {
                  deconstruction: { type: 'string', description: 'Brand Mark Architecture & Geometry in presentation tone' },
                  color_analysis: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        hex: { type: 'string' },
                        name: { type: 'string', description: 'Evocative color name' },
                        role: { type: 'string', description: 'Strategic role in brand system' },
                        psychology: { type: 'string', description: 'Presentation-ready psychological rationale' },
                      },
                      required: ['hex', 'name', 'role', 'psychology'],
                    },
                  },
                  typography_analysis: { type: 'string', description: 'Typography System & Hierarchy specification' },
                  typography: {
                    type: 'object',
                    properties: {
                      display: { type: 'string' },
                      display_weight: { type: 'string' },
                      body: { type: 'string' },
                      body_weight: { type: 'string' },
                      tracking: { type: 'string' },
                      hierarchy_example: { type: 'string' },
                      rationale: { type: 'string' },
                    },
                    required: ['display', 'body', 'rationale'],
                  },
                  strategic_rationale: { type: 'string', description: 'Strategic Brand Narrative' },
                  psychological_impact: { type: 'string', description: 'Perceptual & Audience Impact' },
                  strengths: { type: 'string', description: 'Brand Equities & Hallmarks' },
                  refinement_suggestions: { type: 'string', description: 'Brand Execution & Reproduction Standards' },
                  use_cases: { type: 'string', description: 'Application Ecosystem & Touchpoints' },
                  overall_score: { type: 'number' },
                },
                required: ['deconstruction', 'color_analysis', 'typography_analysis', 'strategic_rationale', 'psychological_impact', 'strengths', 'refinement_suggestions', 'use_cases', 'overall_score'],
              },
            },
          }],
          tool_choice: { type: 'function', function: { name: 'logo_presentation_specification' } },
        }),
      })

      if (!convertResponse.ok) {
        const errorText = await convertResponse.text()
        console.error('AI conversion error:', convertResponse.status, errorText)
        throw new Error(`AI gateway error: ${convertResponse.status}`)
      }

      const aiResult = await convertResponse.json()
      const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
      if (!toolCall?.function?.arguments) throw new Error('AI did not return converted presentation data')

      const convertedAnalysis = JSON.parse(toolCall.function.arguments)

      if (conceptId) {
        await supabase.from('design_concepts').update({
          vector_data: { ...((conceptData?.vector_data as any) || {}), analysis: convertedAnalysis },
        }).eq('id', conceptId)
      }

      return new Response(JSON.stringify(convertedAnalysis), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (!imageUrl) {
      throw new Error('Image URL is required for logo analysis')
    }

    // Download and convert image to base64 using chunked approach to avoid stack overflow
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) throw new Error('Failed to fetch uploaded image')
    const imageBuffer = await imageResponse.arrayBuffer()
    const bytes = new Uint8Array(imageBuffer)
    
    let binary = ''
    const chunkSize = 8192
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize)
      binary += String.fromCharCode(...chunk)
    }
    const base64Image = btoa(binary)
    const contentType = imageResponse.headers.get('content-type') || 'image/png'

    const systemPrompt = `You are a Senior Design Director and Brand Identity Partner at a world-class branding consultancy (such as Pentagram, Wolff Olins, COLLINS, or Landor).

${trainingContext ? `Expert training data:\n${trainingContext}\n\n` : ''}

CRITICAL DIRECTIVE — PRESENTATION & BRAND GUIDELINES TONE:
The output you produce is NOT an audit, critique, or student grading rubric.
It will be used DIRECTLY in the official client-facing Brand Guidelines Document (Brand Book), Style Guide PDF, and Executive Presentation.
Therefore, all content MUST be written in an elevated, confident, and definitive **PRESENTATION / BRAND GUIDELINES TONE**:

1. STRICT PROHIBITION OF CRITIQUE / TENTATIVE LANGUAGE:
   - NEVER use phrases such as: "The logo attempts to...", "The design tries to convey...", "An interesting attempt to...", "However, the execution could be more refined...", "Might subtly introduce a feeling of...", "However, it might struggle...", "would likely perceive", "feels somewhat disconnected", "lacks perfect symmetry", "could be more intentional".
   - DO NOT write like an external auditor pointing out flaws or grading a draft.
   - DO write authoritatively about the brand identity as an intentional, accomplished, and distinguished design system. Use affirmative, evocative, and purposeful language (e.g., "The brand mark embodies...", "Engineered to convey...", "Projects enduring authority...", "The architectural negative space symbolizes...", "Calibrated to inspire...").

2. PRESENTATION REQUIREMENTS FOR EACH SECTION:
   - BRAND MARK ARCHITECTURE (deconstruction): Describe the geometry, construction, negative space, proportions, and line weight as deliberate, precision architectural design decisions.
   - COLOR PALETTE SPECIFICATION (color_analysis): For every color, provide an evocative name, strategic brand role (e.g. Primary Signature Accent, Structural Grounding Neutral, Spatial Canvas), and an inspiring psychological rationale articulating how it elevates the brand and serves its archetype.
   - TYPOGRAPHY SYSTEM & HIERARCHY (typography_analysis): Present the typographic system with sophistication, describing the typeface characteristics, hierarchy, and harmony between display and body/descriptor elements.
   - STRATEGIC BRAND NARRATIVE (strategic_rationale): Provide an authoritative strategic narrative articulating how the visual identity embodies the brand's values, mission, archetype, and market positioning.
   - PERCEPTUAL & AUDIENCE IMPACT (psychological_impact): Articulate the intended perception and emotional resonance the identity establishes with target audiences, executive stakeholders, and high-value clients.
   - BRAND EQUITIES & HALLMARKS (strengths): Highlight the core brand equities and distinctive brand assets that give this identity high recognition, defensibility, and market prestige.
   - BRAND EXECUTION & REPRODUCTION STANDARDS (refinement_suggestions): IMPORTANT: Frame this section as **Authoritative Brand Guidelines Standards & Reproduction Rules** (such as clear space isolation rules, optical scaling standards, minimum reproduction sizes, contrast rules on light/dark substrates, and vector reproduction fidelity). Do NOT frame as criticisms.
   - APPLICATION ECOSYSTEM & TOUCHPOINTS (use_cases): Present an expansive, premium application ecosystem (luxury print collateral, architectural signage, executive digital presence, bespoke packaging, branded environments) detailing where and how the identity shines.`

    const userPrompt = `Generate a comprehensive, presentation-ready Brand Identity Specification for this logo. Write strictly in presentation/brand guideline tone for direct inclusion in the official Brand Guidelines document.
${conceptData ? `\nOriginal concept brief:\n- Title: ${conceptData.title}\n- Description: ${conceptData.description}\n- Rationale: ${conceptData.rationale}` : ''}
${strategy ? `\nBrand context:\n- Archetype: ${strategy.archetype_primary || 'N/A'} × ${strategy.archetype_secondary || 'N/A'}\n- Values: ${strategy.values?.join(', ') || 'N/A'}\n- Audience: ${strategy.audience || 'N/A'}\n- Positioning: ${strategy.positioning_statement || 'N/A'}` : ''}`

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
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              { type: 'image_url', image_url: { url: `data:${contentType};base64,${base64Image}` } },
            ],
          },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'logo_presentation_specification',
            description: 'Brand Identity Specification in presentation tone for Brand Guidelines',
            parameters: {
              type: 'object',
              properties: {
                deconstruction: {
                  type: 'string',
                  description: 'Presentation-ready architectural description of the brand mark, geometry, proportions, line weight, and deliberate negative space. Written in confident Brand Guidelines tone.',
                },
                color_analysis: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      hex: { type: 'string' },
                      name: { type: 'string', description: 'Evocative, premium color name (e.g. Crimson Majesty, Architectural Slate)' },
                      role: { type: 'string', description: 'Strategic role (e.g. Primary Signature Accent, Structural Neutral, Spatial Canvas)' },
                      psychology: { type: 'string', description: 'Authoritative psychological rationale written in presentation tone for brand guidelines.' },
                    },
                    required: ['hex', 'name', 'role', 'psychology'],
                  },
                },
                typography_analysis: {
                  type: 'string',
                  description: 'Definitive typography specification and hierarchy narrative written in presentation/brand guideline tone.',
                },
                typography: {
                  type: 'object',
                  description: 'Recommended Google Fonts pairing matching this logo aesthetic',
                  properties: {
                    display: { type: 'string', description: 'Display/heading font name from Google Fonts' },
                    display_weight: { type: 'string', description: 'Display weight (e.g. 700 or 800)' },
                    body: { type: 'string', description: 'Body font name from Google Fonts' },
                    body_weight: { type: 'string', description: 'Body weight (e.g. 400)' },
                    tracking: { type: 'string', description: 'Letter-spacing recommendation' },
                    hierarchy_example: { type: 'string', description: 'Sample hierarchy headline' },
                    rationale: { type: 'string', description: 'Typography pairing rationale in presentation tone' },
                  },
                  required: ['display', 'body', 'rationale'],
                },
                strategic_rationale: {
                  type: 'string',
                  description: 'Authoritative strategic narrative explaining how the identity embodies brand values, archetype, and positioning. Written in presentation tone.',
                },
                psychological_impact: {
                  type: 'string',
                  description: 'Perceptual and audience impact narrative written in presentation tone for brand guidelines.',
                },
                strengths: {
                  type: 'string',
                  description: 'Distinctive brand equities and visual hallmarks of the identity.',
                },
                refinement_suggestions: {
                  type: 'string',
                  description: 'Brand execution standards, reproduction rules, clear space, and scaling guidelines for the brand manual (avoiding critique language).',
                },
                use_cases: {
                  type: 'string',
                  description: 'Application ecosystem and premium touchpoints where the identity is deployed.',
                },
                overall_score: { type: 'number', description: 'Score out of 100 for brand alignment and design excellence' },
              },
              required: ['deconstruction', 'color_analysis', 'typography_analysis', 'strategic_rationale', 'psychological_impact', 'strengths', 'refinement_suggestions', 'use_cases', 'overall_score'],
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'logo_presentation_specification' } },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('AI error:', response.status, errorText)
      throw new Error(`AI gateway error: ${response.status}`)
    }

    const aiResult = await response.json()
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
    if (!toolCall?.function?.arguments) throw new Error('AI did not return analysis data')

    const analysis = JSON.parse(toolCall.function.arguments)

    if (conceptId) {
      await supabase.from('design_concepts').update({
        image_url: imageUrl,
        vector_data: { ...((conceptData?.vector_data as any) || {}), analysis },
      }).eq('id', conceptId)
    }

    return new Response(JSON.stringify(analysis), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error: any) {
    console.error('analyze-logo error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
