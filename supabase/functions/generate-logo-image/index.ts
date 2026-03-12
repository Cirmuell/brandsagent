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
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

    // Build rich, grounded color context
    const colorContext = palette?.length
      ? `Brand color palette: ${palette.map((c: any) => `${c.name} (${c.hex}) — ${c.role}`).join(', ')}.`
      : ''

    // Build strategy context to prevent hallucination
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

    // Use the higher quality image model
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GEMINI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-pro-image-preview',
        messages: [{ role: 'user', content: prompt }],
        modalities: ['image', 'text'],
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Image generation error:', response.status, errorText)
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits depleted.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      throw new Error(`Image generation failed: ${response.status}`)
    }

    const result = await response.json()
    const imageData = result.choices?.[0]?.message?.images?.[0]?.image_url?.url

    if (!imageData) {
      throw new Error('No image generated')
    }

    // Upload to storage
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const filename = `logos/${crypto.randomUUID()}.png`
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '')
    const binaryData = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0))

    const { error: uploadError } = await supabase.storage
      .from('training_files')
      .upload(filename, binaryData, { contentType: 'image/png', upsert: true })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return new Response(JSON.stringify({ image_url: imageData }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: { publicUrl } } = supabase.storage
      .from('training_files')
      .getPublicUrl(filename)

    return new Response(JSON.stringify({ image_url: publicUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('generate-logo-image error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
