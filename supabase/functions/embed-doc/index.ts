import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const formData = await req.formData()
    const file = formData.get('file') as File

    if (!file) throw new Error('No file uploaded')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Upload file to Storage
    const filePath = `${crypto.randomUUID()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('training_files').upload(filePath, file)
    if (uploadError) throw new Error(`Storage upload failed: ${uploadError.message}`)

    let textContent = ''

    if (file.type.startsWith('image/')) {
      // For images, create a signed URL and use Lovable AI for analysis
      const { data: { signedUrl } } = await supabase.storage
        .from('training_files').createSignedUrl(filePath, 300)

      const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
      if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured')

      const aiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${GEMINI_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gemini-2.5-flash',
            messages: [{
              role: 'user',
              content: [
                { type: 'text', text: 'Analyze this image. Describe styles, colors, typography, and any text visible.' },
                { type: 'image_url', image_url: { url: signedUrl! } }
              ],
            }],
          }),
        }
      )

      if (aiResponse.ok) {
        const result = await aiResponse.json()
        textContent = result.choices?.[0]?.message?.content || 'Image uploaded successfully.'
      } else {
        textContent = `Image uploaded: ${file.name}`
      }
    } else {
      textContent = await file.text()
    }

    // Sanitize text: remove null bytes and invalid Unicode escape sequences
    const sanitized = textContent
      .substring(0, 50000)
      .replace(/\x00/g, '')
      .replace(/\\u[dD][89a-fA-F][0-9a-fA-F]{2}/g, '')

    // Save to knowledge_base (without embedding for now — embedding can be added later)
    const { error: insertError } = await supabase.from('knowledge_base').insert({
      content: sanitized,
      metadata: { filename: file.name, type: file.type },
      file_path: filePath,
      media_type: file.type,
    })

    if (insertError) throw new Error(`DB insert failed: ${insertError.message}`)

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
