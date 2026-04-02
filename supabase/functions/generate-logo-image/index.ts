import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { concept, palette, strategy } = await req.json()
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')

    const colorContext = palette?.length
      ? `Brand color palette: ${palette.map((c: any) => `${c.name} (${c.hex}) — ${c.role}`).join(', ')}.`
      : ''

    const strategyContext = strategy ? `
Brand strategy context:
- Vision: ${strategy.vision || 'Not set'}
- Mission: ${strategy.mission || 'Not set'}
- Values: ${strategy.values?.join(', ') || 'Not set'}
- Target Audience: ${strategy.audience || 'Not set'}
- Primary Archetype: ${strategy.archetype_primary || 'Not set'}
- Secondary Archetype: ${strategy.archetype_secondary || 'Not set'}
` : ''

    const prompt = `Create a professional logo design for a brand with the following specifications:

Logo Type: ${concept.logo_type || 'Pictorial Mark'}
Concept Name: "${concept.title}"
Visual Description: ${concept.description}
Strategic Intent: ${concept.rationale}
${strategyContext}
${colorContext}

Design requirements:
- White or very light background
- Flat vector illustration style, clean geometric lines
- High contrast, print-ready quality
- Professional and sophisticated — no clipart, no generic icons
- The logo should occupy 70-80% of the canvas, centered
- Do NOT add any text unless the concept specifically calls for a wordmark or combination mark
- Crisp edges suitable for vector conversion
- The design must visually reflect the described concept, not a generic logo
- Use ONLY the brand colors specified above

Output: a single, standalone logo mark on white background.`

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
    const filename = `logos/${crypto.randomUUID()}.${ext}`
    const binaryData = Uint8Array.from(atob(imageBase64), c => c.charCodeAt(0))

    const { error: uploadError } = await supabase.storage
      .from('training_files')
      .upload(filename, binaryData, { contentType: imageMime, upsert: true })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return new Response(JSON.stringify({ image_url: `data:${imageMime};base64,${imageBase64}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filename)

    return new Response(JSON.stringify({ image_url: publicUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('generate-logo-image error:', error)
    const status = error.status || 500
    return new Response(JSON.stringify({ error: error.message }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
