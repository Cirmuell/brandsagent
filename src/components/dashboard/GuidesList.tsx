import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, FileImage, ChevronDown, ChevronUp, Trash2, Loader2, ExternalLink, Download } from 'lucide-react';
import { exportBrandGuidePdf } from '@/utils/exportBrandGuidePdf';
import { useToast } from '@/hooks/use-toast';

interface GuidesListProps {
  onBack: () => void;
  onNavigateToGuide: () => void;
}

export function GuidesList({ onBack, onNavigateToGuide }: GuidesListProps) {
  const [guides, setGuides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const { toast } = useToast();

  const load = async () => {
    const { data } = await supabase
      .from('brand_guides')
      .select('*')
      .order('updated_at', { ascending: false });
    setGuides(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
    const { error } = await supabase.from('brand_guides').delete().eq('id', id);
    if (error) toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Guide Deleted' });
      if (expandedId === id) setExpandedId(null);
      await load();
    }
    setDeletingId(null);
  };

  const handleExport = async (id: string, content: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!content) return;
    setExportingId(id);
    try {
      await exportBrandGuidePdf(content);
      toast({ title: 'PDF Exported', description: 'PDF downloaded successfully.' });
    } catch (err: any) {
      console.error('Export error:', err);
      toast({ title: 'Export Failed', description: err.message || 'Failed to export PDF', variant: 'destructive' });
    } finally {
      setExportingId(null);
    }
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
          <h2 className="text-xl font-black tracking-tight">Brand Guides</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
            {guides.length} saved {guides.length === 1 ? 'guide' : 'guides'}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : guides.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-3">
            <FileImage className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <p className="text-sm font-bold">No guides yet</p>
            <p className="text-xs text-muted-foreground">Go to the Brand Guide tab to compile one.</p>
            <Button size="sm" onClick={() => onNavigateToGuide()}>Open Brand Guide</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {guides.map((g) => {
            const isExpanded = expandedId === g.id;
            const content = g.content || {};
            const projectName = g.projects?.name || 'Untitled Brand';
            return (
              <Card key={g.id} className="transition-colors">
                <CardContent className="p-0">
                  <button
                    className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
                    onClick={() => setExpandedId(isExpanded ? null : g.id)}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <h3 className="text-sm font-bold truncate">
                        {content.cover?.brand_name || projectName} Guide (v{g.version})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="text-[9px]">{content.template || 'Default Template'}</Badge>
                        {content.cover?.tagline && <span className="text-[9px] text-muted-foreground italic">{content.cover.tagline}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-foreground"
                        title="Open Guide"
                        onClick={(e) => { e.stopPropagation(); onNavigateToGuide(); }}
                      >
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-primary"
                        title="Export PDF"
                        onClick={(e) => handleExport(g.id, content, e)}
                        disabled={exportingId === g.id}
                      >
                        {exportingId === g.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-destructive"
                        onClick={(e) => handleDelete(g.id, e)}
                        disabled={deletingId === g.id}
                      >
                        {deletingId === g.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </Button>
                      {g.updated_at && (
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(g.updated_at).toLocaleDateString()}
                        </span>
                      )}
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border p-4 space-y-4">
                      {content.strategy?.mission && <Section title="Mission" content={content.strategy.mission} />}
                      {content.strategy?.vision && <Section title="Vision" content={content.strategy.vision} />}
                      {content.strategy?.brand_promise && <Section title="Brand Promise" content={content.strategy.brand_promise} />}
                      
                      <div className="grid grid-cols-2 gap-4 mt-2">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Sections Included</p>
                          <div className="flex flex-wrap gap-1">
                            {Object.keys(content).filter(k => !['cover','template','style_dna'].includes(k)).map(k => (
                              <Badge key={k} variant="outline" className="text-[9px]">{k}</Badge>
                            ))}
                          </div>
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
