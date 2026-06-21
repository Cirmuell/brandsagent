import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, Copy, Check, MessageSquareText, RefreshCw, Send, CheckCircle2, AlertCircle, History, Info, ChevronLeft, ChevronRight, Wand2, Target } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';
import { EmptyState } from '@/components/EmptyState';
import { WorkflowBreadcrumb, NextStepPill } from '@/components/WorkflowBreadcrumb';

interface BrandOption {
  project_id: string;
  brand_name: string;
}

const CHANNELS = [
  { id: 'instagram_post', label: 'Instagram Post', desc: 'Visual hook & engaging caption' },
  { id: 'linkedin_post', label: 'LinkedIn Post', desc: 'Professional thought leadership' },
  { id: 'twitter_thread', label: 'Twitter Thread', desc: 'Punchy hook & valuable insights' },
  { id: 'blog_intro', label: 'Blog Intro / Outline', desc: 'SEO-focused reader engagement' },
  { id: 'ad_copy', label: 'Facebook / Meta Ad', desc: 'High-converting hook, body & CTA' },
  { id: 'email_newsletter', label: 'Email Newsletter', desc: 'Personal, value-packed newsletter' },
  { id: 'product_description', label: 'Product Description', desc: 'Convert features into benefits' },
];

const AUDIENCES = [
  { id: 'general', label: 'General Audience' },
  { id: 'b2b', label: 'B2B Stakeholders / Execs' },
  { id: 'tech', label: 'Tech Professionals & Developers' },
  { id: 'consumers', label: 'Everyday Consumers' },
  { id: 'creatives', label: 'Creatives & Designers' },
  { id: 'students', label: 'Students & Educators' },
];

const TONES = [
  { id: 'brand', label: 'Standard Brand Voice' },
  { id: 'bold', label: 'Bold, Punchy & Assertive' },
  { id: 'educational', label: 'Educational & Authoritative' },
  { id: 'storytelling', label: 'Narrative & Storytelling' },
  { id: 'playful', label: 'Playful, Witty & Casual' },
  { id: 'empathetic', label: 'Empathetic & Supportive' },
];

