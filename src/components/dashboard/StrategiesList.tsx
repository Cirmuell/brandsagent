import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, FileText } from 'lucide-react';

interface StrategiesListProps {
  onBack: () => void;
  onNavigateToStrategy: () => void;
}

interface StrategyRow {
  id: string;
  archetype_primary: string | null;
  archetype_secondary: string | null;
  vision: string | null;
  mission: string | null;
  audience: string | null;
  values: string[] | null;
  tagline: string | null;
  updated_at: string | null;
  project_id: string | null;
}

export function StrategiesList({ onBack, onNavigateToStrategy }: StrategiesListProps) {
  const [strategies, setStrategies] = useState<StrategyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('id, archetype_primary, archetype_secondary, vision, mission, audience, values, tagline, updated_at, project_id')
        .order('updated_at', { ascending: false });
      setStrategies((data as StrategyRow[]) || []);
      setLoading(false);
    };
    load();
  }, []);

  const label = (s: StrategyRow) => {
    const parts: string[] = [];
    if (s.archetype_primary) parts.push(s.archetype_primary);
    if (s.archetype_secondary) parts.push(s.archetype_secondary);
    return parts.length > 0 ? parts.join(' × ') : s.vision?.substring(0, 50) || 'Untitled Strategy';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Button>
        <div>
          <h2 className="text-xl font-black tracking-tight">Strategy Documents</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
            {strategies.length} saved {strategies.length === 1 ? 'strategy' : 'strategies'}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : strategies.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-3">
            <FileText className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <p className="text-sm font-bold">No strategies yet</p>
            <p className="text-xs text-muted-foreground">Go to the Strategy tab to create one.</p>
            <Button size="sm" onClick={onNavigateToStrategy}>Create Strategy</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {strategies.map((s) => (
            <Card key={s.id} className="hover:border-foreground/50 transition-colors cursor-pointer" onClick={onNavigateToStrategy}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <h3 className="text-sm font-bold">{label(s)}</h3>
                  {s.updated_at && (
                    <span className="text-[9px] text-muted-foreground shrink-0">
                      {new Date(s.updated_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {s.vision && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{s.vision}</p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {s.archetype_primary && <Badge variant="secondary" className="text-[9px]">{s.archetype_primary}</Badge>}
                  {s.archetype_secondary && <Badge variant="outline" className="text-[9px]">{s.archetype_secondary}</Badge>}
                  {s.tagline && <span className="text-[9px] text-muted-foreground italic">"{s.tagline}"</span>}
                </div>
                {s.values && s.values.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {s.values.slice(0, 4).map((v) => (
                      <Badge key={v} variant="outline" className="text-[8px] px-1.5 py-0">{v}</Badge>
                    ))}
                    {s.values.length > 4 && (
                      <span className="text-[8px] text-muted-foreground">+{s.values.length - 4} more</span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
