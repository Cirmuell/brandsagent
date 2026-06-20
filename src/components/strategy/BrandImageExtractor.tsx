import React, { useState, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Upload, Globe, Loader2, ImageIcon, ArrowDownToLine } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface BrandImageExtractorProps {
  onApply: (extracted: Record<string, any>) => void;
}

function Section({ label, value }: { label: string; value: any }) {
  if (!value) return null;
  if (Array.isArray(value)) {
    return (
      <div>
        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">{label}</p>
        <div className="flex flex-wrap gap-1.5">
          {value.map((v: string, i: number) => (
            <Badge key={i} variant="outline" className="text-[9px]">
              {typeof v === 'string' ? v : JSON.stringify(v)}
            </Badge>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div>
      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">{label}</p>
      <p className="text-sm leading-relaxed">{typeof value === 'object' ? JSON.stringify(value) : String(value)}</p>
    </div>
  );
}

export function BrandImageExtractor({ onApply }: BrandImageExtractorProps) {
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [result, setResult] = useState<Record<string, any> | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [mode, setMode] = useState<'url' | 'image'>('url');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const extractFromWebsite = async () => {
    if (!websiteUrl.trim()) return;
    setExtracting(true);
    setPreviewSrc(null);
    try {
      const { getCustomProviderParams } = await import('@/components/settings/AIProviderSettings');
      const customConfig = getCustomProviderParams() || {};
      const { data, error } = await supabase.functions.invoke('extract-brand-from-url', {
        body: { websiteUrl: websiteUrl.trim(), ...customConfig },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setResult(data);
      toast({ title: 'Brand Info Extracted', description: 'Review the extracted details below.' });
    } catch (err: any) {
      toast({ title: 'Extraction Failed', description: err.message, variant: 'destructive' });
    } finally {
      setExtracting(false);
    }
  };

  const extractFromFile = async (file: File) => {
    setExtracting(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setPreviewSrc(dataUrl);
      const base64 = dataUrl.split(',')[1];
      const mimeType = file.type || 'image/png';
      try {
        const { getCustomProviderParams } = await import('@/components/settings/AIProviderSettings');
        const customConfig = getCustomProviderParams() || {};
        const { data, error } = await supabase.functions.invoke('extract-brand-from-image', {
          body: { imageBase64: base64, mimeType, ...customConfig },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        setResult(data);
        toast({ title: 'Brand Info Extracted', description: 'Review the extracted details below.' });
      } catch (err: any) {
        toast({ title: 'Extraction Failed', description: err.message, variant: 'destructive' });
      } finally {
        setExtracting(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApply = () => {
    if (!result) return;
    const strategyFields: Record<string, any> = {};
    const fieldMap: Record<string, string> = {
      brand_name: 'name',
      vision: 'vision',
      mission: 'mission',
      brand_promise: 'brand_promise',
      positioning_statement: 'positioning_statement',
      tagline: 'tagline',
      audience: 'audience',
      brand_personality: 'brand_personality',
      archetype_primary: 'archetype_primary',
      archetype_secondary: 'archetype_secondary',
      competitors: 'competitors',
      differentiators: 'differentiators',
      elevator_pitch: 'elevator_pitch',
    };
    const s = (v: any): string => {
      if (typeof v === 'string') return v.trim();
      if (Array.isArray(v)) return v.map(x => String(x)).join(', ');
      if (v == null) return '';
      return String(v);
    };

    const toStringArray = (v: any): string[] => {
      if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
      if (typeof v === 'string') return v.split(',').map((x) => x.trim()).filter(Boolean);
      return [];
    };

    for (const [from, to] of Object.entries(fieldMap)) {
      if (result[from]) strategyFields[to] = s(result[from]);
    }
    if (result.values) strategyFields.values = toStringArray(result.values);
    if (result.tone_of_voice) strategyFields.tone_of_voice = toStringArray(result.tone_of_voice);
    onApply(strategyFields);
    toast({ title: 'Applied to Strategy', description: 'Extracted brand info has been applied to your strategy fields.' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
          <Globe className="h-4 w-4" strokeWidth={1.5} />
          Extract Brand from Source
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Paste any URL — website, Facebook, Instagram, TikTok, LinkedIn, or any online brand presence — to auto-extract strategy information.
        </p>

        {/* URL Input */}
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Source URL</Label>
          <div className="flex gap-2">
            <Input
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://example.com or social media link"
              className="flex-1"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={extractFromWebsite}
              disabled={extracting || !websiteUrl.trim()}
              className="gap-1.5 shrink-0"
            >
              {extracting && mode === 'url' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Globe className="h-3 w-3" />}
              Extract
            </Button>
          </div>
        </div>

        {/* Image Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <span className="text-xs text-muted-foreground">or upload a brand image (logo, packaging, etc.)</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setMode('image');
                extractFromFile(file);
              }
            }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={extracting}
            className="gap-1.5 self-start sm:self-auto"
          >
            {extracting && mode === 'image' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
            Upload
          </Button>
        </div>

        {/* Image Preview */}
        {previewSrc && (
          <div className="border border-border rounded-sm p-3 flex justify-center bg-muted/20">
            <img src={previewSrc} alt="Brand reference" className="max-h-32 object-contain" />
          </div>
        )}

        {/* Extracted Results */}
        {result && (
          <div className="border-t border-border pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Extracted Brand Info</p>
              <Button size="sm" onClick={handleApply} className="gap-1.5 text-xs">
                <ArrowDownToLine className="h-3 w-3" />
                Apply to Strategy
              </Button>
            </div>
            <Section label="Brand Name" value={result.brand_name} />
            <Section label="Industry" value={result.industry} />
            <Section label="Vision" value={result.vision} />
            <Section label="Mission" value={result.mission} />
            <Section label="Brand Promise" value={result.brand_promise} />
            <Section label="Positioning" value={result.positioning_statement} />
            <Section label="Tagline" value={result.tagline} />
            <Section label="Elevator Pitch" value={result.elevator_pitch} />
            <Section label="Audience" value={result.audience} />
            <Section label="Personality" value={result.brand_personality} />
            <Section label="Primary Archetype" value={result.archetype_primary} />
            <Section label="Secondary Archetype" value={result.archetype_secondary} />
            <Section label="Values" value={result.values} />
            <Section label="Tone of Voice" value={result.tone_of_voice} />
            <Section label="Competitors" value={result.competitors} />
            <Section label="Differentiators" value={result.differentiators} />
            {result.colors?.length > 0 && (
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Detected Colors</p>
                <div className="flex flex-wrap gap-2">
                  {result.colors.map((c: any, i: number) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <div className="w-4 h-4 border border-border rounded-sm" style={{ backgroundColor: c.hex }} />
                      <span className="text-[9px] font-mono text-muted-foreground">{c.hex}</span>
                      <span className="text-[9px] text-muted-foreground">{c.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <Section label="Typography" value={result.typography_style} />
            <Section label="Visual Style" value={result.visual_style} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
