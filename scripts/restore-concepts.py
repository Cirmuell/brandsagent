import os

concepts_list = """import React, { useEffect, useState } from 'react';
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

  const load = async () => {
    const { data } = await supabase
      .from('design_concepts')
      .select('*')
      .order('created_at', { ascending: false });
    setConcepts(data || []);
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
          {concepts.map((c) => {
            const isExpanded = expandedId === c.id;
            return (
              <Card key={c.id} className="transition-colors">
                <CardContent className="p-0">
                  <button
                    className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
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
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      )}
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border p-4 space-y-4">
                      <div className="flex gap-4 items-start">
                        {c.image_url && (
                          <div className="w-24 h-24 shrink-0 bg-muted rounded border border-border flex items-center justify-center p-2">
                            <img src={c.image_url} alt={c.title} className="max-w-full max-h-full object-contain" />
                          </div>
                        )}
                        <div className="space-y-4 flex-1">
                          <Section title="Description" content={c.description} />
                          <Section title="Rationale" content={c.rationale} />
                          
                          {c.colors && Array.isArray(c.colors) && c.colors.length > 0 && (
                            <div>
                              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1 flex items-center gap-1"><Palette className="w-3 h-3" /> Palette</p>
                              <div className="flex flex-wrap gap-1.5">
                                {c.colors.map((color: any, i: number) => (
                                  <div key={i} className="flex items-center gap-1 bg-muted/40 pr-2 rounded border border-border">
                                    <div className="w-4 h-4 rounded-l" style={{ backgroundColor: color.hex }} />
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
                                {Object.entries(c.typography).map(([k, v]: [string, any]) => (
                                  <div key={k}>
                                    <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground block">{k}</span>
                                    <span className="text-xs">{v.fontFamily || v.family || 'Unknown'}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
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
"""

with open('src/components/dashboard/ConceptsList.tsx', 'w', encoding='utf-8') as f:
    f.write(concepts_list)
