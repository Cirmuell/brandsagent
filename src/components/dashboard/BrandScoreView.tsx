import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, CheckCircle2, Circle, Loader2, ChevronRight } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface BrandScoreViewProps {
  onBack: () => void;
  onNavigateToStrategy?: () => void;
}

interface ScoreItem {
  label: string;
  filled: boolean;
  category: 'strategy' | 'visual';
  fieldKey?: string;
}

interface StrategyWithScore {
  id: string;
  name: string | null;
  project_id: string | null;
  score: number;
}

function calculateScoreItems(strategy: any, conceptCount: number): ScoreItem[] {
  return [
    { label: 'Vision', filled: !!(strategy?.vision?.trim()), category: 'strategy', fieldKey: 'vision' },
    { label: 'Mission', filled: !!(strategy?.mission?.trim()), category: 'strategy', fieldKey: 'mission' },
    { label: 'Target Audience', filled: !!(strategy?.audience?.trim()), category: 'strategy', fieldKey: 'audience' },
    { label: 'Primary Archetype', filled: !!(strategy?.archetype_primary?.trim()), category: 'strategy', fieldKey: 'archetype_primary' },
    { label: 'Secondary Archetype', filled: !!(strategy?.archetype_secondary?.trim()), category: 'strategy', fieldKey: 'archetype_secondary' },
    { label: 'Positioning Statement', filled: !!(strategy?.positioning_statement?.trim()), category: 'strategy', fieldKey: 'positioning_statement' },
    { label: 'Tagline', filled: !!(strategy?.tagline?.trim()), category: 'strategy', fieldKey: 'tagline' },
    { label: 'Brand Promise', filled: !!(strategy?.brand_promise?.trim()), category: 'strategy', fieldKey: 'brand_promise' },
    { label: 'Elevator Pitch', filled: !!(strategy?.elevator_pitch?.trim()), category: 'strategy', fieldKey: 'elevator_pitch' },
    { label: 'Brand Personality', filled: !!(strategy?.brand_personality?.trim()), category: 'strategy', fieldKey: 'brand_personality' },
    { label: 'Competitors', filled: !!(strategy?.competitors?.trim()), category: 'strategy', fieldKey: 'competitors' },
    { label: 'Differentiators', filled: !!(strategy?.differentiators?.trim()), category: 'strategy', fieldKey: 'differentiators' },
    { label: 'Brand Values', filled: !!(strategy?.values && strategy.values.length > 0), category: 'strategy', fieldKey: 'values' },
    { label: 'Tone of Voice', filled: !!(strategy?.tone_of_voice && strategy.tone_of_voice.length > 0), category: 'strategy', fieldKey: 'tone_of_voice' },
    { label: 'Logo Concepts Generated', filled: conceptCount > 0, category: 'visual' },
  ];
}

function calculateScore(items: ScoreItem[]): number {
  const strategyItems = items.filter(c => c.category === 'strategy');
  const visualItems = items.filter(c => c.category === 'visual');
  const strategyScore = strategyItems.filter(c => c.filled).length / strategyItems.length;
  const visualScore = visualItems.length > 0 ? visualItems.filter(c => c.filled).length / visualItems.length : 0;
  return Math.round((strategyScore * 0.8 + visualScore * 0.2) * 100);
}

