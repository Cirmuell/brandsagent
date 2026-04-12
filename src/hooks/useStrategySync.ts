import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { StrategyData } from '../types/brand';
import { useToast } from '@/hooks/use-toast';

export function useStrategySync(projectId: string) {
  const [data, setData] = useState<StrategyData | null>(null);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const { toast } = useToast();
  const cacheRef = useRef<Record<string, StrategyData | null>>({});

  useEffect(() => {
    // Restore from memory cache first for instant tab switching
    if (cacheRef.current[projectId]) {
      setData(cacheRef.current[projectId]);
      return;
    }

    const load = async () => {
      const { data: dbData } = await supabase
        .from('strategies').select('*').eq('project_id', projectId).maybeSingle();

      if (dbData) {
        const d = dbData as any;
        setData(d);
        cacheRef.current[projectId] = d;
      } else {
        const empty: StrategyData = {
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
        setData(empty);
        cacheRef.current[projectId] = empty;
      }
    };
    if (projectId) load();
  }, [projectId]);

  const save = async (updates: Partial<StrategyData>) => {
    if (!data) return;
    const newData = { ...data, ...updates };
    setData(newData);
    cacheRef.current[projectId] = newData;
    setStatus('saving');

    // Check if this strategy already has an id in the database
    const existingId = (data as any).id;

    let error;
    if (existingId) {
      // Update existing strategy document
      const { error: updateError } = await supabase.from('strategies')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', existingId);
      error = updateError;
    } else {
      // Insert as a new strategy document
      const { data: inserted, error: insertError } = await supabase.from('strategies')
        .insert({ ...newData, project_id: projectId, updated_at: new Date().toISOString() })
        .select()
        .single();
      error = insertError;
      if (inserted) {
        const fullData = { ...newData, id: inserted.id };
        setData(fullData as any);
        cacheRef.current[projectId] = fullData as any;
      }
    }

    if (error) {
      setStatus('error');
      toast({ title: "Save Failed", variant: "destructive" });
    } else {
      setTimeout(() => setStatus('saved'), 500);
    }
  };

  return { data, save, status };
}
