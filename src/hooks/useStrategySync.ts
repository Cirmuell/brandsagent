import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { StrategyData } from '../types/brand';
import { useToast } from '@/hooks/use-toast';

const EMPTY: StrategyData = {
  name: '',
  vision: '',
  mission: '',
  values: [],
  audience: '',
  archetype_primary: '',
  archetype_secondary: '',
  brand_personality: '',
  tone_of_voice: [],
  positioning_statement: '',
  tagline: '',
  competitors: '',
  differentiators: '',
  brand_promise: '',
  elevator_pitch: '',
};

export function useStrategySync(projectId: string, loadStrategyId?: string | null) {
  const [data, setData] = useState<StrategyData | null>(null);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      if (loadStrategyId) {
        const { data: existing } = await supabase
          .from('strategies')
          .select('*')
          .eq('id', loadStrategyId)
          .maybeSingle();
        if (!cancelled) {
          if (existing) {
            setData({ ...EMPTY, ...(existing as any) });
          } else {
            setData({ ...EMPTY });
          }
        }
      } else {
        if (!cancelled) setData({ ...EMPTY });
      }
    };
    init();
    return () => { cancelled = true; };
  }, [projectId, loadStrategyId]);

  const updateField = (updates: Partial<StrategyData>) => {
    if (!data) return;
    setData({ ...data, ...updates });
    setStatus('unsaved' as any);
  };

  const saveToDb = async () => {
    if (!data) return;
    setStatus('saving');

    const existingId = (data as any).id;

    // Filter payload to only include actual database columns, excluding 'id'
    const payload: any = { ...data };
    delete payload.id;
    // ensure project_id is set
    if (!payload.project_id) payload.project_id = projectId;
    if (!payload.name || payload.name.trim() === '') payload.name = 'Untitled Strategy';

    let error;
    if (existingId) {
      const { error: updateError } = await supabase.from('strategies')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', existingId);
      error = updateError;
    } else {
      const { data: inserted, error: insertError } = await supabase.from('strategies')
        .insert({ ...payload, updated_at: new Date().toISOString() })
        .select()
        .single();
      error = insertError;
      if (inserted) {
        setData({ ...data, id: inserted.id } as any);
      }
    }

    if (error) {
      setStatus('error');
      toast({ title: 'Save Failed', variant: 'destructive' });
    } else {
      setTimeout(() => setStatus('saved'), 500);
    }
  };

  // Clears the in-memory row id so the next save() inserts a brand-new strategy
  // doc instead of updating the current one.
  const reset = () => setData({ ...EMPTY });

  return { data, updateField, saveToDb, status, reset };
}
