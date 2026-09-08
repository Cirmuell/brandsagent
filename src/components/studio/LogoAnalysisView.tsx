import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Palette, Type, Target, CheckCircle, AlertTriangle, Lightbulb, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LogoAnalysisViewProps {
  analysis: {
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
  };
  concept: {
    title: string | null;
    image_url?: string | null;
  };
  onSaveToConcept?: () => Promise<void>;
}

export function LogoAnalysisView({ analysis, concept, onSaveToConcept }: LogoAnalysisViewProps) {
  const [saving, setSaving] = React.useState(false);
  const scoreColor = analysis.overall_score >= 80 ? 'text-green-600' : analysis.overall_score >= 60 ? 'text-yellow-600' : 'text-red-600';

  const handleSave = async () => {
    if (!onSaveToConcept) return;
    setSaving(true);
    try {
      await onSaveToConcept();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-5 space-y-1">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black tracking-tight">{concept.title} — AI Analysis</h3>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Logo Deconstruction & Refinement</p>
            </div>
            <div className="text-center">
              <p className={`text-3xl font-black ${scoreColor}`}>{analysis.overall_score}</p>
              <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Score</p>
            </div>
          </div>
          {concept.image_url && (
            <div className="border border-border rounded-sm p-4 flex justify-center bg-muted/20 mt-3">
              <img src={concept.image_url} alt="Analyzed logo" className="max-h-32 object-contain" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Deconstruction */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <Target className="h-3.5 w-3.5" strokeWidth={1.5} /> Visual Deconstruction
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.deconstruction}</p>
        </CardContent>
      </Card>

      {/* Color Analysis */}
      {analysis.color_analysis?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <Palette className="h-3.5 w-3.5" strokeWidth={1.5} /> Color Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              {analysis.color_analysis.map((c, i) => (
                <div key={i} className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full aspect-square border border-border rounded-sm" style={{ backgroundColor: c.hex }} />
                  <span className="text-[8px] font-mono text-muted-foreground">{c.hex}</span>
                </div>
              ))}
            </div>
            {analysis.color_analysis.map((c, i) => (
              <div key={i} className="flex gap-2 items-start">
                <div className="w-3 h-3 shrink-0 mt-0.5 border border-border rounded-sm" style={{ backgroundColor: c.hex }} />
                <div>
                  <span className="text-[9px] font-bold">{c.name}</span>
                  <span className="text-[9px] text-muted-foreground ml-1">({c.role})</span>
                  <p className="text-[9px] text-muted-foreground leading-relaxed">{c.psychology}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Typography */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <Type className="h-3.5 w-3.5" strokeWidth={1.5} /> Typography Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.typography_analysis}</p>
        </CardContent>
      </Card>

      {/* Strategic Rationale */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest">Strategic Rationale</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.strategic_rationale}</p>
        </CardContent>
      </Card>

      {/* Psychological Impact */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest">Psychological Impact</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.psychological_impact}</p>
        </CardContent>
      </Card>

      {/* Strengths */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <CheckCircle className="h-3.5 w-3.5" strokeWidth={1.5} /> Strengths
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.strengths}</p>
        </CardContent>
      </Card>

      {/* Refinement Suggestions */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.5} /> Refinement Suggestions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.refinement_suggestions}</p>
        </CardContent>
      </Card>

      {/* Use Cases */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-bold uppercase tracking-widest">Use Cases</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">{analysis.use_cases}</p>
        </CardContent>
      </Card>

      {onSaveToConcept && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-4 border-t border-border mt-6">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold">Apply as Source of Truth</p>
            <p className="text-[11px] text-muted-foreground">
              Overrides color palette, typography, strategic rationale, use cases, strengths, and visual deconstruction in the preferred concept.
            </p>
          </div>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="gap-1.5 shrink-0"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
            {saving ? 'Saving to Concept...' : 'Save to Concept'}
          </Button>
        </div>
      )}
    </div>
  );
}
