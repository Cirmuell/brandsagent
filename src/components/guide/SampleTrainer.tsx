import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Upload, Loader2, Trash2, Image as ImageIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SampleTrainerProps {
  projectId?: string;
}

interface Sample {
  id: string;
  file_name: string | null;
  file_type: string | null;
  thumbnail_url: string | null;
  analysis: any;
}

export function SampleTrainer({ projectId }: SampleTrainerProps) {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const fetchSamples = async () => {
    let query = supabase
      .from('style_guide_samples')
      .select('id, file_name, file_type, thumbnail_url, analysis')
      .order('created_at', { ascending: false });
      
    if (projectId) {
      query = query.eq('project_id', projectId);
    } else {
      query = query.is('project_id', null);
    }
    
    const { data } = await query;
    setSamples((data || []) as Sample[]);
  };

  useEffect(() => { fetchSamples(); }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (projectId) {
        fd.append('project_id', projectId);
      }
      const { data, error } = await supabase.functions.invoke('analyze-style-guide', { body: fd });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: 'Sample Added', description: 'AI analyzed the brand guide.' });
      fetchSamples();
    } catch (err: any) {
      console.error(err);
      toast({ title: 'Upload Failed', description: err.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    const sample = samples.find(s => s.id === id);
    if (sample && sample.thumbnail_url) {
      const match = sample.thumbnail_url.match(/\/style_guide_samples\/(.+)$/);
      if (match && match[1]) {
        await supabase.storage.from('style_guide_samples').remove([match[1]]);
      }
    }
    await supabase.from('style_guide_samples').delete().eq('id', id);
    fetchSamples();
  };

  return (
    <div className="border border-border p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-accent text-accent-foreground flex items-center justify-center shrink-0">
          <ImageIcon className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-bold text-sm">Train with Sample Brand Guides</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Upload PDFs or images of brand style guides you admire. The AI learns their layout, structure and depth — then uses those patterns when generating your guide.
          </p>
        </div>
      </div>

      <div className="border-2 border-dashed border-border p-6 text-center relative">
        <div className="mx-auto w-10 h-10 bg-accent text-accent-foreground flex items-center justify-center mb-3">
          {uploading ? <Loader2 className="animate-spin h-5 w-5" /> : <Upload className="h-5 w-5" />}
        </div>
        <p className="text-xs text-muted-foreground mb-3">PDF or image — content analyzed by AI</p>
        <input
          type="file"
          accept="application/pdf,image/*"
          onChange={handleUpload}
          disabled={uploading}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <Button variant="outline" size="sm" disabled={uploading}>
          {uploading ? 'Analyzing...' : 'Upload Sample'}
        </Button>
      </div>

      {samples.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {samples.map((s) => (
            <div key={s.id} className="border border-border p-3 space-y-2">
              <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
                {s.thumbnail_url && s.file_type?.startsWith('image/') ? (
                  <img src={s.thumbnail_url} alt={s.file_name || ''} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">{s.file_type?.includes('pdf') ? 'PDF' : 'File'}</span>
                )}
              </div>
              <p className="text-[10px] font-bold truncate" title={s.file_name || ''}>{s.file_name}</p>
              {s.analysis?.visual_style && (
                <p className="text-[10px] text-muted-foreground line-clamp-2">{s.analysis.visual_style}</p>
              )}
              <button
                onClick={() => handleDelete(s.id)}
                className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
