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
          <div style="margin-bottom:20px;">
            <p style="font-size:9px;letter-spacing:0.2em;text-transform:uppercase;color:#999;font-weight:700;margin:0 0 6px;">${s.title}</p>
            <p style="font-size:12px;line-height:1.7;margin:0;color:#222;">${s.content}</p>
          </div>
        `).join('');

      const valuesHTML = values.length > 0 ? `
        <div style="margin-bottom:20px;">
          <p style="font-size:9px;letter-spacing:0.2em;text-transform:uppercase;color:#999;font-weight:700;margin:0 0 8px;">Brand Values</p>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${values.map((v: string) => `<span style="font-size:10px;border:1px solid #ddd;padding:3px 10px;border-radius:2px;">${v}</span>`).join('')}
          </div>
        </div>
      ` : '';

      const tonesHTML = tones.length > 0 ? `
        <div style="margin-bottom:20px;">
          <p style="font-size:9px;letter-spacing:0.2em;text-transform:uppercase;color:#999;font-weight:700;margin:0 0 8px;">Tone of Voice</p>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${tones.map((t: string) => `<span style="font-size:10px;border:1px solid #ddd;padding:3px 10px;border-radius:2px;">${t}</span>`).join('')}
          </div>
        </div>
      ` : '';

      const archetypesHTML = (strategy.archetype_primary || strategy.archetype_secondary) ? `
        <div style="margin-bottom:20px;">
          <p style="font-size:9px;letter-spacing:0.2em;text-transform:uppercase;color:#999;font-weight:700;margin:0 0 8px;">Brand Archetypes</p>
          <div style="display:flex;gap:8px;">
            ${strategy.archetype_primary ? `<span style="font-size:11px;font-weight:700;border:1px solid #333;padding:4px 12px;">${strategy.archetype_primary}</span>` : ''}
            ${strategy.archetype_secondary ? `<span style="font-size:11px;border:1px solid #ddd;padding:4px 12px;">${strategy.archetype_secondary}</span>` : ''}
          </div>
        </div>
      ` : '';

      // Build concepts HTML
      const conceptsHTML = concepts.length > 0 ? `
        <div style="border-top:2px solid #eee;margin-top:32px;padding-top:24px;">
          <p style="font-size:9px;letter-spacing:0.2em;text-transform:uppercase;color:#999;font-weight:700;margin:0 0 20px;">Visual Identity — Logo Concepts</p>
          ${concepts.map(c => {
            const meta = c.vector_data || {};
            const colors = Array.isArray(c.colors) ? c.colors : [];
            const typo = c.typography || {};
            return `
              <div style="margin-bottom:24px;border-bottom:1px solid #eee;padding-bottom:24px;">
                <div style="display:flex;gap:16px;align-items:flex-start;">
                  ${c.image_url ? `<img src="${c.image_url}" style="width:100px;height:100px;object-fit:contain;border:1px solid #eee;" />` : ''}
                  <div style="flex:1;">
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                      ${meta.logo_type ? `<span style="font-size:8px;border:1px solid #ddd;padding:2px 6px;text-transform:uppercase;letter-spacing:0.1em;">${meta.logo_type}</span>` : ''}
                      <span style="font-size:14px;font-weight:700;">${c.title || 'Untitled'}</span>
                    </div>
                    <p style="font-size:11px;color:#555;margin:0 0 6px;line-height:1.5;">${c.description || ''}</p>
                    <p style="font-size:10px;color:#888;margin:0;line-height:1.5;font-style:italic;">${c.rationale || ''}</p>
                    ${meta.visual_elements ? `<p style="font-size:10px;color:#666;margin:6px 0 0;"><strong>Visual Elements:</strong> ${meta.visual_elements}</p>` : ''}
                    ${meta.psychological_impact ? `<p style="font-size:10px;color:#666;margin:4px 0 0;"><strong>Impact:</strong> ${meta.psychological_impact}</p>` : ''}
                    ${meta.use_cases ? `<p style="font-size:10px;color:#666;margin:4px 0 0;"><strong>Use Cases:</strong> ${meta.use_cases}</p>` : ''}
                  </div>
                </div>
                ${colors.length > 0 ? `
                  <div style="margin-top:12px;display:flex;gap:8px;">
                    ${colors.map((cl: any) => `
                      <div style="text-align:center;">
                        <div style="width:36px;height:36px;background:${cl.hex};border:1px solid #eee;margin-bottom:4px;"></div>
                        <span style="font-size:7px;font-family:monospace;color:#999;">${cl.hex}</span>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
                ${typo.display ? `
                  <p style="font-size:9px;color:#888;margin:8px 0 0;"><strong>Typography:</strong> ${typo.display} / ${typo.body || ''}</p>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : '';

      guide.innerHTML = `
        <div style="padding:60px;font-family:Arial,Helvetica,sans-serif;color:#0a0a0a;background:#fff;">
          <div style="border-bottom:3px solid #0a0a0a;padding-bottom:24px;margin-bottom:40px;">
            <p style="font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:#666;margin:0 0 8px;">Brand Strategy Document</p>
            <h1 style="font-size:36px;font-weight:900;margin:0 0 4px;letter-spacing:-1px;">${name}</h1>
            <p style="font-size:11px;color:#888;margin:0;">Complete Brand Strategy — Generated by BrandsAgent</p>
          </div>
          ${archetypesHTML}
          ${sectionHTML}
          ${valuesHTML}
          ${tonesHTML}
          ${conceptsHTML}
          <div style="border-top:1px solid #eee;padding-top:20px;margin-top:32px;display:flex;justify-content:space-between;">
            <p style="font-size:9px;color:#bbb;margin:0;text-transform:uppercase;letter-spacing:0.1em;">Generated by BrandsAgent</p>
            <p style="font-size:9px;color:#bbb;margin:0;">${new Date().toLocaleDateString()}</p>
          </div>
        </div>
      `;

      guide.style.display = 'block';
      await new Promise(r => setTimeout(r, 300));

      const { default: html2canvas } = await import('html2canvas');
      const { default: jsPDF } = await import('jspdf');

      const canvas = await html2canvas(guide, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      guide.style.display = 'none';

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgW = pageW;
      const imgH = (canvas.height * pageW) / canvas.width;

      let y = 0;
      while (y < imgH) {
        if (y > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, -y, imgW, imgH);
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
