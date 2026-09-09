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

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  let supabase: any;
  let body: any = {};

  try {
    try {
      const text = await req.text();
      body = text ? JSON.parse(text) : {};
    } catch (e) {
      console.warn('Invalid JSON body, defaulting to empty', e);
    }
    const project_id: string | undefined = body.project_id;
    const concept_id: string | undefined = body.concept_id;
    const customProvider: any = body.customProvider;
    const sections: string[] = Array.isArray(body.sections) && body.sections.length
      ? body.sections
      : ['strategy', 'visual', 'usage', 'voice'];
    const template: string = body.template && TEMPLATE_GUIDANCE[body.template] ? body.template : 'editorial';

    if (body.debug_action !== 'get_error_logs' && !project_id) throw new Error('project_id required');

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const hasCustomProvider = !!(customProvider?.apiKey && customProvider?.provider && customProvider?.model);
    if (body.debug_action !== 'get_error_logs' && !hasCustomProvider && !LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    if (body.debug_action === 'get_error_logs') {
      const { data: logs, error: err } = await supabase
        .from('system_error_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      return new Response(JSON.stringify({ success: true, logs, dbError: err?.message }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Resolve AI provider
    let aiUrl: string;
    let aiHeaders: Record<string, string>;
    let aiModel: string;

    if (hasCustomProvider) {
      const { provider, apiKey, model } = customProvider;
      aiModel = model;
      if (provider === 'openai') {
        aiUrl = 'https://api.openai.com/v1/chat/completions';
        aiHeaders = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      } else if (provider === 'google') {
        aiUrl = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
        aiHeaders = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      } else if (provider === 'anthropic') {
        aiUrl = 'https://api.anthropic.com/v1/messages';
        aiHeaders = { 'x-api-key': apiKey, 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01' };
      } else if (provider === 'alibaba') {
        aiUrl = 'https://ws-ckvgdwocbxeum3it.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions';
        aiHeaders = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      } else {
        throw new Error(`Unsupported provider: ${provider}`);
      }
    } else {
      aiUrl = 'https://ai.gateway.lovable.dev/v1/chat/completions';
      aiHeaders = { 'Authorization': `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' };
      aiModel = 'google/gemini-2.5-pro';
    }

    // A project may have multiple strategy docs — always use the most recently updated one.
    // Never merge strategies across the same brand; one brand = one source of truth.
    const { data: strategies } = await supabase
      .from('strategies').select('*, projects(name)').eq('project_id', project_id)
      .order('updated_at', { ascending: false }).limit(1);
    const strategy = strategies?.[0];
    if (!strategy) throw new Error('No strategy found for this brand. Create a strategy first.');

    const { data: concepts } = await supabase
      .from('design_concepts')
      .select('*')
      .eq('project_id', project_id)
      .order('updated_at', { ascending: false });

    // Only include the logo that was selected or uploaded for analysis.
    // Fallback: latest logo concept with an image_url.
    const allLogos = (concepts || []).filter((c: any) => c.type === 'logo');
    
    let chosenConcept = null;
    if (concept_id) {
      chosenConcept = (concepts || []).find((c: any) => c.id === concept_id);
    }

    const effectiveConcept = chosenConcept
      || allLogos.find((c: any) => c.status === 'selected')
      || allLogos.find((c: any) => c.vector_data?.analysis && c.image_url)
      || allLogos.find((c: any) => c.image_url)
      || allLogos[0]
      || null;

    const logos = effectiveConcept ? [{
      title: effectiveConcept.title || 'Primary Logo',
      description: effectiveConcept.description || '',
      rationale: effectiveConcept.rationale || '',
      image_url: effectiveConcept.image_url || null,
      analysis: effectiveConcept.vector_data?.analysis || null,
      variants: effectiveConcept.vector_data?.variants || null,
    }] : [];

    let palette = [];
    if (effectiveConcept && Array.isArray(effectiveConcept.colors) && effectiveConcept.colors.length > 0) {
      palette = effectiveConcept.colors;
    } else {
      const latestWithColors = (concepts || []).find((c: any) => Array.isArray(c.colors) && c.colors.length > 0);
      palette = latestWithColors?.colors || [];
    }

    let typography = {};
    if (effectiveConcept && effectiveConcept.typography && Object.keys(effectiveConcept.typography).length > 0) {
      typography = effectiveConcept.typography;
    } else {
      const latestWithType = (concepts || []).find((c: any) => c.typography && Object.keys(c.typography).length > 0);
      typography = latestWithType?.typography || {};
    }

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


    const systemPrompt = `You are the design director at a top-tier branding agency (think Pentagram, Collins, COLLINS, DesignStudio, Mother Design). You produce Brand Guidelines documents that look and read like the canonical modern references: Spotify Design, Mailchimp Brand, Uber Brand Guidelines, Linear Brand, Notion Style Guide, Airbnb Cereal, Stripe Brand.
Output ONE JSON object — no prose, no markdown fences.

PAGE FORMAT: The final document is rendered in **A4 LANDSCAPE** (1123×794). Plan content density and pacing accordingly — wider, two-column spreads, generous whitespace, editorial cadence.

TEMPLATE STYLE: ${TEMPLATE_GUIDANCE[template]}

INCLUDE ONLY THESE SECTIONS: ${sectionList}. Omit every other top-level section entirely (do not emit empty objects).

ALWAYS include "cover" with brand_name, tagline, version "1.0", date "${new Date().toISOString().slice(0,10)}", template "${template}".

Possible section shapes (only emit the ones requested):
"strategy": { mission, vision, values[], archetype_primary, archetype_secondary, positioning_statement, audience, tone_of_voice[], brand_personality, brand_promise }
"visual":   { logo_overview, logos[{title,description,rationale,image_url}], palette[{name,hex,role,psychology}], typography{display,body,scale,rationale}, imagery_style }
"usage":    { logo_clear_space, logo_min_size, logo_dos[], logo_donts[], color_usage_rules, color_dos[], color_donts[], typography_rules }
"voice":    { tagline, elevator_pitch, voice_principles[{name,description}], sample_headlines[], sample_body_copy[], words_to_use[], words_to_avoid[] }

NON-NEGOTIABLE QUALITY RULES:
- GROUND every line in the provided brand strategy + visual identity. No generic filler.
- "visual.logos" must contain the provided uploaded/analyzed logo and its included variants (if any). Do NOT invent additional logos.
- Lists: 4–6 items, each a single confident sentence — no bullets longer than 14 words.
- Write like a published brand guideline (Spotify, Notion, Mailchimp, Linear, Airbnb). Each strategy field is 1–3 polished sentences, not a paragraph dump. Use the brand's actual voice.
- "usage.logo_clear_space": describe in measured terms ("a margin equal to the cap-height of the wordmark on all sides").
- "usage.logo_min_size": give a concrete pixel + mm number (e.g. "24px digital / 8mm print").
- "usage.logo_dos" and "usage.logo_donts": ALWAYS provide 5–6 specific items each (never empty).
- "usage.color_usage_rules": 2–3 sentences explaining proportion + hierarchy. "usage.color_dos" and "usage.color_donts": 4–5 items each.
- "usage.typography_rules": describe pairing, hierarchy, weight usage in 2–3 sentences.
- Palette: 4–6 colors; role is exactly one of Primary / Secondary / Accent / Neutral / Background; psychology is one sentence tied to the brand archetype.
- Typography: name a real, widely-available typeface (Inter, Playfair Display, Archivo Black, IBM Plex, Söhne, GT America, Sora, etc.). "scale" must list named steps with sizes (e.g. "Display 72/80, H1 48/56, H2 32/40, H3 24/32, Body 16/24, Caption 12/18"). Provide a 1-sentence rationale rooted in the brand personality.
- "voice.voice_principles": 3–5 named principles ({name, description}) — e.g. "Direct, not blunt" with a sentence on how to apply it.
- Voice samples must sound like THIS brand — not generic marketing copy. Headlines should be quotable.
${style_dna ? `
═══════════════════════════════════════════════════════════
STYLE DNA — THE USER UPLOADED ${style_dna.sources} REFERENCE BRAND GUIDE(S). YOU MUST LEARN FROM THEM.
═══════════════════════════════════════════════════════════
The uploaded references represent the level of polish, structural depth, and editorial voice the user expects. Treat them as the GOLD STANDARD for this output.

Reference Visual Style: ${style_dna.visual_style}
Reference Layout Patterns: ${style_dna.layout_patterns}
Reference Typography Approach: ${style_dna.typography_style}
Reference Color Presentation: ${style_dna.color_presentation}
Reference Logo Usage Conventions: ${style_dna.logo_usage_rules}
Sections Those Guides Emphasize: ${style_dna.sections_seen.join(', ')}

HOW TO LEARN FROM THEM:
1. Match the DEPTH — if the references go deep on logo construction, your usage section must also be detailed and specific.
2. Match the TONE — formal, playful, technical, poetic. Mirror their voice in the strategy + voice sections.
3. Match the STRUCTURE — if the references break logo rules into 6 do/don't pairs, you do the same. If they show palette as named families, you do the same.
4. Match the SPECIFICITY — if references give exact measurements, exact ratios, exact typeface weights, you do too.
5. DO NOT copy their content — use it as a quality bar for YOUR brand's content.
═══════════════════════════════════════════════════════════` : `
NOTE: No reference samples uploaded. Default to top-agency standards (Pentagram, Collins, DesignStudio quality bar). Be specific, measured, and confident.`}`;


    const userPrompt = `BRAND STRATEGY:
${JSON.stringify(strategy, null, 2)}

VISUAL IDENTITY (Design Studio):
Primary Logo (analyzed/uploaded): ${JSON.stringify(logos[0] || null, null, 2)}
Palette: ${JSON.stringify(palette, null, 2)}
Typography: ${JSON.stringify(typography, null, 2)}

${sampleContext ? `STYLE GUIDE REFERENCE SAMPLES (mirror structure & depth, not content):\n${sampleContext}\n` : ''}

Generate the Brand Style Guide JSON now. Sections requested: ${sectionList}. Template: ${template}.`;

    const isAnthropic = customProvider?.provider === 'anthropic';
    const requestBody = isAnthropic ? {
      model: aiModel,
      max_tokens: 4000,
      system: systemPrompt,
      messages: [
        { role: 'user', content: userPrompt }
      ]
    } : {
      model: aiModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    };

    const aiRes = await fetch(aiUrl, {
      method: 'POST',
      headers: aiHeaders,
      body: JSON.stringify(requestBody),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      console.error('AI error', aiRes.status, errText);

      let errorCode = 'AI_ERROR';
      let message = `AI generation failed (${aiRes.status}): ${errText}`;
      if (aiRes.status === 402) {
        errorCode = 'AI_CREDITS_EXHAUSTED';
        message = hasCustomProvider
          ? 'Your AI provider returned "payment required". Check billing on your provider account.'
          : 'Lovable AI credits are exhausted. Top up in Workspace → Plans & credits, or add your own AI key in Settings → AI Provider Settings.';
      } else if (aiRes.status === 429) {
        errorCode = 'AI_RATE_LIMITED';
        message = 'AI provider rate limit reached. Please wait a moment and try again.';
      } else if (aiRes.status === 401 || aiRes.status === 403) {
        errorCode = 'AI_AUTH_FAILED';
        message = hasCustomProvider
          ? 'Your custom AI key was rejected (401/403). Verify the key and model in Settings → AI Provider Settings.'
          : 'Lovable AI rejected the request (auth). Try again or contact support.';
      }

      // Log to system_error_logs for admin trail
      try {
        await supabase.from('system_error_logs').insert({
          action: 'generate-brand-guide',
          error_message: message,
          stack_trace: null,
          metadata: {
            project_id,
            providerStatus: aiRes.status,
            errorCode,
            usingCustomProvider: hasCustomProvider,
            raw: errText.slice(0, 1000),
          },
        });
      } catch (_) { /* ignore */ }

      return new Response(JSON.stringify({
        success: false,
        errorCode,
        message,
        providerStatus: aiRes.status,
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const aiJson = await aiRes.json();
    let raw = '{}';
    if (isAnthropic) {
      raw = aiJson.content?.[0]?.text || '{}';
    } else {
      raw = aiJson.choices?.[0]?.message?.content || '{}';
    }
    const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim();
    let content: any;
    try { content = JSON.parse(cleaned); } catch (e) {
      console.error('Parse error:', cleaned.slice(0, 500));
      throw new Error('AI returned invalid JSON');
    }

    // 1. Enforce Strategy as single source of truth from DB (do not let AI overwrite saved user fields)
    if (content.strategy) {
      content.strategy = {
        ...content.strategy,
        mission: strategy.mission || content.strategy.mission || '',
        vision: strategy.vision || content.strategy.vision || '',
        values: (Array.isArray(strategy.values) && strategy.values.length > 0) ? strategy.values : (content.strategy.values || []),
        archetype_primary: strategy.archetype_primary || content.strategy.archetype_primary || '',
        archetype_secondary: strategy.archetype_secondary || content.strategy.archetype_secondary || '',
        positioning_statement: strategy.positioning_statement || content.strategy.positioning_statement || '',
        audience: strategy.audience || content.strategy.audience || '',
        tone_of_voice: (Array.isArray(strategy.tone_of_voice) && strategy.tone_of_voice.length > 0) ? strategy.tone_of_voice : (content.strategy.tone_of_voice || []),
        brand_personality: strategy.brand_personality || content.strategy.brand_personality || '',
        brand_promise: strategy.brand_promise || content.strategy.brand_promise || '',
      };
    }

    // 2. Enforce Cover details from DB
    if (!content.cover) content.cover = {};
    content.cover.brand_name = strategy.name || strategy.projects?.name || content.cover.brand_name || 'Brand';
    if (strategy.tagline) {
      content.cover.tagline = strategy.tagline;
    }

    // 3. Enforce Voice details from DB
    if (content.voice) {
      if (strategy.tagline) content.voice.tagline = strategy.tagline;
      if (strategy.elevator_pitch) content.voice.elevator_pitch = strategy.elevator_pitch;
    }

    // 4. Enforce Visual identity from DB
    if (content.visual) {
      if (effectiveConcept) {
        const aiLogo = Array.isArray(content.visual.logos) ? content.visual.logos[0] : null;
        content.visual.logos = [{
          title: effectiveConcept.title || aiLogo?.title || 'Primary Mark',
          description: effectiveConcept.description || aiLogo?.description || '',
          rationale: effectiveConcept.rationale || aiLogo?.rationale || '',
          image_url: effectiveConcept.image_url || null,
          variants: effectiveConcept.vector_data?.variants || null,
        }];
      } else {
        content.visual.logos = [];
      }
      
      // Forcefully overwrite palette and typography with the exact DB data
      if (palette.length > 0) {
        content.visual.palette = palette;
      }
      if (Object.keys(typography).length > 0) {
        content.visual.typography = typography;
      }
    }

    // 5. Enforce Usage rules from DB selected concept
    if (content.usage) {
      if (palette && palette.length > 0) {
        const safe = palette.filter((c: any) => c && (c.hex || c.name));
        const primary = safe.find((c: any) => /primary/i.test(c.role || '')) || safe[0];
        const secondary = safe.find((c: any) => /secondary/i.test(c.role || '')) || safe.find((c: any) => c !== primary);
        const accent = safe.find((c: any) => /accent/i.test(c.role || '')) || safe.find((c: any) => c !== primary && c !== secondary);
        const neutral = safe.find((c: any) => /neutral|background|light/i.test(c.role || '')) || safe.find((c: any) => c !== primary && c !== secondary && c !== accent);

        const primaryLabel = primary ? `${primary.name || 'Primary'} (${primary.hex || ''})`.trim() : 'Primary Color';
        const secondaryLabel = secondary ? `${secondary.name || 'Secondary'} (${secondary.hex || ''})`.trim() : null;
        const accentLabel = accent ? `${accent.name || 'Accent'} (${accent.hex || ''})`.trim() : null;
        const neutralLabel = neutral ? `${neutral.name || 'Background'} (${neutral.hex || ''})`.trim() : null;

        let ruleText = `Apply colors according to the 60-30-10 hierarchy rule to establish visual order. ${primaryLabel} serves as the dominant anchor tone, applied across 60% of brand touchpoints including signature logos, hero containers, and structural elements.`;
        if (secondaryLabel) ruleText += ` ${secondaryLabel} provides complementary structure and secondary emphasis for approximately 30% of layouts.`;
        if (accentLabel) ruleText += ` ${accentLabel} is reserved strictly for high-priority calls-to-action, interactive highlights, and focal moments (maximum 10% of surface area).`;
        if (neutralLabel) ruleText += ` Maintain ample breathing room and accessible reading contrast against ${neutralLabel}.`;

        content.usage.color_usage_rules = (effectiveConcept?.vector_data as any)?.color_usage_rules || ruleText;
        content.usage.color_dos = [
          `Anchor brand presence by using ${primaryLabel} across approximately 60% of visual touchpoints.`,
          ...(accentLabel ? [`Reserve ${accentLabel} exclusively for key focal points, interactive states, and primary actions.`] : []),
          `Ensure all text-to-background pairings strictly meet WCAG AA contrast standards (minimum 4.5:1 ratio).`,
          `Maintain consistent HEX and RGB definitions across both digital user interfaces and physical marketing collateral.`,
          `Pair dominant colors with generous white space to preserve brand clarity and legibility.`,
        ];
        content.usage.color_donts = [
          `Do not alter HEX values, apply unapproved transparency, or generate uncalibrated gradients of ${primaryLabel}.`,
          ...(accentLabel ? [`Never use ${accentLabel} as a dominant background wash or across large container surfaces.`] : []),
          `Do not introduce unauthorized secondary hues outside the established brand palette.`,
          `Never place low-contrast body copy or subtitles over tinted backgrounds.`,
          `Do not invert the established hierarchy by letting secondary or accent colors overpower primary brand surfaces.`,
        ];
      }

      if (typography && Object.keys(typography).length > 0) {
        const display = (typography as any).display || 'Display Face';
        const body = (typography as any).body || 'Body Face';
        const displayWeight = (typography as any).display_weight || '700';
        const bodyWeight = (typography as any).body_weight || '400';
        const tracking = (typography as any).tracking ? ` with ${(typography as any).tracking}` : '';
        const rationale = (typography as any).rationale ? ` ${(typography as any).rationale.trim()}` : '';

        content.usage.typography_rules = (effectiveConcept?.vector_data as any)?.typography_rules ||
          `Use ${display} (weight: ${displayWeight})${tracking} exclusively for high-impact display headlines, hero banners, and key marketing statements. Pair with ${body} (weight: ${bodyWeight}) for continuous body copy, captions, and user interface elements to ensure maximum legibility and clear hierarchical contrast across all viewport sizes and print materials. Maintain a minimum 1.4x line-height ratio for body reading text and avoid using unauthorized typeface weights or unapproved font substitutions.${rationale}`;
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
    try {
      if (typeof supabase !== 'undefined' && supabase) {
        await supabase.from('system_error_logs').insert({
          action: 'generate-brand-guide',
          error_message: e.message || 'Unknown error',
          stack_trace: e.stack || null,
          metadata: {
            project_id: body?.project_id || null,
            concept_id: body?.concept_id || null,
            sections: body?.sections || null,
            template: body?.template || null
          }
        });
      }
    } catch (dbErr) {
      console.error('Failed to write to system_error_logs:', dbErr);
    }
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
