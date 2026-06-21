import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, MonitorPlay, ChevronDown, ChevronUp, Trash2, Loader2, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface UiUxListProps {
  onBack: () => void;
  onNavigateToUiUx: () => void;
}

export function UiUxList({ onBack, onNavigateToUiUx }: UiUxListProps) {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { toast } = useToast();

  const load = async () => {
    // Note: since uiux_documents table is new, it might throw an error if migrations aren't applied.
    // We catch and ignore in this case, simply showing empty state.
    const { data, error } = await supabase
      .from('uiux_documents')
      .select('*, strategies(name)')
      .order('updated_at', { ascending: false });
    
    if (error) {
      console.warn("Could not fetch uiux_documents, table might not exist yet:", error);
    }
    setDocuments(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
    const { error } = await supabase.from('uiux_documents').delete().eq('id', id);
    if (error) toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Document Deleted' });
      if (expandedId === id) setExpandedId(null);
      await load();
    }
    setDeletingId(null);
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
          <h2 className="text-xl font-black tracking-tight">UI/UX Specs</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
            {documents.length} saved {documents.length === 1 ? 'spec' : 'specs'}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : documents.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-3">
            <MonitorPlay className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <p className="text-sm font-bold">No UI/UX specs yet</p>
            <p className="text-xs text-muted-foreground">Go to the UI/UX Generator to generate technical specs.</p>
            <Button size="sm" onClick={() => onNavigateToUiUx()}>Open UI/UX Studio</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => {
            const isExpanded = expandedId === doc.id;
            const stratName = doc.strategies?.name || 'Unknown Strategy';
            return (
              <Card key={doc.id} className="transition-colors">
                <CardContent className="p-0">
                  <button
                    className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
                    onClick={() => setExpandedId(isExpanded ? null : doc.id)}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <h3 className="text-sm font-bold truncate uppercase tracking-wider text-primary">
                        {doc.doc_type}
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="text-[10px] text-muted-foreground">{stratName}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-foreground"
                        title="Open in UI/UX Generator"
                        onClick={(e) => { e.stopPropagation(); onNavigateToUiUx(); }}
                      >
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-muted-foreground hover:text-destructive"
                        onClick={(e) => handleDelete(doc.id, e)}
                        disabled={deletingId === doc.id}
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </Button>
                      {doc.updated_at && (
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(doc.updated_at).toLocaleDateString()}
                        </span>
                      )}
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border p-4 space-y-4">
                      <div className="prose prose-sm max-w-none dark:prose-invert">
                        <pre className="whitespace-pre-wrap font-sans text-sm text-foreground bg-transparent p-0">
                           {doc.content}
                        </pre>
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
