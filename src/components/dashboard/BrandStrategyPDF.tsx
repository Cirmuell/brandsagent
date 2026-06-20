import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { prefetchImageToDataUrl } from '@/utils/pdfUtils';

interface BrandStrategyPDFProps {
  strategyId: string;
  strategyName: string;
}

export function BrandStrategyPDF({ strategyId, strategyName }: BrandStrategyPDFProps) {
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    setExporting(true);
    try {
      // 1. Fetch strategy
      const { data: strategy } = await supabase
        .from('strategies')
        .select('*')
        .eq('id', strategyId)
        .single();

      if (!strategy) throw new Error('Strategy not found');

      // 2. Fetch concepts for the project
      let concepts: any[] = [];
      if (strategy.project_id) {
        const { data } = await supabase
          .from('design_concepts')
          .select('*')
          .eq('project_id', strategy.project_id)
          .eq('type', 'logo')
          .order('created_at', { ascending: false })
          .limit(10);
        concepts = data || [];
      }

      // 3. Contrast and dynamic colors
      const luminance = (hex: any) => {
        const h = String(hex).replace('#', '');
        const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
        const a = [
          parseInt(full.slice(0, 2), 16) || 0,
          parseInt(full.slice(2, 4), 16) || 0,
          parseInt(full.slice(4, 6), 16) || 0,
        ].map(v => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        });
        return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
      };

      let lightest = '#ffffff';
      let darkest = '#1a1a1a';
      const colorsArr = concepts[0]?.colors;
      const safeColors = (Array.isArray(colorsArr) ? colorsArr : []).filter((c: any) => c && c.hex);
      if (safeColors.length > 0) {
        const sorted = [...safeColors].sort((a, b) => luminance(b.hex) - luminance(a.hex));
        lightest = String(sorted[0].hex!);
        darkest = String(sorted[sorted.length - 1].hex!);
        if (luminance(lightest) < 0.6) lightest = '#ffffff';
        if (luminance(darkest) > 0.4) darkest = '#1a1a1a';
      }

      // 4. Prefetch logo images to bypass CORS issues in react-pdf
      const resolvedConcepts = await Promise.all(
        concepts.map(async (concept) => {
          if (concept.image_url) {
            const dataUrl = await prefetchImageToDataUrl(concept.image_url);
            return { ...concept, image_url: dataUrl };
          }
          return concept;
        })
      );

      // 5. Render react-pdf document
      const { pdf } = await import('@react-pdf/renderer');
      const { BrandStrategyPdfDoc } = await import('./BrandStrategyPdfDoc');

      const docColors = { lightest, darkest };
      const blob = await pdf(
        <BrandStrategyPdfDoc
          strategy={strategy}
          concepts={resolvedConcepts}
          strategyName={strategyName}
          colors={docColors}
        />
      ).toBlob();

      // 6. Trigger download
      const name = strategy.name || strategyName;
      const fileName = String(name).replace(/\s+/g, '-').toLowerCase();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}-brand-strategy.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: 'Strategy Exported', description: 'PDF downloaded successfully.' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast({ title: 'Export Failed', description: err.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-1.5 text-[10px]"
      onClick={(e) => { e.stopPropagation(); handleExport(); }}
      disabled={exporting}
    >
      {exporting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
      {exporting ? 'Exporting...' : 'PDF'}
    </Button>
  );
}
