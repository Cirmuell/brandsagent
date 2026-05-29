import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { project_id } = await req.json();
    if (!project_id) throw new Error('project_id required');

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Fetch strategy + design concepts
    const { data: strategy } = await supabase
      .from('strategies').select('*').eq('project_id', project_id).maybeSingle();
    if (!strategy) throw new Error('No strategy found for this project. Create a strategy first.');

    const { data: concepts } = await supabase
      .from('design_concepts').select('*').eq('project_id', project_id).order('created_at', { ascending: false });

    // Pull style-guide samples (RAG context)
    const { data: samples } = await supabase
      .from('knowledge_base')
      .select('content')
      .filter('metadata->>source', 'eq', 'style_guide_sample')
      .limit(5);

    const sampleContext = (samples || []).map((s, i) => `--- Sample ${i + 1} ---\n${s.content}`).join('\n\n');

    // Aggregate visual identity from latest concepts
    const logos = (concepts || []).filter((c: any) => c.type === 'logo').slice(0, 4).map((c: any) => ({
      title: c.title, description: c.description, rationale: c.rationale, image_url: c.image_url,
    }));
    const latestWithColors = (concepts || []).find((c: any) => Array.isArray(c.colors) && c.colors.length > 0);
    const latestWithType = (concepts || []).find((c: any) => c.typography && Object.keys(c.typography).length > 0);
    const palette = latestWithColors?.colors || [];
    const typography = latestWithType?.typography || {};

    const systemPrompt = `You are a senior brand strategist + design director creating a comprehensive Brand Style Guide. Output a single JSON object — no prose, no markdown fences.

GROUND every output in the provided brand strategy. If style-guide samples are provided, mirror their STRUCTURE and DEPTH (sections, tone, level of specificity), not their content.

Required JSON shape:
{
  "cover": { "brand_name": string, "tagline": string, "version": "1.0", "date": "${new Date().toISOString().slice(0,10)}" },
  "strategy": {
    "mission": string, "vision": string, "values": string[], "archetype_primary": string, "archetype_secondary": string,
    "positioning_statement": string, "audience": string, "tone_of_voice": string[],
    "brand_personality": string, "brand_promise": string
  },
  "visual": {
    "logo_overview": string,
    "logos": [{ "title": string, "description": string, "rationale": string, "image_url": string|null }],
    "palette": [{ "name": string, "hex": string, "role": string, "psychology": string }],
    "typography": { "display": string, "body": string, "scale": string, "rationale": string },
    "imagery_style": string
  },
  "usage": {
    "logo_clear_space": string,
    "logo_min_size": string,
    "logo_dos": string[],
    "logo_donts": string[],
    "color_usage_rules": string,
    "color_dos": string[],
    "color_donts": string[],
    "typography_rules": string
  },
  "voice": {
    "tagline": string,
    "elevator_pitch": string,
    "sample_headlines": string[],
    "sample_body_copy": string[],
    "words_to_use": string[],
    "words_to_avoid": string[]
  }
}

Be specific, premium, and editorial. 4-6 items in any list. No filler.`;

    const userPrompt = `BRAND STRATEGY:
${JSON.stringify(strategy, null, 2)}

VISUAL IDENTITY (from Design Studio):
Logos: ${JSON.stringify(logos, null, 2)}
Palette: ${JSON.stringify(palette, null, 2)}
Typography: ${JSON.stringify(typography, null, 2)}

${sampleContext ? `STYLE GUIDE REFERENCE SAMPLES (mirror structure & depth, not content):\n${sampleContext}\n` : ''}

Generate the complete Brand Style Guide JSON now.`;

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

    // Backfill logo image_url with actual concept urls
    if (content.visual?.logos && Array.isArray(content.visual.logos)) {
      content.visual.logos = content.visual.logos.map((l: any, i: number) => ({
        ...l, image_url: l.image_url || logos[i]?.image_url || null,
      }));
    }

    // Get existing latest for versioning
    const { data: existing } = await supabase
      .from('brand_guides').select('id, version').eq('project_id', project_id)
      .order('version', { ascending: false }).limit(1).maybeSingle();

    const nextVersion = (existing?.version || 0) + 1;

    const { data: guide, error: insErr } = await supabase
      .from('brand_guides')
      .insert({
        project_id, strategy_id: strategy.id, content, version: nextVersion,
      })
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
