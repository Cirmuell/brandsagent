import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { brief, projectId } = await req.json()

    if (!brief?.brand_name || !brief?.industry) {
      return new Response(JSON.stringify({ error: 'Brand name and industry are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

    // Fetch training data from knowledge base for context
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: knowledgeData } = await supabase
      .from('knowledge_base')
      .select('content')
      .limit(10)

    const trainingContext = knowledgeData?.map(d => d.content).filter(Boolean).join('\n\n---\n\n') || ''

    const systemPrompt = `You are an expert brand strategist and identity designer. You have deep knowledge of brand positioning, visual identity design, typography, color theory, and messaging frameworks.

${trainingContext ? `You have been trained with the following brand strategy knowledge:\n\n${trainingContext}\n\n` : ''}

When given a brand brief, you must generate a complete brand identity using tool calling. Your suggestions should be:
- Strategically sound and backed by brand theory
- Specific and actionable (not generic)
- Cohesive across strategy and visual elements
- Tailored to the industry and target audience

For color palettes, provide exactly 5 hex color codes that work harmoniously.
For typography, suggest specific font pairings (display + body).
For logo direction, specify the logo classification type and describe the visual concept.`

    const userPrompt = `Generate a complete brand identity for:

Brand Name: ${brief.brand_name}
Industry: ${brief.industry}
Description: ${brief.description || 'Not provided'}
Target Audience: ${brief.target_audience || 'Not provided'}
Competitors: ${brief.competitors || 'Not provided'}
Tone: ${brief.tone?.join(', ') || 'Not specified'}
Key Differentiator: ${brief.differentiator || 'Not provided'}

Generate the full brand identity including positioning, mission, vision, values, archetype, visual direction (logo, colors, typography, imagery), and messaging framework.`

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
            name: 'generate_brand_identity',
            description: 'Generate a complete brand identity with strategy and visual direction',
            parameters: {
              type: 'object',
              properties: {
                positioning: { type: 'string', description: 'A clear, compelling positioning statement' },
                mission: { type: 'string', description: 'The brand mission statement' },
                vision: { type: 'string', description: 'The brand vision statement' },
                values: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '4-6 core brand values'
                },
                archetype: { type: 'string', description: 'The primary brand archetype with explanation' },
                visual_direction: {
                  type: 'object',
                  properties: {
                    logo_direction: { type: 'string', description: 'Logo type and visual concept description' },
                    color_palette: {
                      type: 'array',
                      items: { type: 'string' },
                      description: '5 hex color codes for the brand palette'
                    },
                    typography: { type: 'string', description: 'Font pairing suggestion (display + body)' },
                    imagery_style: { type: 'string', description: 'Photography and illustration style direction' }
                  },
                  required: ['logo_direction', 'color_palette', 'typography', 'imagery_style']
                },
                messaging: {
                  type: 'object',
                  properties: {
                    tagline: { type: 'string', description: 'A memorable brand tagline' },
                    elevator_pitch: { type: 'string', description: 'A 30-second elevator pitch' },
                    tone_of_voice: { type: 'string', description: 'Description of the brand voice and tone' }
                  },
                  required: ['tagline', 'elevator_pitch', 'tone_of_voice']
                }
              },
              required: ['positioning', 'mission', 'vision', 'values', 'archetype', 'visual_direction', 'messaging']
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
        return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      throw new Error(`AI gateway error: ${response.status}`)
    }

    const aiResult = await response.json()
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
    
    let brandIdentity
    if (toolCall?.function?.arguments) {
      brandIdentity = JSON.parse(toolCall.function.arguments)
    } else {
      // Fallback: try to parse from content
      const content = aiResult.choices?.[0]?.message?.content || ''
      throw new Error('AI did not return structured data. Please try again.')
    }

    // Save strategy to DB if projectId provided
    if (projectId && projectId !== 'default') {
      await supabase.from('strategies').upsert({
        project_id: projectId,
        vision: brandIdentity.vision,
        mission: brandIdentity.mission,
        values: brandIdentity.values,
        audience: brief.target_audience,
        archetype_primary: brandIdentity.archetype?.split(' ')[0] || '',
        updated_at: new Date().toISOString(),
      })
    }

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
