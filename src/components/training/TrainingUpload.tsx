import React, { useState } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export function TrainingUpload() {
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { error } = await supabase.functions.invoke('embed-doc', {
        body: formData,
      });
      if (error) throw error;
      toast({ title: "Success", description: "File analyzed and added to brain." });
    } catch (err) {
      console.error(err);
      toast({ title: "Error", description: "Upload failed.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="border-2 border-dashed border-border p-8 text-center rounded-xl relative">
      <div className="mx-auto w-12 h-12 bg-accent text-accent-foreground rounded-full flex items-center justify-center mb-4">
        {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
      </div>
      <h3 className="font-bold">Upload Brand Assets</h3>
      <p className="text-sm text-muted-foreground mb-4">PDFs, Images, Video Briefs</p>
      <input type="file" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
      <Button variant="outline">{uploading ? "Analyzing..." : "Select File"}</Button>
    </div>
  );
}
