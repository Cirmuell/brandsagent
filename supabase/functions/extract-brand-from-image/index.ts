import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { imageUrl, imageBase64, mimeType } = await req.json()
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')

    if (!imageUrl && !imageBase64) throw new Error('Either imageUrl or imageBase64 is required')

    const prompt = `Analyze this brand image (logo, packaging, website screenshot, or marketing material) and extract all brand information you can identify. Return a JSON object with these fields (use null for fields you cannot determine):

{
  "brand_name": "detected brand name",
  "industry": "detected or inferred industry",
  "vision": "inferred brand vision based on visual cues",
  "mission": "inferred brand mission",
  "brand_promise": "inferred brand promise",
  "positioning_statement": "inferred positioning",
  "tagline": "any visible tagline or slogan",
  "audience": "inferred target audience",
  "brand_personality": "inferred personality traits",
  "archetype_primary": "one of: Innocent, Sage, Explorer, Outlaw, Magician, Hero, Lover, Jester, Everyman, Caregiver, Ruler, Creator",
  "archetype_secondary": "secondary archetype",
  "values": ["inferred brand values"],
  "tone_of_voice": ["inferred tone descriptors"],
  "competitors": "inferred competitors in this space",
  "differentiators": "what makes this brand unique visually",
  "colors": [{"hex": "#XXXXXX", "name": "color name", "role": "primary/secondary/accent"}],
  "typography_style": "serif/sans-serif/display description",
  "visual_style": "overall visual style description"
}

Be thorough but only include what you can reasonably infer from the image. Return ONLY the JSON object, no markdown or extra text.`

    // Build content array for the message
    const content: any[] = [{ type: 'text', text: prompt }]

    if (imageBase64) {
      const imgMime = mimeType || 'image/png'
      content.push({
        type: 'image_url',
        image_url: { url: `data:${imgMime};base64,${imageBase64}` },
      })
    } else if (imageUrl) {
      content.push({
        type: 'image_url',
        image_url: { url: imageUrl },
      })
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{ role: 'user', content }],
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error('Lovable AI error:', response.status, errText)
      if (response.status === 429) {
        throw Object.assign(new Error('Rate limit exceeded. Please try again shortly.'), { status: 429 })
      }
      if (response.status === 402) {
        throw Object.assign(new Error('AI credits exhausted. Please add funds.'), { status: 402 })
      }
      throw new Error(`AI gateway error: ${response.status}`)
    }

    const data = await response.json()
    const text = data?.choices?.[0]?.message?.content
    if (!text) throw new Error('No response from AI')

    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('Failed to extract brand information from image')

    const result = JSON.parse(jsonMatch[0])

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('extract-brand-from-image error:', error)
    const status = error.status || 500
    return new Response(JSON.stringify({ error: error.message }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
