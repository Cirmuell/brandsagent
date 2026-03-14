import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { StrategyData } from '../types/brand';
import { useToast } from '@/hooks/use-toast';

export function useStrategySync(projectId: string) {
  const [data, setData] = useState<StrategyData | null>(null);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      const { data: dbData } = await supabase
        .from('strategies').select('*').eq('project_id', projectId).maybeSingle();

      if (dbData) {
        setData(dbData as any);
      } else {
        const empty: StrategyData = {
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
      }
    };
    if (projectId) load();
  }, [projectId]);

  const save = async (updates: Partial<StrategyData>) => {
    if (!data) return;
    const newData = { ...data, ...updates };
    setData(newData);
    setStatus('saving');

    const { error } = await supabase.from('strategies')
      .upsert({ ...newData, project_id: projectId, updated_at: new Date().toISOString() });

    if (error) {
      setStatus('error');
      toast({ title: "Save Failed", variant: "destructive" });
    } else {
      setTimeout(() => setStatus('saved'), 500);
    }
  };

  return { data, save, status };
}
