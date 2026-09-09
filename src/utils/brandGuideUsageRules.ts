export interface PaletteColorItem {
  hex?: string;
  name?: string;
  role?: string;
  psychology?: string;
  rgb?: { r: number; g: number; b: number };
  cmyk?: { c: number; m: number; y: number; k: number };
}

export interface TypographyConfig {
  display?: string;
  display_weight?: string;
  body?: string;
  body_weight?: string;
  tracking?: string;
  hierarchy_example?: string;
  rationale?: string;
}

export interface ColorUsageResult {
  rules: string;
  dos: string[];
  donts: string[];
}

/**
 * Dynamically builds authoritative, professional Color Application rules
 * and Do's/Don'ts derived directly from the current brand palette.
 */
export function buildColorUsageRules(palette?: PaletteColorItem[]): ColorUsageResult {
  const safe = (Array.isArray(palette) ? palette : []).filter(c => c && (c.hex || c.name));
  if (!safe.length) {
    return {
      rules: 'Apply brand colors according to the 60-30-10 hierarchy rule. Allocate 60% of total visual surface to primary brand tones, 30% to structural neutrals and background containers, and reserve 10% strictly for interactive accents and high-priority callouts.',
      dos: [
        'Maintain a disciplined 60-30-10 color distribution across all brand touchpoints.',
        'Ensure all text meets WCAG AA contrast guidelines (minimum 4.5:1 ratio) against backgrounds.',
        'Use consistent color specifications across digital and print collateral.',
        'Pair dominant colors with generous white space to preserve brand clarity and legibility.',
      ],
      donts: [
        'Do not alter HEX values or create unauthorized gradients.',
        'Never use accent colors as dominant background washes.',
        'Do not place low-contrast text over colored containers.',
        'Do not introduce unauthorized secondary hues outside the established brand palette.',
      ],
    };
  }

  const primary = safe.find(c => /primary/i.test(c.role || '')) || safe[0];
  const secondary = safe.find(c => /secondary/i.test(c.role || '')) || safe.find(c => c !== primary);
  const accent = safe.find(c => /accent/i.test(c.role || '')) || safe.find(c => c !== primary && c !== secondary);
  const neutral = safe.find(c => /neutral|background|light/i.test(c.role || '')) || safe.find(c => c !== primary && c !== secondary && c !== accent);

  const primaryLabel = primary ? `${primary.name || 'Primary'} (${primary.hex || ''})`.trim() : 'Primary Color';
  const secondaryLabel = secondary ? `${secondary.name || 'Secondary'} (${secondary.hex || ''})`.trim() : null;
  const accentLabel = accent ? `${accent.name || 'Accent'} (${accent.hex || ''})`.trim() : null;
  const neutralLabel = neutral ? `${neutral.name || 'Background'} (${neutral.hex || ''})`.trim() : null;

  let ruleText = `Apply colors according to the 60-30-10 hierarchy rule to establish visual order. ${primaryLabel} serves as the dominant anchor tone, applied across 60% of brand touchpoints including signature logos, hero containers, and structural elements.`;

  if (secondaryLabel) {
    ruleText += ` ${secondaryLabel} provides complementary structure and secondary emphasis for approximately 30% of layouts.`;
  }
  if (accentLabel) {
    ruleText += ` ${accentLabel} is reserved strictly for high-priority calls-to-action, interactive highlights, and focal moments (maximum 10% of surface area).`;
  }
  if (neutralLabel) {
    ruleText += ` Maintain ample breathing room and accessible reading contrast against ${neutralLabel}.`;
  }

  const dos = [
    `Anchor brand presence by using ${primaryLabel} across approximately 60% of visual touchpoints.`,
    ...(accentLabel ? [`Reserve ${accentLabel} exclusively for key focal points, interactive states, and primary actions.`] : []),
    `Ensure all text-to-background pairings strictly meet WCAG AA contrast standards (minimum 4.5:1 ratio).`,
    `Maintain consistent HEX and RGB definitions across both digital user interfaces and physical marketing collateral.`,
    `Pair dominant colors with generous white space to preserve brand clarity and legibility.`,
  ];

  const donts = [
    `Do not alter HEX values, apply unapproved transparency, or generate uncalibrated gradients of ${primaryLabel}.`,
    ...(accentLabel ? [`Never use ${accentLabel} as a dominant background wash or across large container surfaces.`] : []),
    `Do not introduce unauthorized secondary hues outside the established brand palette.`,
    `Never place low-contrast body copy or subtitles over tinted backgrounds.`,
    `Do not invert the established hierarchy by letting secondary or accent colors overpower primary brand surfaces.`,
  ];

  return { rules: ruleText, dos, donts };
}

/**
 * Dynamically builds authoritative Typography Usage Rules derived directly
 * from the current brand typography pairing, weights, and rationale.
 */
export function buildTypographyRules(typography?: TypographyConfig): string {
  const display = typography?.display || 'Display Face';
  const body = typography?.body || 'Body Face';
  const displayWeight = typography?.display_weight || '700';
  const bodyWeight = typography?.body_weight || '400';
  const tracking = typography?.tracking ? ` with ${typography.tracking}` : '';
  const rationale = typography?.rationale ? ` ${typography.rationale.trim()}` : '';

  return `Use ${display} (weight: ${displayWeight})${tracking} exclusively for high-impact display headlines, hero banners, and key marketing statements. Pair with ${body} (weight: ${bodyWeight}) for continuous body copy, captions, and user interface elements to ensure maximum legibility and clear hierarchical contrast across all viewport sizes and print materials. Maintain a minimum 1.4x line-height ratio for body reading text and avoid using unauthorized typeface weights or unapproved font substitutions.${rationale}`;
}

/**
 * Synchronizes any existing brand_guides record for the given project with the latest
 * ground-truth palette, typography, and derived usage rules directly in the database.
 */
export async function syncBrandGuideUsageInDb(
  supabaseClient: any,
  projectId: string,
  colors?: PaletteColorItem[],
  typography?: TypographyConfig
) {
  if (!projectId || !supabaseClient) return;
  try {
    const { data: latestGuide } = await supabaseClient
      .from('brand_guides')
      .select('id, content')
      .eq('project_id', projectId)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestGuide?.id && latestGuide?.content) {
      const guideContent = { ...latestGuide.content } as any;
      let changed = false;

      if (colors && colors.length > 0) {
        if (!guideContent.visual) guideContent.visual = {};
        guideContent.visual.palette = colors;

        if (!guideContent.usage) guideContent.usage = {};
        const colorUsage = buildColorUsageRules(colors);
        guideContent.usage.color_usage_rules = colorUsage.rules;
        guideContent.usage.color_dos = colorUsage.dos;
        guideContent.usage.color_donts = colorUsage.donts;
        changed = true;
      }

      if (typography && Object.keys(typography).length > 0) {
        if (!guideContent.visual) guideContent.visual = {};
        guideContent.visual.typography = {
          ...(guideContent.visual.typography || {}),
          ...typography,
        };

        if (!guideContent.usage) guideContent.usage = {};
        guideContent.usage.typography_rules = buildTypographyRules(typography);
        changed = true;
      }

      if (changed) {
        await supabaseClient
          .from('brand_guides')
          .update({
            content: guideContent,
            updated_at: new Date().toISOString(),
          })
          .eq('id', latestGuide.id);
      }
    }
  } catch (err) {
    console.warn('[syncBrandGuideUsageInDb] Auto-sync brand guide error:', err);
  }
}
