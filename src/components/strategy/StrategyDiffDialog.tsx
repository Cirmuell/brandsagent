import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ArrowRight } from 'lucide-react';

interface StrategyDiffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  aiResult: any;
  briefData: { brand_name?: string; target_audience?: string; competitors?: string; differentiator?: string; tone?: string[] };
}

interface DiffField {
  key: string;
  label: string;
  current: string;
  incoming: string;
  isArray?: boolean;
}

export function StrategyDiffDialog({ open, onOpenChange, projectId, aiResult, briefData }: StrategyDiffDialogProps) {
  const [currentStrategy, setCurrentStrategy] = useState<any>(null);
  const [selectedFields, setSelectedFields] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    const load = async () => {
      const { data } = await supabase.from('strategies').select('*').eq('project_id', projectId).maybeSingle();
      setCurrentStrategy(data || {});
      // Pre-select all fields that have incoming data
      const fields = buildDiffFields(data || {});
      setSelectedFields(new Set(fields.filter(f => f.incoming).map(f => f.key)));
    };
    load();
  }, [open, projectId]);

  const buildDiffFields = (current: any): DiffField[] => {
    const archetype = aiResult?.archetype?.split(' ')[0] || '';
    const toneArray = aiResult?.messaging?.tone_of_voice
      ? aiResult.messaging.tone_of_voice.split(',').map((t: string) => t.trim()).filter(Boolean)
      : briefData.tone || [];

    return [
      { key: 'vision', label: 'Vision', current: current?.vision || '', incoming: aiResult?.vision || '' },
      { key: 'mission', label: 'Mission', current: current?.mission || '', incoming: aiResult?.mission || '' },
      { key: 'values', label: 'Values', current: (current?.values || []).join(', '), incoming: (aiResult?.values || []).join(', '), isArray: true },
      { key: 'audience', label: 'Target Audience', current: current?.audience || '', incoming: briefData.target_audience || '' },
      { key: 'archetype_primary', label: 'Primary Archetype', current: current?.archetype_primary || '', incoming: archetype },
      { key: 'positioning_statement', label: 'Positioning', current: current?.positioning_statement || '', incoming: aiResult?.positioning || '' },
      { key: 'tagline', label: 'Tagline', current: current?.tagline || '', incoming: aiResult?.messaging?.tagline || '' },
      { key: 'elevator_pitch', label: 'Elevator Pitch', current: current?.elevator_pitch || '', incoming: aiResult?.messaging?.elevator_pitch || '' },
      { key: 'tone_of_voice', label: 'Tone of Voice', current: (current?.tone_of_voice || []).join(', '), incoming: toneArray.join(', '), isArray: true },
      { key: 'competitors', label: 'Competitors', current: current?.competitors || '', incoming: briefData.competitors || '' },
      { key: 'differentiators', label: 'Differentiators', current: current?.differentiators || '', incoming: briefData.differentiator || '' },
    ];
  };

  const diffFields = currentStrategy !== null ? buildDiffFields(currentStrategy) : [];

  const toggleField = (key: string) => {
    setSelectedFields(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const handleApply = async () => {
    if (selectedFields.size === 0) return;
    setApplying(true);
    try {
      const archetype = aiResult?.archetype?.split(' ')[0] || '';
      const toneArray = aiResult?.messaging?.tone_of_voice
        ? aiResult.messaging.tone_of_voice.split(',').map((t: string) => t.trim()).filter(Boolean)
        : briefData.tone || [];

      const valueMap: Record<string, any> = {
        vision: aiResult?.vision || '',
        mission: aiResult?.mission || '',
        values: aiResult?.values || [],
        audience: briefData.target_audience || '',
        archetype_primary: archetype,
        positioning_statement: aiResult?.positioning || '',
        tagline: aiResult?.messaging?.tagline || '',
        elevator_pitch: aiResult?.messaging?.elevator_pitch || '',
        tone_of_voice: toneArray,
        competitors: briefData.competitors || '',
        differentiators: briefData.differentiator || '',
      };

      const newDoc: Record<string, any> = { project_id: projectId, updated_at: new Date().toISOString(), name: briefData.brand_name || null };
      for (const key of selectedFields) {
        newDoc[key] = valueMap[key];
      }

      // Always INSERT a new strategy document — never overwrite existing ones
      const { error } = await supabase.from('strategies').insert(newDoc);
      if (error) throw error;
      toast({ title: 'Strategy Applied', description: `${selectedFields.size} field(s) updated in your Brand Strategy.` });
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      toast({ title: 'Apply Failed', description: 'Could not save to strategy.', variant: 'destructive' });
    } finally {
      setApplying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-black tracking-tight">Apply AI Strategy</DialogTitle>
          <DialogDescription className="text-xs">
            Select which fields to overwrite. Unchecked fields will keep their current values.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {diffFields.filter(f => f.incoming).map((field) => {
            const changed = field.current !== field.incoming;
            return (
              <div key={field.key} className="flex items-start gap-3 p-3 rounded-md border border-border bg-muted/20">
                <Checkbox
                  checked={selectedFields.has(field.key)}
                  onCheckedChange={() => toggleField(field.key)}
                  className="mt-0.5"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-widest">{field.label}</span>
                    {changed && field.current && (
                      <Badge variant="outline" className="text-[8px] text-orange-600 border-orange-300">Changed</Badge>
                    )}
                    {!field.current && (
                      <Badge variant="outline" className="text-[8px] text-green-600 border-green-300">New</Badge>
                    )}
                  </div>
                  {field.current && changed && (
                    <div className="space-y-1">
                      <p className="text-[10px] text-muted-foreground line-through">{field.current.substring(0, 120)}{field.current.length > 120 ? '…' : ''}</p>
                      <div className="flex items-center gap-1">
                        <ArrowRight className="h-2.5 w-2.5 text-muted-foreground shrink-0" />
                        <p className="text-[10px] text-foreground">{field.incoming.substring(0, 120)}{field.incoming.length > 120 ? '…' : ''}</p>
                      </div>
                    </div>
                  )}
                  {(!field.current || !changed) && (
                    <p className="text-[10px] text-foreground">{field.incoming.substring(0, 150)}{field.incoming.length > 150 ? '…' : ''}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            size="sm"
            onClick={handleApply}
            disabled={applying || selectedFields.size === 0}
            className="gap-1.5"
          >
            {applying ? 'Applying...' : `Apply ${selectedFields.size} Field${selectedFields.size !== 1 ? 's' : ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}