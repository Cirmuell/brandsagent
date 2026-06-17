import React, { useState, useEffect } from 'react';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Palette, Type, Loader2, Target, ChevronDown, ChevronUp, ArrowLeft, Trash2, Upload, Eye, ImagePlus, Grid3X3 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GenerationLoader } from './GenerationLoader';
import { StyleGuideExport } from './StyleGuideExport';
import { LogoAnalysisView } from './LogoAnalysisView';
import type { GeneratedVisuals, LoadingPhase } from './types';

interface ConceptGenerationProps {
  projectId: string;
}

interface SavedConcept {
  id: string;
  title: string;
  description: string;
  rationale: string;
  status: string;
  project_id: string;
  colors?: any;
  typography?: any;
  vector_data?: any;
  image_url?: string | null;
  type: string;
  created_at: string;
}

interface StrategyOption {
  id: string;
  name: string | null;
  archetype_primary: string | null;
  archetype_secondary: string | null;
  vision: string | null;
  mission: string | null;
  audience: string | null;
}

interface BatchGroup {
  batchKey: string;
  batchLabel: string;
  concepts: SavedConcept[];
}

export function ConceptGeneration({ projectId }: ConceptGenerationProps) {
  const [phase, setPhase] = useState<LoadingPhase>('idle');
  const [visuals, setVisuals] = useState<GeneratedVisuals | null>(null);
  const [savedConcepts, setSavedConcepts] = useState<SavedConcept[]>([]);
  const [batchGroups, setBatchGroups] = useState<BatchGroup[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [selectedConcept, setSelectedConcept] = useState<SavedConcept | null>(null);
  const [strategies, setStrategies] = useState<StrategyOption[]>([]);
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('');
  const [brandStrategy, setBrandStrategy] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [analyzingLogo, setAnalyzingLogo] = useState(false);
  const [generatingLogoFor, setGeneratingLogoFor] = useState<string | null>(null);
  const [generatingIconsFor, setGeneratingIconsFor] = useState<string | null>(null);
  const [iconsResult, setIconsResult] = useState<Record<string, string>>({});
  const { toast } = useToast();

  // Load existing concepts
  useEffect(() => {
    loadConcepts();
  }, [projectId]);

  const loadConcepts = async () => {
    const { data: concepts } = await supabase
      .from('design_concepts')
      .select('*')
      .eq('type', 'logo')
      .order('created_at', { ascending: false });

    if (!concepts || concepts.length === 0) {
      setSavedConcepts([]);
      setBatchGroups([]);
      return;
    }
    setSavedConcepts(concepts as SavedConcept[]);

    // Group by batch
    const sorted = [...concepts].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const batches: BatchGroup[] = [];
    let currentBatch: SavedConcept[] = [];
    let batchStart = 0;

    for (const c of sorted) {
      const ts = new Date(c.created_at).getTime();
      if (currentBatch.length === 0) {
        batchStart = ts;
        currentBatch.push(c as SavedConcept);
      } else if (ts - batchStart < 60000) {
        currentBatch.push(c as SavedConcept);
      } else {
        batches.push({
          batchKey: String(batchStart),
          batchLabel: `Batch — ${new Date(batchStart).toLocaleDateString()} ${new Date(batchStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          concepts: currentBatch.reverse(),
        });
        batchStart = ts;
        currentBatch = [c as SavedConcept];
      }
    }
    if (currentBatch.length > 0) {
      batches.push({
        batchKey: String(batchStart),
        batchLabel: `Batch — ${new Date(batchStart).toLocaleDateString()} ${new Date(batchStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        concepts: currentBatch.reverse(),
      });
    }

    setBatchGroups(batches.reverse());
    if (batches.length > 0) {
      setExpandedGroups({ [batches[0].batchKey]: true });
    }
  };

  // Load strategies
  useEffect(() => {
    const loadStrategies = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('id, name, archetype_primary, archetype_secondary, vision, mission, audience')
        .order('updated_at', { ascending: false });
      if (data && data.length > 0) {
        setStrategies(data);
        setSelectedStrategyId(data[0].id);
        setBrandStrategy(data[0]);
      }
    };
    loadStrategies();
  }, [projectId]);

  const handleStrategyChange = async (id: string) => {
    setSelectedStrategyId(id);
    const { data } = await supabase.from('strategies').select('*').eq('id', id).maybeSingle();
    if (data) setBrandStrategy(data);
  };

  const generate = async () => {
    setPhase('fetching-strategy');
    try {
      await delay(800);
      setPhase('consulting-knowledge');
      await delay(1000);
      setPhase('sketching-concepts');

      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-visuals', {
        body: { projectId, strategyId: selectedStrategyId || undefined, ...(customProvider || {}) },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setPhase('refining-palette');
      await delay(600);

      setVisuals(data as GeneratedVisuals);
      setPhase('complete');

      // Save concepts with full metadata
      if (data?.concepts) {
        const rows = data.concepts.map((c: any) => ({
          project_id: projectId,
          type: 'logo',
          title: c.title,
          description: c.description,
          rationale: c.rationale,
          status: 'draft',
          colors: data.palette || [],
          typography: data.typography || {},
          vector_data: {
            logo_type: c.logo_type,
            shape_psychology: c.shape_psychology,
            visual_elements: c.visual_elements,
            psychological_impact: c.psychological_impact,
            use_cases: c.use_cases,
          },
        }));
        await supabase.from('design_concepts').insert(rows);
        await loadConcepts();
      }
    } catch (e: any) {
      console.error('Generation error:', e);
      setPhase('error');
      toast({ title: 'Generation Failed', description: e.message, variant: 'destructive' });
    }
  };

  const deleteBatch = async (batchKey: string, concepts: SavedConcept[], e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(batchKey);
    const ids = concepts.map(c => c.id);
    const { error } = await supabase.from('design_concepts').delete().in('id', ids);
    if (error) {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Batch Deleted', description: `${ids.length} concepts removed.` });
      if (selectedConcept && ids.includes(selectedConcept.id)) setSelectedConcept(null);
      await loadConcepts();
    }
    setDeletingId(null);
  };

  const handleLogoUpload = async (conceptId: string, file: File) => {
    setUploadingFor(conceptId);
    try {
      const filePath = `logos/${conceptId}/${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage.from('training_files').upload(filePath, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filePath);

      // Update concept with image
      await supabase.from('design_concepts').update({ image_url: publicUrl }).eq('id', conceptId);

      // Trigger analysis
      setAnalyzingLogo(true);
      const { data: analysis, error } = await supabase.functions.invoke('analyze-logo', {
        body: { conceptId, imageUrl: publicUrl, projectId },
      });

      if (error) throw error;
      if (analysis?.error) throw new Error(analysis.error);

      setAnalysisResult(analysis);
      
      // Refresh concept data
      const { data: updated } = await supabase.from('design_concepts').select('*').eq('id', conceptId).maybeSingle();
      if (updated) setSelectedConcept(updated as SavedConcept);
      await loadConcepts();

      toast({ title: 'Logo Analyzed', description: 'AI analysis complete.' });
    } catch (err: any) {
      console.error('Upload/analysis error:', err);
      toast({ title: 'Analysis Failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploadingFor(null);
      setAnalyzingLogo(false);
    }
  };

  const generateLogoImage = async (concept: SavedConcept) => {
    setGeneratingLogoFor(concept.id);
    try {
      const colors = Array.isArray(concept.colors) ? concept.colors : [];
      const { data, error } = await supabase.functions.invoke('generate-logo-image', {
        body: {
          concept: {
            title: concept.title,
            description: concept.description,
            rationale: concept.rationale,
            logo_type: concept.vector_data?.logo_type,
          },
          palette: colors,
          strategy: brandStrategy,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.image_url) {
        await supabase.from('design_concepts').update({ image_url: data.image_url }).eq('id', concept.id);
        const { data: updated } = await supabase.from('design_concepts').select('*').eq('id', concept.id).maybeSingle();
        if (updated && selectedConcept?.id === concept.id) setSelectedConcept(updated as SavedConcept);
        await loadConcepts();
        toast({ title: 'Logo Generated', description: `Logo image created for "${concept.title}".` });
      }
    } catch (err: any) {
      toast({ title: 'Generation Failed', description: err.message, variant: 'destructive' });
    } finally {
      setGeneratingLogoFor(null);
    }
  };

  const generateIcons = async (concept: SavedConcept) => {
    setGeneratingIconsFor(concept.id);
    try {
      const colors = Array.isArray(concept.colors) ? concept.colors : [];
      const { data, error } = await supabase.functions.invoke('generate-icons', {
        body: {
          concept: {
            title: concept.title,
            description: concept.description,
            rationale: concept.rationale,
            logo_type: concept.vector_data?.logo_type,
          },
          palette: colors,
          strategy: brandStrategy,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.image_url) {
        setIconsResult(prev => ({ ...prev, [concept.id]: data.image_url }));
        // Store in vector_data
        const existingData = concept.vector_data || {};
        await supabase.from('design_concepts').update({
          vector_data: { ...existingData, icons_url: data.image_url },
        }).eq('id', concept.id);
        await loadConcepts();
        toast({ title: 'Icons Generated', description: `Custom iconography created for "${concept.title}".` });
      }
    } catch (err: any) {
      toast({ title: 'Icon Generation Failed', description: err.message, variant: 'destructive' });
    } finally {
      setGeneratingIconsFor(null);
    }
  };

  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Dynamically load Google Fonts for the selected concept
  useEffect(() => {
    if (selectedConcept && selectedConcept.typography) {
      const typo = selectedConcept.typography as any;
      if (typo.display || typo.body) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        const displayFont = typo.display ? typo.display.replace(/ /g, '+') : '';
        const bodyFont = typo.body ? typo.body.replace(/ /g, '+') : '';
        const displayWeight = typo.display_weight || '800';
        const bodyWeight = typo.body_weight || '400';
        
        let familyStr = `family=${displayFont}:wght@${displayWeight}`;
        if (bodyFont && bodyFont !== displayFont) {
          familyStr += `&family=${bodyFont}:wght@${bodyWeight}`;
        } else if (bodyFont === displayFont && bodyWeight !== displayWeight) {
          familyStr = `family=${displayFont}:wght@${bodyWeight};${displayWeight}`;
        }
        
        link.href = `https://fonts.googleapis.com/css2?${familyStr}&display=swap`;
        document.head.appendChild(link);
        return () => {
          document.head.removeChild(link);
        };
      }
    }
  }, [selectedConcept]);

  if (phase !== 'idle' && phase !== 'complete' && phase !== 'error') {
    return <GenerationLoader phase={phase} />;
  }

  // Logo analysis view
  if (analysisResult && selectedConcept) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setAnalysisResult(null)} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Concept
        </Button>
        <LogoAnalysisView analysis={analysisResult} concept={selectedConcept} />
      </div>
    );
  }

  // Concept detail view
  if (selectedConcept) {
    const meta = selectedConcept.vector_data || {};
    const colors = selectedConcept.colors as any[] || [];
    const typo = selectedConcept.typography as any || {};
    const existingAnalysis = meta?.analysis;

    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedConcept(null)} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Concepts
        </Button>
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {meta.logo_type && <Badge variant="outline" className="text-[9px]">{meta.logo_type}</Badge>}
                  <h3 className="text-lg font-black tracking-tight">{selectedConcept.title}</h3>
                </div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Concept Detail</p>
              </div>
              <Badge variant={selectedConcept.status === 'selected' ? 'default' : 'outline'}>
                {selectedConcept.status}
              </Badge>
            </div>

            {/* Uploaded Logo Image */}
            {selectedConcept.image_url && (
              <div className="border border-border rounded-sm p-4 flex justify-center bg-muted/20">
                <img src={selectedConcept.image_url} alt={selectedConcept.title || 'Logo'} className="max-h-40 object-contain" />
              </div>
            )}

            {/* Description */}
            <div>
              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Description</p>
              <p className="text-sm leading-relaxed">{selectedConcept.description}</p>
            </div>

            {/* Strategic Rationale */}
            <div className="border-t border-border pt-3">
              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Strategic Rationale</p>
              <p className="text-sm text-muted-foreground leading-relaxed">{selectedConcept.rationale}</p>
            </div>

            {/* Visual Elements */}
            {meta.visual_elements && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Visual Elements</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{meta.visual_elements}</p>
              </div>
            )}

            {/* Shape Psychology */}
            {meta.shape_psychology && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Shape Psychology</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{meta.shape_psychology}</p>
              </div>
            )}

            {meta.psychological_impact && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Psychological Impact</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{meta.psychological_impact}</p>
              </div>
            )}

            {/* Best Use Cases */}
            {meta.use_cases && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Best Use Cases</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{meta.use_cases}</p>
              </div>
            )}

            {/* Recommended Palette */}
            {Array.isArray(colors) && colors.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2 flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5" /> Recommended Palette
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
                  {colors.map((color: any, i: number) => (
                    <div key={i} className="flex flex-col gap-1.5 p-2 rounded-md border border-border bg-card hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => {
                      navigator.clipboard.writeText(color.hex);
                      toast({ title: 'Copied', description: `${color.hex} copied to clipboard.` });
                    }}>
                      <div className="w-full aspect-square rounded-sm shadow-sm" style={{ backgroundColor: color.hex }} />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold truncate" title={color.name}>{color.name}</span>
                        <span className="text-[9px] text-muted-foreground uppercase">{color.role}</span>
                        <span className="text-[10px] font-mono mt-1">{color.hex}</span>
                        {color.rgb && <span className="text-[8px] font-mono text-muted-foreground">{color.rgb}</span>}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  {colors.map((color: any, i: number) => (
                    <div key={i} className="flex gap-2 items-start">
                      <div className="w-3 h-3 shrink-0 mt-0.5 border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                      <div>
                        <span className="text-[9px] font-bold">{color.name}</span>
                        <p className="text-[9px] text-muted-foreground leading-relaxed">{color.psychology || `${color.role} color`}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Typography Direction */}
            {typo.display && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-3 flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5" /> Typography Direction
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                  <div className="space-y-1 p-3 rounded-md border border-border bg-card">
                    <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Display / Headings</p>
                    <p className="text-xl font-bold truncate" style={{ fontFamily: `"${typo.display}", sans-serif`, fontWeight: typo.display_weight ? parseInt(typo.display_weight) || 800 : 800 }}>{typo.display}</p>
                    <p className="text-[10px] text-muted-foreground">Weight: {typo.display_weight || 'Bold'}</p>
                  </div>
                  <div className="space-y-1 p-3 rounded-md border border-border bg-card">
                    <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Body / Reading</p>
                    <p className="text-lg truncate" style={{ fontFamily: `"${typo.body}", sans-serif`, fontWeight: typo.body_weight ? parseInt(typo.body_weight) || 400 : 400 }}>{typo.body}</p>
                    <p className="text-[10px] text-muted-foreground">Weight: {typo.body_weight || 'Regular'}</p>
                  </div>
                </div>
                {typo.tracking && (
                  <p className="text-[10px] text-muted-foreground mb-2"><strong className="text-foreground">Recommended Tracking:</strong> {typo.tracking}</p>
                )}
                {typo.hierarchy_example && (
                  <div className="p-4 rounded-md border border-border bg-muted/20 mb-3">
                    <h1 style={{ fontFamily: `"${typo.display}", sans-serif`, fontSize: '24px', margin: '0 0 8px', fontWeight: typo.display_weight ? parseInt(typo.display_weight) || 800 : 800 }}>{typo.hierarchy_example}</h1>
                    <p style={{ fontFamily: `"${typo.body}", sans-serif`, fontSize: '13px', margin: 0, lineHeight: 1.6, color: 'hsl(var(--foreground))' }}>This paragraph demonstrates how the body copy flows beneath the main heading. It shows the balance and contrast between the chosen typefaces.</p>
                  </div>
                )}
                {typo.rationale && (
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{typo.rationale}</p>
                )}
              </div>
            )}

            {/* Logo Generation + Iconography + Upload Actions */}
            <div className="border-t border-border pt-4 space-y-3">
              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Actions</p>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Generate Logo Image */}
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => generateLogoImage(selectedConcept)}
                  disabled={generatingLogoFor === selectedConcept.id}
                >
                  {generatingLogoFor === selectedConcept.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3 w-3" />
                  )}
                  {generatingLogoFor === selectedConcept.id ? 'Generating...' : 'Generate Logo Image'}
                </Button>

                {/* Generate Iconography */}
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => generateIcons(selectedConcept)}
                  disabled={generatingIconsFor === selectedConcept.id}
                >
                  {generatingIconsFor === selectedConcept.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Grid3X3 className="h-3 w-3" />
                  )}
                  {generatingIconsFor === selectedConcept.id ? 'Generating...' : 'Generate Icons'}
                </Button>

                {/* Upload for Analysis */}
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleLogoUpload(selectedConcept.id, file);
                    }}
                  />
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs pointer-events-none" asChild>
                    <span>
                      {uploadingFor === selectedConcept.id || analyzingLogo ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      {analyzingLogo ? 'Analyzing...' : 'Upload for Analysis'}
                    </span>
                  </Button>
                </label>

                {existingAnalysis && (
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setAnalysisResult(existingAnalysis)}>
                    <Eye className="h-3 w-3" /> View Analysis
                  </Button>
                )}
              </div>
              <p className="text-[9px] text-muted-foreground">
                Generate a logo image or custom icon set based on this concept, or upload your own design for AI analysis.
              </p>
            </div>

            {/* Generated Icons */}
            {(iconsResult[selectedConcept.id] || meta.icons_url) && (
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2 flex items-center gap-1.5">
                  <Grid3X3 className="h-3.5 w-3.5" /> Brand Iconography
                </p>
                <div className="border border-border rounded-sm p-3 bg-muted/20">
                  <img
                    src={iconsResult[selectedConcept.id] || meta.icons_url}
                    alt="Brand icons"
                    className="w-full object-contain"
                  />
                </div>
              </div>
            )}

            {/* Created */}
            <div className="border-t border-border pt-3">
              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Created</p>
              <p className="text-xs text-muted-foreground">{new Date(selectedConcept.created_at).toLocaleDateString()}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const strategyLabel = (s: StrategyOption) => {
    if (s.name) return s.name;
    const parts: string[] = [];
    if (s.archetype_primary) parts.push(s.archetype_primary);
    if (s.archetype_secondary) parts.push(s.archetype_secondary);
    const archLabel = parts.length > 0 ? parts.join(' × ') : '';
    const visionSnippet = s.vision?.substring(0, 50) || '';
    if (archLabel && visionSnippet) return `${archLabel} — ${visionSnippet}`;
    return archLabel || visionSnippet || 'Untitled Strategy';
  };

  return (
    <div className="space-y-6">
      {/* Strategy Selector */}
      {strategies.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Target className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
              <div className="flex-1">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">
                  Generate concepts for strategy
                </p>
                <Select value={selectedStrategyId} onValueChange={handleStrategyChange}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select brand strategy..." />
                  </SelectTrigger>
                  <SelectContent>
                    {strategies.map(s => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">
                        {strategyLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {brandStrategy && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {brandStrategy.archetype_primary && (
                  <Badge variant="secondary" className="text-[9px]">{brandStrategy.archetype_primary}</Badge>
                )}
                {brandStrategy.archetype_secondary && (
                  <Badge variant="outline" className="text-[9px]">{brandStrategy.archetype_secondary}</Badge>
                )}
                {brandStrategy.audience && (
                  <span className="text-[9px] text-muted-foreground">→ {brandStrategy.audience?.substring(0, 50)}</span>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Generate Button */}
      {!visuals && savedConcepts.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-4">
            <Sparkles className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <div className="text-center space-y-1">
              <p className="text-sm font-bold">Generate Logo Concepts</p>
              <p className="text-xs text-muted-foreground max-w-[280px]">
                The AI will analyze your brand strategy and training data to create detailed logo concepts, a color palette, and typography direction.
              </p>
            </div>
            <Button onClick={generate} className="gap-2">
              <Sparkles className="h-4 w-4" />
              Generate Concepts
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Generated Concepts (fresh generation) */}
      {visuals && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Logo Concepts
            </h3>
            <div className="flex items-center gap-2">
              <StyleGuideExport visuals={visuals} conceptImages={{}} projectName={brandStrategy ? strategyLabel(brandStrategy) : 'Brand'} />
              <Button variant="outline" size="sm" onClick={generate} className="gap-1.5 text-xs">
                <Sparkles className="h-3 w-3" />
                Regenerate
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            {visuals.concepts.map((concept, idx) => (
              <Card key={idx} className="hover:border-foreground/50 transition-all">
                <CardContent className="p-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[9px]">{concept.logo_type}</Badge>
                      <span className="text-sm font-bold">{concept.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{concept.description}</p>
                  </div>
                  <div className="border-t border-border pt-2 space-y-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Strategic Rationale</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{concept.rationale}</p>
                    </div>
                    {concept.visual_elements && (
                      <div>
                        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Visual Elements</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{concept.visual_elements}</p>
                      </div>
                    )}
                    {concept.psychological_impact && (
                      <div>
                        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Psychological Impact</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{concept.psychological_impact}</p>
                      </div>
                    )}
                    {concept.use_cases && (
                      <div>
                        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Best Use Cases</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{concept.use_cases}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Color Palette */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <Palette className="h-4 w-4" strokeWidth={1.5} />
                Recommended Palette
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-5 gap-2">
                {visuals.palette.map((color, i) => (
                  <div key={i} className="flex flex-col items-center gap-1.5">
                    <div className="w-full aspect-square border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                    <span className="text-[8px] font-mono text-muted-foreground uppercase">{color.hex}</span>
                    <span className="text-[8px] text-muted-foreground text-center leading-tight">{color.role}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2 pt-2 border-t border-border">
                {visuals.palette.map((color, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <div className="w-3 h-3 shrink-0 mt-0.5 border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                    <div>
                      <span className="text-[9px] font-bold">{color.name}</span>
                      <p className="text-[9px] text-muted-foreground leading-relaxed">{(color as any).psychology || `${color.role} color`}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Typography */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <Type className="h-4 w-4" strokeWidth={1.5} />
                Typography Direction
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Display</p>
                  <p className="text-lg font-bold">{visuals.typography.display}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Body</p>
                  <p className="text-lg">{visuals.typography.body}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground border-t border-border pt-2">
                {visuals.typography.rationale}
              </p>
            </CardContent>
          </Card>
        </>
      )}

      {/* Saved Concepts grouped by batch */}
      {!visuals && batchGroups.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Saved Concepts
            </h3>
            <Button variant="outline" size="sm" onClick={generate} className="gap-1.5 text-xs">
              <Sparkles className="h-3 w-3" />
              Generate New
            </Button>
          </div>

          <div className="space-y-2">
            {batchGroups.map((group) => (
              <Card key={group.batchKey}>
                <CardContent className="p-0">
                   <button
                    onClick={() => toggleGroup(group.batchKey)}
                    className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors overflow-hidden"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="text-xs font-bold">{group.batchLabel}</span>
                      <Badge variant="secondary" className="text-[9px]">{group.concepts.length}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-muted-foreground hover:text-destructive mr-1"
                      onClick={(e) => deleteBatch(group.batchKey, group.concepts, e)}
                      disabled={deletingId === group.batchKey}
                    >
                      {deletingId === group.batchKey ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </Button>
                    {expandedGroups[group.batchKey] ? (
                      <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </button>
                  {expandedGroups[group.batchKey] && (
                    <div className="border-t border-border">
                      {group.concepts.map((c) => (
                         <div
                           key={c.id}
                           className="flex items-center px-3 py-2 hover:bg-muted/30 transition-colors border-b border-border last:border-0"
                         >
                           <button
                             onClick={() => setSelectedConcept(c)}
                             className="flex-1 min-w-0 text-left"
                           >
                             <div className="flex items-center gap-1.5 min-w-0">
                               {c.vector_data?.logo_type && (
                                 <Badge variant="outline" className="text-[8px] px-1 py-0 shrink-0">{c.vector_data.logo_type}</Badge>
                               )}
                               <p className="text-xs font-semibold truncate">{c.title}</p>
                               {c.image_url && <Badge variant="secondary" className="text-[7px] px-1 py-0 shrink-0">IMG</Badge>}
                             </div>
                             <p className="text-[10px] text-muted-foreground truncate">{c.description}</p>
                           </button>
                           <Button
                             variant="ghost"
                             size="sm"
                             className="h-7 px-1.5 shrink-0 ml-1"
                             onClick={(e) => { e.stopPropagation(); generateLogoImage(c); }}
                             disabled={generatingLogoFor === c.id}
                             title="Generate logo image"
                           >
                             {generatingLogoFor === c.id ? (
                               <Loader2 className="h-3 w-3 animate-spin" />
                             ) : (
                               <ImagePlus className="h-3 w-3" />
                             )}
                           </Button>
                         </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
