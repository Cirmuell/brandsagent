import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Layers, ChevronDown, ChevronUp, Trash2, Loader2, Pencil, Check, X, Palette, Type, ExternalLink } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

interface ConceptsListProps {
  onBack: () => void;
  onNavigateToStudio: (conceptId?: string) => void;
}

export function ConceptsList({ onBack, onNavigateToStudio }: ConceptsListProps) {
  const [concepts, setConcepts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const { toast } = useToast();

  const [strategies, setStrategies] = useState<any[]>([]);
  const [batchGroups, setBatchGroups] = useState<any[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const strategyLabel = (s: any) => {
    if (s.name) return s.name;
    const parts: string[] = [];
    if (s.archetype_primary) parts.push(s.archetype_primary);
    if (s.archetype_secondary) parts.push(s.archetype_secondary);
    const archLabel = parts.length > 0 ? parts.join(' × ') : '';
    const visionSnippet = s.vision?.substring(0, 50) || '';
    if (archLabel && visionSnippet) return `${archLabel} — ${visionSnippet}`;
    return archLabel || visionSnippet || 'Untitled Strategy';
  };

  const load = async () => {
    const [conceptsRes, strategiesRes] = await Promise.all([
      supabase.from('design_concepts').select('*').eq('type', 'logo').order('created_at', { ascending: false }),
      supabase.from('strategies').select('*')
    ]);
    
    const loadedConcepts = conceptsRes.data || [];
    const loadedStrategies = strategiesRes.data || [];
    
    setConcepts(loadedConcepts);
    setStrategies(loadedStrategies);
    
    // Build batches
    const groups: Record<string, any[]> = {};

    for (const c of loadedConcepts) {
      const timeMs = new Date(c.created_at).getTime();
      const timeMin = Math.floor(timeMs / 60000); // Group by minute
      const sId = c.vector_data?.strategy_id;
      const sName = c.vector_data?.strategy_name;
      
      if (sId || sName) {
        const key = `batch_${sId || sName}_${timeMin}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(c);
      } else {
        const key = `unassigned_${timeMin}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(c);
      }
    }

    const batches: any[] = [];

    for (const [key, batchConcepts] of Object.entries(groups)) {
      const firstConcept = batchConcepts[0];
      const sId = firstConcept.vector_data?.strategy_id;
      let sName = 'Brand Strategy';
      if (sId) {
        const matched = loadedStrategies.find(s => s.id === sId);
        if (matched) {
          sName = strategyLabel(matched);
        } else {
          sName = firstConcept.vector_data?.strategy_name || 'Brand Strategy';
        }
      } else if (firstConcept.vector_data?.strategy_name) {
        sName = firstConcept.vector_data?.strategy_name;
      } else if (key.startsWith('unassigned_')) {
        sName = loadedStrategies.length === 1 ? strategyLabel(loadedStrategies[0]) : 'Standalone Concepts';
      }

      const date = new Date(firstConcept.created_at);
      const dateStr = date.toLocaleDateString();
      const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const batchLabel = `Batch ${dateStr} ${timeStr} — ${sName}`;

      batches.push({
        batchKey: key,
        batchLabel: batchLabel,
        concepts: batchConcepts,
      });
    }

    batches.sort((a, b) => {
       const aLatest = new Date(a.concepts[0].created_at).getTime();
       const bLatest = new Date(b.concepts[0].created_at).getTime();
       return bLatest - aLatest;
    });

    setBatchGroups(batches);
    
    const newExpanded: Record<string, boolean> = {};
    batches.forEach((b, i) => {
      newExpanded[b.batchKey] = i === 0; // expand newest by default
    });
    setExpandedGroups(newExpanded);
    
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
    const { error } = await supabase.from('design_concepts').delete().eq('id', id);
    if (error) toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Concept Deleted' });
      if (expandedId === id) setExpandedId(null);
      await load();
    }
    setDeletingId(null);
  };

  const startEditing = (c: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(c.id);
    setEditName(c.title || 'Untitled Concept');
  };

  const saveRename = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) { setEditingId(null); return; }
    const { error } = await supabase.from('design_concepts').update({ title: trimmed }).eq('id', id);
    if (error) toast({ title: 'Rename Failed', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Concept Renamed' }); await load(); }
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
          <h2 className="text-xl font-black tracking-tight">Visual Concepts</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
            {concepts.length} saved {concepts.length === 1 ? 'concept' : 'concepts'}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : concepts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-3">
            <Layers className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <p className="text-sm font-bold">No concepts yet</p>
            <p className="text-xs text-muted-foreground">Go to the Visual Identity tab to create one.</p>
            <Button size="sm" onClick={() => onNavigateToStudio()}>Open Studio</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {batchGroups.map((group) => (
            <Card key={group.batchKey} className="overflow-hidden">
              <CardContent className="p-0">
                <button
                  onClick={() => setExpandedGroups(prev => ({ ...prev, [group.batchKey]: !prev[group.batchKey] }))}
                  className="w-full flex items-center justify-between p-3 bg-muted/30 hover:bg-muted/50 transition-colors border-b border-border"
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-sm font-bold truncate">{group.batchLabel}</span>
                    <Badge variant="secondary" className="text-[10px]">{group.concepts.length}</Badge>
                  </div>
                  {expandedGroups[group.batchKey] ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                
                {expandedGroups[group.batchKey] && (
                  <div className="divide-y divide-border">
                    {group.concepts.map((c: any) => {
                      const isExpanded = expandedId === c.id;
                      return (
                        <div key={c.id} className="transition-colors hover:bg-muted/10">
                          <button
                            className="w-full flex items-center justify-between p-4 text-left"
                            onClick={() => setExpandedId(isExpanded ? null : c.id)}
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              {editingId === c.id ? (
                                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                  <Input
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="h-7 text-sm font-bold"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveRename(c.id);
                                      if (e.key === 'Escape') setEditingId(null);
                                    }}
                                  />
                                  <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={(e) => { e.stopPropagation(); saveRename(c.id); }}>
                                    <Check className="h-3.5 w-3.5 text-green-600" />
                                  </Button>
                                  <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={cancelEditing}>
                                    <X className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              ) : (
                                <h3 className="text-sm font-bold truncate">{c.title || 'Untitled Concept'}</h3>
                              )}
                              <div className="flex flex-wrap gap-1.5">
                                <Badge variant="secondary" className="text-[9px]">{c.status}</Badge>
                                {c.vector_data?.logo_type && (
                                  <Badge variant="outline" className="text-[9px]">{c.vector_data.logo_type}</Badge>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-muted-foreground hover:text-foreground"
                                title="Open in Studio"
                                onClick={(e) => { e.stopPropagation(); onNavigateToStudio(c.id); }}
                              >
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-muted-foreground hover:text-foreground"
                                title="Rename"
                                onClick={(e) => startEditing(c, e)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-muted-foreground hover:text-destructive"
                                onClick={(e) => handleDelete(c.id, e)}
                                disabled={deletingId === c.id}
                              >
                                {deletingId === c.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3" />
                                )}
                              </Button>
                              {c.created_at && (
                                <span className="text-[9px] text-muted-foreground ml-2 hidden sm:inline-block">
                                  {new Date(c.created_at).toLocaleDateString()}
                                </span>
                              )}
                              {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground ml-1" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground ml-1" />}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="border-t border-border/50 p-4 space-y-4 bg-muted/5">
                              <div className="flex flex-col sm:flex-row gap-4 items-start">
                                {c.image_url && (
                                  <div className="w-full sm:w-32 h-32 shrink-0 bg-white rounded border border-border flex items-center justify-center p-2">
                                    <img src={c.image_url} alt={c.title} className="max-w-full max-h-full object-contain" />
                                  </div>
                                )}
                                <div className="space-y-4 flex-1 w-full">
                                  <Section title="Description" content={c.description} />
                                  <Section title="Strategic Rationale" content={c.rationale} />
                                  <Section title="Visual Deconstruction" content={c.vector_data?.deconstruction || c.vector_data?.visual_elements} />
                                  <Section title="Strengths" content={c.vector_data?.strengths} />
                                  <Section title="Psychological Impact" content={c.vector_data?.psychological_impact} />
                                  <Section title="Use Cases" content={c.vector_data?.use_cases} />
                                  
                                  {c.colors && Array.isArray(c.colors) && c.colors.length > 0 && (
                                    <div>
                                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1 flex items-center gap-1"><Palette className="w-3 h-3" /> Palette</p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {c.colors.map((color: any, i: number) => (
                                          <div key={i} className="flex items-center gap-1 bg-background pr-2 rounded border border-border">
                                            <div className="w-4 h-4 rounded-l border-r border-border" style={{ backgroundColor: color.hex }} />
                                            <span className="text-[9px] font-mono">{color.hex}</span>
                                            {color.role && <span className="text-[9px] text-muted-foreground">- {color.role}</span>}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {c.typography && Object.keys(c.typography).length > 0 && (
                                    <div>
                                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1 flex items-center gap-1"><Type className="w-3 h-3" /> Typography</p>
                                      <div className="flex flex-wrap gap-3">
                                        {Object.entries(c.typography).map(([k, v]: [string, any]) => {
                                          if (typeof v === 'string') {
                                             return (
                                               <div key={k}>
                                                 <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block">{k}</span>
                                                 <span className="text-xs">{v}</span>
                                               </div>
                                             );
                                          }
                                          return (
                                            <div key={k}>
                                              <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block">{k}</span>
                                              <span className="text-xs">{v.fontFamily || v.family || 'Unknown'}</span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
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
