import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { conceptId, imageUrl, projectId } = await req.json()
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

    // Download and convert image to base64 using chunked approach to avoid stack overflow
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) throw new Error('Failed to fetch uploaded image')
    const imageBuffer = await imageResponse.arrayBuffer()
    const bytes = new Uint8Array(imageBuffer)
    
    // Chunked base64 conversion to avoid "Maximum call stack size exceeded"
    let binary = ''
    const chunkSize = 8192
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize)
      binary += String.fromCharCode(...chunk)
    }
    const base64Image = btoa(binary)
    const contentType = imageResponse.headers.get('content-type') || 'image/png'

    const systemPrompt = `You are a Senior Art Director and Brand Identity Specialist with 20+ years at agencies like Pentagram and Wolff Olins.

${trainingContext ? `Expert training data:\n${trainingContext}\n\n` : ''}

Analyze the uploaded logo image with the depth and rigor of a world-class design critique. Provide:
1. LOGO DECONSTRUCTION: Break down every visual element — shapes, geometry, negative space, line weight, symmetry, proportions
2. COLOR ANALYSIS: Identify every color used, its role, and psychological impact
3. TYPOGRAPHY ANALYSIS: If text is present, analyze the typeface characteristics. Recommend a complementary Google Fonts pairing (Display + Body).
4. STRATEGIC RATIONALE: How well this logo communicates the brand values and positioning
5. PSYCHOLOGICAL IMPACT: How the target audience perceives this design
6. STRENGTHS: What works well and why
7. REFINEMENT SUGGESTIONS: Specific, actionable improvements
8. USE CASES: Where this logo works best and where it might struggle`

    const userPrompt = `Analyze this logo image in detail.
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
            name: 'logo_analysis',
            description: 'Structured analysis of an uploaded logo',
            parameters: {
              type: 'object',
              properties: {
                deconstruction: { type: 'string', description: 'Detailed visual breakdown of shapes, geometry, negative space, proportions, line weight' },
                color_analysis: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      hex: { type: 'string' },
                      name: { type: 'string' },
                      role: { type: 'string' },
                      psychology: { type: 'string' },
                    },
                    required: ['hex', 'name', 'role', 'psychology'],
                  },
                },
                typography_analysis: { type: 'string', description: 'Analysis of any text/typography in the logo' },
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
                    rationale: { type: 'string', description: 'Typography rationale explaining the pairing' },
                  },
                  required: ['display', 'body', 'rationale'],
                },
                strategic_rationale: { type: 'string', description: 'How well the logo communicates brand values and positioning' },
                psychological_impact: { type: 'string', description: 'How the target audience perceives this design' },
                strengths: { type: 'string', description: 'What works well and why' },
                refinement_suggestions: { type: 'string', description: 'Specific actionable improvements' },
                use_cases: { type: 'string', description: 'Where this logo works best and struggles' },
                overall_score: { type: 'number', description: 'Score out of 100 for brand alignment and design quality' },
              },
              required: ['deconstruction', 'color_analysis', 'typography_analysis', 'strategic_rationale', 'psychological_impact', 'strengths', 'refinement_suggestions', 'use_cases', 'overall_score'],
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'logo_analysis' } },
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

  } catch (error) {
    console.error('analyze-logo error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
