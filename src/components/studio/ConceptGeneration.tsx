import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Palette, Type, Check, Loader2, ImageIcon, Target } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GenerationLoader } from './GenerationLoader';
import { StyleGuideExport } from './StyleGuideExport';
import type { DesignConcept, GeneratedVisuals, LoadingPhase } from './types';

interface ConceptGenerationProps {
  projectId: string;
  onSelectConcept: (concept: DesignConcept) => void;
}

interface StrategyOption {
  id: string;
  archetype_primary: string | null;
  archetype_secondary: string | null;
  vision: string | null;
  mission: string | null;
  audience: string | null;
}

export function ConceptGeneration({ projectId, onSelectConcept }: ConceptGenerationProps) {
  const [phase, setPhase] = useState<LoadingPhase>('idle');
  const [visuals, setVisuals] = useState<GeneratedVisuals | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [savedConcepts, setSavedConcepts] = useState<DesignConcept[]>([]);
  const [conceptImages, setConceptImages] = useState<Record<number, string>>({});
  const [generatingImages, setGeneratingImages] = useState<Record<number, boolean>>({});
  const [strategies, setStrategies] = useState<StrategyOption[]>([]);
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('');
  const [brandStrategy, setBrandStrategy] = useState<any>(null);
  const { toast } = useToast();

  // Load existing concepts
  useEffect(() => {
    const loadExisting = async () => {
      const { data } = await supabase
        .from('design_concepts')
        .select('*')
        .eq('project_id', projectId)
        .eq('type', 'logo')
        .order('created_at', { ascending: false });

      if (data && data.length > 0) {
        setSavedConcepts(data.map(d => ({
          id: d.id,
          title: d.title || '',
          description: d.description || '',
          rationale: d.rationale || '',
          image_url: d.image_url || undefined,
          status: d.status as 'draft' | 'selected',
        })));
      }
    };
    if (projectId) loadExisting();
  }, [projectId]);

  // Load all strategies for this project
  useEffect(() => {
    const loadStrategies = async () => {
      if (!projectId) return;
      const { data } = await supabase
        .from('strategies')
        .select('id, archetype_primary, archetype_secondary, vision, mission, audience')
        .eq('project_id', projectId)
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

      const { data, error } = await supabase.functions.invoke('generate-visuals', {
        body: { projectId, strategyId: selectedStrategyId || undefined },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setPhase('refining-palette');
      await delay(600);

      const generatedVisuals = data as GeneratedVisuals;
      setVisuals(generatedVisuals);
      setPhase('complete');

      // Auto-generate images for all concepts
      if (generatedVisuals.concepts) {
        generatedVisuals.concepts.forEach((concept, idx) => {
          generateConceptImage(concept, idx, generatedVisuals.palette, brandStrategy);
        });
      }

      // Save concepts to DB
      if (data?.concepts) {
        const rows = data.concepts.map((c: any) => ({
          project_id: projectId,
          type: 'logo',
          title: c.title,
          description: c.description,
          rationale: c.rationale,
          status: 'draft',
        }));
        await supabase.from('design_concepts').insert(rows);
      }
    } catch (e: any) {
      console.error('Generation error:', e);
      setPhase('error');
      toast({ title: 'Generation Failed', description: e.message, variant: 'destructive' });
    }
  };

  const generateConceptImage = async (concept: any, idx: number, palette: any[], strategy?: any, notifyOnError = false) => {
    setGeneratingImages(prev => ({ ...prev, [idx]: true }));
    try {
      const { data, error } = await supabase.functions.invoke('generate-logo-image', {
        body: { concept, palette, strategy: strategy || brandStrategy },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.image_url) {
        setConceptImages(prev => ({ ...prev, [idx]: data.image_url }));
      }
    } catch (e: any) {
      console.error(`Image gen failed for concept ${idx}:`, e);
      if (notifyOnError) {
        toast({
          title: 'Sketch generation failed',
          description: e?.message || 'Please check your Gemini image quota and try again.',
          variant: 'destructive',
        });
      }
    } finally {
      setGeneratingImages(prev => ({ ...prev, [idx]: false }));
    }
  };

  const handleSelect = async (idx: number) => {
    setSelectedIdx(idx);
    if (!visuals) return;

    const concept = visuals.concepts[idx];
    const imageUrl = conceptImages[idx];
    const designConcept: DesignConcept = {
      id: crypto.randomUUID(),
      title: concept.title,
      description: concept.description,
      rationale: concept.rationale,
      image_url: imageUrl,
      status: 'selected',
    };
    onSelectConcept(designConcept);
  };

  if (phase !== 'idle' && phase !== 'complete' && phase !== 'error') {
    return <GenerationLoader phase={phase} />;
  }

  const strategyLabel = (s: StrategyOption) => {
    const parts = [s.archetype_primary, s.archetype_secondary].filter(Boolean).join(' × ');
    return parts || s.vision?.substring(0, 40) || 'Strategy';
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
              <p className="text-sm font-bold">Generate Visual Identity</p>
              <p className="text-xs text-muted-foreground max-w-[280px]">
                The AI will analyze your brand strategy and training data to create 5 logo concepts, a color palette, and typography direction.
              </p>
            </div>
            <Button onClick={generate} className="gap-2" disabled={!brandStrategy && strategies.length === 0 ? false : false}>
              <Sparkles className="h-4 w-4" />
              Generate Concepts
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Concepts Grid */}
      {visuals && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Logo Concepts
            </h3>
            <div className="flex items-center gap-2">
              <StyleGuideExport visuals={visuals} conceptImages={conceptImages} />
              <Button variant="outline" size="sm" onClick={generate} className="gap-1.5 text-xs">
                <Sparkles className="h-3 w-3" />
                Regenerate
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            {visuals.concepts.map((concept, idx) => (
              <Card
                key={idx}
                className={`cursor-pointer transition-all ${
                  selectedIdx === idx ? 'ring-2 ring-foreground' : 'hover:border-foreground/50'
                }`}
                onClick={() => handleSelect(idx)}
              >
                <CardContent className="p-4 space-y-3">
                  {/* Logo Image */}
                  <div className="w-full aspect-square bg-muted border border-border flex items-center justify-center overflow-hidden">
                    {generatingImages[idx] ? (
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        <span className="text-[10px] text-muted-foreground">Generating sketch...</span>
                      </div>
                    ) : conceptImages[idx] ? (
                      <img src={conceptImages[idx]} alt={concept.title} className="w-full h-full object-contain" />
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <ImageIcon className="h-8 w-8 text-muted-foreground" strokeWidth={1} />
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[10px]"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (visuals) generateConceptImage(concept, idx, visuals.palette, undefined, true);
                          }}
                        >
                          Generate Sketch
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[9px]">{concept.logo_type}</Badge>
                        <span className="text-sm font-bold">{concept.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{concept.description}</p>
                    </div>
                    {selectedIdx === idx && (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground">
                        <Check className="h-3 w-3 text-background" />
                      </div>
                    )}
                  </div>
                  <div className="border-t border-border pt-2">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">
                      Strategic Rationale
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{concept.rationale}</p>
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
              <div className="flex gap-2">
                {visuals.palette.map((color, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                    <div
                      className="w-full aspect-square border border-border"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="text-[8px] font-mono text-muted-foreground uppercase">{color.hex}</span>
                    <span className="text-[8px] text-muted-foreground text-center leading-tight">{color.role}</span>
                  </div>
                ))}
              </div>
              {/* Color psychology notes */}
              <div className="space-y-1.5 pt-1">
                {visuals.palette.map((color, i) => (
                  (color as any).psychology && (
                    <div key={i} className="flex gap-2 items-start">
                      <div className="w-3 h-3 shrink-0 mt-0.5 border border-border" style={{ backgroundColor: color.hex }} />
                      <p className="text-[9px] text-muted-foreground leading-relaxed">{(color as any).psychology}</p>
                    </div>
                  )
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

      {/* Previously saved concepts (compact dropdown) */}
      {!visuals && savedConcepts.length > 0 && (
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
          <Select onValueChange={(id) => {
            const c = savedConcepts.find(sc => sc.id === id);
            if (c) onSelectConcept(c);
          }}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={`${savedConcepts.length} saved concept${savedConcepts.length > 1 ? 's' : ''} — select to edit`} />
            </SelectTrigger>
            <SelectContent>
              {savedConcepts.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  <div className="flex flex-col">
                    <span className="font-semibold">{c.title}</span>
                    <span className="text-muted-foreground truncate max-w-[250px]">{c.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
    </div>
  );
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
