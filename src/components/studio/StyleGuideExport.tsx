import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { GeneratedVisuals } from './types';

interface StyleGuideExportProps {
  visuals: GeneratedVisuals;
  conceptImages: Record<number, string>;
  projectName?: string;
}

export function StyleGuideExport({ visuals, conceptImages, projectName = 'Brand' }: StyleGuideExportProps) {
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();
  const guideRef = useRef<HTMLDivElement>(null);

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: html2canvas } = await import('html2canvas');

      const guide = guideRef.current;
      if (!guide) throw new Error('No content to export');

      guide.style.display = 'block';
      await new Promise(r => setTimeout(r, 250));

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();

      // Render each .pdf-page section separately for clean breaks
      const pages = Array.from(guide.querySelectorAll<HTMLElement>('.pdf-page'));
      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvas(pages[i], {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        const imgH = (canvas.height * pageW) / canvas.width;
        if (i > 0) pdf.addPage();
        // If a single section is taller than a page, slice it (with a 2mm tolerance for rounding differences)
        if (imgH <= pageH + 2) {
          pdf.addImage(imgData, 'PNG', 0, 0, pageW, imgH);
        } else {
          let y = 0;
          let first = true;
          while (y < imgH) {
            if (!first) pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, -y, pageW, imgH);
            y += pageH;
            first = false;
          }
        }
      }

      guide.style.display = 'none';

      pdf.save(`${String(projectName).replace(/\s+/g, '-').toLowerCase()}-brand-style-guide.pdf`);
      toast({ title: 'Style Guide Exported', description: 'PDF downloaded successfully.' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast({ title: 'Export Failed', description: err.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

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

  // Safeguards
  const concepts = Array.isArray(visuals?.concepts) ? visuals.concepts : [];
  const rawPalette = visuals ? ((visuals as any).palette || (visuals as any).colors) : [];
  const palette = Array.isArray(rawPalette) ? rawPalette : [];
  const typography = visuals?.typography || { display: 'Helvetica', body: 'Helvetica', display_weight: '800', body_weight: '400', tracking: 'Tight', hierarchy_example: '', rationale: '' };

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

  // Inline styles (PDF must not depend on app theme tokens)
  const S = {
    page: {
      width: '794px',
      height: '1123px',
      maxHeight: '1123px',
      overflow: 'hidden' as const,
      padding: '64px 72px',
      boxSizing: 'border-box' as const,
      backgroundColor: lightest,
      color: darkest,
      fontFamily: 'Helvetica, Arial, sans-serif',
      position: 'relative' as const,
      pageBreakAfter: 'always' as const,
    },
    eyebrow: {
      fontSize: '9px',
      letterSpacing: '0.28em',
      textTransform: 'uppercase' as const,
      color: '#8a8a8a',
      fontWeight: 700,
      margin: 0,
    },
    sectionLabel: {
      fontSize: '10px',
      letterSpacing: '0.32em',
      textTransform: 'uppercase' as const,
      color: '#0a0a0a',
      fontWeight: 800,
      borderBottom: '2px solid #0a0a0a',
      paddingBottom: '10px',
      marginBottom: '28px',
    },
    pageFooter: {
      position: 'absolute' as const,
      bottom: '32px',
      left: '72px',
      right: '72px',
      display: 'flex',
      justifyContent: 'space-between',
      fontSize: '8px',
      letterSpacing: '0.2em',
      textTransform: 'uppercase' as const,
      color: '#bbb',
    },
    metaLabel: {
      fontSize: '8px',
      letterSpacing: '0.22em',
      textTransform: 'uppercase' as const,
      color: '#999',
      fontWeight: 700,
      marginBottom: '6px',
    },
    metaBody: {
      fontSize: '11px',
      lineHeight: 1.6,
      color: '#2a2a2a',
      margin: 0,
    },
  };

  const Footer = ({ n, total }: { n: number; total: number }) => (
    <div style={S.pageFooter}>
      <span>{projectName} — Brand Style Guide</span>
      <span>{String(n).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
    </div>
  );

  const totalPages = 1 /* cover */ + concepts.length + 1 /* palette */ + 1 /* type */;

  return (
    <>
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

      {/* Hidden render target for PDF export */}
      <div ref={guideRef} style={{ display: 'none' }}>
        {/* COVER */}
        <section className="pdf-page" style={{...S.page, backgroundColor: darkest, color: lightest}}>
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: '995px' }}>
            <div>
              <p style={{...S.eyebrow, color: lightest, opacity: 0.6}}>Brand Identity System</p>
              <div style={{ height: '2px', backgroundColor: lightest, width: '64px', margin: '16px 0 32px' }} />
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <h1 style={{
                fontSize: '56px',
                fontWeight: 900,
                margin: 0,
                letterSpacing: '-2px',
                lineHeight: 0.95,
                color: lightest
              }}>{projectName}</h1>
              <p style={{
                fontSize: '16px',
                color: '#999',
                margin: '16px 0 0',
                fontWeight: 300,
                letterSpacing: '0.02em',
              }}>Brand Style Guide & Visual Identity System</p>
            </div>

            <div style={{ borderTop: `1px solid ${lightest}33`, paddingTop: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px' }}>
              <div>
                <p style={{...S.metaLabel, color: lightest, opacity: 0.6}}>Document</p>
                <p style={{ ...S.metaBody, fontWeight: 600, color: lightest }}>Style Guide v1.0</p>
              </div>
              <div>
                <p style={{...S.metaLabel, color: lightest, opacity: 0.6}}>Issued</p>
                <p style={{ ...S.metaBody, fontWeight: 600, color: lightest }}>{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              <div>
                <p style={{...S.metaLabel, color: lightest, opacity: 0.6}}>Prepared by</p>
                <p style={{ ...S.metaBody, fontWeight: 600, color: lightest }}>BrandsAgent</p>
              </div>
            </div>
          </div>
          <Footer n={1} total={totalPages} />
        </section>

        {/* LOGO CONCEPTS — one page per concept */}
        {concepts.map((concept, idx) => (
          <section key={idx} className="pdf-page" style={S.page}>
            <div style={S.sectionLabel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <span>Logo Concept — {String(idx + 1).padStart(2, '0')}</span>
                <span style={{ fontSize: '9px', color: '#999', letterSpacing: '0.2em' }}>{concept.logo_type}</span>
              </div>
            </div>

            {/* Hero block: logo + title */}
            <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '32px', marginBottom: '32px', alignItems: 'center' }}>
              <div style={{
                width: '200px',
                height: '200px',
                border: '1px solid #ececec',
                backgroundColor: '#fafafa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}>
                {conceptImages[idx] ? (
                  <img src={conceptImages[idx]} alt={concept.title} style={{ width: '88%', height: '88%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontSize: '9px', color: '#bbb', letterSpacing: '0.2em', textTransform: 'uppercase' }}>No preview</span>
                )}
              </div>
              <div>
                <p style={{ ...S.eyebrow, marginBottom: '8px' }}>Concept {String(idx + 1).padStart(2, '0')}</p>
                <h2 style={{
                  fontSize: '32px',
                  fontWeight: 800,
                  margin: '0 0 12px',
                  letterSpacing: '-0.5px',
                  lineHeight: 1.05,
                }}>{concept.title}</h2>
                <p style={{ fontSize: '12px', lineHeight: 1.6, color: '#3a3a3a', margin: 0 }}>{concept.description}</p>
              </div>
            </div>

            {/* Rationale strip */}
            <div style={{ backgroundColor: '#0a0a0a', color: '#fff', padding: '16px 20px', marginBottom: '24px' }}>
              <p style={{ ...S.metaLabel, color: '#888', marginBottom: '6px' }}>Design Rationale</p>
              <p style={{ fontSize: '11px', lineHeight: 1.6, margin: 0, color: '#f0f0f0', fontStyle: 'italic' }}>{concept.rationale}</p>
            </div>

            {/* Required trio: Visual Elements / Psychological Impact / Best Use Cases */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
              <div style={{ border: '1px solid #ececec', padding: '16px', minHeight: '140px' }}>
                <p style={S.metaLabel}>Visual Elements</p>
                <p style={S.metaBody}>
                  {concept.visual_elements || 'Distinctive marks, proportions, and structural cues that define this concept\u2019s visual signature.'}
                </p>
              </div>
              <div style={{ border: '1px solid #ececec', padding: '20px', minHeight: '180px', backgroundColor: '#fafafa' }}>
                <p style={S.metaLabel}>Color & Typography</p>
                <p style={{...S.metaBody, fontSize: '10px', marginBottom: '8px'}}>
                  <strong style={{display: 'block', color: '#666'}}>Color App:</strong> {concept.color_application || 'Default application.'}
                </p>
                <p style={{...S.metaBody, fontSize: '10px'}}>
                  <strong style={{display: 'block', color: '#666'}}>Type Treatment:</strong> {concept.typography_treatment || 'Standard spacing.'}
                </p>
              </div>
              <div style={{ border: '1px solid #ececec', padding: '20px', minHeight: '180px' }}>
                <p style={S.metaLabel}>Best Use Cases</p>
                <p style={S.metaBody}>
                  {concept.use_cases || 'Contexts, surfaces, and applications where this concept performs strongest across the brand system.'}
                </p>
              </div>
            </div>

            <Footer n={2 + idx} total={totalPages} />
          </section>
        ))}

        {/* COLOR PALETTE */}
        <section className="pdf-page" style={S.page}>
          <div style={S.sectionLabel}>Color Palette</div>
          <p style={{ fontSize: '13px', color: '#555', lineHeight: 1.65, marginTop: 0, marginBottom: '36px', maxWidth: '560px' }}>
            The brand\u2019s color system, calibrated for emotional resonance and structural balance across digital and physical surfaces.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(palette.length, 4)}, 1fr)`, gap: '20px' }}>
            {palette.map((color, i) => (
              <div key={i}>
                <div style={{ width: '100%', aspectRatio: '1', backgroundColor: color.hex, border: '1px solid #ececec', marginBottom: '14px' }} />
                <p style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 4px' }}>{color.name}</p>
                <p style={{ fontSize: '10px', color: '#999', margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.18em' }}>{color.role}</p>
                <p style={{ fontSize: '10px', fontFamily: 'monospace', margin: '0 0 2px', color: '#0a0a0a', fontWeight: 700 }}>HEX: {String(color.hex || '').toUpperCase()}</p>
                {color.rgb && <p style={{ fontSize: '9px', fontFamily: 'monospace', margin: '0 0 2px', color: '#666' }}>RGB: {color.rgb}</p>}
                {color.cmyk && <p style={{ fontSize: '9px', fontFamily: 'monospace', margin: '0 0 10px', color: '#666' }}>CMYK: {color.cmyk}</p>}
                {color.psychology && (
                  <p style={{ fontSize: '10px', color: '#666', lineHeight: 1.55, marginTop: '10px', borderTop: '1px solid #eee', paddingTop: '8px' }}>{color.psychology}</p>
                )}
              </div>
            ))}
          </div>

          <Footer n={1 + visuals.concepts.length + 1} total={totalPages} />
        </section>

        {/* TYPOGRAPHY */}
        <section className="pdf-page" style={S.page}>
          <div style={S.sectionLabel}>Typography</div>

          <div style={{ borderBottom: '1px solid #ececec', paddingBottom: '24px', marginBottom: '24px' }}>
            <p style={S.metaLabel}>Display / Headings</p>
            <p style={{ fontSize: '48px', fontWeight: typography.display_weight ? parseInt(typography.display_weight) || 800 : 800, margin: '8px 0 4px', letterSpacing: '-1px', lineHeight: 1, fontFamily: `"${typography.display}", sans-serif` }}>{typography.display}</p>
            <p style={{ fontSize: '10px', color: '#999', margin: 0, letterSpacing: '0.05em' }}>Weight: {typography.display_weight || 'Bold'} • Tracking: {typography.tracking || 'Tight'}</p>
          </div>

          <div style={{ borderBottom: '1px solid #ececec', paddingBottom: '24px', marginBottom: '24px' }}>
            <p style={S.metaLabel}>Body / Reading</p>
            <p style={{ fontSize: '24px', fontWeight: typography.body_weight ? parseInt(typography.body_weight) || 400 : 400, margin: '8px 0 4px', letterSpacing: '-0.2px', lineHeight: 1.15, fontFamily: `"${typography.body}", sans-serif` }}>{typography.body}</p>
            <p style={{ fontSize: '10px', color: '#999', margin: 0, letterSpacing: '0.05em' }}>Weight: {typography.body_weight || 'Regular'} • Tracking: Standard</p>
          </div>

          {typography.hierarchy_example && (
            <div style={{ borderBottom: '1px solid #ececec', paddingBottom: '24px', marginBottom: '24px' }}>
              <p style={S.metaLabel}>Hierarchy Example</p>
              <div style={{ backgroundColor: '#fafafa', padding: '20px', border: '1px solid #eee' }}>
                <h1 style={{ fontFamily: `"${typography.display}", sans-serif`, fontSize: '24px', margin: '0 0 10px', fontWeight: typography.display_weight ? parseInt(typography.display_weight) || 800 : 800 }}>{typography.hierarchy_example}</h1>
                <p style={{ fontFamily: `"${typography.body}", sans-serif`, fontSize: '12px', margin: 0, lineHeight: 1.6, color: '#444' }}>This paragraph demonstrates how the body copy flows beneath the main heading. It shows the balance and contrast between the chosen typefaces, ensuring readability and brand personality alignment across all platforms.</p>
              </div>
            </div>
          )}

          <div>
            <p style={S.metaLabel}>Rationale</p>
            <p style={{ fontSize: '11px', lineHeight: 1.6, color: '#333', margin: '8px 0 0', maxWidth: '600px' }}>{typography.rationale}</p>
          </div>

          <Footer n={totalPages} total={totalPages} />
        </section>
      </div>
    </>
  );
}
