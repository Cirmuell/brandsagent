import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

type ImageResult = {
  base64: string
  mimeType: string
  model: string
}

class HttpError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function tryNativeGeminiImageGeneration(prompt: string, apiKey: string): Promise<ImageResult> {
  const candidateModels = [
    'gemini-2.5-flash-image',
    'gemini-2.5-flash-image-preview',
    'gemini-2.0-flash-preview-image-generation',
    'gemini-2.0-flash-exp-image-generation',
  ]

  const failures: string[] = []

  for (const model of candidateModels) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        }),
      }
    )

    if (response.status === 404) {
      failures.push(`${model}: not found`)
      continue
    }

    if (!response.ok) {
      const errorText = await response.text()
      if (response.status === 429) {
        throw new HttpError('Image generation quota exceeded for your Gemini key. Please enable billing/increase quota for image models.', 429)
      }
      if (response.status === 403) {
        throw new HttpError('Your Gemini key does not have access to image generation models.', 403)
      }
      failures.push(`${model}: ${response.status} ${errorText}`)
      continue
    }

    const result = await response.json()
    const parts = result?.candidates?.[0]?.content?.parts ?? []

    for (const part of parts) {
      if (part?.inlineData?.data) {
        return {
          base64: part.inlineData.data,
          mimeType: part.inlineData.mimeType || 'image/png',
          model,
        }
      }
    }

    failures.push(`${model}: no inline image returned`)
  }

  throw new Error(`No supported native image model worked. Attempts: ${failures.join(' | ')}`)
}

async function tryOpenAICompatibleGeminiImageGeneration(prompt: string, apiKey: string): Promise<ImageResult> {
  const candidateModels = [
    'gemini-2.5-flash-image',
    'gemini-2.5-flash-image-preview',
    'gemini-2.0-flash-exp',
  ]

  const failures: string[] = []

  for (const model of candidateModels) {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        modalities: ['image', 'text'],
      }),
    })

    if (response.status === 404) {
      failures.push(`${model}: not found`)
      continue
    }

    if (!response.ok) {
      const errorText = await response.text()
      if (response.status === 429) {
        throw new HttpError('Image generation quota exceeded for your Gemini key. Please enable billing/increase quota for image models.', 429)
      }
      if (response.status === 403) {
        throw new HttpError('Your Gemini key does not have access to image generation models.', 403)
      }
      failures.push(`${model}: ${response.status} ${errorText}`)
      continue
    }

    const result = await response.json()
    const imageUrl = result?.choices?.[0]?.message?.images?.[0]?.image_url?.url as string | undefined

    if (!imageUrl) {
      failures.push(`${model}: no image url returned`)
      continue
    }

    const match = imageUrl.match(/^data:(image\/\w+);base64,(.+)$/)
    if (!match) {
      failures.push(`${model}: image url is not base64 data uri`)
      continue
    }

    return {
      mimeType: match[1],
      base64: match[2],
      model,
    }
  }

  throw new Error(`OpenAI-compatible fallback failed. Attempts: ${failures.join(' | ')}`)
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { concept, palette, strategy } = await req.json()
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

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

    let imageResult: ImageResult
    try {
      imageResult = await tryNativeGeminiImageGeneration(prompt, GEMINI_API_KEY)
    } catch (nativeError) {
      if (nativeError instanceof HttpError && (nativeError.status === 429 || nativeError.status === 403)) {
        throw nativeError
      }
      console.warn('Native Gemini image generation failed, trying OpenAI-compatible fallback:', nativeError)
      imageResult = await tryOpenAICompatibleGeminiImageGeneration(prompt, GEMINI_API_KEY)
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const ext = imageResult.mimeType.includes('jpeg') || imageResult.mimeType.includes('jpg') ? 'jpg' : 'png'
    const filename = `logos/${crypto.randomUUID()}.${ext}`
    const binaryData = Uint8Array.from(atob(imageResult.base64), c => c.charCodeAt(0))

    const { error: uploadError } = await supabase.storage
      .from('training_files')
      .upload(filename, binaryData, { contentType: imageResult.mimeType, upsert: true })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return new Response(JSON.stringify({ image_url: `data:${imageResult.mimeType};base64,${imageResult.base64}` }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: { publicUrl } } = supabase.storage
      .from('training_files')
      .getPublicUrl(filename)

    return new Response(JSON.stringify({ image_url: publicUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error: any) {
    console.error('generate-logo-image error:', error)
    const status = error instanceof HttpError ? error.status : 500
    return new Response(JSON.stringify({ error: error.message }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
