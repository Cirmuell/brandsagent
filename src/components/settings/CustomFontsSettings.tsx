import React, { useState, useEffect } from 'react';
// removed card import
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, Trash2, Type, AlertCircle } from 'lucide-react';
import { loadFontInBrowser } from '@/utils/fontLoader';

interface CustomFont {
  name: string;
  url: string;
  fileName: string;
  fileSize: string;
}

interface CustomFontsSettingsProps {
  onSelectFont?: (fontName: string, target: 'display' | 'body', fontUrl?: string) => void;
}

export function CustomFontsSettings({ onSelectFont }: CustomFontsSettingsProps = {}) {
  const [fonts, setFonts] = useState<CustomFont[]>([]);
  const [fontName, setFontName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadFonts();
  }, []);

  const loadFonts = () => {
    setLoading(true);
    try {
      const listStr = localStorage.getItem('custom_fonts_list');
      if (listStr) {
        const list: CustomFont[] = JSON.parse(listStr);
        setFonts(list);
        list.forEach(f => {
          if (f.name && f.url) loadFontInBrowser(f.name, f.url);
        });
      } else {
        setFonts([]);
      }
    } catch (e) {
      console.error("Error loading custom fonts list:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      // Validate file extension is .ttf
      if (!file.name.endsWith('.ttf')) {
        toast({
          title: 'Invalid File Format',
          description: 'Please upload a TrueType font (.ttf) file.',
          variant: 'destructive',
        });
        setSelectedFile(null);
        e.target.value = '';
        return;
      }
      setSelectedFile(file);
      
      // Auto-populate font name from filename if empty
      if (!fontName.trim()) {
        const cleanName = file.name
          .replace('.ttf', '')
          .replace(/[-_]/g, ' ')
          .replace(/\b\w/g, c => c.toUpperCase());
        setFontName(cleanName);
      }
    }
  };

  const handleUpload = async () => {
    const cleanFontName = fontName.trim();
    if (!cleanFontName) {
      toast({ title: 'Font Name Required', description: 'Please specify the font family name.', variant: 'destructive' });
      return;
    }
    if (!selectedFile) {
      toast({ title: 'Font File Required', description: 'Please select a TrueType font (.ttf) file.', variant: 'destructive' });
      return;
    }

    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id || 'anonymous';
      
      // Generate clean filename
      const safeName = cleanFontName.replace(/\s+/g, '_');
      const filePath = `fonts/${userId}/${Date.now()}-${safeName}.ttf`;

      // Upload to supabase storage training_files bucket
      const { error: uploadError } = await supabase.storage
        .from('training_files')
        .upload(filePath, selectedFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('training_files')
        .getPublicUrl(filePath);

      // Save key-value for registerGoogleFont to look up
      localStorage.setItem(`custom_font_${cleanFontName}`, publicUrl);

      // Save to custom font list
      const listStr = localStorage.getItem('custom_fonts_list');
      let currentList: CustomFont[] = listStr ? JSON.parse(listStr) : [];
      
      // Check if font already exists in list (by name) and overwrite/update it
      currentList = currentList.filter(f => f.name !== cleanFontName);
      
      const formatSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / 1048576).toFixed(1)} MB`;
      };

      const newFont: CustomFont = {
        name: cleanFontName,
        url: publicUrl,
        fileName: selectedFile.name,
        fileSize: formatSize(selectedFile.size),
      };

      currentList.push(newFont);
      localStorage.setItem('custom_fonts_list', JSON.stringify(currentList));

      // Register font in browser immediately
      loadFontInBrowser(cleanFontName, publicUrl);

      toast({
        title: 'Font Uploaded Successfully',
        description: `Font "${cleanFontName}" has been uploaded and is ready for PDF exports.`,
      });

      // Clear input fields
      setFontName('');
      setSelectedFile(null);
      
      // Reset input element
      const fileInput = document.getElementById('font-file-input') as HTMLInputElement;
      if (fileInput) fileInput.value = '';

      loadFonts();
    } catch (e: any) {
      console.error("Font upload error:", e);
      toast({
        title: 'Upload Failed',
        description: e.message || 'Failed to upload font file.',
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = (name: string) => {
    try {
      localStorage.removeItem(`custom_font_${name}`);
      
      const listStr = localStorage.getItem('custom_fonts_list');
      if (listStr) {
        let currentList: CustomFont[] = JSON.parse(listStr);
        currentList = currentList.filter(f => f.name !== name);
        localStorage.setItem('custom_fonts_list', JSON.stringify(currentList));
      }
      
      toast({
        title: 'Font Deleted',
        description: `Font "${name}" was removed from Settings.`,
      });
      
      loadFonts();
    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Failed to delete font.', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4 pt-4 border-t border-border mt-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Type className="h-4 w-4 text-primary" />
          <h4 className="text-sm font-bold">Custom Brand Fonts</h4>
        </div>
        <p className="text-xs text-muted-foreground">
          Upload your brand's TrueType fonts (.ttf) to use them in exported PDF guides instead of fallback standard fonts.
        </p>
      </div>
      <div className="space-y-6">
        {/* Upload Form */}
        <div className="bg-muted/10 border border-border/60 rounded-lg p-4 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-foreground/80">Upload Brand Font File</h4>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="font-name-input" className="text-xs">Font Family Name</Label>
              <Input
                id="font-name-input"
                type="text"
                placeholder="e.g. Cabinet Grotesk"
                value={fontName}
                onChange={e => setFontName(e.target.value)}
                disabled={uploading}
                className="h-9"
              />
            </div>
            
            <div className="space-y-1.5">
              <Label htmlFor="font-file-input" className="text-xs">Select TTF File</Label>
              <Input
                id="font-file-input"
                type="file"
                accept=".ttf"
                onChange={handleFileChange}
                disabled={uploading}
                className="h-9 cursor-pointer text-xs pt-1.5"
              />
            </div>
          </div>

          <Button 
            onClick={handleUpload} 
            disabled={uploading || !selectedFile || !fontName.trim()}
            className="w-full sm:w-auto gap-2 text-xs font-bold h-9"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? 'Uploading & Registering...' : 'Upload Font'}
          </Button>
        </div>

        {/* Uploaded Fonts List */}
        <div className="space-y-3">
          <Label className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Uploaded Custom Fonts</Label>
          
          {loading ? (
            <div className="flex justify-center p-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : fonts.length === 0 ? (
            <div className="border border-dashed border-border/80 rounded-md p-6 text-center bg-muted/5">
              <p className="text-xs text-muted-foreground">No custom fonts uploaded yet.</p>
              <p className="text-[10px] text-muted-foreground/70 mt-1">Uploaded fonts will be selectable inside design themes.</p>
            </div>
          ) : (
            <div className="border border-border rounded-md overflow-hidden divide-y divide-border">
              {fonts.map((font, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-background hover:bg-muted/10 transition-all text-xs">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-primary/5 border border-primary/20 flex items-center justify-center font-bold text-primary text-sm font-mono shadow-sm">
                      Aa
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">{font.name}</p>
                      <p className="text-[9px] text-muted-foreground truncate max-w-[200px] sm:max-w-md">
                        {font.fileName} ({font.fileSize})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onSelectFont && (
                      <div className="flex gap-1.5 mr-2">
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          className="h-7 text-[10px] px-2"
                          onClick={() => onSelectFont(font.name, 'display', font.url)}
                        >
                          Set Display
                        </Button>
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          className="h-7 text-[10px] px-2"
                          onClick={() => onSelectFont(font.name, 'body', font.url)}
                        >
                          Set Body
                        </Button>
                      </div>
                    )}
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDelete(font.name)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      title={`Delete ${font.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Help Tip */}
        <div className="flex items-start gap-2 bg-primary/5 border border-primary/10 rounded-lg p-3 text-[11px] text-muted-foreground leading-relaxed">
          <AlertCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-foreground/80 mb-0.5">How to use custom fonts</p>
            <p>Upload your font and click <strong>Set Display</strong> or <strong>Set Body</strong> to apply it to your visual identity. The font will be automatically bundled when exporting your Brand Guidelines PDF.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
