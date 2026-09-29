import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  Palette,
  Type,
  Target,
  CheckCircle,
  Lightbulb,
  Loader2,
  Sparkles,
  Edit3,
  Check,
  Compass,
  Eye,
  ShieldCheck,
  Layers,
  RotateCcw
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface LogoAnalysisData {
  deconstruction: string;
  color_analysis: { hex: string; name: string; role: string; psychology: string }[];
  typography_analysis: string;
  typography?: {
    display?: string;
    display_weight?: string;
    body?: string;
    body_weight?: string;
    tracking?: string;
    hierarchy_example?: string;
    rationale?: string;
  };
  strategic_rationale: string;
  psychological_impact: string;
  strengths: string;
  refinement_suggestions: string;
  use_cases: string;
  overall_score: number;
}

interface LogoAnalysisViewProps {
  analysis: LogoAnalysisData;
  concept: {
    id?: string;
    title: string | null;
    image_url?: string | null;
  };
  projectId?: string;
  onSaveToConcept?: (updatedAnalysis?: LogoAnalysisData) => Promise<void>;
  onAnalysisUpdated?: (updatedAnalysis: LogoAnalysisData) => void;
}

export function LogoAnalysisView({
  analysis,
  concept,
  projectId,
  onSaveToConcept,
  onAnalysisUpdated
}: LogoAnalysisViewProps) {
  const { toast } = useToast();
  const [currentAnalysis, setCurrentAnalysis] = useState<LogoAnalysisData>(analysis);
  const [isEditing, setIsEditing] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync internal state if prop changes
  useEffect(() => {
    setCurrentAnalysis(analysis);
  }, [analysis]);

  const scoreColor =
    currentAnalysis.overall_score >= 80
      ? 'text-emerald-500'
      : currentAnalysis.overall_score >= 60
      ? 'text-amber-500'
      : 'text-rose-500';

  // Handle rephrasing into presentation tone via edge function
  const handleRewriteInPresentationTone = async () => {
    setRewriting(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-logo', {
        body: {
          action: 'convert_to_presentation_tone',
          existingAnalysis: currentAnalysis,
          conceptId: concept.id,
          projectId,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setCurrentAnalysis(data);
      if (onAnalysisUpdated) {
        onAnalysisUpdated(data);
      }

      toast({
        title: 'Rewritten in Presentation Tone',
        description: 'All pointers have been elevated to authoritative Brand Guidelines style.',
      });
    } catch (err: any) {
      console.error('Failed to rewrite in presentation tone:', err);
      toast({
        title: 'Conversion Failed',
        description: err.message || 'Could not rewrite analysis.',
        variant: 'destructive',
      });
    } finally {
      setRewriting(false);
    }
  };

  const handleSave = async () => {
    if (!onSaveToConcept) return;
    setSaving(true);
    try {
      await onSaveToConcept(currentAnalysis);
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: keyof LogoAnalysisData, value: any) => {
    setCurrentAnalysis(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const updateColorField = (index: number, key: 'name' | 'role' | 'psychology', value: string) => {
    setCurrentAnalysis(prev => {
      const newColors = [...(prev.color_analysis || [])];
      if (newColors[index]) {
        newColors[index] = { ...newColors[index], [key]: value };
      }
      return { ...prev, color_analysis: newColors };
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <Card className="border border-border/80 shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold tracking-tight">
                  {concept.title || 'Brand Mark'} — Brand Identity Specification
                </h3>
                <Badge variant="secondary" className="text-[10px] font-medium tracking-wide uppercase px-2 py-0.5 border border-primary/20 bg-primary/5 text-primary">
                  Presentation Ready
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Authoritative brand system & architectural specifications prepared for client presentation and brand guidelines.
              </p>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <p className={`text-3xl font-black tracking-tight ${scoreColor}`}>
                  {currentAnalysis.overall_score}
                </p>
                <p className="text-[9px] uppercase tracking-widest text-muted-foreground font-semibold">
                  Alignment Score
                </p>
              </div>

              <div className="flex items-center gap-2 border-l border-border pl-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRewriteInPresentationTone}
                  disabled={rewriting}
                  className="gap-1.5 text-xs h-8 shadow-xs border-primary/30 hover:border-primary hover:bg-primary/5 text-foreground"
                  title="Transform pointers into confident Brand Guidelines / presentation tone"
                >
                  {rewriting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                  )}
                  {rewriting ? 'Polishing Tone...' : 'Rewrite in Presentation Tone'}
                </Button>

                <Button
                  variant={isEditing ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setIsEditing(!isEditing)}
                  className="gap-1.5 text-xs h-8"
                >
                  {isEditing ? <Check className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                  {isEditing ? 'Done Editing' : 'Edit Pointers'}
                </Button>
              </div>
            </div>
          </div>

          {concept.image_url && (
            <div className="border border-border/80 rounded-md p-5 flex justify-center items-center bg-muted/15 mt-3">
              <img
                src={concept.image_url}
                alt={concept.title || 'Brand Mark'}
                className="max-h-36 object-contain drop-shadow-sm"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* 1. Brand Mark Architecture & Geometry (Visual Deconstruction) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Target className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Brand Mark Architecture & Geometry
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Visual Deconstruction</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.deconstruction}
              onChange={(e) => updateField('deconstruction', e.target.value)}
              rows={4}
              className="text-sm font-normal leading-relaxed"
              placeholder="Architectural breakdown of shapes, geometry, negative space, and proportions..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.deconstruction}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 2. Color Palette Specification */}
      {currentAnalysis.color_analysis?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                <Palette className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                Color Palette Specification
              </CardTitle>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Brand Palette & Psychology</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Swatches Grid */}
            <div className="flex gap-2">
              {currentAnalysis.color_analysis.map((c, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5 flex-1 group">
                  <div
                    className="w-full aspect-square border border-border rounded-md shadow-xs transition-transform group-hover:scale-102"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span className="text-[10px] font-mono font-medium text-foreground/80">{c.hex}</span>
                </div>
              ))}
            </div>

            {/* Color Roles & Rationale */}
            <div className="space-y-3 pt-2">
              {currentAnalysis.color_analysis.map((c, i) => (
                <div key={i} className="flex gap-3 items-start p-2.5 rounded-md bg-muted/20 border border-border/50">
                  <div
                    className="w-4 h-4 shrink-0 mt-0.5 border border-border rounded-sm shadow-2xs"
                    style={{ backgroundColor: c.hex }}
                  />
                  <div className="flex-1 space-y-1.5">
                    {isEditing ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-muted-foreground">Color Name</label>
                          <Input
                            value={c.name}
                            onChange={(e) => updateColorField(i, 'name', e.target.value)}
                            className="h-7 text-xs"
                            placeholder="e.g. Crimson Majesty"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-bold text-muted-foreground">System Role</label>
                          <Input
                            value={c.role}
                            onChange={(e) => updateColorField(i, 'role', e.target.value)}
                            className="h-7 text-xs"
                            placeholder="e.g. Primary Signature Accent"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[10px] uppercase font-bold text-muted-foreground">Brand Psychology & Rationale</label>
                          <Textarea
                            value={c.psychology}
                            onChange={(e) => updateColorField(i, 'psychology', e.target.value)}
                            rows={2}
                            className="text-xs"
                            placeholder="Strategic psychological justification for this color..."
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-foreground">{c.name}</span>
                          <span className="text-[10px] font-medium text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded border border-border/40">
                            {c.role}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{c.psychology}</p>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. Typography System & Hierarchy */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Type className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Typography System & Hierarchy
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Editorial Standards</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.typography_analysis}
              onChange={(e) => updateField('typography_analysis', e.target.value)}
              rows={4}
              className="text-sm font-normal leading-relaxed"
              placeholder="Editorial typography specification and hierarchy narrative..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.typography_analysis}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 4. Strategic Brand Narrative */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Strategic Brand Narrative
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Values & Positioning</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.strategic_rationale}
              onChange={(e) => updateField('strategic_rationale', e.target.value)}
              rows={4}
              className="text-sm font-normal leading-relaxed"
              placeholder="How this identity embodies the brand's core values, mission, and positioning..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.strategic_rationale}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 5. Perceptual & Audience Impact */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Eye className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Perceptual & Audience Impact
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Stakeholder Resonance</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.psychological_impact}
              onChange={(e) => updateField('psychological_impact', e.target.value)}
              rows={4}
              className="text-sm font-normal leading-relaxed"
              placeholder="Intended emotional resonance and perception among key audiences and investors..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.psychological_impact}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 6. Brand Equities & Hallmarks (Strengths) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <CheckCircle className="h-3.5 w-3.5 text-emerald-500" strokeWidth={1.5} />
              Brand Equities & Hallmarks
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Distinctive Assets</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.strengths}
              onChange={(e) => updateField('strengths', e.target.value)}
              rows={3}
              className="text-sm font-normal leading-relaxed"
              placeholder="Core distinctive assets, recognizability, and visual strengths..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.strengths}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 7. Brand Execution & Reproduction Standards (Refinements) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Brand Execution & Reproduction Standards
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Production Standards</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.refinement_suggestions}
              onChange={(e) => updateField('refinement_suggestions', e.target.value)}
              rows={4}
              className="text-sm font-normal leading-relaxed"
              placeholder="Clear space rules, optical scaling, minimum reproduction sizes, and substrate contrast rules..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.refinement_suggestions}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 8. Application Ecosystem & Touchpoints (Use Cases) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              Application Ecosystem & Touchpoints
            </CardTitle>
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Surface Deployments</span>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={currentAnalysis.use_cases}
              onChange={(e) => updateField('use_cases', e.target.value)}
              rows={3}
              className="text-sm font-normal leading-relaxed"
              placeholder="Flagship brand deployments across luxury print, architectural signage, executive digital presence, and environmental branding..."
            />
          ) : (
            <p className="text-sm leading-relaxed text-foreground/90 font-normal">
              {currentAnalysis.use_cases}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Bottom Save Action */}
      {onSaveToConcept && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-lg bg-card border border-border shadow-xs mt-6">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-primary" /> Apply as Official Source of Truth
            </p>
            <p className="text-[11px] text-muted-foreground max-w-xl">
              Transfers this presentation-ready brand specification directly into your preferred concept, style guide, exportable PDF guidelines, and proposal documents.
            </p>
          </div>
          <Button
            onClick={handleSave}
            disabled={saving || rewriting}
            className="gap-2 shrink-0 h-9 px-5 shadow-xs font-medium"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
            {saving ? 'Applying Specification...' : 'Save to Concept'}
          </Button>
        </div>
      )}
    </div>
  );
}
