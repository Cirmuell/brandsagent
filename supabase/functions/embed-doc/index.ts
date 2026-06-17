import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"
import { configureUnPDF, getResolvedPDFJS } from 'https://esm.sh/unpdf@0.10.0';
import * as pdfjs from 'https://esm.sh/unpdf@0.10.0/dist/pdfjs.mjs';

configureUnPDF({
  // deno-lint-ignore require-await
  pdfjs: async () => pdfjs,
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  let fileName = 'unknown'
  let fileType = 'unknown'
  let customType: string | null = null

  try {
    const formData = await req.formData()
    const file = formData.get('file') as File
    customType = formData.get('type') as string | null

    if (!file) throw new Error('No file uploaded')
    fileName = file.name
    fileType = file.type

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Upload file to Storage
    const filePath = `${crypto.randomUUID()}-${file.name}`
    const { error: uploadError } = await supabase.storage.from('training_files').upload(filePath, file)
    if (uploadError) throw new Error(`Storage upload failed: ${uploadError.message}`)

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')

    let textContent = ''

    // Read file as buffer
    const arrayBuffer = await file.arrayBuffer()
    const uint8Array = new Uint8Array(arrayBuffer)

    const isImage = file.type.startsWith('image/')
    const isPdf = file.type === 'application/pdf'

    if (isPdf) {
      try {
        const resolvedPdfJs = await getResolvedPDFJS();
        const { getDocument } = resolvedPdfJs;
        const doc = await getDocument(uint8Array).promise;
        
        let allText = '';
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const textContentObj = await page.getTextContent();
          const pageText = textContentObj.items
            .map((item: any) => ('str' in item ? item.str : ''))
            .join(' ');
          allText += pageText + '\n';
        }
        textContent = allText;
      } catch (pdfError: any) {
        console.error('PDF parsing error:', pdfError)
        throw new Error(`PDF text extraction failed: ${pdfError.message}`)
      }
    } else if (isImage) {
      // Read file as base64 for AI processing
      let base64 = ''
      const chunkSize = 8192
      for (let i = 0; i < uint8Array.length; i += chunkSize) {
        const chunk = uint8Array.subarray(i, i + chunkSize)
        base64 += String.fromCharCode(...chunk)
      }
      base64 = btoa(base64)

      const prompt = 'Analyze this image thoroughly. Describe all visual elements: styles, colors, typography, layout, any text visible, logos, icons, patterns, and design principles used. Be detailed and specific.'

      const messages = [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:${file.type};base64,${base64}`
            }
          }
        ],
      }]

      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages,
        }),
      })

      if (!aiResponse.ok) {
        const errText = await aiResponse.text()
        console.error('AI gateway error:', aiResponse.status, errText)
        throw new Error(`AI extraction failed (${aiResponse.status}): ${errText}`)
      }

      const result = await aiResponse.json()
      textContent = result.choices?.[0]?.message?.content || ''

      if (!textContent) {
        throw new Error('AI returned empty content for the document')
      }
    } else {
      // For text-based files (txt, md, csv, etc.), read directly
      textContent = new TextDecoder().decode(uint8Array)
    }

    // Sanitize text: remove null bytes and invalid Unicode escape sequences
    const sanitized = textContent
      .substring(0, 50000)
      .replace(/\x00/g, '')
      .replace(/\\u[dD][89a-fA-F][0-9a-fA-F]{2}/g, '')

    // Save to knowledge_base
    const { error: insertError } = await supabase.from('knowledge_base').insert({
      content: sanitized,
      metadata: { filename: file.name, type: customType || file.type, source: 'user_upload' },
      file_path: filePath,
      media_type: file.type,
    })

    if (insertError) throw new Error(`DB insert failed: ${insertError.message}`)

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error: any) {
    console.error('embed-doc error:', error)

    try {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      )
      await supabase.from('system_error_logs').insert({
        action: 'embed-doc',
        error_message: error.message || String(error),
        stack_trace: error.stack || null,
        metadata: {
          filename: fileName,
          filetype: fileType,
          customType: customType,
        },
      })
    } catch (logError) {
      console.error('Failed to log error to DB:', logError)
    }

    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
