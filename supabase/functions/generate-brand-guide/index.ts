import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const TEMPLATE_GUIDANCE: Record<string, string> = {
  editorial: 'EDITORIAL SWISS: Calm, structured, magazine-grade. Long-form prose, generous whitespace tone. Use precise, considered language. Section depth over breadth.',
  minimal: 'MODERN MINIMAL: Crisp, concise, founder-friendly. Short punchy sentences, bullet-led, scannable. Avoid filler — every line earns its place.',
  magazine: 'BOLD MAGAZINE: Confident, expressive, brand-led storytelling. Strong opening statements per section, evocative phrasing, slightly louder voice.',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    let body: any = {};
    try {
      const text = await req.text();
      body = text ? JSON.parse(text) : {};
    } catch (e) {
      console.warn('Invalid JSON body, defaulting to empty', e);
    }
    const project_id: string | undefined = body.project_id;
    const sections: string[] = Array.isArray(body.sections) && body.sections.length
      ? body.sections
      : ['strategy', 'visual', 'usage', 'voice'];
    const template: string = body.template && TEMPLATE_GUIDANCE[body.template] ? body.template : 'editorial';

    if (!project_id) throw new Error('project_id required');

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: strategy } = await supabase
      .from('strategies').select('*').eq('project_id', project_id).maybeSingle();
    if (!strategy) throw new Error('No strategy found for this brand. Create a strategy first.');

    const { data: concepts } = await supabase
      .from('design_concepts').select('*').eq('project_id', project_id).order('created_at', { ascending: false });

    // Only include the logo that was uploaded for analysis (has vector_data.analysis).
    // Fallback: first logo concept with an image_url. Always single logo, never the full list.
    const allLogos = (concepts || []).filter((c: any) => c.type === 'logo');
    const analyzedLogo = allLogos.find((c: any) => c.vector_data?.analysis && c.image_url)
      || allLogos.find((c: any) => c.image_url)
      || null;

    const logos = analyzedLogo ? [{
      title: analyzedLogo.title,
      description: analyzedLogo.description,
      rationale: analyzedLogo.rationale,
      image_url: analyzedLogo.image_url,
      analysis: analyzedLogo.vector_data?.analysis || null,
    }] : [];

    const latestWithColors = (concepts || []).find((c: any) => Array.isArray(c.colors) && c.colors.length > 0);
    const latestWithType = (concepts || []).find((c: any) => c.typography && Object.keys(c.typography).length > 0);
    const palette = latestWithColors?.colors || [];
    const typography = latestWithType?.typography || {};

    // Pull structured sample analyses (project-scoped first, then global)
    const { data: scopedSamples } = await supabase
      .from('style_guide_samples')
      .select('analysis, file_name')
      .eq('project_id', project_id)
      .order('created_at', { ascending: false })
      .limit(3);
    let sampleRows = scopedSamples || [];
    if (sampleRows.length < 3) {
      const { data: globalSamples } = await supabase
        .from('style_guide_samples')
        .select('analysis, file_name')
        .is('project_id', null)
        .order('created_at', { ascending: false })
        .limit(3 - sampleRows.length);
      sampleRows = [...sampleRows, ...(globalSamples || [])];
    }

    // Build style_dna — aggregated, structured DNA from sample analyses
    const pick = (k: string) => sampleRows.map((s: any) => s.analysis?.[k]).filter(Boolean);
    const joined = (k: string) => pick(k).join(' · ').slice(0, 600);
    const style_dna = sampleRows.length ? {
      sources: sampleRows.length,
      visual_style: pick('visual_style')[0] || '',
      layout_patterns: joined('layout_patterns'),
      typography_style: joined('typography_style'),
      color_presentation: joined('color_presentation'),
      logo_usage_rules: joined('logo_usage_rules'),
      sections_seen: Array.from(new Set(sampleRows.flatMap((s: any) => s.analysis?.sections || []))).slice(0, 16),
      summaries: pick('summary').slice(0, 3),
    } : null;

    const sampleContext = style_dna ? `STYLE DNA (learned from ${style_dna.sources} uploaded sample(s)):
Overall Visual Style: ${style_dna.visual_style}
Layout Patterns: ${style_dna.layout_patterns}
Typography Approach: ${style_dna.typography_style}
Color Presentation: ${style_dna.color_presentation}
Logo Usage Conventions: ${style_dna.logo_usage_rules}
Sections Frequently Used: ${style_dna.sections_seen.join(', ')}
Sample Summaries:
${style_dna.summaries.map((s: string, i: number) => `(${i + 1}) ${s}`).join('\n')}` : '';

    const sectionList = sections.join(', ');


    const systemPrompt = `You are a senior brand strategist + design director creating a comprehensive Brand Style Guide.
Output ONE JSON object — no prose, no markdown fences.

TEMPLATE STYLE: ${TEMPLATE_GUIDANCE[template]}

INCLUDE ONLY THESE SECTIONS: ${sectionList}. Omit every other top-level section entirely (do not emit empty objects).

ALWAYS include "cover" with brand_name, tagline, version "1.0", date "${new Date().toISOString().slice(0,10)}", template "${template}".

Possible section shapes (only emit the ones requested):
"strategy": { mission, vision, values[], archetype_primary, archetype_secondary, positioning_statement, audience, tone_of_voice[], brand_personality, brand_promise }
"visual":   { logo_overview, logos[{title,description,rationale,image_url}], palette[{name,hex,role,psychology}], typography{display,body,scale,rationale}, imagery_style }
"usage":    { logo_clear_space, logo_min_size, logo_dos[], logo_donts[], color_usage_rules, color_dos[], color_donts[], typography_rules }
"voice":    { tagline, elevator_pitch, sample_headlines[], sample_body_copy[], words_to_use[], words_to_avoid[] }

Rules:
- GROUND every line in the provided brand strategy + visual identity.
- "visual.logos" must contain exactly ONE entry — the provided uploaded/analyzed logo. Do NOT invent additional logos.
- Lists: 4–6 items. No filler.
- Write like a published brand guideline (Spotify, Notion, Mailchimp, Linear). Avoid generic filler. Use confident, specific copy. Each strategy field should be 1–3 polished sentences, not a paragraph dump.
- For "usage.logo_clear_space": describe in measured terms ("a margin equal to the height of the wordmark's cap-height on all sides").
- For "usage.logo_min_size": give a concrete pixel/mm number.
- For palette: provide 4–6 colors; for each, set role to one of Primary / Secondary / Accent / Neutral / Background, and give a 1-sentence psychology note.
- For typography: name a real, widely-available typeface (e.g. "Inter", "Playfair Display", "Archivo Black"). Provide a 1-sentence rationale.
${style_dna ? `
STYLE DNA — the user uploaded reference brand guides. Mirror their STRUCTURE, DEPTH, and TONE (not their content):
- Visual style to emulate: ${style_dna.visual_style}
- Sections those guides emphasize: ${style_dna.sections_seen.join(', ')}
- Their layout/typography/color presentation conventions are described in the user message — let them shape your level of detail.` : ''}`;


    const userPrompt = `BRAND STRATEGY:
${JSON.stringify(strategy, null, 2)}

VISUAL IDENTITY (Design Studio):
Primary Logo (analyzed/uploaded): ${JSON.stringify(logos[0] || null, null, 2)}
Palette: ${JSON.stringify(palette, null, 2)}
Typography: ${JSON.stringify(typography, null, 2)}

${sampleContext ? `STYLE GUIDE REFERENCE SAMPLES (mirror structure & depth, not content):\n${sampleContext}\n` : ''}

Generate the Brand Style Guide JSON now. Sections requested: ${sectionList}. Template: ${template}.`;

    const aiRes = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
      }),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      console.error('AI error', aiRes.status, errText);
      throw new Error(`AI generation failed (${aiRes.status}): ${errText}`);
    }

    const aiJson = await aiRes.json();
    const raw = aiJson.choices?.[0]?.message?.content || '{}';
    const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim();
    let content: any;
    try { content = JSON.parse(cleaned); } catch (e) {
      console.error('Parse error:', cleaned.slice(0, 500));
      throw new Error('AI returned invalid JSON');
    }

    // Enforce single logo + correct image_url
    if (content.visual) {
      if (logos[0]) {
        const aiLogo = Array.isArray(content.visual.logos) ? content.visual.logos[0] : null;
        content.visual.logos = [{
          title: aiLogo?.title || logos[0].title,
          description: aiLogo?.description || logos[0].description,
          rationale: aiLogo?.rationale || logos[0].rationale,
          image_url: logos[0].image_url,
        }];
      } else {
        content.visual.logos = [];
      }
    }

    // Enforce only requested sections
    const allowed = new Set(['cover', 'template', 'style_dna', ...sections]);
    for (const k of Object.keys(content)) {
      if (!allowed.has(k)) delete content[k];
    }
    content.template = template;
    if (style_dna) content.style_dna = style_dna;


    const { data: existing } = await supabase
      .from('brand_guides').select('id, version').eq('project_id', project_id)
      .order('version', { ascending: false }).limit(1).maybeSingle();
    const nextVersion = (existing?.version || 0) + 1;

    const { data: guide, error: insErr } = await supabase
      .from('brand_guides')
      .insert({ project_id, strategy_id: strategy.id, content, version: nextVersion })
      .select().single();
    if (insErr) throw new Error(`DB insert failed: ${insErr.message}`);

    return new Response(JSON.stringify({ success: true, guide }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    console.error('generate-brand-guide error:', e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
