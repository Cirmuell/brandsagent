import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { useStrategySync } from '@/hooks/useStrategySync';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Sparkles, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';
import { WorkflowBreadcrumb, NextStepPill } from '@/components/WorkflowBreadcrumb';

const ARCHETYPES = [
  'Innocent', 'Sage', 'Explorer', 'Outlaw', 'Magician', 'Hero',
  'Lover', 'Jester', 'Everyman', 'Caregiver', 'Ruler', 'Creator'
];

const ARCHETYPE_HINTS: Record<string, string> = {
  Innocent: 'Optimism, simplicity, purity. (e.g., Dove, Coca-Cola)',
  Sage: 'Wisdom, knowledge, truth. (e.g., Google, BBC)',
  Explorer: 'Freedom, discovery, adventure. (e.g., Jeep, Patagonia)',
  Outlaw: 'Rebellion, disruption, liberation. (e.g., Harley-Davidson, Diesel)',
  Magician: 'Transformation, vision, innovation. (e.g., Apple, Disney)',
  Hero: 'Courage, mastery, achievement. (e.g., Nike, FedEx)',
  Lover: 'Passion, intimacy, sensuality. (e.g., Chanel, Victoria\'s Secret)',
  Jester: 'Fun, humor, living in the moment. (e.g., M&M\'s, Old Spice)',
  Everyman: 'Belonging, equality, authenticity. (e.g., IKEA, Target)',
  Caregiver: 'Service, compassion, generosity. (e.g., Johnson & Johnson, UNICEF)',
  Ruler: 'Control, stability, power. (e.g., Rolex, Mercedes-Benz)',
  Creator: 'Innovation, self-expression, artistry. (e.g., Lego, Adobe)',
};

const TONE_OPTIONS = [
  'Professional', 'Playful', 'Bold', 'Elegant', 'Minimal',
  'Warm', 'Edgy', 'Sophisticated', 'Friendly', 'Authoritative',
  'Inspirational', 'Witty'
];

export interface StrategyEditorRef {
  applyData: (fields: any) => void;
}

