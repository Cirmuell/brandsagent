import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"
import OpenAI from "https://esm.sh/openai@4.28.0"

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

    // Initialize AI and DB
    const openai = new OpenAI({ apiKey: Deno.env.get('OPENAI_API_KEY') })
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Upload file to Storage
    const filePath = `${crypto.randomUUID()}-${file.name}`
    await supabase.storage.from('training_files').upload(filePath, file)

    let textContent = ''

    // Handle Media Types
    if (file.type.startsWith('image/')) {
       // GPT-4o Vision for Images
       const { data: { signedUrl } } = await supabase.storage
        .from('training_files').createSignedUrl(filePath, 60)
       
       const response = await openai.chat.completions.create({
         model: "gpt-4o",
         messages: [{
           role: "user",
           content: [
             { type: "text", text: "Analyze this image. Describe styles, colors, and text." },
             { type: "image_url", image_url: { url: signedUrl! } }
           ],
         }],
       });
       textContent = response.choices[0].message.content || ''
    } else {
       // Standard Text (Simplified for stability)
       textContent = await file.text()
    }

    // Create Embedding
    const embeddingResponse = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: textContent.substring(0, 8000), // Limit length for safety
    })

    // Save to Database
    await supabase.from('knowledge_base').insert({
      content: textContent,
      metadata: { filename: file.name, type: file.type },
      file_path: filePath,
      embedding: embeddingResponse.data[0].embedding,
    })

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})