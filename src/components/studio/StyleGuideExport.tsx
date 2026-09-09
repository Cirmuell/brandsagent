import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { GeneratedVisuals } from './types';
import { prefetchImageToDataUrl, registerGoogleFont, lookupCustomFontUrl } from '@/utils/pdfUtils';

interface StyleGuideExportProps {
  visuals: GeneratedVisuals;
  conceptImages: Record<number, string>;
  projectName?: string;
}

export function StyleGuideExport({ visuals, conceptImages, projectName = 'Brand' }: StyleGuideExportProps) {
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      // 1. Resolve contrast and dynamic colors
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

      const rawPalette = visuals ? ((visuals as any).palette || (visuals as any).colors) : [];
      const palette = Array.isArray(rawPalette) ? rawPalette : [];

      let lightest = '#ffffff';
      let darkest = '#0a0a0a';
      const safeColors = palette.filter((c: any) => c && c.hex);
      if (safeColors.length > 0) {
        const sorted = [...safeColors].sort((a, b) => luminance(b.hex) - luminance(a.hex));
        lightest = String(sorted[0].hex!);
        darkest = String(sorted[sorted.length - 1].hex!);
        if (luminance(lightest) < 0.6) lightest = '#ffffff';
        if (luminance(darkest) > 0.4) darkest = '#0a0a0a';
      }

      // 2. Prefetch concept images to bypass CORS in react-pdf
      const resolvedConceptImages: Record<number, string> = {};
      const concepts = Array.isArray(visuals?.concepts) ? visuals.concepts : [];
      
      const prefetchPromises = concepts.map(async (concept, idx) => {
        const imgUrl = conceptImages[idx];
        if (imgUrl) {
          resolvedConceptImages[idx] = await prefetchImageToDataUrl(imgUrl);
        }
      });
      await Promise.all(prefetchPromises);

      // Register custom / Google fonts for typography specimens
      const typo = visuals?.typography as any;
      if (typo) {
        const displayFont = typo.display;
        const bodyFont = typo.body;
        const displayUrl = typo.display_url || typo.custom_fonts?.[displayFont] || lookupCustomFontUrl(displayFont) || undefined;
        const bodyUrl = typo.body_url || typo.custom_fonts?.[bodyFont] || lookupCustomFontUrl(bodyFont) || undefined;
        if (displayFont) {
          try {
            await registerGoogleFont(displayFont, displayUrl);
          } catch (e) {
            console.warn(`[StyleGuideExport] Failed to register display font "${displayFont}":`, e);
          }
        }
        if (bodyFont && bodyFont !== displayFont) {
          try {
            await registerGoogleFont(bodyFont, bodyUrl);
          } catch (e) {
            console.warn(`[StyleGuideExport] Failed to register body font "${bodyFont}":`, e);
          }
        }
      }

      // 3. Render react-pdf document
      const [{ pdf }, { StyleGuidePdfDoc }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./StyleGuidePdfDoc')
      ]).catch(e => {
        if (e.message.includes('dynamically imported module') || e.message.includes('Importing a module script failed')) {
          setTimeout(() => window.location.reload(), 1500);
          throw new Error('A new version of the app is available. Reloading your browser to apply updates...');
        }
        throw e;
      });

      const docColors = { lightest, darkest, palette };
      let blob: Blob;
      try {
        blob = await pdf(
          <StyleGuidePdfDoc
            visuals={visuals}
            conceptImages={resolvedConceptImages}
            projectName={projectName}
            colors={docColors}
          />
        ).toBlob();
      } catch (renderError: any) {
        console.warn('[StyleGuideExport] Render failed with custom typography, retrying with safe standard Helvetica fallback:', renderError);
        const safeVisuals: GeneratedVisuals = {
          ...visuals,
          typography: {
            rationale: '',
            ...(visuals?.typography || {}),
            display: 'Helvetica',
            body: 'Helvetica',
          },
        };
        blob = await pdf(
          <StyleGuidePdfDoc
            visuals={safeVisuals}
            conceptImages={resolvedConceptImages}
            projectName={projectName}
            colors={docColors}
          />
        ).toBlob();
      }

      // 4. Trigger download
      const fileName = String(projectName).replace(/\s+/g, '-').toLowerCase();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}-brand-style-guide.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({ title: 'Style Guide Exported', description: 'PDF downloaded successfully.' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast({ title: 'Export Failed', description: err.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-xs"
        onClick={handleExportPDF}
        disabled={exporting}
      >
        {exporting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
        {exporting ? 'Generating PDF...' : 'Export Style Guide'}
      </Button>
    </div>
  );
}
