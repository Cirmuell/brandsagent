import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Loader2, Sparkles, FileText, Wand2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GuidePdfPages, type BrandGuideContent } from './BrandGuidePDF';
import { getCustomProviderParams, getFallbackProviderParams } from '@/components/settings/AIProviderSettings';
import { registerGoogleFont, prefetchImageToDataUrl } from '@/utils/pdfUtils';
import { generateBrandGuideDocx, fetchImageAsArrayBuffer } from './BrandGuideDocxDoc';


interface BrandGuideProps {
  projectId: string;
}

type TemplateId = 'editorial' | 'minimal' | 'magazine';
type SectionId = 'strategy' | 'visual' | 'usage' | 'voice';

const SECTIONS: { id: SectionId; label: string; desc: string }[] = [
  { id: 'strategy', label: 'Brand Strategy', desc: 'Mission, vision, values, archetype, positioning' },
  { id: 'visual', label: 'Visual Identity', desc: 'Logo, palette, typography, imagery' },
  { id: 'usage', label: 'Usage Guidelines', desc: 'Clear space, do\u2019s & don\u2019ts, color rules' },
  { id: 'voice', label: 'Voice & Messaging', desc: 'Tagline, pitch, sample copy, vocabulary' },
];

const TEMPLATES: { id: TemplateId; label: string; desc: string }[] = [
  { id: 'editorial', label: 'Editorial Swiss', desc: 'Calm, structured, magazine-grade. Long-form, considered.' },
  { id: 'minimal', label: 'Modern Minimal', desc: 'Crisp, bullet-led, scannable. Every line earns its place.' },
  { id: 'magazine', label: 'Bold Magazine', desc: 'Confident, expressive, brand-led storytelling.' },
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
  conceptId?: string;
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

export function BrandGuide({ projectId }: BrandGuideProps) {
  const initial = loadConfig();
  const [guide, setGuide] = useState<BrandGuideContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initial?.projectId || projectId);
  const [sections, setSections] = useState<Set<SectionId>>(
    new Set(initial?.sections?.length ? initial.sections : ['strategy', 'visual', 'usage', 'voice'])
  );
  const [template, setTemplate] = useState<TemplateId>(initial?.template || 'editorial');
  const [concepts, setConcepts] = useState<ConceptOption[]>([]);
  const [selectedConceptId, setSelectedConceptId] = useState<string>(initial?.conceptId || '');
  const [loadingConcepts, setLoadingConcepts] = useState(false);
  const [debugLogs, setDebugLogs] = useState<any>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Persist selections whenever they change
  useEffect(() => {
    saveConfig({
      projectId: selectedProjectId,
      sections: Array.from(sections),
      template,
      conceptId: selectedConceptId
    });
  }, [selectedProjectId, sections, template, selectedConceptId]);

  // Load logo concepts for selected brand/project
  useEffect(() => {
    if (!selectedProjectId) {
      setConcepts([]);
      setSelectedConceptId('');
      return;
    }
    setLoadingConcepts(true);
    (async () => {
      try {
        const { data, error } = await supabase
          .from('design_concepts')
          .select('id, title, image_url')
          .eq('project_id', selectedProjectId)
          .eq('type', 'logo')
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        const opts = (data || []).map(c => ({
          id: c.id,
          title: c.title || 'Untitled Concept',
          image_url: c.image_url,
        }));
        
        setConcepts(opts);

        // Restore saved selection if it is still valid for this project, otherwise select first or empty
        const savedConfig = loadConfig();
        const stillValid = opts.find(o => o.id === savedConfig?.conceptId);
        if (stillValid) {
          setSelectedConceptId(savedConfig!.conceptId!);
        } else if (opts.length > 0) {
          setSelectedConceptId(opts[0].id);
        } else {
          setSelectedConceptId('');
        }
      } catch (err: any) {
        console.error('Failed to load logo concepts:', err);
      } finally {
        setLoadingConcepts(false);
      }
    })();
  }, [selectedProjectId]);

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

  // Load latest guide for selected brand
  useEffect(() => {
    if (!selectedProjectId) return;
    (async () => {
      const { data } = await supabase
        .from('brand_guides')
        .select('content')
        .eq('project_id', selectedProjectId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();
      setGuide(data?.content ? (data.content as BrandGuideContent) : null);
    })();
  }, [selectedProjectId]);


  const toggleSection = (id: SectionId) => {
    setSections(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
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
    setLoading(true);
    try {
      const baseBody = {
        project_id: selectedProjectId,
        sections: Array.from(sections),
        template,
        concept_id: selectedConceptId || undefined,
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
      setGuide(data.guide.content);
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
      const name = String(guide?.cover?.brand_name || 'brand').replace(/\s+/g, '-').toLowerCase();
      
      // Register fonts dynamically
      const tpl = guide.template || 'editorial';
      const displayFont = guide.visual?.typography?.display || (
        tpl === 'editorial' ? 'Playfair Display' : tpl === 'magazine' ? 'Archivo Black' : 'Helvetica'
      );
      const bodyFont = guide.visual?.typography?.body || 'Helvetica';

      await registerGoogleFont(displayFont);
      await registerGoogleFont(bodyFont);

      // Prefetch images to Base64 to bypass CORS in react-pdf
      let resolvedGuide = { ...guide };
      if (guide.visual?.logos) {
        const prefetchPromises = guide.visual.logos.map(async (logo) => {
          if (logo.image_url) {
            const dataUrl = await prefetchImageToDataUrl(logo.image_url);
            return { ...logo, image_url: dataUrl };
          }
          return logo;
        });
        const resolvedLogos = await Promise.all(prefetchPromises);
        resolvedGuide.visual = { ...guide.visual, logos: resolvedLogos };
      }

      const { pdf } = await import('@react-pdf/renderer');
      const { BrandGuidePdfDoc } = await import('./BrandGuidePdfDoc');
      
      const blob = await pdf(<BrandGuidePdfDoc guide={resolvedGuide} />).toBlob();
      
      // Trigger download
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${name}-brand-guidelines.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: 'PDF Exported', description: 'PDF downloaded successfully.' });
    } catch (e: any) {
      console.error('PDF export error:', e);
      toast({ title: 'Export Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  const handleExportDocx = async () => {
    if (!guide) return;
    setExportingDocx(true);
    try {
      const name = String(guide?.cover?.brand_name || 'brand').replace(/\s+/g, '-').toLowerCase();
      
      // 1. Prefetch logo image as ArrayBuffer if available
      let logoBuffer: ArrayBuffer | null = null;
      const logoUrl = guide.visual?.logos?.[0]?.image_url;
      if (logoUrl) {
        logoBuffer = await fetchImageAsArrayBuffer(logoUrl);
      }

      // 2. Generate DOCX
      const doc = await generateBrandGuideDocx(guide, logoBuffer);

      // 3. Packer to Blob
      const { Packer } = await import('docx');
      const blob = await Packer.toBlob(doc);

      // 4. Trigger download
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${name}-brand-guidelines.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: 'DOCX Exported', description: 'Word Document downloaded successfully.' });
    } catch (e: any) {
      console.error('DOCX export error:', e);
      toast({ title: 'Export Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setExportingDocx(false);
    }
  };

  const handleFetchDebugLogs = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('generate-brand-guide', {
        body: { debug_action: 'get_error_logs' }
      });
      if (error) throw error;
      setDebugLogs(data);
    } catch (err: any) {
      setDebugLogs({ error: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-4 border border-dashed border-destructive bg-destructive/10 text-xs rounded space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-destructive">Debug Mode: Edge Function Error Logs</span>
          <Button onClick={handleFetchDebugLogs} variant="destructive" size="sm" className="h-7 text-[10px]">
            Fetch Error Logs
          </Button>
        </div>
        {debugLogs && (
          <pre className="mt-2 p-2 bg-black text-green-400 overflow-auto max-h-60 text-[10px] font-mono whitespace-pre-wrap rounded">
            {JSON.stringify(debugLogs, null, 2)}
          </pre>
        )}
      </div>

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

        {/* Preferred Logo Concept selector */}
        {selectedProjectId && (
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">Preferred Visual Identity Concept</p>
            <Select value={selectedConceptId} onValueChange={setSelectedConceptId} disabled={loadingConcepts}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={loadingConcepts ? "Loading concepts..." : "Select a logo concept"} />
              </SelectTrigger>
              <SelectContent>
                {concepts.length === 0 && <SelectItem value="__none" disabled>No logo concepts found for this brand</SelectItem>}
                {concepts.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedConceptId && concepts.find(c => c.id === selectedConceptId)?.image_url && (
              <div className="mt-2 p-2 border border-border inline-flex items-center gap-3 bg-muted/20">
                <img
                  src={concepts.find(c => c.id === selectedConceptId)?.image_url || ''}
                  alt="Selected concept logo"
                  className="h-10 w-10 object-contain bg-white border border-border"
                />
                <span className="text-xs font-medium text-muted-foreground">
                  Active Concept: {concepts.find(c => c.id === selectedConceptId)?.title}
                </span>
              </div>
            )}
          </div>
        )}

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
                  onClick={() => setTemplate(t.id)}
                  className={`text-left border p-3 transition-colors ${active ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/40'}`}
                >
                  <p className="text-xs font-bold">{t.label}</p>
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


        <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
          <Button onClick={handleGenerate} disabled={loading || !selectedProjectId} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Generating...' : 'Generate Brand Guide'}
          </Button>
          {guide && !loading && (
            <Button onClick={handleGenerate} variant="secondary" className="gap-2">
              <Wand2 className="h-4 w-4" />
              Regenerate
            </Button>
          )}
          {guide && (
            <>
              <Button onClick={handleExport} disabled={exporting} variant="outline" className="gap-2">
                {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {exporting ? 'Exporting...' : 'Export PDF (Vector)'}
              </Button>
              <Button onClick={handleExportDocx} disabled={exportingDocx} variant="outline" className="gap-2">
                {exportingDocx ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                {exportingDocx ? 'Exporting...' : 'Export Word (DOCX)'}
              </Button>
            </>
          )}
        </div>
      </div>

      {guide && <GeneratedGuidePreview guide={guide} />}

      {/* Hidden PDF render target */}
      {guide && <div ref={guideRef} style={{ display: 'none' }}><ErrorBoundary fallback={null}><GuidePdfPages guide={guide} /></ErrorBoundary></div>}

    </div>
  );
}




/* ---------- Live template preview (mini A4 mock) ---------- */
function TemplatePreview({
  template, brandName, sections,
}: { template: TemplateId; brandName: string; sections: Set<SectionId> }) {
  const accent = template === 'magazine' ? '#e8472b' : '#0a0a0a';

  const sectionHeader = (label: string): React.CSSProperties =>
    template === 'minimal'
      ? { fontSize: '7px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#0a0a0a', fontWeight: 700, borderBottom: '1px solid #d4d4d4', paddingBottom: '4px', marginBottom: '10px' }
      : template === 'magazine'
      ? { fontSize: '7px', letterSpacing: '0.32em', textTransform: 'uppercase', color: '#fff', backgroundColor: accent, fontWeight: 900, padding: '5px 8px', marginBottom: '10px' }
      : { fontSize: '7px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#0a0a0a', fontWeight: 800, borderBottom: '1.5px solid #0a0a0a', paddingBottom: '4px', marginBottom: '10px' };

  // mini A4 landscape page (297x210 → ~240x170)
  const Page: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{
      width: '240px', height: '170px', backgroundColor: '#fff',
      boxShadow: '0 1px 0 rgba(0,0,0,0.08), 0 8px 24px -8px rgba(0,0,0,0.18)',
      padding: '12px 16px', boxSizing: 'border-box', overflow: 'hidden',
      fontFamily: 'Helvetica, Arial, sans-serif', color: '#0a0a0a',
      position: 'relative', flexShrink: 0,
    }}>{children}</div>
  );

  const dim = '#d4d4d4';
  const line = (w: string, c = dim, h = '3px', mt = '4px') => (
    <div style={{ width: w, height: h, backgroundColor: c, marginTop: mt }} />
  );

  return (
    <div className="border border-border bg-muted/30 p-4 overflow-x-auto">
      <div className="flex gap-4 min-w-min">
        {/* Cover */}
        <Page>
          <p style={{ fontSize: '6px', letterSpacing: '0.28em', textTransform: 'uppercase', color: '#8a8a8a', fontWeight: 700, margin: 0 }}>Brand Style Guide</p>
          <div style={{ height: template === 'magazine' ? '3px' : '1.5px', backgroundColor: accent, width: template === 'magazine' ? '36px' : '20px', margin: '6px 0 14px' }} />
          <div style={{ position: 'absolute', top: '50%', left: '16px', right: '16px', transform: 'translateY(-50%)' }}>
            <p style={{ fontSize: '20px', fontWeight: 900, margin: 0, letterSpacing: '-0.6px', lineHeight: 0.95 }}>
              {brandName.length > 14 ? brandName.slice(0, 14) + '…' : brandName}
            </p>
            <p style={{ fontSize: '7px', color: '#555', margin: '4px 0 0', fontWeight: 300 }}>Identity · Voice · Usage</p>
          </div>
          <div style={{ position: 'absolute', bottom: '14px', left: '16px', right: '16px', borderTop: '1px solid #e5e5e5', paddingTop: '6px', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '5px', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#999' }}>v1.0</span>
            <span style={{ fontSize: '5px', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#999' }}>01</span>
          </div>
        </Page>

        {/* Strategy */}
        {sections.has('strategy') && (
          <Page>
            <div style={sectionHeader('Strategy')}>Brand Strategy</div>
            {['Mission', 'Vision', 'Positioning'].map((l, i) => (
              <div key={i} style={{ marginBottom: '10px' }}>
                <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#999', fontWeight: 700, margin: 0 }}>{l}</p>
                {line('100%')}{line('92%')}{line('60%')}
              </div>
            ))}
          </Page>
        )}

        {/* Visual */}
        {sections.has('visual') && (
          <Page>
            <div style={sectionHeader('Visual')}>Visual Identity</div>
            <div style={{ width: '60px', height: '60px', border: '1px solid #ececec', backgroundColor: '#fafafa', marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '32px', height: '32px', backgroundColor: '#0a0a0a' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '4px', marginBottom: '8px' }}>
              <div style={{ aspectRatio: '1', backgroundColor: accent }} />
              <div style={{ aspectRatio: '1', backgroundColor: '#0a0a0a' }} />
              <div style={{ aspectRatio: '1', backgroundColor: '#888' }} />
              <div style={{ aspectRatio: '1', backgroundColor: '#e5e5e5' }} />
            </div>
            <p style={{ fontSize: '14px', fontWeight: 800, margin: '4px 0 0', letterSpacing: '-0.3px' }}>Aa</p>
            <p style={{ fontSize: '8px', fontWeight: 400, margin: 0 }}>Body sample</p>
          </Page>
        )}

        {/* Usage */}
        {sections.has('usage') && (
          <Page>
            <div style={sectionHeader('Usage')}>Usage Guidelines</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div style={{ border: '1px solid #ececec', padding: '6px' }}>
                <p style={{ fontSize: '5px', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', margin: 0, color: '#0a0a0a' }}>Do's</p>
                {line('100%', '#0a0a0a')}{line('80%', '#0a0a0a')}{line('70%', '#0a0a0a')}
              </div>
              <div style={{ border: '1px solid #ececec', padding: '6px', backgroundColor: '#fafafa' }}>
                <p style={{ fontSize: '5px', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', margin: 0, color: '#0a0a0a' }}>Don'ts</p>
                {line('100%')}{line('70%')}{line('85%')}
              </div>
            </div>
            <div style={{ marginTop: '10px' }}>
              <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#999', fontWeight: 700, margin: 0 }}>Clear Space</p>
              {line('100%')}{line('80%')}
            </div>
          </Page>
        )}

        {/* Voice */}
        {sections.has('voice') && (
          <Page>
            <div style={sectionHeader('Voice')}>Voice & Messaging</div>
            <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#999', fontWeight: 700, margin: 0 }}>Tagline</p>
            <p style={{ fontSize: '11px', fontWeight: 700, margin: '2px 0 10px', lineHeight: 1.2 }}>Bold words.<br/>Bigger ideas.</p>
            <p style={{ fontSize: '5px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#999', fontWeight: 700, margin: 0 }}>Elevator</p>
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
      <div className="border border-border bg-muted/30 p-4 overflow-x-auto" style={{ height: '300px' }}>
        <div className="flex gap-4" style={{ transform: 'scale(0.32)', transformOrigin: 'top left', width: 'max-content' }}>
          <ErrorBoundary>
            <GuidePdfPages guide={guide} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}