export function ContentGenerator({ projectId, onNavigate }: { projectId: string; onNavigate?: (tab: string) => void }) {
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projectId);
  const [channel, setChannel] = useState<string>('instagram_post');
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('general');
  const [tone, setTone] = useState('brand');
  const [talkingPoints, setTalkingPoints] = useState('');
  
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState('');
  const [copied, setCopied] = useState(false);
  
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [refinePrompt, setRefinePrompt] = useState('');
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
    
    try {
      const channelLabel = CHANNELS.find(c => c.id === channel)?.label || channel;
      const audienceLabel = AUDIENCES.find(a => a.id === audience)?.label || audience;
      const toneLabel = TONES.find(t => t.id === tone)?.label || tone;
      
      const prompt = `Act as an expert brand copywriter and brand designer. 
Generate high-converting, engaging ${channelLabel} copy about "${topic}".

STRATEGIC BRIEF:
- Target Audience: ${audienceLabel}
- Tone / Style Modifier: ${toneLabel}
${talkingPoints.trim() ? `- Key Selling Points / CTAs / Keywords to include: ${talkingPoints}` : ''}

Crucially, ensure the content strictly adheres to the tone of voice and strategy defined in our brand documents. 
Provide:
- An attention-grabbing hook or header
- Clear value-focused body paragraphs
- A strong call to action (CTA)

Do not include conversational filler like "Here is your post". Output ONLY the generated content.`;

      const customProvider = getCustomProviderParams() || {};
      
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
      setHistory([data.reply]);
      setHistoryIndex(0);
      toast({ title: 'Content Generated', description: 'Your strategic copy is ready!' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Generation Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const handleRefine = async (instruction: string) => {
    if (!selectedProjectId) return;
    if (!result) return;
    setGenerating(true);
    
    try {
      const prompt = `Here is the current content draft:
"""
${result}
"""

Please refine this content according to the following strategic instruction: "${instruction}". 
Ensure the core messaging remains intact and complies with the tone guidelines.
Do not include conversational filler. Output ONLY the updated content.`;

      const customProvider = getCustomProviderParams() || {};
      
      const { data, error } = await supabase.functions.invoke('refine-brand', {
        body: { 
          projectId: selectedProjectId, 
          messages: [{ role: 'user', content: prompt }], 
          ...customProvider 
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const newReply = data.reply;
      const updatedHistory = history.slice(0, historyIndex + 1);
      updatedHistory.push(newReply);
      setHistory(updatedHistory);
      setHistoryIndex(updatedHistory.length - 1);
      setResult(newReply);
      setRefinePrompt('');
      toast({ title: 'Draft Refined', description: 'Content has been updated!' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Refinement Failed', description: e.message || 'Unknown error', variant: 'destructive' });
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

  const navigateHistory = (direction: 'back' | 'forward') => {
    if (direction === 'back' && historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setResult(history[nextIdx]);
    } else if (direction === 'forward' && historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setResult(history[nextIdx]);
    }
  };

  // Strategic Scorecard Analysis
  const analyzeDraft = (text: string) => {
    if (!text) return { hook: false, body: false, cta: false, readTime: '0s', wordCount: 0 };
    const words = text.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;
    const seconds = Math.max(1, Math.round((wordCount / 200) * 60));
    const readTime = seconds >= 60 ? `${Math.round(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;

    const sentences = text.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
    const firstSentence = sentences[0] || '';
    const hookRegex = /\b(why|how|what|are|do|want|need|imagine|discover|secrets?|stop|introducing|new|free|save|discover)\b/i;
    const hasHook = firstSentence.includes('?') || firstSentence.includes('!') || hookRegex.test(firstSentence) || firstSentence.length < 60;

    const benefitRegex = /\b(you|your|save|benefit|get|help|improve|boost|grow|make|learn|why|best|easy|simple|free)\b/i;
    const hasBody = benefitRegex.test(text) && wordCount > 25;

    const ctaRegex = /\b(click|visit|link|buy|shop|get|order|sign|register|join|download|use code|check out|read|start|try)\b/i;
    const hasCta = ctaRegex.test(text);

    return { hook: hasHook, body: hasBody, cta: hasCta, readTime, wordCount };
  };

  const scorecard = analyzeDraft(result);

  return (
    <div className="space-y-6">
      {onNavigate && (
        <div className="mb-2">
          <WorkflowBreadcrumb current="content" onNavigate={onNavigate} />
        </div>
      )}

      {brands.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No brand strategy found"
          description="Content generation requires a brand strategy to define your tone of voice and archetype. Create your strategy first."
          action={{ label: 'Create Brand Strategy', onClick: () => onNavigate?.('strategy') }}
        />
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-xl md:text-2xl font-black tracking-tight flex items-center gap-2">
                <MessageSquareText className="h-6 w-6 text-primary shrink-0" />
                Brand Designer Workspace
              </h2>
              <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
                Generate, refine, and grade high-converting marketing copy
              </p>
            </div>

        <div className="flex items-center gap-2 self-stretch md:self-auto min-w-0 w-full md:w-72">
          <Label htmlFor="brand-select" className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground whitespace-nowrap">Brand:</Label>
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger id="brand-select" className="w-full bg-background border-border/80">
              <SelectValue placeholder="Select Brand" />
            </SelectTrigger>
            <SelectContent>
              {brands.length === 0 && <SelectItem value="__none" disabled>No brands found</SelectItem>}
              {brands.map(b => (
                <SelectItem key={b.project_id} value={b.project_id}>{b.brand_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column - Brief Inputs */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border border-border shadow-sm">
            <CardHeader className="bg-muted/30 border-b border-border py-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wider">Content Briefing</CardTitle>
              <CardDescription className="text-[11px] text-muted-foreground">Define your strategy, audience, and goal</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-5">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">1. Channel & Format Preset</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {CHANNELS.map(c => (
                    <button
                      key={c.id}
                      onClick={() => setChannel(c.id)}
                      className={`text-left border p-2.5 rounded-lg transition-all ${
                        channel === c.id 
                          ? 'border-primary bg-primary/5 text-primary shadow-sm' 
                          : 'border-border hover:border-foreground/30 hover:bg-muted/30'
                      }`}
                    >
                      <p className="text-xs font-bold">{c.label}</p>
                      <p className="text-[9px] text-muted-foreground truncate mt-0.5">{c.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="audience-select" className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">2. Target Audience</Label>
                  <Select value={audience} onValueChange={setAudience}>
                    <SelectTrigger id="audience-select" className="h-9">
                      <SelectValue placeholder="Audience" />
                    </SelectTrigger>
                    <SelectContent>
                      {AUDIENCES.map(a => (
                        <SelectItem key={a.id} value={a.id}>{a.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tone-select" className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">3. Tone Modifier</Label>
                  <Select value={tone} onValueChange={setTone}>
                    <SelectTrigger id="tone-select" className="h-9">
                      <SelectValue placeholder="Tone Modifier" />
                    </SelectTrigger>
                    <SelectContent>
                      {TONES.map(t => (
                        <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="topic-input" className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">4. Core Topic or Goal</Label>
                <Input 
                  id="topic-input"
                  placeholder="e.g. Launching a biodegradable running shoe" 
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="points-input" className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">5. Specific Keywords or Call to Action (Optional)</Label>
                <Textarea 
                  id="points-input"
                  placeholder="e.g. Include code ECO20 for 20% off. Highlight the seamless knit fabric." 
                  value={talkingPoints}
                  onChange={e => setTalkingPoints(e.target.value)}
                  className="min-h-[70px] text-xs resize-none"
                />
              </div>

              <Button onClick={handleGenerate} disabled={generating || !selectedProjectId || !topic.trim()} className="w-full gap-2 shadow-sm font-semibold text-xs py-2">
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {generating ? 'Formulating Copy...' : 'Generate Strategic Copy'}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Workstation Output & Refinements */}
        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <Card className="border border-dashed border-border/80 h-[500px] flex flex-col items-center justify-center text-center p-6 bg-muted/5 rounded-xl shadow-none">
              <div className="p-4 bg-muted/40 rounded-full border border-border/60 mb-4 animate-pulse">
                <Wand2 className="h-8 w-8 text-muted-foreground/60" />
              </div>
              <h3 className="text-sm font-bold tracking-tight mb-1 text-foreground/80">Brand Designer Editor Workspace</h3>
              <p className="text-xs text-muted-foreground max-w-xs mb-6">
                Your generated copy, optimization stats, and revision toolset will populate here once you submit the brief.
              </p>
              <div className="max-w-xs text-left bg-muted/20 border border-border/50 rounded-lg p-3 text-[11px] text-muted-foreground space-y-2">
                <p className="font-bold text-foreground/70 flex items-center gap-1">
                  <Info className="h-3 w-3 text-primary" /> Brand Designer Tip
                </p>
                <p className="italic">"The best copy speaks directly to the specific persona's values using their own vocabulary. Try defining clear Keywords."</p>
              </div>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Main Copy Area */}
              <Card className="border border-border shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border py-3 bg-muted/20">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider">Workspace Draft</CardTitle>
                    {history.length > 1 && (
                      <div className="flex items-center gap-1 bg-muted px-1.5 py-0.5 rounded border text-[10px]">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => navigateHistory('back')} 
                          disabled={historyIndex <= 0}
                          className="h-4 w-4 p-0 text-muted-foreground disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </Button>
                        <span className="font-mono">{historyIndex + 1}/{history.length}</span>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => navigateHistory('forward')} 
                          disabled={historyIndex >= history.length - 1}
                          className="h-4 w-4 p-0 text-muted-foreground disabled:opacity-30"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <Button size="sm" variant="outline" onClick={handleCopy} className="h-8 gap-1 text-xs">
                    {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <Textarea 
                    value={result} 
                    onChange={e => setResult(e.target.value)}
                    className="min-h-[220px] resize-y font-medium text-sm leading-relaxed border-border/80 focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary" 
                  />

                  {/* Strategic Scorecard Panel */}
                  <div className="border border-border/60 bg-muted/10 rounded-lg p-3 space-y-2">
                    <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> Copywriting Scorecard
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1.5">
                      <div className="bg-background border border-border/40 rounded p-2 text-center">
                        <p className="text-[9px] text-muted-foreground uppercase font-bold">Word Count</p>
                        <p className="text-sm font-black mt-0.5">{scorecard.wordCount}</p>
                      </div>
                      <div className="bg-background border border-border/40 rounded p-2 text-center">
                        <p className="text-[9px] text-muted-foreground uppercase font-bold">Read Time</p>
                        <p className="text-sm font-black mt-0.5 text-primary">{scorecard.readTime}</p>
                      </div>
                      <div className="bg-background border border-border/40 rounded p-2 flex flex-col items-center justify-center">
                        <p className="text-[9px] text-muted-foreground uppercase font-bold">Hook Pres.</p>
                        {scorecard.hook ? (
                          <Badge variant="secondary" className="bg-green-500/10 text-green-600 border border-green-500/20 text-[9px] font-bold py-0 px-1 mt-1">Yes</Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-amber-500/10 text-amber-600 border border-amber-500/20 text-[9px] font-bold py-0 px-1 mt-1">Weak</Badge>
                        )}
                      </div>
                      <div className="bg-background border border-border/40 rounded p-2 flex flex-col items-center justify-center">
                        <p className="text-[9px] text-muted-foreground uppercase font-bold">Value Body</p>
                        {scorecard.body ? (
                          <Badge variant="secondary" className="bg-green-500/10 text-green-600 border border-green-500/20 text-[9px] font-bold py-0 px-1 mt-1">Yes</Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-amber-500/10 text-amber-600 border border-amber-500/20 text-[9px] font-bold py-0 px-1 mt-1">Check</Badge>
                        )}
                      </div>
                      <div className="bg-background border border-border/40 rounded p-2 flex flex-col items-center justify-center col-span-2 sm:col-span-1">
                        <p className="text-[9px] text-muted-foreground uppercase font-bold">CTA Found</p>
                        {scorecard.cta ? (
                          <Badge variant="secondary" className="bg-green-500/10 text-green-600 border border-green-500/20 text-[9px] font-bold py-0 px-1 mt-1">Yes</Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-red-500/10 text-red-600 border border-red-500/20 text-[9px] font-bold py-0 px-1 mt-1">Missing</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Revision / Refinement Cockpit */}
              <Card className="border border-border shadow-sm">
                <CardHeader className="py-3.5 border-b border-border bg-muted/20">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider">Brand Designer Refinement Cockpit</CardTitle>
                  <CardDescription className="text-[10px] text-muted-foreground">Polish, shorten, or reformulate your draft in one-click</CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  {/* Presets */}
                  <div className="space-y-1.5">
                    <Label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground">Revision Presets</Label>
                    <div className="flex flex-wrap gap-1.5">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleRefine("Make it significantly shorter, punchier, and more concise.")}
                        disabled={generating}
                        className="text-[11px] h-7 px-2.5"
                      >
                        ⚡ Make Punchy
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleRefine("Expand this draft with more rich details, arguments, and supporting points.")}
                        disabled={generating}
                        className="text-[11px] h-7 px-2.5"
                      >
                        📝 Expand Draft
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleRefine("Add relevant, professional emojis to visually organize and liven up the copy.")}
                        disabled={generating}
                        className="text-[11px] h-7 px-2.5"
                      >
                        😊 Add Emojis
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleRefine("Rewrite the opening sentence to be a high-engagement storytelling hook.")}
                        disabled={generating}
                        className="text-[11px] h-7 px-2.5"
                      >
                        🪝 Storytelling Hook
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleRefine("Make the copy sound highly professional, expert, authoritative, and corporately sound.")}
                        disabled={generating}
                        className="text-[11px] h-7 px-2.5"
                      >
                        💼 Professional Tone
                      </Button>
                    </div>
                  </div>

                  {/* Custom Command Input */}
                  <div className="space-y-2">
                    <Label htmlFor="refinement-input" className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground">Custom Instructions</Label>
                    <div className="flex gap-2">
                      <Input
                        id="refinement-input"
                        placeholder="e.g. Rewrite as a question, translate to German, add hashtag ideas..."
                        value={refinePrompt}
                        onChange={e => setRefinePrompt(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && refinePrompt.trim() && !generating) {
                            handleRefine(refinePrompt);
                          }
                        }}
                        disabled={generating}
                        className="h-9 text-xs"
                      />
                      <Button 
                        size="icon" 
                        onClick={() => handleRefine(refinePrompt)} 
                        disabled={generating || !refinePrompt.trim()}
                        className="h-9 w-9 shrink-0"
                      >
                        {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
