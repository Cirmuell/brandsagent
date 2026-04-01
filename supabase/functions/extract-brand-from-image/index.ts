import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { imageUrl, imageBase64, mimeType } = await req.json()
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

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

    // Build the parts array
    const parts: any[] = [{ text: prompt }]

    if (imageBase64) {
      parts.push({
        inlineData: {
          data: imageBase64,
          mimeType: mimeType || 'image/png',
        },
      })
    } else if (imageUrl) {
      // Fetch image and convert to base64
      const imgResp = await fetch(imageUrl)
      if (!imgResp.ok) throw new Error('Failed to fetch image from URL')
      const imgBuffer = await imgResp.arrayBuffer()
      const imgArray = new Uint8Array(imgBuffer)
      // Chunked base64 encoding
      let binary = ''
      const chunkSize = 8192
      for (let i = 0; i < imgArray.length; i += chunkSize) {
        const chunk = imgArray.subarray(i, Math.min(i + chunkSize, imgArray.length))
        binary += String.fromCharCode(...chunk)
      }
      const b64 = btoa(binary)
      const detectedMime = imgResp.headers.get('content-type') || 'image/png'
      parts.push({
        inlineData: {
          data: b64,
          mimeType: detectedMime,
        },
      })
    }

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash']
    let result: any = null

    for (const model of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.2 },
          }),
        }
      )

      if (!response.ok) continue

      const data = await response.json()
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
      if (text) {
        // Extract JSON from response
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          result = JSON.parse(jsonMatch[0])
          break
        }
      }
    }

    if (!result) throw new Error('Failed to extract brand information from image')

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('extract-brand-from-image error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
