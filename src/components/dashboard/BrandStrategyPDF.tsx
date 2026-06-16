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
      const values = strategy.values || [];
      const tones = strategy.tone_of_voice || [];

      const sections = [
        { title: 'Vision', content: strategy.vision },
        { title: 'Mission', content: strategy.mission },
        { title: 'Brand Promise', content: strategy.brand_promise },
        { title: 'Positioning Statement', content: strategy.positioning_statement },
        { title: 'Tagline', content: strategy.tagline },
        { title: 'Elevator Pitch', content: strategy.elevator_pitch },
        { title: 'Target Audience', content: strategy.audience },
        { title: 'Brand Personality', content: strategy.brand_personality },
        { title: 'Competitors', content: strategy.competitors },
        { title: 'Differentiators', content: strategy.differentiators },
      ];

      const sectionHTML = sections
        .filter(s => s.content)
        .map(s => `
          <div style="margin-bottom:24px; page-break-inside: avoid;">
            <p style="font-size:10px;letter-spacing:0.15em;text-transform:uppercase;color:#888;font-weight:700;margin:0 0 6px;">${s.title}</p>
            <p style="font-size:13px;line-height:1.6;margin:0;color:#1a1a1a;">${s.content}</p>
          </div>
        `).join('');

      const valuesHTML = values.length > 0 ? `
        <div style="margin-bottom:24px; page-break-inside: avoid;">
          <p style="font-size:10px;letter-spacing:0.15em;text-transform:uppercase;color:#888;font-weight:700;margin:0 0 10px;">Brand Values</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${values.map((v: string) => `<span style="font-size:11px;border:1px solid #e5e5e5;background:#fafafa;padding:6px 12px;border-radius:4px;color:#1a1a1a;">${v}</span>`).join('')}
          </div>
        </div>
      ` : '';

      const tonesHTML = tones.length > 0 ? `
        <div style="margin-bottom:24px; page-break-inside: avoid;">
          <p style="font-size:10px;letter-spacing:0.15em;text-transform:uppercase;color:#888;font-weight:700;margin:0 0 10px;">Tone of Voice</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${tones.map((t: string) => `<span style="font-size:11px;border:1px solid #e5e5e5;background:#fafafa;padding:6px 12px;border-radius:4px;color:#1a1a1a;">${t}</span>`).join('')}
          </div>
        </div>
      ` : '';

      const archetypesHTML = (strategy.archetype_primary || strategy.archetype_secondary) ? `
        <div style="margin-bottom:24px; page-break-inside: avoid;">
          <p style="font-size:10px;letter-spacing:0.15em;text-transform:uppercase;color:#888;font-weight:700;margin:0 0 10px;">Brand Archetypes</p>
          <div style="display:flex;gap:10px;">
            ${strategy.archetype_primary ? `<span style="font-size:12px;font-weight:700;background:#1a1a1a;color:#fff;padding:6px 14px;border-radius:4px;">${strategy.archetype_primary}</span>` : ''}
            ${strategy.archetype_secondary ? `<span style="font-size:12px;border:1px solid #e5e5e5;background:#fff;color:#1a1a1a;padding:6px 14px;border-radius:4px;">${strategy.archetype_secondary}</span>` : ''}
          </div>
        </div>
      ` : '';

      // Build concepts HTML
      const conceptsHTML = concepts.length > 0 ? `
        <div style="border-top:1px solid #eaeaea;margin-top:40px;padding-top:32px; page-break-inside: avoid;">
          <p style="font-size:10px;letter-spacing:0.15em;text-transform:uppercase;color:#888;font-weight:700;margin:0 0 24px;">Visual Identity — Design Concepts</p>
          ${concepts.map(c => {
            const meta = c.vector_data || {};
            const colors = Array.isArray(c.colors) ? c.colors : [];
            const typo = c.typography || {};
            return `
              <div style="margin-bottom:32px;background:#fafafa;border:1px solid #eaeaea;border-radius:8px;padding:24px; page-break-inside: avoid;">
                <div style="display:flex;gap:20px;align-items:flex-start;">
                  ${c.image_url ? `<img src="${c.image_url}" style="width:120px;height:120px;object-fit:contain;background:#fff;border:1px solid #eaeaea;border-radius:6px;padding:8px;" />` : ''}
                  <div style="flex:1;">
                    <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                      ${meta.logo_type ? `<span style="font-size:9px;border:1px solid #ddd;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:0.1em;background:#fff;">${meta.logo_type}</span>` : ''}
                      <span style="font-size:16px;font-weight:800;color:#1a1a1a;">${c.title || 'Untitled Concept'}</span>
                    </div>
                    <p style="font-size:12px;color:#444;margin:0 0 8px;line-height:1.6;">${c.description || ''}</p>
                    <p style="font-size:11px;color:#777;margin:0;line-height:1.5;font-style:italic;">${c.rationale || ''}</p>
                  </div>
                </div>
                ${colors.length > 0 ? `
                  <div style="margin-top:20px;display:flex;gap:12px;align-items:center;">
                    <p style="font-size:10px;font-weight:700;color:#888;margin:0;min-width:70px;">PALETTE</p>
                    <div style="display:flex;gap:10px;">
                      ${colors.map((cl: any) => `
                        <div style="text-align:center;">
                          <div style="width:40px;height:40px;background:${cl.hex};border:1px solid rgba(0,0,0,0.05);border-radius:4px;margin-bottom:6px;box-shadow:0 2px 4px rgba(0,0,0,0.05);"></div>
                          <span style="font-size:8px;font-family:monospace;color:#666;">${cl.hex}</span>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
                ${typo.display ? `
                  <div style="margin-top:16px;display:flex;gap:12px;align-items:center;">
                    <p style="font-size:10px;font-weight:700;color:#888;margin:0;min-width:70px;">TYPOGRAPHY</p>
                    <p style="font-size:11px;color:#333;margin:0;"><strong>${typo.display}</strong> (Display) / <strong>${typo.body || 'System Default'}</strong> (Body)</p>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : '';

      guide.innerHTML = `
        <div style="padding:80px;font-family:'Inter',Arial,Helvetica,sans-serif;color:#1a1a1a;background:#ffffff;line-height:1.5;">
          <div style="border-bottom:4px solid #1a1a1a;padding-bottom:32px;margin-bottom:48px;">
            <p style="font-size:11px;letter-spacing:0.25em;text-transform:uppercase;color:#888;margin:0 0 12px;font-weight:700;">Brand Strategy Document</p>
            <h1 style="font-size:48px;font-weight:900;margin:0 0 8px;letter-spacing:-1.5px;color:#111;">${name}</h1>
            <p style="font-size:13px;color:#666;margin:0;">Generated by Brandsagent — A comprehensive guide to your brand's core identity.</p>
          </div>
          <div style="display:grid;gap:32px;">
            ${archetypesHTML}
            ${sectionHTML}
            ${valuesHTML}
            ${tonesHTML}
          </div>
          ${conceptsHTML}
          <div style="border-top:1px solid #eaeaea;padding-top:24px;margin-top:48px;display:flex;justify-content:space-between;">
            <p style="font-size:10px;color:#aaa;margin:0;text-transform:uppercase;letter-spacing:0.15em;font-weight:700;">CONFIDENTIAL</p>
            <p style="font-size:10px;color:#aaa;margin:0;font-weight:600;">${new Date().toLocaleDateString()}</p>
          </div>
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
      const imgW = pageW;
      const imgH = (canvas.height * pageW) / canvas.width;

      let y = 0;
      while (y < imgH) {
        if (y > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, -y, imgW, imgH);
        y += pageH;
      }

      pdf.save(`${name.replace(/\s+/g, '-').toLowerCase()}-brand-strategy.pdf`);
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
