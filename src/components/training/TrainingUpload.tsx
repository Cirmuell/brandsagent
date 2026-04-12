import React, { useState, useEffect } from 'react';
import { Upload, Loader2, Globe, CheckCircle, BookOpen, Database, Link2, Type } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

export function TrainingUpload() {
  const [uploading, setUploading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [lastTrained, setLastTrained] = useState<string | null>(null);
  const [kbCount, setKbCount] = useState<number>(0);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    checkSeeded();
    fetchKbCount();
  }, []);

  const fetchKbCount = async () => {
    const { count } = await supabase
      .from('knowledge_base')
      .select('id', { count: 'exact', head: true });
    setKbCount(count || 0);
  };

  const checkSeeded = async () => {
    const { data } = await supabase
      .from('knowledge_base')
      .select('metadata')
      .like('metadata->>source', 'seed_0')
      .limit(1);
    if (data && data.length > 0) {
      setLastTrained('Previously trained');
    }
  };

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
      fetchKbCount();
    } catch (err) {
      console.error(err);
      toast({ title: "Error", description: "Upload failed.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSeedKnowledge = async () => {
    setSeeding(true);
    try {
      const { data, error } = await supabase.functions.invoke('seed-knowledge', {});
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: "Knowledge Base Trained",
        description: `${data?.count || 5} expert documents refreshed — color theory, typography, logo design, and brand strategy.`,
      });
      setLastTrained(new Date().toLocaleString());
      fetchKbCount();
    } catch (err: any) {
      console.error(err);
      toast({ title: "Error", description: err.message || "Training failed.", variant: "destructive" });
    } finally {
      setSeeding(false);
    }
  };

  const handleUrlSubmit = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      toast({ title: 'Missing URL', description: 'Please enter a URL.', variant: 'destructive' });
      return;
    }

    // Basic URL validation
    try {
      new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    } catch {
      toast({ title: 'Invalid URL', description: 'Please enter a valid URL.', variant: 'destructive' });
      return;
    }

    const finalUrl = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;

    setUrlLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('embed-url', {
        body: { url: finalUrl },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'URL Content Added',
        description: `Content from ${new URL(finalUrl).hostname} has been analyzed and added to the knowledge base.`,
      });
      setUrlInput('');
      fetchKbCount();
    } catch (err: any) {
      console.error(err);
      toast({ title: 'Error', description: err.message || 'Failed to process URL.', variant: 'destructive' });
    } finally {
      setUrlLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Knowledge Base Stats */}
      <div className="border border-border p-4 flex items-center gap-3">
        <div className="w-10 h-10 bg-accent text-accent-foreground flex items-center justify-center shrink-0">
          <Database className="h-5 w-5" />
        </div>
        <div>
          <p className="text-2xl font-black tracking-tight">{kbCount}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">Knowledge entries</p>
        </div>
      </div>

      {/* One-click internet training */}
      <div className="border border-border p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-foreground text-background flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Train with Expert Knowledge</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Instantly load curated expert knowledge on brand strategy, color theory, typography, and logo design into the AI brain.
            </p>
          </div>
        </div>

        <Button
          onClick={handleSeedKnowledge}
          disabled={seeding}
          className="w-full gap-2"
        >
          {seeding ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Training AI...
            </>
          ) : (
            <>
              <Globe className="h-4 w-4" />
              {lastTrained ? 'Refresh Brand Design Knowledge' : 'Train with Brand Design Knowledge'}
            </>
          )}
        </Button>

        {lastTrained && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted p-3">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>Last trained: {lastTrained}</span>
          </div>
        )}

        <div className="text-[10px] text-muted-foreground leading-relaxed">
          Covers: Color psychology &amp; theory · Typography systems · Logo design methodology · Brand archetypes · Visual identity systems.
          <span className="block mt-1 italic">Each refresh replaces old training data with the latest expert corpus — no duplicates.</span>
        </div>
      </div>

      {/* URL Link Import */}
      <div className="border border-border p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-accent text-accent-foreground flex items-center justify-center shrink-0">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Import from URL</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Add a web page, article, or blog post as a training source. The AI will extract and summarize brand-relevant content.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/brand-guidelines"
            disabled={urlLoading}
            onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
          />
          <Button onClick={handleUrlSubmit} disabled={urlLoading} size="sm" className="shrink-0 gap-1.5">
            {urlLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {urlLoading ? 'Adding...' : 'Add'}
          </Button>
        </div>
      </div>

      {/* Manual file upload */}
      <div className="border-2 border-dashed border-border p-8 text-center relative">
        <div className="mx-auto w-12 h-12 bg-accent text-accent-foreground flex items-center justify-center mb-4">
          {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
        </div>
        <h3 className="font-bold text-sm">Upload Your Own Assets</h3>
        <p className="text-xs text-muted-foreground mb-4 mt-1">PDFs, Images, Brand Briefs — content is AI-extracted automatically</p>
        <input type="file" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        <Button variant="outline" size="sm">{uploading ? "Analyzing..." : "Select File"}</Button>
      </div>
    </div>
  );
}
