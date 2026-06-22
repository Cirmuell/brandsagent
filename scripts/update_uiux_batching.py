import os

uiux_list_content = """import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, MonitorPlay, ChevronDown, ChevronUp, Trash2, Loader2, ExternalLink, FileText } from 'lucide-react';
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
  
  const [strategies, setStrategies] = useState<any[]>([]);
  const [batchGroups, setBatchGroups] = useState<any[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const { toast } = useToast();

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
    const [docsRes, strategiesRes] = await Promise.all([
      supabase.from('uiux_documents').select('*, strategies(name)').order('updated_at', { ascending: false }),
      supabase.from('strategies').select('*')
    ]);
    
    if (docsRes.error) {
      console.warn("Could not fetch uiux_documents:", docsRes.error);
    }
    
    const loadedDocs = docsRes.data || [];
    const loadedStrategies = strategiesRes.data || [];
    
    // Filter out internal system config documents from the list
    const visibleDocs = loadedDocs.filter(d => d.doc_type !== 'system_config');
    
    setDocuments(visibleDocs);
    setStrategies(loadedStrategies);
    
    // Build batches
    const groupsByStrategy: Record<string, any[]> = {};
    const unassigned: any[] = [];

    for (const doc of visibleDocs) {
      const sId = doc.strategy_id;
      if (sId) {
        if (!groupsByStrategy[sId]) groupsByStrategy[sId] = [];
        groupsByStrategy[sId].push(doc);
      } else {
        unassigned.push(doc);
      }
    }

    const batches: any[] = [];

    for (const [key, batchDocs] of Object.entries(groupsByStrategy)) {
      const matched = loadedStrategies.find(s => s.id === key);
      const sName = matched ? strategyLabel(matched) : (batchDocs[0]?.strategies?.name || 'Brand Strategy');

      batches.push({
        batchKey: key,
        batchLabel: sName,
        docs: batchDocs,
      });
    }

    if (unassigned.length > 0) {
      batches.push({
        batchKey: 'unassigned',
        batchLabel: loadedStrategies.length === 1 ? strategyLabel(loadedStrategies[0]) : 'Standalone Specs',
        docs: unassigned
      });
    }

    setBatchGroups(batches);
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

  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [key]: prev[key] === undefined ? false : !prev[key]
    }));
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
      ) : batchGroups.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-3">
            <MonitorPlay className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <p className="text-sm font-bold">No UI/UX specs yet</p>
            <p className="text-xs text-muted-foreground">Go to the UI/UX Generator to generate technical specs.</p>
            <Button size="sm" onClick={() => onNavigateToUiUx()}>Open UI/UX Studio</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {batchGroups.map(batch => {
            const isGroupExpanded = expandedGroups[batch.batchKey] !== false; // default true
            
            return (
              <div key={batch.batchKey} className="space-y-3">
                <div 
                  className="flex items-center justify-between group cursor-pointer"
                  onClick={() => toggleGroup(batch.batchKey)}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-bold tracking-tight">{batch.batchLabel}</h3>
                    <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                      {batch.docs.length} {batch.docs.length === 1 ? 'Spec' : 'Specs'}
                    </span>
                  </div>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground">
                    {isGroupExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>

                {isGroupExpanded && (
                  <div className="grid gap-3 pl-6 border-l-2 border-border/50 ml-2">
                    {batch.docs.map((doc: any) => {
                      const isExpanded = expandedId === doc.id;
                      const specNames: Record<string, string> = {
                        prd: "Product Requirements",
                        apispec: "API Specifications",
                        swr: "Software Requirements",
                        userstories: "User Stories",
                        backlog: "MVP Backlog"
                      };
                      const displayName = specNames[doc.doc_type] || doc.doc_type;

                      return (
                        <Card key={doc.id} className="transition-colors overflow-hidden">
                          <button
                            className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors text-left"
                            onClick={() => setExpandedId(isExpanded ? null : doc.id)}
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              <h3 className="text-sm font-bold truncate tracking-tight text-foreground">
                                {displayName}
                              </h3>
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                {doc.doc_type}
                              </p>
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
                            <div className="border-t border-border bg-muted/10 p-4">
                              <div className="prose prose-sm max-w-none dark:prose-invert">
                                <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-foreground bg-transparent p-0">
                                   {doc.content}
                                </pre>
                              </div>
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
"""

with open('src/components/dashboard/UiUxList.tsx', 'w', encoding='utf-8') as f:
    f.write(uiux_list_content)

print("UiUxList.tsx updated successfully!")
