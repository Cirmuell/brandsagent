import React, { useState, useEffect } from 'react';
import { Upload, Loader2, Globe, CheckCircle, Award, Database, Link2, Type, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { logSystemError } from '@/utils/errorLogger';

export function LogoTrainingUpload() {
  const [kbCount, setKbCount] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchKbCount();
  }, []);

  const fetchKbCount = async () => {
    const { count } = await supabase
      .from('knowledge_base')
      .select('id', { count: 'exact', head: true })
      .eq('metadata->>type', 'logo_training');
    setKbCount(count || 0);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'logo_training');

    try {
      const { data, error } = await supabase.functions.invoke('embed-doc', {
        body: formData,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      toast({ title: "Success", description: "Logo design asset analyzed and added to AI brain." });
      fetchKbCount();
    } catch (err: any) {
      console.error(err);
      await logSystemError('logo-training-file-upload', err, { filename: file.name, filetype: file.type });
      toast({ title: "Error", description: `Upload failed: ${err.message || 'Unknown error'}`, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleUrlSubmit = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      toast({ title: 'Missing URL', description: 'Please enter a URL.', variant: 'destructive' });
      return;
    }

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
        body: { url: finalUrl, type: 'logo_training' },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'URL Content Added',
        description: `Content from ${new URL(finalUrl).hostname} added to logo training base.`,
      });
      setUrlInput('');
      fetchKbCount();
    } catch (err: any) {
      console.error(err);
      await logSystemError('logo-training-url-submit', err, { url: finalUrl });
      toast({ title: 'Error', description: err.message || 'Failed to process URL.', variant: 'destructive' });
    } finally {
      setUrlLoading(false);
    }
  };

  const handleTextSubmit = async () => {
    const trimmed = textInput.trim();
    if (!trimmed) {
      toast({ title: 'Empty', description: 'Please enter some text content.', variant: 'destructive' });
      return;
    }
    setTextLoading(true);
    try {
      const { error } = await supabase.from('knowledge_base').insert({
        content: trimmed,
        metadata: { source: `manual_text_${Date.now()}`, type: 'logo_training' },
        media_type: 'text/plain',
      });
      if (error) throw error;
      toast({ title: 'Added', description: 'Logo training text added to brain.' });
      setTextInput('');
      fetchKbCount();
    } catch (err: any) {
      await logSystemError('logo-training-text-submit', err, { textLength: trimmed.length });
      toast({ title: 'Error', description: err.message || 'Failed to add text.', variant: 'destructive' });
    } finally {
      setTextLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Knowledge Base Stats */}
      <div className="border border-border p-4 flex items-center gap-3 bg-muted/20">
        <div className="w-10 h-10 bg-primary text-primary-foreground flex items-center justify-center shrink-0">
          <Database className="h-5 w-5" />
        </div>
        <div>
          <p className="text-2xl font-black tracking-tight">{kbCount}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">Logo design training entries</p>
        </div>
      </div>

      {/* Advisory Alert for Scrapers */}
      <Alert variant="default" className="border-primary/20 bg-primary/5 text-foreground">
        <AlertCircle className="h-4 w-4 text-primary" />
        <AlertTitle className="font-bold text-xs">Visual Archive Scraping Tips</AlertTitle>
        <AlertDescription className="text-xs leading-relaxed mt-1 text-muted-foreground">
          Online logo archives (like <strong>logobook.com</strong>, <strong>logo-archive.org</strong>) contain primarily visual graphics and are protected by Cloudflare bot blocks. 
          <span className="block mt-1">
            To train the AI effectively on visual aesthetics, <strong>upload screenshots or catalog PDF sheets</strong> as image/PDF files below. The Gemini Vision model will analyze the shapes and styles directly.
          </span>
        </AlertDescription>
      </Alert>

      {/* URL Import */}
      <div className="border border-border p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-accent text-accent-foreground flex items-center justify-center shrink-0">
            <Link2 className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-sm">Add Logo Design Links</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Feed articles, visual design blogs, or web descriptions directly to the logo AI brain.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="e.g. https://logo-archive.org/some-article"
            disabled={urlLoading}
            onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
          />
          <Button onClick={handleUrlSubmit} disabled={urlLoading} size="sm" className="shrink-0 gap-1.5">
            {urlLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {urlLoading ? 'Adding...' : 'Add Link'}
          </Button>
        </div>
      </div>

      {/* Text Import */}
      <div className="border border-border p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-accent text-accent-foreground flex items-center justify-center shrink-0">
            <Type className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-sm">Pasted Logo Guidelines & Theory</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Paste design manuals, golden ratio instructions, logo requirements, or notes.
            </p>
          </div>
        </div>

        <Textarea
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Paste golden ratio rules, brand rules, visual instructions..."
          className="min-h-[100px]"
          disabled={textLoading}
        />
        <Button
          onClick={handleTextSubmit}
          disabled={textLoading || !textInput.trim()}
          className="w-full gap-2"
        >
          {textLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Type className="h-4 w-4" />}
          {textLoading ? 'Adding text...' : 'Add Design Text'}
        </Button>
      </div>

      {/* File Upload */}
      <div className="border-2 border-dashed border-border p-8 text-center relative hover:bg-muted/10 transition-colors">
        <div className="mx-auto w-12 h-12 bg-accent text-accent-foreground flex items-center justify-center mb-4">
          {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
        </div>
        <h3 className="font-bold text-sm">Upload Reference Sheets</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          PDFs, Images, Mockups · Visually analyzed by Gemini Vision
          <span className="block mt-0.5 text-[10px] text-muted-foreground/60 italic">*Videos are analyzed via audio transcript descriptors</span>
        </p>
        <input type="file" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        <Button variant="outline" size="sm">{uploading ? "Analyzing Visuals..." : "Select File"}</Button>
      </div>
    </div>
  );
}
