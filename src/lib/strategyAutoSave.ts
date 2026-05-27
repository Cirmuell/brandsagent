import { supabase } from '@/integrations/supabase/client';

export interface BriefData {
  brand_name?: string;
  target_audience?: string;
  competitors?: string;
  differentiator?: string;
  tone?: string[];
  industry?: string;
}

const toStringArray = (v: any): string[] => {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === 'string') return v.split(',').map((x) => x.trim()).filter(Boolean);
  return [];
};

const s = (v: any): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));

export function buildStrategyDocFromAI(
  projectId: string,
  brief: BriefData,
  data: any,
  overrides: Record<string, any> = {},
) {
  const archetype = s(data?.archetype).split(' ')[0] || '';
  const tone =
    toStringArray(data?.messaging?.tone_of_voice).length > 0
      ? toStringArray(data?.messaging?.tone_of_voice)
      : toStringArray(brief.tone);

  return {
    project_id: projectId,
    name: s(brief.brand_name) || 'Untitled Strategy',
    vision: s(data?.vision),
    mission: s(data?.mission),
    values: toStringArray(data?.values),
    audience: s(brief.target_audience),
    archetype_primary: archetype,
    positioning_statement: s(data?.positioning),
    tagline: s(data?.messaging?.tagline),
    elevator_pitch: s(data?.messaging?.elevator_pitch),
    tone_of_voice: tone,
    competitors: s(brief.competitors),
    differentiators: s(brief.differentiator),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

export async function insertStrategyDoc(
  projectId: string,
  brief: BriefData,
  data: any,
  overrides: Record<string, any> = {},
): Promise<{ id: string | null; error: any }> {
  const payload = buildStrategyDocFromAI(projectId, brief, data, overrides);
  const { data: row, error } = await supabase
    .from('strategies')
    .insert(payload)
    .select('id')
    .maybeSingle();
  if (error) {
    console.error('[strategyAutoSave] insert failed', { error, payload });
    return { id: null, error };
  }
  return { id: row?.id ?? null, error: null };
}
