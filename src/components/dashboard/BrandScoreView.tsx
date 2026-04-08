import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, CheckCircle2, Circle, Loader2, ChevronRight } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface BrandScoreViewProps {
  onBack: () => void;
}

interface ScoreItem {
  label: string;
  filled: boolean;
  category: 'strategy' | 'visual';
}

interface StrategyOption {
  id: string;
  name: string | null;
  project_id: string | null;
}

export function BrandScoreView({ onBack }: BrandScoreViewProps) {
  const [strategies, setStrategies] = useState<StrategyOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [items, setItems] = useState<ScoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState(0);

  // Fetch all strategies
  useEffect(() => {
    const fetchStrategies = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('id, name, project_id')
        .order('updated_at', { ascending: false });

      const list = data || [];
      setStrategies(list);
      if (list.length > 0) {
        setSelectedId(list[0].id);
      }
      setLoading(false);
    };
    fetchStrategies();
  }, []);

  // Calculate score when selection changes
  useEffect(() => {
    if (!selectedId) return;

    const calculate = async () => {
      const { data: strategy } = await supabase
        .from('strategies')
        .select('*')
        .eq('id', selectedId)
        .maybeSingle();

      const projectId = strategy?.project_id;
      let conceptCount = 0;
      if (projectId) {
        const res = await supabase
          .from('design_concepts')
          .select('id', { count: 'exact', head: true })
          .eq('project_id', projectId);
        conceptCount = res.count || 0;
      }

      const checks: ScoreItem[] = [
        { label: 'Vision', filled: !!(strategy?.vision?.trim()), category: 'strategy' },
        { label: 'Mission', filled: !!(strategy?.mission?.trim()), category: 'strategy' },
        { label: 'Target Audience', filled: !!(strategy?.audience?.trim()), category: 'strategy' },
        { label: 'Primary Archetype', filled: !!(strategy?.archetype_primary?.trim()), category: 'strategy' },
        { label: 'Secondary Archetype', filled: !!(strategy?.archetype_secondary?.trim()), category: 'strategy' },
        { label: 'Positioning Statement', filled: !!(strategy?.positioning_statement?.trim()), category: 'strategy' },
        { label: 'Tagline', filled: !!(strategy?.tagline?.trim()), category: 'strategy' },
        { label: 'Brand Promise', filled: !!(strategy?.brand_promise?.trim()), category: 'strategy' },
        { label: 'Elevator Pitch', filled: !!(strategy?.elevator_pitch?.trim()), category: 'strategy' },
        { label: 'Brand Personality', filled: !!(strategy?.brand_personality?.trim()), category: 'strategy' },
        { label: 'Competitors', filled: !!(strategy?.competitors?.trim()), category: 'strategy' },
        { label: 'Differentiators', filled: !!(strategy?.differentiators?.trim()), category: 'strategy' },
        { label: 'Brand Values', filled: !!(strategy?.values && strategy.values.length > 0), category: 'strategy' },
        { label: 'Tone of Voice', filled: !!(strategy?.tone_of_voice && strategy.tone_of_voice.length > 0), category: 'strategy' },
        { label: 'Logo Concepts Generated', filled: conceptCount > 0, category: 'visual' },
      ];

      const strategyItems = checks.filter(c => c.category === 'strategy');
      const visualItems = checks.filter(c => c.category === 'visual');
      const strategyScore = strategyItems.filter(c => c.filled).length / strategyItems.length;
      const visualScore = visualItems.filter(c => c.filled).length / visualItems.length;
      const total = Math.round((strategyScore * 0.8 + visualScore * 0.2) * 100);

      setItems(checks);
      setScore(total);
    };
    calculate();
  }, [selectedId]);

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

      {/* Brand Selector */}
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
              {selectedId === s.id && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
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
