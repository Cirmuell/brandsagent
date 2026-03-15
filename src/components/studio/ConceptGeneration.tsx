import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Palette, Type, Loader2, Target, ChevronDown, ChevronUp, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GenerationLoader } from './GenerationLoader';
import { StyleGuideExport } from './StyleGuideExport';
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
  type: string;
  created_at: string;
}

interface StrategyOption {
  id: string;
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
  const { toast } = useToast();

  // Load existing concepts grouped by project
  useEffect(() => {
    const loadExisting = async () => {
      const { data: concepts } = await supabase
        .from('design_concepts')
        .select('*')
        .eq('type', 'logo')
        .order('created_at', { ascending: false });

      if (!concepts || concepts.length === 0) return;
      setSavedConcepts(concepts as SavedConcept[]);

      // Group by batch: concepts created within 60 seconds of each other belong to the same batch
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
      // Auto-expand the latest batch
      if (batches.length > 0) {
        setExpandedGroups({ [batches[0].batchKey]: true });
      }
    };
    loadExisting();
  }, [projectId]);

  // Load strategies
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

      setVisuals(data as GeneratedVisuals);
      setPhase('complete');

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

  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  if (phase !== 'idle' && phase !== 'complete' && phase !== 'error') {
    return <GenerationLoader phase={phase} />;
  }

  // Concept detail view
  if (selectedConcept) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedConcept(null)} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Concepts
        </Button>
        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <h3 className="text-lg font-black tracking-tight">{selectedConcept.title}</h3>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">Concept Detail</p>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Description</p>
                <p className="text-sm leading-relaxed">{selectedConcept.description}</p>
              </div>
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Strategic Rationale</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{selectedConcept.rationale}</p>
              </div>
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Status</p>
                <Badge variant={selectedConcept.status === 'selected' ? 'default' : 'outline'}>
                  {selectedConcept.status}
                </Badge>
              </div>
              <div className="border-t border-border pt-3">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Created</p>
                <p className="text-xs text-muted-foreground">{new Date(selectedConcept.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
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

      {/* Generated Concepts */}
      {visuals && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Logo Concepts
            </h3>
            <div className="flex items-center gap-2">
              <StyleGuideExport visuals={visuals} conceptImages={{}} />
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

                  {/* Detailed breakdown */}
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
                    <div
                      className="w-full aspect-square border border-border rounded-sm"
                      style={{ backgroundColor: color.hex }}
                    />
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

      {/* Saved Concepts grouped by project */}
      {!visuals && projectGroups.length > 0 && (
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
            {projectGroups.map((group) => (
              <Card key={group.projectId}>
                <CardContent className="p-0">
                  <button
                    onClick={() => toggleGroup(group.projectId)}
                    className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">{group.projectName}</span>
                      <Badge variant="secondary" className="text-[9px]">{group.concepts.length}</Badge>
                    </div>
                    {expandedGroups[group.projectId] ? (
                      <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </button>
                  {expandedGroups[group.projectId] && (
                    <div className="border-t border-border">
                      {group.concepts.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setSelectedConcept(c)}
                          className="w-full text-left px-3 py-2 hover:bg-muted/30 transition-colors border-b border-border last:border-0"
                        >
                          <p className="text-xs font-semibold">{c.title}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{c.description}</p>
                        </button>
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
