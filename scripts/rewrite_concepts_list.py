import re

with open('src/components/dashboard/ConceptsList.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace load function to fetch strategies and only type=logo concepts
load_regex = r"  const load = async \(\) => \{.*?setLoading\(false\);\n  \};"
load_replacement = """  const [strategies, setStrategies] = useState<any[]>([]);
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
    const groupsByStrategy: Record<string, any[]> = {};
    const unassigned: any[] = [];

    for (const c of loadedConcepts) {
      const sId = c.vector_data?.strategy_id;
      if (sId) {
        if (!groupsByStrategy[sId]) groupsByStrategy[sId] = [];
        groupsByStrategy[sId].push(c);
      } else {
        const sName = c.vector_data?.strategy_name;
        if (sName) {
          const key = `name_${sName}`;
          if (!groupsByStrategy[key]) groupsByStrategy[key] = [];
          groupsByStrategy[key].push(c);
        } else {
          unassigned.push(c);
        }
      }
    }

    const batches: any[] = [];

    for (const [key, batchConcepts] of Object.entries(groupsByStrategy)) {
      let sName = 'Brand Strategy';
      if (!key.startsWith('name_')) {
        const matched = loadedStrategies.find(s => s.id === key);
        if (matched) {
          sName = strategyLabel(matched);
        } else {
          sName = batchConcepts[0]?.vector_data?.strategy_name || 'Brand Strategy';
        }
      } else {
        sName = key.replace('name_', '');
      }

      batches.push({
        batchKey: key,
        batchLabel: sName,
        concepts: batchConcepts,
      });
    }

    if (unassigned.length > 0) {
      batches.push({
        batchKey: 'unassigned',
        batchLabel: loadedStrategies.length === 1 ? strategyLabel(loadedStrategies[0]) : 'Standalone Concepts',
        concepts: unassigned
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
  };"""
content = re.sub(load_regex, load_replacement, content, flags=re.DOTALL)

# Replace the rendering of concepts to use batchGroups
render_regex = r"        <div className=\"space-y-3\">\n          \{concepts\.map\(\(c\) => \{\n            const isExpanded = expandedId === c\.id;.*?          \}\)\}\n        </div>"

render_replacement = """        <div className="space-y-3">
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
                                  <Section title="Rationale" content={c.rationale} />
                                  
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
        </div>"""

content = re.sub(render_regex, render_replacement, content, flags=re.DOTALL)

with open('src/components/dashboard/ConceptsList.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done")
