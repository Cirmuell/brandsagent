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
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')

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
- Each icon should represent a different aspect of the brand
- All icons must share the same visual style as the logo concept
- Flat vector style, clean geometric lines, consistent stroke weight
- Use ONLY the brand colors specified
- Each icon should be simple, recognizable at small sizes (32x32px)
- No text labels — pure iconography
- Professional quality suitable for UI, presentations, and marketing materials

Output: A single image showing all ${iconCount} icons in a clean grid layout on white background.`

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-image',
        messages: [{ role: 'user', content: prompt }],
        modalities: ['image', 'text'],
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error('Lovable AI error:', response.status, errText)
      if (response.status === 429) {
        throw Object.assign(new Error('Rate limit exceeded. Please try again shortly.'), { status: 429 })
      }
      if (response.status === 402) {
        throw Object.assign(new Error('AI credits exhausted. Please add funds in Settings > Workspace > Usage.'), { status: 402 })
      }
      throw new Error(`AI gateway error: ${response.status}`)
    }

    const result = await response.json()
    const imageUrl = result?.choices?.[0]?.message?.images?.[0]?.image_url?.url as string | undefined

    if (!imageUrl) throw new Error('No image returned from AI')

    const match = imageUrl.match(/^data:(image\/\w+);base64,(.+)$/)
    if (!match) throw new Error('Unexpected image format from AI')

    const imageMime = match[1]
    const imageBase64 = match[2]

    // Upload to storage
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const ext = imageMime.includes('jpeg') || imageMime.includes('jpg') ? 'jpg' : 'png'
    const filename = `icons/${crypto.randomUUID()}.${ext}`
    const binaryData = Uint8Array.from(atob(imageBase64), c => c.charCodeAt(0))

    const { error: uploadError } = await supabase.storage
      .from('training_files')
      .upload(filename, binaryData, { contentType: imageMime, upsert: true })

    if (uploadError) {
      return new Response(JSON.stringify({ image_url: `data:${imageMime};base64,${imageBase64}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filename)

    return new Response(JSON.stringify({ image_url: publicUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('generate-icons error:', error)
    const status = error.status || 500
    return new Response(JSON.stringify({ error: error.message }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