export function BrandScoreView({ onBack, onNavigateToStrategy }: BrandScoreViewProps) {
  const [strategies, setStrategies] = useState<StrategyWithScore[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [items, setItems] = useState<ScoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState(0);

  // Fetch all strategies with quick score calculation
  useEffect(() => {
    const fetchStrategies = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('*')
        .order('updated_at', { ascending: false });

      const list = data || [];

      // Calculate scores for all strategies
      const withScores: StrategyWithScore[] = await Promise.all(
        list.map(async (s) => {
          let conceptCount = 0;
          if (s.project_id) {
            const res = await supabase
              .from('design_concepts')
              .select('id', { count: 'exact', head: true })
              .eq('project_id', s.project_id);
            conceptCount = res.count || 0;
          }
          const scoreItems = calculateScoreItems(s, conceptCount);
          return { id: s.id, name: s.name, project_id: s.project_id, score: calculateScore(scoreItems) };
        })
      );

      setStrategies(withScores);
      if (withScores.length > 0) {
        setSelectedId(withScores[0].id);
      }
      setLoading(false);
    };
    fetchStrategies();
  }, []);

  // Calculate detailed score when selection changes
  useEffect(() => {
    if (!selectedId) return;

    const calculate = async () => {
      const { data: strategy } = await supabase
        .from('strategies')
        .select('*')
        .eq('id', selectedId)
        .maybeSingle();

      let conceptCount = 0;
      if (strategy?.project_id) {
        const res = await supabase
          .from('design_concepts')
          .select('id', { count: 'exact', head: true })
          .eq('project_id', strategy.project_id);
        conceptCount = res.count || 0;
      }

      const checks = calculateScoreItems(strategy, conceptCount);
      setItems(checks);
      setScore(calculateScore(checks));
    };
    calculate();
  }, [selectedId]);

  const handleFieldClick = (item: ScoreItem) => {
    if (item.filled || !onNavigateToStrategy) return;
    onNavigateToStrategy();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (strategies.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Button>
          <h2 className="text-xl font-black tracking-tight">Brand Score</h2>
        </div>
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground text-sm">
            No strategy documents found. Create one first.
          </CardContent>
        </Card>
      </div>
    );
  }

  const filled = items.filter(i => i.filled).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Button>
        <div>
          <h2 className="text-xl font-black tracking-tight">Brand Score</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
            Select a brand to view its score
          </p>
        </div>
      </div>

      {/* Brand Selector with Score Badges */}
      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {strategies.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedId(s.id)}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-muted/50 ${
                selectedId === s.id ? 'bg-muted/50' : ''
              }`}
            >
              <span className={`text-sm ${selectedId === s.id ? 'font-bold' : 'font-medium text-muted-foreground'}`}>
                {s.name || 'Untitled Brand'}
              </span>
              <div className="flex items-center gap-2">
                <Badge
                  variant={s.score >= 80 ? 'default' : 'secondary'}
                  className={`text-[10px] font-mono ${
                    s.score >= 80 ? 'bg-green-500/15 text-green-600 border-green-500/30' :
                    s.score >= 50 ? 'bg-yellow-500/15 text-yellow-600 border-yellow-500/30' :
                    'bg-muted text-muted-foreground'
                  }`}
                >
                  {s.score}%
                </Badge>
                {selectedId === s.id && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              </div>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Score Display */}
      {selectedId && items.length > 0 && (
        <>
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-end gap-3">
                <span className="text-5xl font-black">{score}%</span>
                <span className="text-sm text-muted-foreground pb-1">{filled}/{items.length} fields complete</span>
              </div>
              <Progress value={score} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {score < 30 ? 'Getting started — fill in your core brand strategy fields.' :
                 score < 60 ? 'Making progress — keep adding details to strengthen your brand.' :
                 score < 90 ? 'Looking strong — a few more fields for a complete brand identity.' :
                 'Excellent! Your brand strategy is comprehensive.'}
              </p>
            </CardContent>
          </Card>

          {/* Strategy Fields */}
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
              Strategy Fields <Badge variant="secondary" className="text-[9px] ml-1">{items.filter(i => i.category === 'strategy' && i.filled).length}/{items.filter(i => i.category === 'strategy').length}</Badge>
            </p>
            <Card>
              <CardContent className="p-0 divide-y divide-border">
                {items.filter(i => i.category === 'strategy').map(item => (
                  <button
                    key={item.label}
                    onClick={() => handleFieldClick(item)}
                    disabled={item.filled}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      !item.filled && onNavigateToStrategy ? 'hover:bg-muted/50 cursor-pointer' : ''
                    } ${item.filled ? 'cursor-default' : ''}`}
                  >
                    {item.filled ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                    )}
                    <span className={`text-sm ${item.filled ? 'font-medium' : 'text-muted-foreground'}`}>{item.label}</span>
                    {!item.filled && onNavigateToStrategy && (
                      <span className="ml-auto text-[10px] text-primary font-medium">Fix →</span>
                    )}
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Visual Identity */}
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
              Visual Identity <Badge variant="secondary" className="text-[9px] ml-1">{items.filter(i => i.category === 'visual' && i.filled).length}/{items.filter(i => i.category === 'visual').length}</Badge>
            </p>
            <Card>
              <CardContent className="p-0 divide-y divide-border">
                {items.filter(i => i.category === 'visual').map(item => (
                  <div key={item.label} className="flex items-center gap-3 px-4 py-2.5">
                    {item.filled ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                    )}
                    <span className={`text-sm ${item.filled ? 'font-medium' : 'text-muted-foreground'}`}>{item.label}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