export const StrategyEditor = forwardRef<StrategyEditorRef, { projectId: string; loadStrategyId?: string | null; onCreated?: (id: string) => void; onNavigate?: (tab: string) => void }>(
  ({ projectId, loadStrategyId, onCreated, onNavigate }, ref) => {
  const { data, updateField, saveToDb, status } = useStrategySync(projectId, loadStrategyId);
  const [generating, setGenerating] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<any>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (!loadStrategyId && data?.id) {
      onCreated?.(data.id as string);
    }
  }, [data?.id, loadStrategyId, onCreated]);

  useImperativeHandle(ref, () => ({
    applyData: (fields: any) => {
      updateField(fields);
    }
  }));

  if (!data) return (
    <div className="flex items-center justify-center py-20">
      <p className="text-sm text-muted-foreground">Loading strategy...</p>
    </div>
  );

  const handleValueAdd = (value: string) => {
    if (!value.trim() || (data.values || []).includes(value.trim())) return;
    updateField({ values: [...(data.values || []), value.trim()] });
  };

  const handleValueRemove = (value: string) => {
    updateField({ values: (data.values || []).filter((v: string) => v !== value) });
  };

  const handleToneToggle = (tone: string) => {
    const current = data.tone_of_voice || [];
    if (current.includes(tone)) {
      updateField({ tone_of_voice: current.filter((t: string) => t !== tone) });
    } else {
      updateField({ tone_of_voice: [...current, tone] });
    }
  };

  const handleGenerate = async () => {
    if (!data.name || (!data.audience && !data.elevator_pitch)) {
      toast({ 
        title: 'Missing Context', 
        description: 'Provide a Brand Name and at least some Target Audience or Elevator Pitch so the AI has context.', 
        variant: 'destructive' 
      });
      return;
    }

    setGenerating(true);
    try {
      const customProvider = getCustomProviderParams();
      // Map current strategy data to the "brief" format expected by the edge function
      const brief = {
        brand_name: data.name,
        industry: data.competitors || 'General Industry', 
        description: data.elevator_pitch || data.mission || '',
        target_audience: data.audience || '',
        competitors: data.competitors || '',
        tone: data.tone_of_voice || [],
        differentiator: data.differentiators || ''
      };

      const { data: resultData, error } = await supabase.functions.invoke('generate-brand', {
        body: { brief, projectId, ...(customProvider || {}) },
      });

      const fnError = (resultData && (resultData as any).error) || null;
      if (error || fnError) {
        throw new Error(fnError || error?.message || 'Unknown error');
      }

      // Auto-save the generated text into the active Strategy Document (only if empty)
      const newStrategyData: any = {};
      if (resultData.mission && !data.mission) newStrategyData.mission = resultData.mission;
      if (resultData.vision && !data.vision) newStrategyData.vision = resultData.vision;
      if (resultData.positioning && !data.positioning_statement) newStrategyData.positioning_statement = resultData.positioning;
      if (resultData.values && (!data.values || data.values.length === 0)) newStrategyData.values = resultData.values;
      if (resultData.archetype && !data.archetype_primary) newStrategyData.archetype_primary = resultData.archetype;
      
      if (Object.keys(newStrategyData).length > 0) {
        updateField(newStrategyData);
      }

      setAiSuggestions(resultData);
      toast({ title: 'Strategy Generated ✨', description: 'Your empty strategy fields have been auto-filled!' });

    } catch (err: any) {
      console.error(err);
      toast({ title: 'Generation Failed', description: err.message, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {onNavigate && (
        <div className="mb-2">
          <WorkflowBreadcrumb current="strategy" onNavigate={onNavigate} />
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black tracking-tight">Brand Strategy Editor</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">Define the strategic core</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          <span className="text-[10px] font-bold uppercase tracking-widest bg-muted text-muted-foreground px-2 py-1 rounded">
            {status}
          </span>
          <Button onClick={handleGenerate} disabled={generating} size="sm" className="gap-2 shadow-lg shadow-primary/20 w-full sm:w-auto justify-center">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Auto-Complete with AI
          </Button>
        </div>
      </div>

      {/* Brand Name */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Name</CardTitle></CardHeader>
        <CardContent>
          <Input
            value={data.name || ''}
            onChange={(e) => updateField({ name: e.target.value })}
            placeholder="Enter your brand name..."
          />
          <p className="text-[10px] text-muted-foreground mt-1">This name is used to identify this strategy.</p>
        </CardContent>
      </Card>

      {/* Audience */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Target Audience</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.audience || ''}
            onChange={(e) => updateField({ audience: e.target.value })}
            placeholder="Who is your ideal customer? Demographics, psychographics, pain points..."
            className="min-h-[80px]"
          />
        </CardContent>
      </Card>

      {/* Competitive Landscape */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Competitive Landscape</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Key Competitors</Label>
            <Textarea
              value={data.competitors || ''}
              onChange={(e) => updateField({ competitors: e.target.value })}
              placeholder="List main competitors and what they're known for..."
              className="min-h-[60px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Key Differentiators</Label>
            <Textarea
              value={data.differentiators || ''}
              onChange={(e) => updateField({ differentiators: e.target.value })}
              placeholder="What makes your brand uniquely different from competitors?"
              className="min-h-[60px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Vision & Mission */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">The WHAT — Vision</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.vision || ''}
            onChange={(e) => updateField({ vision: e.target.value })}
            placeholder="The future state your brand is building toward..."
            className="min-h-[80px]"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">The HOW — Mission</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.mission || ''}
            onChange={(e) => updateField({ mission: e.target.value })}
            placeholder="The daily actions and commitments that drive your vision..."
            className="min-h-[80px]"
          />
        </CardContent>
      </Card>

      {/* Brand Promise */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Promise</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            value={data.brand_promise || ''}
            onChange={(e) => updateField({ brand_promise: e.target.value })}
            placeholder="The one commitment your brand makes to every customer..."
            className="min-h-[60px]"
          />
          <p className="text-[10px] text-muted-foreground">The core benefit or experience customers can always expect.</p>
        </CardContent>
      </Card>

      {/* Positioning Statement */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Positioning Statement</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            value={data.positioning_statement || ''}
            onChange={(e) => updateField({ positioning_statement: e.target.value })}
            placeholder="For [target audience], [brand] is the [category] that [key benefit] because [reason to believe]..."
            className="min-h-[80px]"
          />
          <p className="text-[10px] text-muted-foreground">A concise statement defining your unique market position.</p>
        </CardContent>
      </Card>

      {/* Tagline / Elevator Pitch */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Tagline & Elevator Pitch</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Tagline</Label>
            <Input
              value={data.tagline || ''}
              onChange={(e) => updateField({ tagline: e.target.value })}
              placeholder='e.g., "Just Do It", "Think Different"'
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Elevator Pitch (30 seconds)</Label>
            <Textarea
              value={data.elevator_pitch || ''}
              onChange={(e) => updateField({ elevator_pitch: e.target.value })}
              placeholder="A brief, compelling description of what your brand does and why it matters..."
              className="min-h-[60px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Brand Values */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Values</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(data.values || []).map((v: string) => (
              <Badge
                key={v}
                variant="default"
                className="cursor-pointer"
                onClick={() => handleValueRemove(v)}
              >
                {v} ×
              </Badge>
            ))}
          </div>
          <Input
            placeholder="Type a value and press Enter..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleValueAdd(e.currentTarget.value);
                e.currentTarget.value = '';
              }
            }}
          />
          <p className="text-[10px] text-muted-foreground">Click a value to remove it</p>
        </CardContent>
      </Card>

      {/* Brand Personality & Tone */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Personality & Voice</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Brand Personality</Label>
            <Textarea
              value={data.brand_personality || ''}
              onChange={(e) => updateField({ brand_personality: e.target.value })}
              placeholder="If your brand were a person, how would you describe their personality?"
              className="min-h-[60px]"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Tone of Voice</Label>
            <div className="flex flex-wrap gap-2">
              {TONE_OPTIONS.map(tone => (
                <Badge
                  key={tone}
                  variant={(data.tone_of_voice || []).includes(tone) ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => handleToneToggle(tone)}
                >
                  {tone}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Brand Archetypes */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Archetype</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Primary Archetype</Label>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPES.map((a) => (
                <Badge
                  key={a}
                  variant={data.archetype_primary === a ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => updateField({ archetype_primary: a })}
                >
                  {a}
                </Badge>
              ))}
            </div>
            {data.archetype_primary && (
              <p className="mt-2 text-xs text-muted-foreground">
                {ARCHETYPE_HINTS[data.archetype_primary]}
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Secondary Archetype</Label>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPES.filter(a => a !== data.archetype_primary).map((a) => (
                <Badge
                  key={a}
                  variant={data.archetype_secondary === a ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => updateField({ archetype_secondary: a })}
                >
                  {a}
                </Badge>
              ))}
            </div>
            {data.archetype_secondary && (
              <p className="mt-2 text-xs text-muted-foreground">
                {ARCHETYPE_HINTS[data.archetype_secondary]}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* AI Suggestions (Only appears after clicking the magic button) */}
      {aiSuggestions && (
        <div className="space-y-6 pt-10 border-t border-border animate-fade-in-up">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-black tracking-tight">AI Ideation Engine</h3>
          </div>
          
          {/* Tagline Engine */}
          {aiSuggestions.tagline_options && aiSuggestions.tagline_options.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Alternative Taglines</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {aiSuggestions.tagline_options.map((tl: any, i: number) => (
                  <div key={i} className="p-3 rounded-md border border-border bg-muted/20 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Badge variant="outline" className="text-[9px] shrink-0">{tl.type}</Badge>
                        <span className="text-sm font-semibold italic break-words">"{tl.tagline}"</span>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => updateField({ tagline: tl.tagline })} className="w-full sm:w-auto shrink-0 justify-center">Use Tagline</Button>
                    </div>
                    <p className="text-xs text-muted-foreground">{tl.rationale}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Naming Engine */}
          {aiSuggestions.naming_options && aiSuggestions.naming_options.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Naming Engine</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {aiSuggestions.naming_options.map((opt: any, i: number) => (
                  <div key={i} className="p-3 rounded-md border border-border bg-muted/20 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-sm font-bold">{opt.name}</span>
                        <Badge variant="outline" className="text-[9px] shrink-0">{opt.strategy}</Badge>
                        <Badge variant="default" className="text-[9px] shrink-0">{opt.score}/5</Badge>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => updateField({ name: opt.name })} className="w-full sm:w-auto shrink-0 justify-center">Use Name</Button>
                    </div>
                    <p className="text-xs text-muted-foreground">{opt.rationale}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Save + Next Step */}
      <div className="pt-8 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {status === 'saved' && onNavigate && (
            <NextStepPill current="strategy" onNavigate={onNavigate} />
          )}
        </div>
        <Button onClick={saveToDb} size="lg" className="w-full sm:w-auto px-8 shadow-lg justify-center">
          {status === 'saving' ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          {status === 'saved' ? 'Saved ✓' : 'Save Strategy'}
        </Button>
      </div>

    </div>
  );
});
