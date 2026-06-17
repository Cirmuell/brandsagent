import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface BrandStrategyPDFProps {
  strategyId: string;
  strategyName: string;
}

export function BrandStrategyPDF({ strategyId, strategyName }: BrandStrategyPDFProps) {
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();
  const guideRef = useRef<HTMLDivElement>(null);

  const handleExport = async () => {
    setExporting(true);
    try {
      // Fetch strategy
      const { data: strategy } = await supabase
        .from('strategies')
        .select('*')
        .eq('id', strategyId)
        .single();

      if (!strategy) throw new Error('Strategy not found');

      // Fetch concepts for the project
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

      const guide = guideRef.current;
      if (!guide) throw new Error('No content');

      // Render content
      const name = strategy.name || strategyName;
      const values = Array.isArray(strategy.values) ? strategy.values : [];
      const tones = Array.isArray(strategy.tone_of_voice) ? strategy.tone_of_voice : [];

      // Contrast and dynamic colors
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

      const S = {
        page: `width:794px;height:1123px;max-height:1123px;overflow:hidden;padding:80px;box-sizing:border-box;background:${lightest};position:relative;page-break-after:always;font-family:'Inter',Arial,sans-serif;color:${darkest};`,
        footer: `position:absolute;bottom:40px;left:80px;right:80px;display:flex;justify-content:space-between;border-top:1px solid ${darkest}22;padding-top:20px;`,
      };

      const footerHTML = `
        <div style="${S.footer}">
          <p style="font-size:9px;color:${darkest};opacity:0.5;margin:0;text-transform:uppercase;letter-spacing:0.15em;font-weight:700;">CONFIDENTIAL</p>
          <p style="font-size:9px;color:${darkest};opacity:0.6;margin:0;font-weight:600;">${new Date().toLocaleDateString()}</p>
        </div>
      `;

      // PAGE 1: Cover
      const coverPage = `
        <section class="pdf-page" style="${S.page}">
          <div style="display:flex;flex-direction:column;height:100%;justify-content:center;">
            <p style="font-size:10px;letter-spacing:0.25em;text-transform:uppercase;color:${darkest};opacity:0.6;margin:0 0 16px;font-weight:700;">Brand Strategy Document</p>
            <h1 style="font-size:42px;font-weight:900;margin:0 0 12px;letter-spacing:-1px;color:${darkest};">${name}</h1>
            <div style="width:48px;height:2px;background:${darkest};margin-bottom:24px;"></div>
            <p style="font-size:14px;color:${darkest};opacity:0.8;margin:0;max-width:500px;line-height:1.6;">A comprehensive guide to your brand's core identity, positioning, and visual foundation.</p>
          </div>
          ${footerHTML}
        </section>
      `;

      const coreSectionsHTML = (strategy.mission || strategy.vision || strategy.brand_promise) ? `
        <div style="margin-bottom:28px;">
          <p style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:${darkest};opacity:0.6;font-weight:700;margin:0 0 6px;">Mission & Vision</p>
          ${strategy.mission ? `<p style="font-size:12px;line-height:1.6;margin:0 0 8px;color:${darkest};"><strong>Mission:</strong> ${strategy.mission}</p>` : ''}
          ${strategy.vision ? `<p style="font-size:12px;line-height:1.6;margin:0 0 8px;color:${darkest};"><strong>Vision:</strong> ${strategy.vision}</p>` : ''}
          ${strategy.brand_promise ? `<p style="font-size:12px;line-height:1.6;margin:0;color:${darkest};"><strong>Promise:</strong> ${strategy.brand_promise}</p>` : ''}
        </div>
      ` : '';

      const formatItem = (item: any) => {
        if (!item) return '';
        if (typeof item === 'object') {
          return item.name || item.description || JSON.stringify(item);
        }
        return String(item);
      };

      const valuesHTML = values.length ? `
        <div style="margin-bottom:28px;">
          <p style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:${darkest};opacity:0.6;font-weight:700;margin:0 0 6px;">Core Values</p>
          <ul style="margin:0;padding-left:16px;font-size:12px;line-height:1.6;color:${darkest};">
            ${values.map((v: any) => `<li>${formatItem(v)}</li>`).join('')}
          </ul>
        </div>
      ` : '';

      const corePage = (coreSectionsHTML || valuesHTML) ? `
        <section class="pdf-page" style="${S.page}">
          <h2 style="font-size:24px;font-weight:800;margin:0 0 32px;letter-spacing:-0.5px;border-bottom:1px solid ${darkest}22;padding-bottom:16px;">Core Strategy</h2>
          <div style="display:grid;gap:12px;">
            ${coreSectionsHTML}
            ${valuesHTML}
          </div>
          ${footerHTML}
        </section>
      ` : '';

      // PAGE 3: Positioning
      const posSectionsHTML = (strategy.positioning_statement || strategy.audience) ? `
        <div style="margin-bottom:28px;">
          <p style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:${darkest};opacity:0.6;font-weight:700;margin:0 0 6px;">Positioning & Audience</p>
          ${strategy.positioning_statement ? `<p style="font-size:12px;line-height:1.6;margin:0 0 8px;color:${darkest};"><strong>Positioning:</strong> ${strategy.positioning_statement}</p>` : ''}
          ${strategy.audience ? `<p style="font-size:12px;line-height:1.6;margin:0;color:${darkest};"><strong>Audience:</strong> ${strategy.audience}</p>` : ''}
        </div>
      ` : '';

      const archetypesHTML = (strategy.archetype_primary || strategy.archetype_secondary) ? `
        <div style="margin-bottom:28px;">
          <p style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:${darkest};opacity:0.6;font-weight:700;margin:0 0 6px;">Brand Archetype</p>
          <p style="font-size:12px;line-height:1.6;margin:0;color:${darkest};">${strategy.archetype_primary || ''} ${strategy.archetype_secondary ? `& ${strategy.archetype_secondary}` : ''}</p>
        </div>
      ` : '';

      const tonesHTML = tones.length ? `
        <div style="margin-bottom:28px;">
          <p style="font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:${darkest};opacity:0.6;font-weight:700;margin:0 0 6px;">Tone of Voice</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${tones.map((t: any) => `<span style="font-size:11px;padding:4px 8px;background:${darkest}11;color:${darkest};border-radius:4px;">${formatItem(t)}</span>`).join('')}
          </div>
        </div>
      ` : '';

      const posPage = (posSectionsHTML || archetypesHTML || tonesHTML) ? `
        <section class="pdf-page" style="${S.page}">
          <h2 style="font-size:24px;font-weight:800;margin:0 0 32px;letter-spacing:-0.5px;border-bottom:1px solid ${darkest}22;padding-bottom:16px;">Positioning & Voice</h2>
          <div style="display:grid;gap:12px;">
            ${archetypesHTML}
            ${posSectionsHTML}
            ${tonesHTML}
          </div>
          ${footerHTML}
        </section>
      ` : '';

      // CONCEPTS PAGES
      const conceptsPages = concepts.map((c, idx) => {
        const meta = c.vector_data || {};
        const colors = Array.isArray(c.colors) ? c.colors : [];
        const typo = c.typography || {};
        return `
          <section class="pdf-page" style="${S.page}">
            <h2 style="font-size:24px;font-weight:800;margin:0 0 32px;letter-spacing:-0.5px;border-bottom:1px solid ${darkest}22;padding-bottom:16px;">Visual Concept ${String(idx + 1).padStart(2, '0')}</h2>
            
            <div style="display:flex;gap:24px;align-items:flex-start;margin-bottom:32px;">
              ${c.image_url ? `<div style="width:160px;height:160px;background:${lightest};border:1px solid ${darkest}22;display:flex;align-items:center;justify-content:center;padding:12px;"><img src="${c.image_url}" style="max-width:100%;max-height:100%;object-fit:contain;" /></div>` : ''}
              <div style="flex:1;">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                  ${meta.logo_type ? `<span style="font-size:8px;border:1px solid ${darkest}33;padding:3px 6px;border-radius:4px;text-transform:uppercase;letter-spacing:0.1em;background:${lightest};">${meta.logo_type}</span>` : ''}
                  <span style="font-size:18px;font-weight:800;color:${darkest};">${c.title || 'Untitled Concept'}</span>
                </div>
                <p style="font-size:12px;color:${darkest};opacity:0.8;margin:0 0 12px;line-height:1.6;">${c.description || ''}</p>
                <div style="background:${darkest}08;padding:12px 16px;border-left:2px solid ${darkest};">
                  <p style="font-size:11px;color:${darkest};opacity:0.9;margin:0;line-height:1.6;font-style:italic;">${c.rationale || ''}</p>
                </div>
              </div>
            </div>

            ${colors.length > 0 ? `
              <div style="margin-bottom:32px;">
                <p style="font-size:9px;font-weight:700;color:${darkest};opacity:0.6;margin:0 0 12px;text-transform:uppercase;letter-spacing:0.1em;">Color Palette</p>
                <div style="display:flex;gap:16px;">
                  ${colors.map((cl: any) => `
                    <div>
                      <div style="width:48px;height:48px;background:${cl.hex};border:1px solid ${darkest}22;margin-bottom:6px;"></div>
                      <span style="display:block;font-size:8px;font-family:monospace;color:${darkest};font-weight:700;">${cl.hex}</span>
                      <span style="display:block;font-size:8px;color:${darkest};opacity:0.7;">${cl.role || ''}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${typo.display ? `
              <div>
                <p style="font-size:9px;font-weight:700;color:${darkest};opacity:0.6;margin:0 0 12px;text-transform:uppercase;letter-spacing:0.1em;">Typography</p>
                <div style="display:flex;gap:32px;">
                  <div>
                    <p style="font-size:8px;color:${darkest};opacity:0.5;margin:0 0 4px;text-transform:uppercase;">Display</p>
                    <p style="font-size:24px;font-weight:800;margin:0;color:${darkest};font-family:'${typo.display}',sans-serif;">${typo.display}</p>
                  </div>
                  <div>
                    <p style="font-size:8px;color:${darkest};opacity:0.5;margin:0 0 4px;text-transform:uppercase;">Body</p>
                    <p style="font-size:18px;font-weight:400;margin:0;color:${darkest};font-family:'${typo.body}',sans-serif;">${typo.body || 'System Default'}</p>
                  </div>
                </div>
              </div>
            ` : ''}

            ${footerHTML}
          </section>
        `;
      }).join('');

      guide.innerHTML = `
        <div style="background:${lightest};width:794px;">
          ${coverPage}
          ${corePage}
          ${posPage}
          ${conceptsPages}
        </div>
      `;

      guide.style.display = 'block';
      await new Promise(r => setTimeout(r, 300));

      const { default: html2canvas } = await import('html2canvas');
      const { default: jsPDF } = await import('jspdf');

      const canvas = await html2canvas(guide, {
        scale: 3, // Increased scale for sharper text
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      guide.style.display = 'none';

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const pages = Array.from(guide.querySelectorAll<HTMLElement>('.pdf-page'));
      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvas(pages[i], {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);
      }

      const fileName = String(name || 'brand');
      pdf.save(`${fileName.replace(/\s+/g, '-').toLowerCase()}-brand-strategy.pdf`);
      toast({ title: 'Strategy Exported', description: 'PDF downloaded successfully.' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast({ title: 'Export Failed', description: err.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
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
      <div ref={guideRef} style={{ display: 'none', width: '794px', position: 'absolute', left: '-9999px' }} />
    </>
  );
}
