import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, ArrowDownToLine, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { StrategyDiffDialog } from './StrategyDiffDialog';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';
import { insertStrategyDoc } from '@/lib/strategyAutoSave';

interface BriefData {
  brand_name: string;
  industry: string;
  description: string;
  target_audience: string;
  competitors: string;
  tone: string[];
  differentiator: string;
}

const TONE_OPTIONS = [
  'Professional', 'Playful', 'Bold', 'Elegant', 'Minimal',
  'Warm', 'Edgy', 'Sophisticated', 'Friendly', 'Authoritative'
];

interface BrandBriefFormProps {
  projectId: string;
  onGenerated?: (result: any) => void;
}

export function BrandBriefForm({ projectId, onGenerated }: BrandBriefFormProps) {
  const [brief, setBrief] = useState<BriefData>({
    brand_name: '',
    industry: '',
    description: '',
    target_audience: '',
    competitors: '',
    tone: [],
    differentiator: '',
  });
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [diffOpen, setDiffOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const { toast } = useToast();

  const handleSaveToDocs = async () => {
    if (!brief.brand_name) {
      toast({ title: 'Brand Name Required', description: 'Enter a brand name before saving.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { id, error } = await insertStrategyDoc(projectId, brief, result || {});
    setSaving(false);
    if (error) {
      console.error('[save-strategy] failed', error);
      toast({
        title: 'Save Failed',
        description: error.message || 'Could not save to Strategy Documents.',
        variant: 'destructive',
      });
      return;
    }
    setSavedId(id);
    toast({ title: 'Saved', description: 'Strategy saved to Strategy Documents.' });
  };

  const toggleTone = (tone: string) => {
    setBrief(prev => ({
      ...prev,
      tone: prev.tone.includes(tone)
        ? prev.tone.filter(t => t !== tone)
        : [...prev.tone, tone]
    }));
  };

  const handleGenerate = async () => {
    if (!brief.brand_name || !brief.industry) {
      toast({ title: 'Missing Info', description: 'Brand name and industry are required.', variant: 'destructive' });
      return;
    }

    setGenerating(true);
    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-brand', {
        body: { brief, projectId, ...(customProvider || {}) },
      });

      const fnError = (data && (data as any).error) || null;
      if (error || fnError) {
        const msg =
          (error as any)?.context?.error ||
          (error as any)?.message ||
          fnError ||
          'Unknown error from generate-brand';
        console.error('[generate-brand] failed', { error, fnError, data });
        toast({
          title: 'Generation Failed',
          description: String(msg),
          variant: 'destructive',
        });
        return;
      }

      setResult(data);
      onGenerated?.(data);

      // Auto-save the generated strategy as a NEW document in Strategy Documents.
      // Every Generate click intentionally creates a distinct row — never overwrites.
      const { id: newId, error: saveErr } = await insertStrategyDoc(projectId, brief, data);
      if (saveErr) {
        console.error('[generate-brand] auto-save failed', saveErr);
        toast({
          title: 'Brand Identity Generated',
          description: `Generated, but auto-save failed: ${saveErr.message || 'unknown error'}`,
          variant: 'destructive',
        });
      } else {
        setSavedId(newId);
        toast({
          title: 'Brand Identity Generated',
          description: 'Saved as a new Strategy Document.',
        });
      }
    } catch (err: any) {
      console.error('[generate-brand] threw', err);
      toast({
        title: 'Generation Failed',
        description: err?.message || 'Could not generate brand identity.',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black tracking-tight">Brand Brief</h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          Submit your brief and let AI generate a complete brand identity
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Basic Info</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Brand Name</Label>
            <Input
              value={brief.brand_name}
              onChange={e => setBrief(prev => ({ ...prev, brand_name: e.target.value }))}
              placeholder="e.g., Meridian Labs"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Industry</Label>
            <Input
              value={brief.industry}
              onChange={e => setBrief(prev => ({ ...prev, industry: e.target.value }))}
              placeholder="e.g., Health Tech, Fashion, FinTech"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Brand Description</Label>
            <Textarea
              value={brief.description}
              onChange={e => setBrief(prev => ({ ...prev, description: e.target.value }))}
              placeholder="What does your brand do? What problem does it solve?"
              className="min-h-[80px]"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Audience & Market</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Target Audience</Label>
            <Textarea
              value={brief.target_audience}
              onChange={e => setBrief(prev => ({ ...prev, target_audience: e.target.value }))}
              placeholder="Who are you targeting? Age, interests, pain points..."
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Key Competitors</Label>
            <Textarea
              value={brief.competitors}
              onChange={e => setBrief(prev => ({ ...prev, competitors: e.target.value }))}
              placeholder="Who are the main competitors in this space?"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Key Differentiator</Label>
            <Textarea
              value={brief.differentiator}
              onChange={e => setBrief(prev => ({ ...prev, differentiator: e.target.value }))}
              placeholder="What makes this brand unique?"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Tone</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {TONE_OPTIONS.map(tone => (
              <Badge
                key={tone}
                variant={brief.tone.includes(tone) ? 'default' : 'outline'}
                className="cursor-pointer"
                onClick={() => toggleTone(tone)}
              >
                {tone}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Button
        className="w-full gap-2"
        size="lg"
        onClick={handleGenerate}
        disabled={generating}
      >
        {generating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Generating Brand Identity...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            Generate Brand Identity
          </>
        )}
      </Button>

      <Button
        variant="outline"
        className="w-full gap-2"
        onClick={handleSaveToDocs}
        disabled={saving}
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {savedId ? 'Save Again as New Strategy Document' : 'Save Brief to Strategy Documents'}
      </Button>



      {/* Results */}
      {result && (
        <div className="space-y-6 border-t border-border pt-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-lg font-black tracking-tight">AI Brand Identity</h3>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={handleSaveToDocs}
                disabled={saving}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {savedId ? 'Save Again as New Doc' : 'Save to Strategy Documents'}
              </Button>
              <Button
                variant="default"
                size="sm"
                className="gap-2"
                onClick={() => setDiffOpen(true)}
              >
                <ArrowDownToLine className="h-4 w-4" />
                Apply to Strategy
              </Button>
            </div>
          </div>

          <StrategyDiffDialog
            open={diffOpen}
            onOpenChange={setDiffOpen}
            projectId={projectId}
            aiResult={result}
            briefData={{
              brand_name: brief.brand_name,
              target_audience: brief.target_audience,
              competitors: brief.competitors,
              differentiator: brief.differentiator,
              tone: brief.tone,
            }}
          />

          {result.positioning && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Positioning Statement</CardTitle></CardHeader>
              <CardContent><p className="text-sm leading-relaxed">{result.positioning}</p></CardContent>
            </Card>
          )}

          {result.mission && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Mission</CardTitle></CardHeader>
              <CardContent><p className="text-sm leading-relaxed">{result.mission}</p></CardContent>
            </Card>
          )}

          {result.vision && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Vision</CardTitle></CardHeader>
              <CardContent><p className="text-sm leading-relaxed">{result.vision}</p></CardContent>
            </Card>
          )}

          {result.values && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Core Values</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {result.values.map((v: string) => (
                    <Badge key={v} variant="default">{v}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {result.archetype && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Archetype</CardTitle></CardHeader>
              <CardContent><p className="text-sm leading-relaxed">{result.archetype}</p></CardContent>
            </Card>
          )}

          {result.visual_direction && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Visual Direction</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {result.visual_direction.logo_direction && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Logo Direction</Label>
                    <p className="text-sm">{result.visual_direction.logo_direction}</p>
                  </div>
                )}
                {result.visual_direction.color_palette && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Color Palette</Label>
                    <div className="flex gap-2 mt-1">
                      {result.visual_direction.color_palette.map((color: string, i: number) => (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <div className="w-10 h-10 border border-border" style={{ backgroundColor: color }} />
                          <span className="text-[10px] font-mono text-muted-foreground">{color}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {result.visual_direction.typography && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Typography</Label>
                    <p className="text-sm">{result.visual_direction.typography}</p>
                  </div>
                )}
                {result.visual_direction.imagery_style && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Imagery Style</Label>
                    <p className="text-sm">{result.visual_direction.imagery_style}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {result.messaging && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Messaging Framework</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {result.messaging.tagline && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Tagline</Label>
                    <p className="text-sm font-semibold">{result.messaging.tagline}</p>
                  </div>
                )}
                {result.messaging.elevator_pitch && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Elevator Pitch</Label>
                    <p className="text-sm">{result.messaging.elevator_pitch}</p>
                  </div>
                )}
                {result.messaging.tone_of_voice && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Tone of Voice</Label>
                    <p className="text-sm">{result.messaging.tone_of_voice}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Naming Engine */}
          {result.naming_options && result.naming_options.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Naming Engine — 7 Essentials</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {result.naming_options.map((opt: any, i: number) => (
                  <div key={i} className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{opt.name}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[9px]">{opt.strategy}</Badge>
                        <Badge variant="default" className="text-[9px]">{opt.score}/5</Badge>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{opt.rationale}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Tagline Engine — Rule of 3 */}
          {result.tagline_options && result.tagline_options.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Tagline Engine — Rule of 3</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {result.tagline_options.map((tl: any, i: number) => (
                  <div key={i} className="p-3 rounded-md border border-border bg-muted/20 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[9px]">{tl.type}</Badge>
                      <span className="text-sm font-semibold italic">"{tl.tagline}"</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{tl.rationale}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
