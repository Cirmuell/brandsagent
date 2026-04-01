import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { concept, palette, strategy, count } = await req.json()
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

    const iconCount = count || 6

    const colorContext = palette?.length
      ? `Brand colors: ${palette.map((c: any) => `${c.name} (${c.hex}) — ${c.role}`).join(', ')}.`
      : ''

    const strategyContext = strategy
      ? `Brand: ${strategy.name || 'Unknown'}. Vision: ${strategy.vision || 'N/A'}. Values: ${strategy.values?.join(', ') || 'N/A'}. Archetype: ${strategy.archetype_primary || 'N/A'}.`
      : ''

    const prompt = `Create a set of ${iconCount} custom brand icons for the following concept:

Concept: "${concept.title}"
Description: ${concept.description}
Logo Type: ${concept.logo_type || 'Pictorial Mark'}
${strategyContext}
${colorContext}

Requirements:
- Create ${iconCount} distinct icons arranged in a 3x2 grid on a white background
- Each icon should represent a different aspect of the brand (e.g., product, service, values, features, communication, community)
- All icons must share the same visual style as the logo concept
- Flat vector style, clean geometric lines, consistent stroke weight
- Use ONLY the brand colors specified
- Each icon should be simple, recognizable at small sizes (32x32px)
- No text labels — pure iconography
- Professional quality suitable for UI, presentations, and marketing materials
- The icons should feel like they belong to the same icon family

Output: A single image showing all ${iconCount} icons in a clean grid layout on white background.`

    const candidateModels = [
      'gemini-2.5-flash-image',
      'gemini-2.5-flash-image-preview',
      'gemini-2.0-flash-preview-image-generation',
    ]

    let imageBase64: string | null = null
    let imageMime = 'image/png'
    let usedModel = ''

    for (const model of candidateModels) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
          }),
        }
      )

      if (!response.ok) continue

      const result = await response.json()
      const parts = result?.candidates?.[0]?.content?.parts ?? []
      for (const part of parts) {
        if (part?.inlineData?.data) {
          imageBase64 = part.inlineData.data
          imageMime = part.inlineData.mimeType || 'image/png'
          usedModel = model
          break
        }
      }
      if (imageBase64) break
    }

    if (!imageBase64) throw new Error('No image generation model available')

    // Upload to storage
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const ext = imageMime.includes('jpeg') || imageMime.includes('jpg') ? 'jpg' : 'png'
    const filename = `icons/${crypto.randomUUID()}.${ext}`

    // Chunked base64 decode to avoid stack overflow
    const raw = atob(imageBase64)
    const len = raw.length
    const binaryData = new Uint8Array(len)
    for (let i = 0; i < len; i++) {
      binaryData[i] = raw.charCodeAt(i)
    }

    const { error: uploadError } = await supabase.storage
      .from('training_files')
      .upload(filename, binaryData, { contentType: imageMime, upsert: true })

    if (uploadError) {
      return new Response(JSON.stringify({ image_url: `data:${imageMime};base64,${imageBase64}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filename)

    return new Response(JSON.stringify({ image_url: publicUrl, model: usedModel }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('generate-icons error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
