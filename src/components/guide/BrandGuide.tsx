import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Loader2, Sparkles, FileText, Wand2, Target } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GuidePdfPages, type BrandGuideContent } from './BrandGuidePDF';
import { getCustomProviderParams, getFallbackProviderParams } from '@/components/settings/AIProviderSettings';
import { registerGoogleFont, prefetchImageToDataUrl } from '@/utils/pdfUtils';
import { exportBrandGuidePdf, TEMPLATE_FONT_DEFAULTS } from '@/utils/exportBrandGuidePdf';
import { loadFontInBrowser } from '@/utils/fontLoader';
import { EmptyState } from '@/components/EmptyState';
import { WorkflowBreadcrumb, NextStepPill } from '@/components/WorkflowBreadcrumb';
import { buildColorUsageRules, buildTypographyRules } from '@/utils/brandGuideUsageRules';


interface BrandGuideProps {
  projectId: string;
  onNavigate?: (tab: string) => void;
}

type TemplateId = 'editorial' | 'minimal' | 'magazine' | 'corporate' | 'dark-luxury' | 'startup';
type SectionId = 'strategy' | 'visual' | 'usage' | 'voice';

const SECTIONS: { id: SectionId; label: string; desc: string }[] = [
  { id: 'strategy', label: 'Brand Strategy', desc: 'Mission, vision, values, archetype, positioning' },
  { id: 'visual', label: 'Visual Identity', desc: 'Logo, palette, typography, imagery' },
  { id: 'usage', label: 'Usage Guidelines', desc: 'Clear space, do\u2019s & don\u2019ts, color rules' },
  { id: 'voice', label: 'Voice & Messaging', desc: 'Tagline, pitch, sample copy, vocabulary' },
];

const TEMPLATES: { id: TemplateId; label: string; desc: string; badge?: string }[] = [
  { id: 'editorial', label: 'Editorial Swiss', desc: 'Calm, structured, magazine-grade. Long-form, considered.' },
  { id: 'minimal', label: 'Modern Minimal', desc: 'Crisp, bullet-led, scannable. Every line earns its place.' },
  { id: 'magazine', label: 'Bold Magazine', desc: 'Confident, expressive, brand-led storytelling.' },
  { id: 'corporate', label: 'Corporate Report', desc: 'Formal, trustworthy, investor-ready. Professional serif layout.', badge: 'New' },
  { id: 'dark-luxury', label: 'Dark Luxury', desc: 'High-contrast dark pages, gold accents. Premium & exclusive.', badge: 'New' },
  { id: 'startup', label: 'Startup Bold', desc: 'Vibrant, energetic, gradient-accented. Built to disrupt.', badge: 'New' },
];

// BrandGuideContent type is imported from BrandGuidePDF.tsx

class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-4 border border-destructive/50 bg-destructive/10 text-destructive text-xs space-y-2 rounded">
          <p className="font-bold">Error rendering PDF preview:</p>
          <pre className="whitespace-pre-wrap">{this.state.error?.message}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}


interface BrandOption {
  project_id: string;
  brand_name: string;
}

interface ConceptOption {
  id: string;
  title: string;
  image_url: string | null;
}

const STORAGE_KEY = 'brand-guide-config';

interface SavedConfig {
  projectId: string;
  sections: SectionId[];
  template: TemplateId;
}


function loadConfig(): SavedConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveConfig(c: SavedConfig) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(c)); } catch {}
}

