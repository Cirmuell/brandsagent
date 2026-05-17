import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, FileText, ChevronDown, ChevronUp, Trash2, Loader2, Pencil, Check, X, FilePen } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { BrandStrategyPDF } from './BrandStrategyPDF';
import { useToast } from '@/hooks/use-toast';

interface StrategiesListProps {
  onBack: () => void;
  onNavigateToStrategy: (strategyId?: string) => void;
}

interface StrategyRow {
  id: string;
  name: string | null;
  archetype_primary: string | null;
  archetype_secondary: string | null;
  vision: string | null;
  mission: string | null;
  audience: string | null;
  values: string[] | null;
  tagline: string | null;
  positioning_statement: string | null;
  brand_promise: string | null;
  brand_personality: string | null;
  elevator_pitch: string | null;
  competitors: string | null;
  differentiators: string | null;
  tone_of_voice: string[] | null;
  updated_at: string | null;
  project_id: string | null;
}

export function StrategiesList({ onBack, onNavigateToStrategy }: StrategiesListProps) {
  const [strategies, setStrategies] = useState<StrategyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const { toast } = useToast();

  const load = async () => {
    const { data } = await supabase
      .from('strategies')
      .select('*')
      .order('updated_at', { ascending: false });
    setStrategies((data as StrategyRow[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
    const { error } = await supabase.from('strategies').delete().eq('id', id);
    if (error) {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Strategy Deleted' });
      if (expandedId === id) setExpandedId(null);
      await load();
    }
    setDeletingId(null);
  };

  const label = (s: StrategyRow) => {
    if (s.name) return s.name;
    const parts: string[] = [];
    if (s.archetype_primary) parts.push(s.archetype_primary);
    if (s.archetype_secondary) parts.push(s.archetype_secondary);
    return parts.length > 0 ? parts.join(' × ') : s.vision?.substring(0, 50) || 'Untitled Strategy';
  };

  const startEditing = (s: StrategyRow, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(s.id);
    setEditName(label(s));
  };

  const saveRename = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) { setEditingId(null); return; }
    const { error } = await supabase.from('strategies').update({ name: trimmed }).eq('id', id);
    if (error) {
      toast({ title: 'Rename Failed', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Strategy Renamed' });
      await load();
    }
    setEditingId(null);
  };

  const cancelEditing = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const Section = ({ title, content }: { title: string; content?: string | null }) => {
    if (!content) return null;
    return (
      <div>
        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">{title}</p>
        <p className="text-sm leading-relaxed">{content}</p>
      </div>
    );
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
            <Button size="sm" onClick={() => onNavigateToStrategy()}>Create Strategy</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {strategies.map((s) => {
            const isExpanded = expandedId === s.id;
            return (
              <Card key={s.id} className="transition-colors">
                <CardContent className="p-0">
                  <button
                    className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
                    onClick={() => setExpandedId(isExpanded ? null : s.id)}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      {editingId === s.id ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="h-7 text-sm font-bold"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveRename(s.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                          />
                          <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={(e) => { e.stopPropagation(); saveRename(s.id); }}>
                            <Check className="h-3.5 w-3.5 text-green-600" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={cancelEditing}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <h3 className="text-sm font-bold truncate">{label(s)}</h3>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {s.archetype_primary && <Badge variant="secondary" className="text-[9px]">{s.archetype_primary}</Badge>}
                        {s.archetype_secondary && <Badge variant="outline" className="text-[9px]">{s.archetype_secondary}</Badge>}
                        {s.tagline && <span className="text-[9px] text-muted-foreground italic">"{s.tagline}"</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <BrandStrategyPDF strategyId={s.id} strategyName={label(s)} />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-foreground"
                        title="Edit in Strategy tab"
                        onClick={(e) => { e.stopPropagation(); onNavigateToStrategy(s.id); }}
                      >
                        <FilePen className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-foreground"
                        title="Rename"
                        onClick={(e) => startEditing(s, e)}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-destructive"
                        onClick={(e) => handleDelete(s.id, e)}
                        disabled={deletingId === s.id}
                      >
                        {deletingId === s.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </Button>
                      {s.updated_at && (
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(s.updated_at).toLocaleDateString()}
                        </span>
                      )}
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border p-4 space-y-4">
                      <Section title="Vision" content={s.vision} />
                      <Section title="Mission" content={s.mission} />
                      <Section title="Brand Promise" content={s.brand_promise} />
                      <Section title="Positioning Statement" content={s.positioning_statement} />
                      <Section title="Tagline" content={s.tagline} />
                      <Section title="Elevator Pitch" content={s.elevator_pitch} />
                      <Section title="Target Audience" content={s.audience} />
                      <Section title="Competitors" content={s.competitors} />
                      <Section title="Differentiators" content={s.differentiators} />
                      <Section title="Brand Personality" content={s.brand_personality} />

                      {s.tone_of_voice && s.tone_of_voice.length > 0 && (
                        <div>
                          <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Tone of Voice</p>
                          <div className="flex flex-wrap gap-1.5">
                            {s.tone_of_voice.map(t => <Badge key={t} variant="outline" className="text-[9px]">{t}</Badge>)}
                          </div>
                        </div>
                      )}

                      {s.values && s.values.length > 0 && (
                        <div>
                          <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Brand Values</p>
                          <div className="flex flex-wrap gap-1.5">
                            {s.values.map(v => <Badge key={v} variant="default" className="text-[9px]">{v}</Badge>)}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
