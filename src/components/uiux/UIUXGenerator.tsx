import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Sparkles, Copy, Check, Palette, Type } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';

interface StrategyOption {
  id: string;
  name: string | null;
  archetype_primary: string | null;
}

export function UIUXGenerator({ projectId }: { projectId: string }) {
  const [strategies, setStrategies] = useState<StrategyOption[]>([]);
  const [selectedStrategyId, setSelectedStrategyId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('id, name, archetype_primary')
        .order('updated_at', { ascending: false });
      if (data && data.length > 0) {
        setStrategies(data);
        setSelectedStrategyId(data[0].id);
      }
    };
    load();
  }, [projectId]);

  const handleGenerate = async () => {
    if (!selectedStrategyId) {
      toast({ title: 'Select a Strategy', description: 'Choose a brand strategy to generate UI config from.', variant: 'destructive' });
      return;
    }
    setGenerating(true);
    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-ui-config', {
        body: { strategyId: selectedStrategyId, ...(customProvider || {}) },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setResult(data);
      toast({ title: 'UI Config Generated', description: 'Tailwind configuration ready for export.' });
    } catch (err: any) {
      toast({ title: 'Generation Failed', description: err.message, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
    toast({ title: 'Copied!', description: `${field} copied to clipboard.` });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black tracking-tight">UI/UX Config</h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          Convert brand strategy to production-ready Tailwind CSS
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Select Brand Strategy</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Select value={selectedStrategyId} onValueChange={setSelectedStrategyId}>
            <SelectTrigger><SelectValue placeholder="Choose a strategy..." /></SelectTrigger>
            <SelectContent>
              {strategies.map(s => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name || 'Unnamed'} {s.archetype_primary ? `— ${s.archetype_primary}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button className="w-full gap-2" onClick={handleGenerate} disabled={generating || !selectedStrategyId}>
            {generating ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Generating UI Config...</>
            ) : (
              <><Sparkles className="h-4 w-4" /> Generate Tailwind Config</>
            )}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-4">
          {/* Color Tokens */}
          {result.color_tokens && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-1.5"><Palette className="h-3.5 w-3.5" /> Color Tokens (60-30-10)</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Primary (60%)', hex: result.color_tokens.primary, token: 'bg-main' },
                    { label: 'Brand (30%)', hex: result.color_tokens.secondary, token: 'text-brand' },
                    { label: 'Accent (10%)', hex: result.color_tokens.accent, token: 'btn-accent' },
                  ].map(c => (
                    <div key={c.token} className="text-center space-y-1.5">
                      <div className="w-full aspect-square border border-border rounded-sm" style={{ backgroundColor: c.hex }} />
                      <p className="text-[10px] font-mono text-muted-foreground">{c.hex}</p>
                      <Badge variant="outline" className="text-[8px]">{c.token}</Badge>
                      <p className="text-[9px] text-muted-foreground">{c.label}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Typography Tokens */}
          {result.typography_tokens && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-1.5"><Type className="h-3.5 w-3.5" /> Typography Scale</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-[10px] text-muted-foreground uppercase">Header</span><p className="font-semibold">{result.typography_tokens.header_font}</p></div>
                  <div><span className="text-[10px] text-muted-foreground uppercase">Body</span><p className="font-semibold">{result.typography_tokens.body_font}</p></div>
                  <div><span className="text-[10px] text-muted-foreground uppercase">Base Size</span><p>{result.typography_tokens.base_size}</p></div>
                  <div><span className="text-[10px] text-muted-foreground uppercase">Scale Ratio</span><p>{result.typography_tokens.scale_ratio}</p></div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Archetype Styling */}
          <Card>
            <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Archetype UI Rules</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <div className="flex gap-4">
                <div><span className="text-[10px] text-muted-foreground uppercase">Border Radius</span><p className="text-sm font-mono">{result.border_radius}</p></div>
                <div><span className="text-[10px] text-muted-foreground uppercase">Shadow Style</span><p className="text-sm font-mono">{result.shadow_style}</p></div>
              </div>
            </CardContent>
          </Card>

          {/* Handoff Note */}
          {result.handoff_note && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Handoff Note</CardTitle></CardHeader>
              <CardContent><p className="text-sm leading-relaxed text-muted-foreground">{result.handoff_note}</p></CardContent>
            </Card>
          )}

          {/* tailwind.config.js */}
          {result.tailwind_config && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-bold uppercase tracking-widest">tailwind.config.js</CardTitle>
                  <Button variant="ghost" size="sm" className="gap-1.5 h-7" onClick={() => copyToClipboard(result.tailwind_config, 'tailwind.config.js')}>
                    {copiedField === 'tailwind.config.js' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedField === 'tailwind.config.js' ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <pre className="bg-muted/50 p-4 rounded-sm text-xs font-mono overflow-x-auto max-h-80 overflow-y-auto whitespace-pre-wrap break-words">{result.tailwind_config}</pre>
              </CardContent>
            </Card>
          )}

          {/* @theme CSS */}
          {result.theme_css && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-bold uppercase tracking-widest">@theme CSS (Tailwind v4)</CardTitle>
                  <Button variant="ghost" size="sm" className="gap-1.5 h-7" onClick={() => copyToClipboard(result.theme_css, '@theme CSS')}>
                    {copiedField === '@theme CSS' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedField === '@theme CSS' ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <pre className="bg-muted/50 p-4 rounded-sm text-xs font-mono overflow-x-auto max-h-80 overflow-y-auto whitespace-pre-wrap break-words">{result.theme_css}</pre>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