export function BrandGuide({ projectId, onNavigate }: BrandGuideProps) {
  const initial = loadConfig();
  const [guide, setGuide] = useState<BrandGuideContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initial?.projectId || projectId);
  const [sections, setSections] = useState<Set<SectionId>>(
    new Set(initial?.sections?.length ? initial.sections : ['strategy', 'visual', 'usage', 'voice'])
  );
  const validTemplates: TemplateId[] = ['editorial', 'minimal', 'magazine', 'corporate', 'dark-luxury', 'startup'];
  const [template, setTemplate] = useState<TemplateId>(
    (initial?.template && validTemplates.includes(initial.template as TemplateId)) ? initial.template as TemplateId : 'editorial'
  );
  const [debugLogs, setDebugLogs] = useState<any>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Persist selections whenever they change
  useEffect(() => {
    saveConfig({
      projectId: selectedProjectId,
      sections: Array.from(sections),
      template
    });
  }, [selectedProjectId, sections, template]);

  // Load all available brands (strategies) — one entry per brand (project)
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('strategies')
        .select('project_id, name, updated_at, projects(name)')
        .not('project_id', 'is', null)
        .order('updated_at', { ascending: false });
      // Dedupe by project_id — keep most recently updated strategy per brand
      const seen = new Set<string>();
      const opts: BrandOption[] = [];
      for (const r of (data || []) as any[]) {
        if (seen.has(r.project_id)) continue;
        seen.add(r.project_id);
        opts.push({
          project_id: r.project_id,
          brand_name: r.name || r.projects?.name || 'Untitled Brand',
        });
      }
      setBrands(opts);
      if (opts.length && !opts.find(o => o.project_id === selectedProjectId)) {
        setSelectedProjectId(opts[0].project_id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Centralized DB-sync helper: guarantees user overrides in Strategy & Visual Identity are the single source of truth
  const syncBrandGuideWithDatabase = async (
    rawContent: BrandGuideContent,
    projectId: string,
    targetTemplate?: TemplateId
  ): Promise<BrandGuideContent> => {
    const content: BrandGuideContent = JSON.parse(JSON.stringify(rawContent || {}));

    try {
      // 1. Fetch latest Strategy for this brand (source of truth for strategy, cover, and voice)
      const { data: latestStrategy } = await supabase
        .from('strategies')
        .select('*')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestStrategy) {
        content.strategy = {
          ...(content.strategy || {}),
          mission: latestStrategy.mission || content.strategy?.mission || '',
          vision: latestStrategy.vision || content.strategy?.vision || '',
          values: (Array.isArray(latestStrategy.values) && latestStrategy.values.length > 0)
            ? latestStrategy.values
            : (content.strategy?.values || []),
          audience: latestStrategy.audience || content.strategy?.audience || '',
          positioning_statement: latestStrategy.positioning_statement || content.strategy?.positioning_statement || '',
          brand_personality: latestStrategy.brand_personality || content.strategy?.brand_personality || '',
          brand_promise: latestStrategy.brand_promise || content.strategy?.brand_promise || '',
          archetype_primary: latestStrategy.archetype_primary || content.strategy?.archetype_primary || '',
          archetype_secondary: latestStrategy.archetype_secondary || content.strategy?.archetype_secondary || '',
          tone_of_voice: (Array.isArray(latestStrategy.tone_of_voice) && latestStrategy.tone_of_voice.length > 0)
            ? latestStrategy.tone_of_voice
            : (content.strategy?.tone_of_voice || []),
        };

        if (!content.cover) content.cover = {};
        content.cover.brand_name = latestStrategy.name || content.cover.brand_name || 'Brand';
        if (latestStrategy.tagline) content.cover.tagline = latestStrategy.tagline;

        if (!content.voice) content.voice = {};
        if (latestStrategy.tagline) content.voice.tagline = latestStrategy.tagline;
        if (latestStrategy.elevator_pitch) content.voice.elevator_pitch = latestStrategy.elevator_pitch;
      }

      // 2. Fetch preferred concept (source of truth for logos, variants, palette, typography)
      let { data: prefConcept } = await supabase
        .from('design_concepts')
        .select('*')
        .eq('project_id', projectId)
        .eq('type', 'logo')
        .eq('status', 'selected')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!prefConcept) {
        const { data: fallbackConcept } = await supabase
          .from('design_concepts')
          .select('*')
          .eq('project_id', projectId)
          .eq('type', 'logo')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        prefConcept = fallbackConcept;
      }

      if (prefConcept) {
        const updatedVisual = { ...(content.visual || {}) };

        // Sync Color Palette
        if (Array.isArray(prefConcept.colors) && prefConcept.colors.length > 0) {
          updatedVisual.palette = prefConcept.colors as unknown as any[];
        }

        // Sync Typography
        if (prefConcept.typography && Object.keys(prefConcept.typography).length > 0) {
          updatedVisual.typography = {
            ...(updatedVisual.typography || {}),
            ...(prefConcept.typography as any),
          };
        }

        // Sync Logo Mark & Variants
        const variants = (prefConcept.vector_data as any)?.variants;
        updatedVisual.logos = [{
          title: prefConcept.title || updatedVisual.logos?.[0]?.title || 'Primary Mark',
          description: prefConcept.description || updatedVisual.logos?.[0]?.description || '',
          rationale: prefConcept.rationale || updatedVisual.logos?.[0]?.rationale || '',
          image_url: prefConcept.image_url || updatedVisual.logos?.[0]?.image_url || null,
          variants: (variants && Object.keys(variants).length > 0)
            ? variants
            : (updatedVisual.logos?.[0]?.variants || null),
        }];

        content.visual = updatedVisual;

        // 3. Sync Usage Guidelines (Color Application & Typography Usage Rules)
        const currentColors = updatedVisual.palette || [];
        const currentTypo = updatedVisual.typography || {};
        const colorUsage = buildColorUsageRules(currentColors);
        const typographyRules = buildTypographyRules(currentTypo);

        const currentUsage = content.usage || {};
        content.usage = {
          ...currentUsage,
          color_usage_rules: (prefConcept.vector_data as any)?.color_usage_rules || colorUsage.rules,
          color_dos: Array.isArray((prefConcept.vector_data as any)?.color_dos) && (prefConcept.vector_data as any).color_dos.length > 0
            ? (prefConcept.vector_data as any).color_dos
            : colorUsage.dos,
          color_donts: Array.isArray((prefConcept.vector_data as any)?.color_donts) && (prefConcept.vector_data as any).color_donts.length > 0
            ? (prefConcept.vector_data as any).color_donts
            : colorUsage.donts,
          typography_rules: (prefConcept.vector_data as any)?.typography_rules || typographyRules,
        };
      }

      // 4. Sync Template
      if (targetTemplate) {
        content.template = targetTemplate;
      } else if (!content.template) {
        content.template = 'editorial';
      }
    } catch (syncErr) {
      console.warn('[BrandGuide] Auto-sync with DB strategy/visuals warning:', syncErr);
    }

    return content;
  };

  // Load latest guide for selected brand and sync with latest DB strategy + visual identity
  useEffect(() => {
    if (!selectedProjectId) return;
    (async () => {
      const { data } = await supabase
        .from('brand_guides')
        .select('id, content')
        .eq('project_id', selectedProjectId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data?.content) {
        const synced = await syncBrandGuideWithDatabase(data.content as BrandGuideContent, selectedProjectId, template);
        if (synced.template && validTemplates.includes(synced.template)) {
          setTemplate(synced.template);
        }
        setGuide(synced);

        // Automatically persist synced ground truth back to DB if changes were detected
        if (data.id && JSON.stringify(synced) !== JSON.stringify(data.content)) {
          await supabase
            .from('brand_guides')
            .update({
              content: synced as unknown as any,
              updated_at: new Date().toISOString(),
            })
            .eq('id', data.id);
        }
      } else {
        setGuide(null);
      }
    })();
  }, [selectedProjectId]);

  // Dynamically load custom or Google fonts for the on-screen Brand Guide preview
  useEffect(() => {
    if (guide?.visual?.typography) {
      const typo = guide.visual.typography as any;
      const display = typo.display;
      const body = typo.body;
      const displayUrl = typo.display_url || typo.custom_fonts?.[display];
      const bodyUrl = typo.body_url || typo.custom_fonts?.[body];

      if (display) loadFontInBrowser(display, displayUrl);
      if (body) loadFontInBrowser(body, bodyUrl);
    }
  }, [guide]);


  const toggleSection = (id: SectionId) => {
    setSections(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleSelectTemplate = async (newTemplate: TemplateId) => {
    setTemplate(newTemplate);
    if (guide) {
      const updatedGuide = { ...guide, template: newTemplate };
      setGuide(updatedGuide);
      if (selectedProjectId) {
        try {
          const { data: latest } = await supabase
            .from('brand_guides')
            .select('id')
            .eq('project_id', selectedProjectId)
            .order('version', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (latest?.id) {
            await supabase
              .from('brand_guides')
              .update({ content: updatedGuide as unknown as any, updated_at: new Date().toISOString() })
              .eq('id', latest.id);
          }
        } catch (err) {
          console.warn('Could not persist template change:', err);
        }
      }
    }
  };

  const handleGenerate = async () => {
    if (!selectedProjectId) {
      toast({ title: 'Select a brand', description: 'Pick a brand strategy first.', variant: 'destructive' });
      return;
    }
    if (sections.size === 0) {
      toast({ title: 'Select sections', description: 'Choose at least one section to include.', variant: 'destructive' });
      return;
    }

    let { data: concept } = await supabase
      .from('design_concepts')
      .select('id')
      .eq('project_id', selectedProjectId)
      .eq('type', 'logo')
      .eq('status', 'selected')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!concept) {
      const { data: fallbackConcept } = await supabase
        .from('design_concepts')
        .select('id')
        .eq('project_id', selectedProjectId)
        .eq('type', 'logo')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      concept = fallbackConcept;
    }

    if (!concept) {
      toast({ 
        title: 'Visual Concept Required', 
        description: 'Please go to the Visual Identity tab and create or select a visual concept before generating the Brand Guide.', 
        variant: 'destructive' 
      });
      return;
    }

    setLoading(true);
    try {
      const baseBody = {
        project_id: selectedProjectId,
        concept_id: concept.id,
        sections: Array.from(sections),
        template,
      };

      const invoke = async (extra: Record<string, any>) =>
        supabase.functions.invoke('generate-brand-guide', { body: { ...baseBody, ...extra } });

      const customProvider = getCustomProviderParams();
      let { data, error } = await invoke(customProvider || {});
      if (error) throw error;

      // If Lovable AI failed with credits/rate limit AND user configured a fallback key,
      // automatically retry once using the fallback provider.
      const shouldFallback =
        !customProvider &&
        data?.success === false &&
        (data?.errorCode === 'AI_CREDITS_EXHAUSTED' || data?.errorCode === 'AI_RATE_LIMITED');
      if (shouldFallback) {
        const fallback = getFallbackProviderParams();
        if (fallback) {
          toast({
            title: 'Lovable AI unavailable',
            description: 'Retrying with your configured fallback AI provider…',
          });
          const retry = await invoke(fallback);
          if (retry.error) throw retry.error;
          data = retry.data;
        }
      }

      if (data?.success === false || data?.errorCode) {
        const isCredits = data.errorCode === 'AI_CREDITS_EXHAUSTED';
        toast({
          title: isCredits ? 'AI Credits Exhausted' : 'Generation Failed',
          description: data.message || data.error || 'Unknown error',
          variant: 'destructive',
        });
        return;
      }
      if (data?.error) throw new Error(data.error);

      // CRITICAL: Overwrite any AI hallucinations/stale data with current DB ground truth
      const syncedContent = await syncBrandGuideWithDatabase(data.guide.content, selectedProjectId, template);
      setGuide(syncedContent);

      // Persist the sanitized ground-truth content back to the database record
      if (data.guide?.id) {
        await supabase
          .from('brand_guides')
          .update({
            content: syncedContent as unknown as any,
            updated_at: new Date().toISOString(),
          })
          .eq('id', data.guide.id);
      }

      toast({ title: 'Brand Guide Generated', description: 'Your guide is ready.' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Generation Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };


  const handleExport = async () => {
    if (!guide) return;
    setExporting(true);
    try {
      await exportBrandGuidePdf({ ...guide, template });
      toast({ title: 'PDF Exported', description: 'PDF downloaded successfully.' });
    } catch (e: any) {
      console.error('PDF export error:', e);
      toast({ title: 'Export Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };


  return (
    <ErrorBoundary>
    <div className="space-y-6">
      {onNavigate && (
        <div className="mb-2">
          <WorkflowBreadcrumb current="guide" onNavigate={onNavigate} />
        </div>
      )}

      {brands.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No brand strategy found"
          description="Your brand guide compiles strategy and visual identity into a shareable document. Create your strategy first."
          action={{ label: 'Create Brand Strategy', onClick: () => onNavigate?.('strategy') }}
        />
      ) : (
        <>
          <div>
            <h2 className="text-xl font-black tracking-tight">Brand Style Guide</h2>
            <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
              Comprehensive brand identity document
            </p>
          </div>

          <div className="border border-border p-6 space-y-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-foreground text-background flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-sm">Configure & Generate</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Choose the brand, the sections to include, and the output template.
                </p>
              </div>
            </div>
        {/* Brand selector */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">1. Brand</p>
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a brand strategy" />
            </SelectTrigger>
            <SelectContent>
              {brands.length === 0 && <SelectItem value="__none" disabled>No brand strategies found</SelectItem>}
              {brands.map(b => (
                <SelectItem key={b.project_id} value={b.project_id}>{b.brand_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Section selector */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">2. Sections to Include</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SECTIONS.map(s => {
              const checked = sections.has(s.id);
              return (
                <label
                  key={s.id}
                  className={`flex items-start gap-3 border p-3 cursor-pointer transition-colors ${checked ? 'border-foreground bg-foreground/[0.03]' : 'border-border hover:border-foreground/40'}`}
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggleSection(s.id)} className="mt-0.5" />
                  <div>
                    <p className="text-xs font-bold">{s.label}</p>
                    <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{s.desc}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Template selector */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">3. Output Template</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {TEMPLATES.map(t => {
              const active = template === t.id;
              return (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => handleSelectTemplate(t.id)}
                  className={`text-left border p-3 transition-colors relative ${active ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/40'}`}
                >
                  {t.badge && (
                    <span className={`absolute top-2 right-2 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm ${
                      active ? 'bg-background/20 text-background' : 'bg-foreground text-background'
                    }`}>{t.badge}</span>
                  )}
                  <p className="text-xs font-bold pr-8">{t.label}</p>
                  <p className={`text-[10px] leading-snug mt-0.5 ${active ? 'text-background/80' : 'text-muted-foreground'}`}>{t.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live template preview */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
            Live Preview · {TEMPLATES.find(t => t.id === template)?.label}
          </p>
          <TemplatePreview
            template={template}
            brandName={brands.find(b => b.project_id === selectedProjectId)?.brand_name || 'Your Brand'}
            sections={sections}
          />
        </div>


        <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-4 border-t border-border">
          <Button onClick={handleGenerate} disabled={loading || !selectedProjectId} className="gap-2 w-full sm:w-auto justify-center">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Generating...' : 'Generate Brand Guide'}
          </Button>
          {guide && !loading && (
            <Button onClick={handleGenerate} variant="secondary" className="gap-2 w-full sm:w-auto justify-center">
              <Wand2 className="h-4 w-4" />
              Regenerate
            </Button>
          )}
          {guide && (
            <Button onClick={handleExport} disabled={exporting} variant="outline" className="gap-2 w-full sm:w-auto justify-center">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {exporting ? 'Exporting...' : 'Export PDF (Vector)'}
            </Button>
          )}
        </div>
      </div>

      {guide && (
        <>
          <GeneratedGuidePreview guide={guide} />
          {onNavigate && (
            <div className="flex justify-end pt-4">
              <NextStepPill current="guide" onNavigate={onNavigate} />
            </div>
          )}
        </>
      )}

      {/* Hidden PDF render target */}
      {guide && <div ref={guideRef} style={{ display: 'none' }}><ErrorBoundary fallback={null}><GuidePdfPages guide={guide} /></ErrorBoundary></div>}

      </>
      )}
    </div>
    </ErrorBoundary>
  );
}




/* ---------- Live template preview (mini A4 mock) ---------- */
function TemplatePreview({
  template, brandName, sections,
}: { template: TemplateId; brandName: string; sections: Set<SectionId> }) {
  const cfg: Record<TemplateId, { accent: string; pageBg: string; ink: string; headerStyle: React.CSSProperties }> = {
    editorial: {
      accent: '#0a0a0a', pageBg: '#fff', ink: '#0a0a0a',
      headerStyle: { fontSize: '7px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#0a0a0a', fontWeight: 800, borderBottom: '1.5px solid #0a0a0a', paddingBottom: '4px', marginBottom: '10px' },
    },
    minimal: {
      accent: '#0a0a0a', pageBg: '#fff', ink: '#0a0a0a',
      headerStyle: { fontSize: '7px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#0a0a0a', fontWeight: 700, borderBottom: '1px solid #d4d4d4', paddingBottom: '4px', marginBottom: '10px' },
    },
    magazine: {
      accent: '#e8472b', pageBg: '#0a0a0a', ink: '#fff',
      headerStyle: { fontSize: '7px', letterSpacing: '0.32em', textTransform: 'uppercase', color: '#fff', backgroundColor: '#e8472b', fontWeight: 900, padding: '5px 8px', marginBottom: '10px' },
    },
    corporate: {
      accent: '#1e3a6e', pageBg: '#f8f9fb', ink: '#1a2235',
      headerStyle: { fontSize: '7px', letterSpacing: '0.28em', textTransform: 'uppercase', color: '#1e3a6e', fontWeight: 700, borderLeft: '2px solid #1e3a6e', paddingLeft: '6px', marginBottom: '10px' },
    },
    'dark-luxury': {
      accent: '#c9a84c', pageBg: '#0d0d0d', ink: '#f5ead0',
      headerStyle: { fontSize: '7px', letterSpacing: '0.5em', textTransform: 'uppercase', color: '#c9a84c', fontWeight: 400, borderBottom: '0.5px solid #c9a84c55', paddingBottom: '4px', marginBottom: '10px' },
    },
    startup: {
      accent: '#6c47ff', pageBg: '#fff', ink: '#0f0f0f',
      headerStyle: { fontSize: '7px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#6c47ff', fontWeight: 800, backgroundColor: '#6c47ff15', padding: '4px 6px', marginBottom: '10px' },
    },
  };
  const { accent, pageBg, ink, headerStyle } = cfg[template] || cfg['editorial'];

  // mini A4 landscape page (297x210 → ~240x170)
  const Page: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{
      width: '240px', height: '170px', backgroundColor: pageBg,
      boxShadow: '0 1px 0 rgba(0,0,0,0.08), 0 8px 24px -8px rgba(0,0,0,0.18)',
      padding: '12px 16px', boxSizing: 'border-box', overflow: 'hidden',
      fontFamily: 'Helvetica, Arial, sans-serif', color: ink,
      position: 'relative', flexShrink: 0,
    }}>{children}</div>
  );

  const dim = template === 'dark-luxury' ? '#444' : template === 'magazine' ? '#444' : '#d4d4d4';
  const line = (w: string, c = dim, h = '3px', mt = '4px') => (
    <div style={{ width: w, height: h, backgroundColor: c, marginTop: mt }} />
  );

  const CoverPage = () => {
    if (template === 'corporate') return (
      <Page>
        <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', bottom: 0, backgroundColor: accent }} />
        <div style={{ paddingLeft: '10px' }}>
          <p style={{ fontSize: '5px', letterSpacing: '0.3em', textTransform: 'uppercase', color: accent, fontWeight: 700, margin: '0 0 10px' }}>Brand Identity Guidelines</p>
          <p style={{ fontSize: '18px', fontWeight: 700, margin: 0, lineHeight: 1.0, color: ink }}>
            {brandName.length > 14 ? brandName.slice(0, 14) + '…' : brandName}
          </p>
          <p style={{ fontSize: '6px', color: ink, opacity: 0.5, margin: '4px 0 0' }}>Identity · Voice · Usage</p>
          <div style={{ position: 'absolute', bottom: '12px', left: '26px', right: '16px', borderTop: `1px solid ${accent}44`, paddingTop: '5px', display: 'flex', gap: '16px' }}>
            {['Version', 'Issued', 'By'].map(l => <div key={l}><p style={{ fontSize: '4px', letterSpacing: '0.15em', textTransform: 'uppercase', color: '#888', margin: '0 0 2px' }}>{l}</p><p style={{ fontSize: '6px', fontWeight: 700, color: accent, margin: 0 }}>—</p></div>)}
          </div>
        </div>
      </Page>
    );
    if (template === 'dark-luxury') return (
      <Page>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '1px', backgroundColor: accent }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '1px', backgroundColor: accent }} />
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', padding: '0 8px' }}>
          <p style={{ fontSize: '5px', letterSpacing: '0.5em', textTransform: 'uppercase', color: accent, margin: '0 0 14px', opacity: 0.9 }}>Brand Identity System</p>
          <p style={{ fontSize: '20px', fontWeight: 300, margin: 0, letterSpacing: '2px', lineHeight: 0.95, color: '#f5ead0' }}>
            {brandName.length > 14 ? brandName.slice(0, 14) + '…' : brandName}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '18px' }}>
            <div style={{ height: '1px', width: '16px', backgroundColor: accent }} />
            <p style={{ fontSize: '5px', letterSpacing: '0.3em', textTransform: 'uppercase', color: accent, margin: 0, opacity: 0.7 }}>v1.0 · 2025</p>
          </div>
        </div>
      </Page>
    );
    if (template === 'startup') return (
      <Page>
        <div style={{ position: 'absolute', top: 0, right: 0, width: '72px', bottom: 0, backgroundColor: accent }} />
        <div style={{ position: 'absolute', top: '20px', right: '10px', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#8b6cff', opacity: 0.4 }} />
        <div style={{ position: 'relative', zIndex: 1, paddingRight: '80px' }}>
          <p style={{ fontSize: '5px', letterSpacing: '0.3em', textTransform: 'uppercase', color: accent, fontWeight: 800, margin: '0 0 12px' }}>Brand Guidelines</p>
          <p style={{ fontSize: '18px', fontWeight: 800, margin: 0, lineHeight: 0.92, color: '#0f0f0f' }}>
            {brandName.length > 12 ? brandName.slice(0, 12) + '…' : brandName}
          </p>
          <p style={{ fontSize: '6px', color: '#444', margin: '5px 0 0', lineHeight: 1.4 }}>Identity · Voice · Usage</p>
          <div style={{ display: 'flex', gap: '6px', marginTop: '14px' }}>
            <div style={{ padding: '3px 8px', backgroundColor: accent }}><p style={{ fontSize: '5px', color: '#fff', fontWeight: 700, margin: 0 }}>v1.0</p></div>
          </div>
        </div>
      </Page>
    );
    // Default: editorial / minimal / magazine
    return (
      <Page>
        <p style={{ fontSize: '6px', letterSpacing: '0.28em', textTransform: 'uppercase', color: template === 'magazine' ? '#ffffff88' : '#8a8a8a', fontWeight: 700, margin: 0 }}>Brand Style Guide</p>
        <div style={{ height: template === 'magazine' ? '3px' : '1.5px', backgroundColor: accent, width: template === 'magazine' ? '36px' : '20px', margin: '6px 0 14px' }} />
        <div style={{ position: 'absolute', top: '50%', left: '16px', right: '16px', transform: 'translateY(-50%)' }}>
          <p style={{ fontSize: '20px', fontWeight: 900, margin: 0, letterSpacing: '-0.6px', lineHeight: 0.95 }}>
            {brandName.length > 14 ? brandName.slice(0, 14) + '…' : brandName}
          </p>
          <p style={{ fontSize: '7px', color: template === 'magazine' ? '#ffffff88' : '#555', margin: '4px 0 0', fontWeight: 300 }}>Identity · Voice · Usage</p>
        </div>
        <div style={{ position: 'absolute', bottom: '14px', left: '16px', right: '16px', borderTop: `1px solid ${template === 'magazine' ? '#ffffff22' : '#e5e5e5'}`, paddingTop: '6px', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '5px', letterSpacing: '0.2em', textTransform: 'uppercase', color: template === 'magazine' ? '#ffffff66' : '#999' }}>v1.0</span>
          <span style={{ fontSize: '5px', letterSpacing: '0.2em', textTransform: 'uppercase', color: template === 'magazine' ? '#ffffff66' : '#999' }}>01</span>
        </div>
      </Page>
    );
  };

  return (
    <div className="border border-border bg-muted/30 p-4 overflow-x-auto">
      <div className="flex gap-4 min-w-min">
        {/* Cover */}
        <CoverPage />

        {/* Strategy */}
        {sections.has('strategy') && (
          <Page>
            <div style={headerStyle}>Brand Strategy</div>
            {['Mission', 'Vision', 'Positioning'].map((l, i) => (
              <div key={i} style={{ marginBottom: '10px' }}>
                <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: template === 'dark-luxury' ? '#c9a84c99' : template === 'magazine' ? '#ffffff77' : '#999', fontWeight: 700, margin: 0 }}>{l}</p>
                {line('100%')}{line('92%')}{line('60%')}
              </div>
            ))}
          </Page>
        )}

        {/* Visual */}
        {sections.has('visual') && (
          <Page>
            <div style={headerStyle}>Visual Identity</div>
            <div style={{ width: '60px', height: '60px', border: `1px solid ${template === 'dark-luxury' ? '#333' : '#ececec'}`, backgroundColor: template === 'dark-luxury' ? '#1a1a1a' : '#fafafa', marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '32px', height: '32px', backgroundColor: template === 'dark-luxury' ? '#c9a84c' : '#0a0a0a' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '4px', marginBottom: '8px' }}>
              <div style={{ aspectRatio: '1', backgroundColor: accent }} />
              <div style={{ aspectRatio: '1', backgroundColor: ink }} />
              <div style={{ aspectRatio: '1', backgroundColor: '#888' }} />
              <div style={{ aspectRatio: '1', backgroundColor: template === 'dark-luxury' ? '#222' : '#e5e5e5' }} />
            </div>
            <p style={{ fontSize: '14px', fontWeight: 800, margin: '4px 0 0', letterSpacing: '-0.3px', color: ink }}>Aa</p>
            <p style={{ fontSize: '8px', fontWeight: 400, margin: 0, color: ink, opacity: 0.6 }}>Body sample</p>
          </Page>
        )}

        {/* Usage */}
        {sections.has('usage') && (
          <Page>
            <div style={headerStyle}>Usage Guidelines</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div style={{ border: `1px solid ${template === 'dark-luxury' ? '#333' : '#ececec'}`, padding: '6px' }}>
                <p style={{ fontSize: '5px', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', margin: 0, color: ink }}>Do's</p>
                {line('100%', accent)}{line('80%', accent)}{line('70%', accent)}
              </div>
              <div style={{ border: `1px solid ${template === 'dark-luxury' ? '#333' : '#ececec'}`, padding: '6px', backgroundColor: template === 'dark-luxury' ? '#1a1a1a' : '#fafafa' }}>
                <p style={{ fontSize: '5px', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', margin: 0, color: ink }}>Don'ts</p>
                {line('100%')}{line('70%')}{line('85%')}
              </div>
            </div>
          </Page>
        )}

        {/* Voice */}
        {sections.has('voice') && (
          <Page>
            <div style={headerStyle}>Voice & Messaging</div>
            <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: template === 'dark-luxury' ? '#c9a84c99' : '#999', fontWeight: 700, margin: 0 }}>Tagline</p>
            <p style={{ fontSize: '11px', fontWeight: 700, margin: '2px 0 10px', lineHeight: 1.2, color: ink }}>Bold words.<br/>Bigger ideas.</p>
            <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: template === 'dark-luxury' ? '#c9a84c99' : '#999', fontWeight: 700, margin: 0 }}>Elevator</p>
            {line('100%')}{line('95%')}{line('88%')}{line('60%')}
          </Page>
        )}
      </div>
      <p className="text-[10px] text-muted-foreground mt-3 italic">
        Approximate preview of the chosen template — actual output uses your brand's real content.
      </p>

    </div>
  );
}




/* ---------- Scaled on-screen preview using the actual PDF renderer ---------- */
function GeneratedGuidePreview({ guide }: { guide: BrandGuideContent }) {
  const dna = guide.style_dna;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">Generated Guide</p>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <Wand2 className="h-3 w-3" />
          {dna?.sources
            ? <span>Learning from {dna.sources} sample{dna.sources > 1 ? 's' : ''}{dna.visual_style ? ` · ${dna.visual_style.slice(0, 60)}` : ''}</span>
            : <span>No samples — using default modern guideline patterns</span>}
        </div>
      </div>
      <div className="border border-border bg-muted/30 p-4 overflow-x-auto">
        <div className="flex gap-4" style={{ zoom: 0.32, width: 'max-content' }}>
          <ErrorBoundary>
            <GuidePdfPages guide={guide} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}

