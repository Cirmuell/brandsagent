import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { configureUnPDF, getResolvedPDFJS } from 'https://esm.sh/unpdf@0.10.0';
import * as pdfjs from 'https://esm.sh/unpdf@0.10.0/dist/pdfjs.mjs';

configureUnPDF({
  // deno-lint-ignore require-await
  pdfjs: async () => pdfjs,
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  let fileName = 'unknown';
  let fileType = 'unknown';
  let projectId: string | null = null;

  try {
    const form = await req.formData();
    const file = form.get('file') as File;
    projectId = (form.get('project_id') as string) || null;
    if (!file) throw new Error('No file uploaded');

    fileName = file.name;
    fileType = file.type;

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Upload to bucket
    const filePath = `${crypto.randomUUID()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from('style_guide_samples').upload(filePath, file);
    if (upErr) throw new Error(`Upload failed: ${upErr.message}`);

    const { data: pub } = supabase.storage.from('style_guide_samples').getPublicUrl(filePath);
    const publicUrl = pub.publicUrl;

    const buf = new Uint8Array(await file.arrayBuffer());

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';

    let pdfText = '';
    if (isPdf) {
      try {
        const resolvedPdfJs = await getResolvedPDFJS();
        const { getDocument } = resolvedPdfJs;
        const doc = await getDocument(buf).promise;
        
        let allText = '';
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const textContentObj = await page.getTextContent();
          const pageText = textContentObj.items
            .map((item: any) => ('str' in item ? item.str : ''))
            .join(' ');
          allText += pageText + '\n';
        }
        pdfText = allText;
      } catch (err: any) {
        console.error('PDF parsing error:', err);
        throw new Error(`PDF parsing failed: ${err.message}`);
      }
    }

    const prompt = `You are a brand identity expert analyzing a sample brand style guide document. Extract STRUCTURED insights about its DESIGN and CONTENT patterns so an AI can learn to produce guides like this.

Return ONLY valid JSON in this exact shape:
{
  "sections": ["list of major sections found, e.g. Logo System, Color Palette, Typography, Voice, Imagery, Do's & Don'ts"],
  "layout_patterns": "describe page composition, grid usage, white space, hierarchy",
  "typography_style": "fonts used, scale, weights, treatment",
  "color_presentation": "how colors are shown — swatches, ratios, codes",
  "logo_usage_rules": "clear space, min size, do's and don'ts patterns observed",
  "voice_examples": "tone/voice/messaging conventions, if present",
  "visual_style": "overall aesthetic — minimal, editorial, expressive, corporate, etc.",
  "summary": "2-3 sentence overall summary suitable for retrieval"
}`;

    const messageContent: any[] = [{ type: 'text', text: prompt }];

    if (isPdf) {
      messageContent.push({
        type: 'text',
        text: `--- EXTRACTED PDF TEXT CONTENT ---\n${pdfText}\n--- END EXTRACTED PDF TEXT CONTENT ---`
      });
    } else {
      // Chunked base64
      let bin = '';
      const chunk = 8192;
      for (let i = 0; i < buf.length; i += chunk) {
        bin += String.fromCharCode(...buf.subarray(i, i + chunk));
      }
      const base64 = btoa(bin);
      messageContent.push({ type: 'image_url', image_url: { url: `data:${file.type};base64,${base64}` } });
    }

    const aiRes = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [{
          role: 'user',
          content: messageContent,
        }],
      }),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      console.error('AI error', aiRes.status, errText);
      throw new Error(`AI analysis failed (${aiRes.status}): ${errText}`);
    }

    const aiJson = await aiRes.json();
    const raw = aiJson.choices?.[0]?.message?.content || '{}';
    const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim();
    let analysis: any = {};
    try { analysis = JSON.parse(cleaned); } catch { analysis = { summary: cleaned.slice(0, 2000) }; }

    // Insert sample row
    const { data: sample, error: insErr } = await supabase
      .from('style_guide_samples')
      .insert({
        project_id: projectId,
        file_path: filePath,
        file_type: file.type,
        file_name: file.name,
        analysis,
        thumbnail_url: publicUrl,
      })
      .select()
      .single();
    if (insErr) throw new Error(`DB insert failed: ${insErr.message}`);

    // Add summary into knowledge_base for RAG
    const kbText = `Brand Style Guide Sample — ${file.name}
Sections: ${(analysis.sections || []).join(', ')}
Visual Style: ${analysis.visual_style || ''}
Layout Patterns: ${analysis.layout_patterns || ''}
Typography Style: ${analysis.typography_style || ''}
Color Presentation: ${analysis.color_presentation || ''}
Logo Usage Rules: ${analysis.logo_usage_rules || ''}
Voice Examples: ${analysis.voice_examples || ''}
Summary: ${analysis.summary || ''}`;

    await supabase.from('knowledge_base').insert({
      content: kbText.slice(0, 50000).replace(/\x00/g, ''),
      metadata: { source: 'style_guide_sample', sample_id: sample.id, file_name: file.name },
      media_type: 'text/plain',
    });

    return new Response(JSON.stringify({ success: true, sample }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    console.error('analyze-style-guide error:', e);

    try {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );
      await supabase.from('system_error_logs').insert({
        action: 'analyze-style-guide',
        error_message: e.message || String(e),
        stack_trace: e.stack || null,
        metadata: {
          filename: fileName,
          filetype: fileType,
          projectId: projectId,
        },
      });
    } catch (logError) {
      console.error('Failed to log error to DB:', logError);
    }

    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
