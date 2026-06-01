import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Loader2, Sparkles, FileText, Wand2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SampleTrainer } from './SampleTrainer';
import { GuidePdfPages, type BrandGuideContent } from './BrandGuidePDF';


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

interface BrandGuideContent {
  cover?: { brand_name?: string; tagline?: string; version?: string; date?: string };
  template?: TemplateId;
// ... keep existing code (BrandGuideContent interface body)
  strategy?: {
    mission?: string; vision?: string; values?: string[];
    archetype_primary?: string; archetype_secondary?: string;
    positioning_statement?: string; audience?: string;
    tone_of_voice?: string[]; brand_personality?: string; brand_promise?: string;
  };
  visual?: {
    logo_overview?: string;
    logos?: { title?: string; description?: string; rationale?: string; image_url?: string | null }[];
    palette?: { name?: string; hex?: string; role?: string; psychology?: string }[];
    typography?: { display?: string; body?: string; scale?: string; rationale?: string };
    imagery_style?: string;
  };
  usage?: {
    logo_clear_space?: string; logo_min_size?: string;
    logo_dos?: string[]; logo_donts?: string[];
    color_usage_rules?: string; color_dos?: string[]; color_donts?: string[];
    typography_rules?: string;
  };
  voice?: {
    tagline?: string; elevator_pitch?: string;
    sample_headlines?: string[]; sample_body_copy?: string[];
    words_to_use?: string[]; words_to_avoid?: string[];
  };
}

interface BrandOption {
  project_id: string;
  brand_name: string;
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

export function BrandGuide({ projectId }: BrandGuideProps) {
  const initial = loadConfig();
  const [guide, setGuide] = useState<BrandGuideContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initial?.projectId || projectId);
  const [sections, setSections] = useState<Set<SectionId>>(
    new Set(initial?.sections?.length ? initial.sections : ['strategy', 'visual', 'usage', 'voice'])
  );
  const [template, setTemplate] = useState<TemplateId>(initial?.template || 'editorial');
  const guideRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Persist selections whenever they change
  useEffect(() => {
    saveConfig({ projectId: selectedProjectId, sections: Array.from(sections), template });
  }, [selectedProjectId, sections, template]);

  // Load all available brands (strategies)
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('strategies')
        .select('project_id, name, projects(name)')
        .not('project_id', 'is', null);
      const opts: BrandOption[] = (data || []).map((r: any) => ({
        project_id: r.project_id,
        brand_name: r.name || r.projects?.name || 'Untitled Brand',
      }));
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
      const { data, error } = await supabase.functions.invoke('generate-brand-guide', {
        body: {
          project_id: selectedProjectId,
          sections: Array.from(sections),
          template,
        },
      });
      if (error) throw error;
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
    if (!guideRef.current) return;
    setExporting(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: html2canvas } = await import('html2canvas');
      const el = guideRef.current;
      el.style.display = 'block';
      await new Promise(r => setTimeout(r, 300));

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const pages = Array.from(el.querySelectorAll<HTMLElement>('.pdf-page'));

      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvas(pages[i], {
          scale: 2, useCORS: true, allowTaint: true, backgroundColor: '#ffffff', logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        const imgH = (canvas.height * pageW) / canvas.width;
        if (i > 0) pdf.addPage();
        if (imgH <= pageH) {
          pdf.addImage(imgData, 'PNG', 0, 0, pageW, imgH);
        } else {
          let y = 0; let first = true;
          while (y < imgH) {
            if (!first) pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, -y, pageW, imgH);
            y += pageH; first = false;
          }
        }
      }
      el.style.display = 'none';
      const name = (guide?.cover?.brand_name || 'brand').replace(/\s+/g, '-').toLowerCase();
      pdf.save(`${name}-brand-style-guide.pdf`);
      toast({ title: 'Exported', description: 'PDF downloaded.' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Export Failed', description: e.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black tracking-tight">Brand Style Guide</h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          Comprehensive brand identity document
        </p>
      </div>

      <SampleTrainer projectId={selectedProjectId || projectId} />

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
            {loading ? 'Generating...' : guide ? 'Regenerate Guide' : 'Generate Brand Guide'}
          </Button>
          {guide && (
            <Button onClick={handleExport} disabled={exporting} variant="outline" className="gap-2">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {exporting ? 'Exporting...' : 'Download PDF'}
            </Button>
          )}
        </div>
      </div>

      {guide && <GuidePreview guide={guide} />}

      {/* Hidden PDF render target */}
      {guide && <div ref={guideRef} style={{ display: 'none' }}><GuidePdfPages guide={guide} /></div>}
    </div>
  );
}

/* ---------- On-screen preview (Swiss / B&W) ---------- */
function GuidePreview({ guide }: { guide: BrandGuideContent }) {
  const Sec: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <section className="border border-border p-6 space-y-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.32em] border-b border-foreground pb-2">{label}</div>
      {children}
    </section>
  );

