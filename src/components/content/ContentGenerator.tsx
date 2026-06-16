import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Sparkles, Copy, Check, MessageSquareText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';

interface BrandOption {
  project_id: string;
  brand_name: string;
}

const CHANNELS = [
  { id: 'instagram_post', label: 'Instagram Post' },
  { id: 'linkedin_post', label: 'LinkedIn Post' },
  { id: 'twitter_thread', label: 'Twitter Thread' },
  { id: 'blog_intro', label: 'Blog Post Intro' },
  { id: 'ad_copy', label: 'Facebook Ad Copy' },
  { id: 'email_newsletter', label: 'Email Newsletter' },
];

export function ContentGenerator({ projectId }: { projectId: string }) {
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projectId);
  const [channel, setChannel] = useState<string>('instagram_post');
  const [topic, setTopic] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState('');
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('strategies')
        .select('project_id, name, updated_at, projects(name)')
        .not('project_id', 'is', null)
        .order('updated_at', { ascending: false });
      
      const seen = new Set<string>();
      const opts: BrandOption[] = [];
      for (const r of (data || []) as any[]) {
        if (seen.has(r.project_id)) continue;
        seen.add(r.project_id);
        opts.push({
          project_id: r.project_id,
          brand_name: r.name || r.projects?.name || 'Untitled Brand',
        });
      }
      setBrands(opts);
      if (opts.length && !opts.find(o => o.project_id === selectedProjectId)) {
        setSelectedProjectId(opts[0].project_id);
      }
    })();
  }, []);

  const handleGenerate = async () => {
    if (!selectedProjectId) {
      toast({ title: 'Select a brand', description: 'Please pick a brand first.', variant: 'destructive' });
      return;
    }
    if (!topic.trim()) {
      toast({ title: 'Enter a topic', description: 'What should this content be about?', variant: 'destructive' });
      return;
    }
    setGenerating(true);
    setResult('');
    
    try {
      const channelLabel = CHANNELS.find(c => c.id === channel)?.label || channel;
      const prompt = `Act as an expert brand copywriter. Generate a ${channelLabel} about "${topic}". 
Crucially, ensure the content strictly adheres to the tone of voice and strategy defined in our brand documents. 
Do not include conversational filler like "Here is your post". Output ONLY the generated content.`;

      const customProvider = getCustomProviderParams() || {};
      
      // We leverage the refine-brand endpoint because it loads the brand strategy into context!
      const { data, error } = await supabase.functions.invoke('refine-brand', {
        body: { 
          projectId: selectedProjectId, 
          messages: [{ role: 'user', content: prompt }], 
          ...customProvider 
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setResult(data.reply);
      toast({ title: 'Content Generated', description: 'Your on-brand content is ready!' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Generation Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: 'Copied to clipboard' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black tracking-tight flex items-center gap-2">
          <MessageSquareText className="h-6 w-6" />
          Content Generator
        </h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          Auto-generate on-brand marketing copy
        </p>
      </div>

      <Card className="border border-border">
        <CardHeader className="bg-muted/30 border-b border-border pb-4">
          <CardTitle className="text-sm font-bold">Content Brief</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">1. Brand Strategy</Label>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a brand strategy" />
              </SelectTrigger>
              <SelectContent>
                {brands.length === 0 && <SelectItem value="__none" disabled>No brand strategies found</SelectItem>}
                {brands.map(b => (
                  <SelectItem key={b.project_id} value={b.project_id}>{b.brand_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">2. Channel & Format</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CHANNELS.map(c => (
                <button
                  key={c.id}
                  onClick={() => setChannel(c.id)}
                  className={`text-left border p-3 transition-colors ${channel === c.id ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/40'}`}
                >
                  <p className="text-xs font-bold">{c.label}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">3. Topic / Goal</Label>
            <Input 
              placeholder="e.g. Announcing our new summer collection, 50% off sale, etc." 
              value={topic}
              onChange={e => setTopic(e.target.value)}
            />
          </div>

          <Button onClick={handleGenerate} disabled={generating || !selectedProjectId || !topic.trim()} className="w-full sm:w-auto gap-2">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Writing Copy...' : 'Generate Content'}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <Card className="border border-border bg-muted/10 animate-fade-in-up">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4 bg-muted/30">
            <CardTitle className="text-sm font-bold">Generated Copy</CardTitle>
            <Button size="sm" variant="outline" onClick={handleCopy} className="h-8 gap-1.5">
              {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Text'}
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            <Textarea 
              value={result} 
              readOnly 
              className="min-h-[200px] resize-y font-medium text-sm leading-relaxed focus-visible:ring-0 focus-visible:border-border" 
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