  return (
    <div className="space-y-4">
      <Sec label="Cover">
        <h1 className="text-3xl font-black tracking-tight">{guide.cover?.brand_name || '—'}</h1>
        {guide.cover?.tagline && <p className="text-sm text-muted-foreground">{guide.cover.tagline}</p>}
        <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">v{guide.cover?.version} · {guide.cover?.date}</p>
      </Sec>

      {guide.strategy && (
        <Sec label="Brand Strategy">
          <Field label="Mission" v={guide.strategy.mission} />
          <Field label="Vision" v={guide.strategy.vision} />
          <Field label="Positioning" v={guide.strategy.positioning_statement} />
          <Field label="Audience" v={guide.strategy.audience} />
          <Field label="Brand Promise" v={guide.strategy.brand_promise} />
          <Field label="Personality" v={guide.strategy.brand_personality} />
          <ListField label="Values" items={guide.strategy.values} />
          <ListField label="Tone of Voice" items={guide.strategy.tone_of_voice} />
          <Field label="Archetype" v={[guide.strategy.archetype_primary, guide.strategy.archetype_secondary].filter(Boolean).join(' / ')} />
        </Sec>
      )}

      {guide.visual && (
        <Sec label="Visual Identity">
          {guide.visual.logo_overview && <p className="text-sm leading-relaxed">{guide.visual.logo_overview}</p>}
          {guide.visual.logos?.map((l, i) => (
            <div key={i} className="border border-border p-4 flex gap-4">
              <div className="w-24 h-24 bg-muted flex items-center justify-center shrink-0">
                {l.image_url ? <img src={l.image_url} alt={l.title} className="max-w-full max-h-full object-contain" /> : <span className="text-[10px] text-muted-foreground">No image</span>}
              </div>
              <div className="flex-1">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Logo {i + 1}</p>
                <h4 className="font-bold text-sm">{l.title}</h4>
                <p className="text-xs text-muted-foreground mt-1">{l.description}</p>
                {l.rationale && <p className="text-xs mt-2 italic">{l.rationale}</p>}
              </div>
            </div>
          ))}
          {guide.visual.palette && guide.visual.palette.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground mb-2">Palette</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {guide.visual.palette.map((c, i) => (
                  <div key={i}>
                    <div className="w-full aspect-square border border-border" style={{ backgroundColor: c.hex }} />
                    <p className="text-xs font-bold mt-1">{c.name}</p>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{c.role}</p>
                    <p className="text-[10px] font-mono">{c.hex?.toUpperCase()}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {guide.visual.typography && (
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">Typography</p>
              <p className="text-2xl font-black">{guide.visual.typography.display}</p>
              <p className="text-base">{guide.visual.typography.body}</p>
              {guide.visual.typography.rationale && <p className="text-xs text-muted-foreground">{guide.visual.typography.rationale}</p>}
            </div>
          )}
          <Field label="Imagery Style" v={guide.visual.imagery_style} />
        </Sec>
      )}

      {guide.usage && (
        <Sec label="Usage Guidelines">
          <Field label="Logo Clear Space" v={guide.usage.logo_clear_space} />
          <Field label="Logo Minimum Size" v={guide.usage.logo_min_size} />
          <ListField label="Logo Do's" items={guide.usage.logo_dos} />
          <ListField label="Logo Don'ts" items={guide.usage.logo_donts} />
          <Field label="Color Usage Rules" v={guide.usage.color_usage_rules} />
          <ListField label="Color Do's" items={guide.usage.color_dos} />
          <ListField label="Color Don'ts" items={guide.usage.color_donts} />
          <Field label="Typography Rules" v={guide.usage.typography_rules} />
        </Sec>
      )}

      {guide.voice && (
        <Sec label="Voice & Messaging">
          <Field label="Tagline" v={guide.voice.tagline} />
          <Field label="Elevator Pitch" v={guide.voice.elevator_pitch} />
          <ListField label="Sample Headlines" items={guide.voice.sample_headlines} />
          <ListField label="Sample Body Copy" items={guide.voice.sample_body_copy} />
          <ListField label="Words to Use" items={guide.voice.words_to_use} />
          <ListField label="Words to Avoid" items={guide.voice.words_to_avoid} />
        </Sec>
      )}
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

  // mini A4 page (210x297 mm @ ~0.6 → 126x178)
  const Page: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{
      width: '170px', height: '240px', backgroundColor: '#fff',
      boxShadow: '0 1px 0 rgba(0,0,0,0.08), 0 8px 24px -8px rgba(0,0,0,0.18)',
      padding: '14px 16px', boxSizing: 'border-box', overflow: 'hidden',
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


function Field({ label, v }: { label: string; v?: string }) {
  if (!v) return null;
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">{label}</p>
      <p className="text-sm leading-relaxed mt-0.5">{v}</p>
    </div>
  );
}

function ListField({ label, items }: { label: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground mb-1">{label}</p>
      <ul className="text-sm space-y-0.5">
        {items.map((it, i) => <li key={i} className="leading-relaxed">— {it}</li>)}
      </ul>
    </div>
  );
}

/* ---------- PDF pages (inline styles, A4) ---------- */
function GuidePdfPages({ guide }: { guide: BrandGuideContent }) {
  const tpl = guide.template || 'editorial';
  const accent = tpl === 'magazine' ? '#e8472b' : '#0a0a0a';
  const sectionStyle = tpl === 'minimal'
    ? { fontSize: '10px', letterSpacing: '0.32em', textTransform: 'uppercase' as const, color: '#0a0a0a', fontWeight: 700, borderBottom: '1px solid #d4d4d4', paddingBottom: '10px', marginBottom: '28px' }
    : tpl === 'magazine'
    ? { fontSize: '11px', letterSpacing: '0.34em', textTransform: 'uppercase' as const, color: '#fff', backgroundColor: accent, fontWeight: 900, padding: '12px 16px', marginBottom: '28px' }
    : { fontSize: '10px', letterSpacing: '0.32em', textTransform: 'uppercase' as const, color: '#0a0a0a', fontWeight: 800, borderBottom: '2px solid #0a0a0a', paddingBottom: '10px', marginBottom: '28px' };

  const S = {
    page: {
      width: '794px', minHeight: '1123px', padding: '64px 72px',
      boxSizing: 'border-box' as const, backgroundColor: '#ffffff',
      color: '#0a0a0a', fontFamily: 'Helvetica, Arial, sans-serif',
      position: 'relative' as const, pageBreakAfter: 'always' as const,
    },
    eyebrow: { fontSize: '9px', letterSpacing: '0.28em', textTransform: 'uppercase' as const, color: '#8a8a8a', fontWeight: 700, margin: 0 },
    section: sectionStyle,
    label: { fontSize: '8px', letterSpacing: '0.22em', textTransform: 'uppercase' as const, color: '#999', fontWeight: 700, marginBottom: '6px' },
    body: { fontSize: '11px', lineHeight: 1.65, color: '#2a2a2a', margin: 0 },
    footer: { position: 'absolute' as const, bottom: '32px', left: '72px', right: '72px', display: 'flex', justifyContent: 'space-between', fontSize: '8px', letterSpacing: '0.2em', textTransform: 'uppercase' as const, color: '#bbb' },
    accent,
  };

  const pages: React.ReactNode[] = [];
  const brand = guide.cover?.brand_name || 'Brand';

  const Footer = ({ n }: { n: number }) => (
    <div style={S.footer}><span>{brand} — Brand Style Guide</span><span>{String(n).padStart(2, '0')}</span></div>
  );

  const Row = ({ label, v }: { label: string; v?: string }) => v ? (
    <div style={{ marginBottom: '18px' }}>
      <p style={S.label}>{label}</p>
      <p style={S.body}>{v}</p>
    </div>
  ) : null;

  const List = ({ label, items }: { label: string; items?: string[] }) => items && items.length ? (
    <div style={{ marginBottom: '18px' }}>
      <p style={S.label}>{label}</p>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {items.map((it, i) => <li key={i} style={{ ...S.body, marginBottom: '4px' }}>— {it}</li>)}
      </ul>
    </div>
  ) : null;

  let p = 1;

  // COVER
  pages.push(
    <section key="cover" className="pdf-page" style={S.page}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: '995px' }}>
        <div>
          <p style={S.eyebrow}>Brand Style Guide</p>
          <div style={{ height: tpl === 'magazine' ? '6px' : '2px', backgroundColor: accent, width: tpl === 'magazine' ? '120px' : '64px', margin: '16px 0 32px' }} />

        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h1 style={{ fontSize: '72px', fontWeight: 900, margin: 0, letterSpacing: '-2.5px', lineHeight: 0.95 }}>{brand}</h1>
          {guide.cover?.tagline && <p style={{ fontSize: '18px', color: '#555', margin: '20px 0 0', fontWeight: 300 }}>{guide.cover.tagline}</p>}
        </div>
        <div style={{ borderTop: '1px solid #e5e5e5', paddingTop: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px' }}>
          <div><p style={S.label}>Document</p><p style={{ ...S.body, fontWeight: 600 }}>Brand Guide v{guide.cover?.version || '1.0'}</p></div>
          <div><p style={S.label}>Issued</p><p style={{ ...S.body, fontWeight: 600 }}>{guide.cover?.date || new Date().toISOString().slice(0, 10)}</p></div>
          <div><p style={S.label}>Prepared by</p><p style={{ ...S.body, fontWeight: 600 }}>BrandsAgent</p></div>
        </div>
      </div>
      <Footer n={p++} />
    </section>
  );

  // STRATEGY
  if (guide.strategy) {
    const s = guide.strategy;
    pages.push(
      <section key="strategy" className="pdf-page" style={S.page}>
        <div style={S.section}>Brand Strategy</div>
        <Row label="Mission" v={s.mission} />
        <Row label="Vision" v={s.vision} />
        <Row label="Positioning Statement" v={s.positioning_statement} />
        <Row label="Target Audience" v={s.audience} />
        <Row label="Brand Promise" v={s.brand_promise} />
        <Row label="Brand Personality" v={s.brand_personality} />
        <List label="Core Values" items={s.values} />
        <List label="Tone of Voice" items={s.tone_of_voice} />
        <Row label="Archetype" v={[s.archetype_primary, s.archetype_secondary].filter(Boolean).join(' / ')} />
        <Footer n={p++} />
      </section>
    );
  }

  // LOGOS
  if (guide.visual?.logos?.length) {
    guide.visual.logos.forEach((logo, i) => {
      pages.push(
        <section key={`logo-${i}`} className="pdf-page" style={S.page}>
          <div style={S.section}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Logo System — {String(i + 1).padStart(2, '0')}</span>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '36px', alignItems: 'center', marginBottom: '32px' }}>
            <div style={{ width: '260px', height: '260px', border: '1px solid #ececec', backgroundColor: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {logo.image_url ? <img src={logo.image_url} alt={logo.title} crossOrigin="anonymous" style={{ width: '88%', height: '88%', objectFit: 'contain' }} /> : <span style={{ fontSize: '10px', color: '#bbb' }}>No preview</span>}
            </div>
            <div>
              <p style={S.eyebrow}>Logo {String(i + 1).padStart(2, '0')}</p>
              <h2 style={{ fontSize: '36px', fontWeight: 800, margin: '8px 0 12px', letterSpacing: '-1px', lineHeight: 1.05 }}>{logo.title}</h2>
              <p style={{ fontSize: '12px', lineHeight: 1.6, color: '#3a3a3a', margin: 0 }}>{logo.description}</p>
            </div>
          </div>
          {logo.rationale && (
            <div style={{ backgroundColor: '#0a0a0a', color: '#fff', padding: '20px 24px' }}>
              <p style={{ ...S.label, color: '#888' }}>Design Rationale</p>
              <p style={{ fontSize: '12px', lineHeight: 1.65, margin: 0, color: '#f0f0f0', fontStyle: 'italic' }}>{logo.rationale}</p>
            </div>
          )}
          <Footer n={p++} />
        </section>
      );
    });
  }

  // PALETTE
  if (guide.visual?.palette?.length) {
    pages.push(
      <section key="palette" className="pdf-page" style={S.page}>
        <div style={S.section}>Color Palette</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(guide.visual.palette.length, 4)}, 1fr)`, gap: '20px' }}>
          {guide.visual.palette.map((c, i) => (
            <div key={i}>
              <div style={{ width: '100%', aspectRatio: '1', backgroundColor: c.hex, border: '1px solid #ececec', marginBottom: '14px' }} />
              <p style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 4px' }}>{c.name}</p>
              <p style={{ fontSize: '10px', color: '#999', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.18em' }}>{c.role}</p>
              <p style={{ fontSize: '10px', fontFamily: 'monospace', margin: 0, fontWeight: 700 }}>{c.hex?.toUpperCase()}</p>
              {c.psychology && <p style={{ fontSize: '10px', color: '#666', lineHeight: 1.55, marginTop: '8px' }}>{c.psychology}</p>}
            </div>
          ))}
        </div>
        <Footer n={p++} />
      </section>
    );
  }

  // TYPOGRAPHY
  if (guide.visual?.typography) {
    const t = guide.visual.typography;
    pages.push(
      <section key="type" className="pdf-page" style={S.page}>
        <div style={S.section}>Typography</div>
        <div style={{ borderBottom: '1px solid #ececec', paddingBottom: '28px', marginBottom: '28px' }}>
          <p style={S.label}>Display / Headings</p>
          <p style={{ fontSize: '56px', fontWeight: 800, margin: '8px 0 4px', letterSpacing: '-1.5px', lineHeight: 1 }}>{t.display}</p>
        </div>
        <div style={{ borderBottom: '1px solid #ececec', paddingBottom: '28px', marginBottom: '28px' }}>
          <p style={S.label}>Body / Reading</p>
          <p style={{ fontSize: '32px', fontWeight: 400, margin: '8px 0 4px', letterSpacing: '-0.3px', lineHeight: 1.15 }}>{t.body}</p>
        </div>
        {t.scale && <Row label="Scale" v={t.scale} />}
        {t.rationale && <Row label="Rationale" v={t.rationale} />}
        <Footer n={p++} />
      </section>
    );
  }

  // USAGE
  if (guide.usage) {
    const u = guide.usage;
    pages.push(
      <section key="usage" className="pdf-page" style={S.page}>
        <div style={S.section}>Usage Guidelines</div>
        <Row label="Logo Clear Space" v={u.logo_clear_space} />
        <Row label="Logo Minimum Size" v={u.logo_min_size} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
          <div style={{ border: '1px solid #ececec', padding: '16px' }}><List label="Logo Do's" items={u.logo_dos} /></div>
          <div style={{ border: '1px solid #ececec', padding: '16px', backgroundColor: '#fafafa' }}><List label="Logo Don'ts" items={u.logo_donts} /></div>
        </div>
        <Row label="Color Usage Rules" v={u.color_usage_rules} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
          <div style={{ border: '1px solid #ececec', padding: '16px' }}><List label="Color Do's" items={u.color_dos} /></div>
          <div style={{ border: '1px solid #ececec', padding: '16px', backgroundColor: '#fafafa' }}><List label="Color Don'ts" items={u.color_donts} /></div>
        </div>
        <Row label="Typography Rules" v={u.typography_rules} />
        <Footer n={p++} />
      </section>
    );
  }

  // VOICE
  if (guide.voice) {
    const v = guide.voice;
    pages.push(
      <section key="voice" className="pdf-page" style={S.page}>
        <div style={S.section}>Voice & Messaging</div>
        <Row label="Tagline" v={v.tagline} />
        <Row label="Elevator Pitch" v={v.elevator_pitch} />
        <List label="Sample Headlines" items={v.sample_headlines} />
        <List label="Sample Body Copy" items={v.sample_body_copy} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '20px' }}>
          <div style={{ border: '1px solid #ececec', padding: '16px' }}><List label="Words to Use" items={v.words_to_use} /></div>
          <div style={{ border: '1px solid #ececec', padding: '16px', backgroundColor: '#fafafa' }}><List label="Words to Avoid" items={v.words_to_avoid} /></div>
        </div>
        <Footer n={p++} />
      </section>
    );
  }

  return <>{pages}</>;
}
