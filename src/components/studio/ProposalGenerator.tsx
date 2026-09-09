import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { FileText, Plus, Trash2, Loader2, Download, FileType2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { registerGoogleFont, lookupCustomFontUrl, prefetchImageToDataUrl } from '@/utils/pdfUtils';
import type { ProposalContent, ProposalBrand } from './ProposalPdfDoc';
import { generateProposalDocx } from './ProposalWordDoc';

interface ProposalGeneratorProps {
  brandName: string;
  palette: Array<{ hex: string; name: string; role: string }>;
  typography?: {
    display?: string;
    body?: string;
    display_url?: string;
    body_url?: string;
    custom_fonts?: Record<string, string>;
  };
  logoUrl?: string;
}

const DEFAULT_SERVICES = [
  { name: 'Brand Identity Design', description: 'Primary logo design, color palette development, and typography selection tailored to your brand vision.' },
  { name: 'Brand Guidelines', description: 'Comprehensive brand usage guidelines covering all visual identity elements and their real-world applications.' },
  { name: 'Marketing Collateral', description: 'Design of business cards, letterheads, and essential brand touchpoints for physical and digital use.' },
];

const DEFAULT_STEPS = [
  { name: 'Discovery', description: 'Deep dive into your brand, market, and audience to establish strategic foundations.' },
  { name: 'Concept', description: 'Creative exploration and concept development aligned with brand strategy.' },
  { name: 'Refinement', description: 'Iterative refinement of selected concepts with client feedback integration.' },
  { name: 'Delivery', description: 'Final file preparation, handover, and brand guidelines documentation.' },
];

function Divider() {
  return <div className="border-t border-border my-5" />;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground mb-3">
      {children}
    </h3>
  );
}

export function ProposalGenerator({ brandName, palette, typography, logoUrl }: ProposalGeneratorProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'word' | null>(null);
  const { toast } = useToast();

  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  const proposalNum = `PRO-${String(Date.now()).slice(-4)}`;

  const [content, setContent] = useState<ProposalContent>({
    title: `Brand Identity Proposal — ${brandName}`,
    preparedFor: '',
    clientCompany: '',
    proposalNumber: proposalNum,
    date: today,
    introduction: `We are delighted to present this proposal for ${brandName}'s brand identity project. Our approach combines strategic thinking with creative excellence to craft a brand that resonates deeply with your audience and stands apart in your market.\n\nThis proposal outlines the scope of work, our creative process, investment, and timeline for bringing your brand vision to life.`,
    services: DEFAULT_SERVICES,
    processSteps: DEFAULT_STEPS,
    showProcess: true,
    lineItems: [
      { name: 'Brand Strategy & Discovery', amount: '1500' },
      { name: 'Visual Identity Design', amount: '3500' },
      { name: 'Brand Guidelines Document', amount: '1000' },
    ],
    currency: '$',
    paymentTerms: '50% deposit required to commence work. Remaining 50% due upon final delivery.',
    contactEmail: '',
    contactPhone: '',
    contactWebsite: '',
    yourCompanyName: '',
  });

  const set = <K extends keyof ProposalContent>(key: K, val: ProposalContent[K]) =>
    setContent(prev => ({ ...prev, [key]: val }));

  const setService = (idx: number, field: 'name' | 'description', val: string) => {
    const updated = [...content.services];
    updated[idx] = { ...updated[idx], [field]: val };
    set('services', updated);
  };

  const setStep = (idx: number, field: 'name' | 'description', val: string) => {
    const updated = [...content.processSteps];
    updated[idx] = { ...updated[idx], [field]: val };
    set('processSteps', updated);
  };

  const setLineItem = (idx: number, field: 'name' | 'amount', val: string) => {
    const updated = [...content.lineItems];
    updated[idx] = { ...updated[idx], [field]: val };
    set('lineItems', updated);
  };

  const runningTotal = content.lineItems.reduce((sum, item) => {
    return sum + (parseFloat(String(item.amount).replace(/[^0-9.-]/g, '')) || 0);
  }, 0);

  const handlePdfExport = async () => {
    setExporting('pdf');
    try {
      // Register brand fonts
      const typo = typography as any;
      const displayFont: string | undefined = typo?.display;
      const bodyFont: string | undefined = typo?.body;

      for (const [fontName, urlKey] of [
        [displayFont, typo?.display_url],
        [bodyFont, typo?.body_url],
      ] as [string | undefined, string | undefined][]) {
        if (!fontName) continue;
        const resolvedUrl = urlKey || typo?.custom_fonts?.[fontName] || lookupCustomFontUrl(fontName);
        try { await registerGoogleFont(fontName, resolvedUrl); } catch { /* font might already be registered */ }
      }

      // Prefetch logo
      let resolvedLogoUrl = logoUrl;
      if (logoUrl) {
        try { resolvedLogoUrl = await prefetchImageToDataUrl(logoUrl); } catch { /* use original */ }
      }

      const { pdf } = await import('@react-pdf/renderer');
      const { ProposalPdfDoc } = await import('./ProposalPdfDoc');

      const brand: ProposalBrand = {
        brandName,
        palette,
        typography: typo,
        logoUrl: resolvedLogoUrl,
      };

      let blob: Blob;
      try {
        blob = await pdf(<ProposalPdfDoc content={content} brand={brand} />).toBlob();
      } catch (renderErr) {
        console.warn('[ProposalGenerator] Render failed, retrying with Helvetica fallback:', renderErr);
        const safeBrand: ProposalBrand = {
          ...brand,
          typography: { ...(typo || {}), display: 'Helvetica', body: 'Helvetica' },
        };
        blob = await pdf(<ProposalPdfDoc content={content} brand={safeBrand} />).toBlob();
      }

      const fileName = `${brandName.replace(/\s+/g, '-').toLowerCase()}-proposal.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({ title: '✓ PDF Exported', description: `${fileName} downloaded successfully.` });
      setOpen(false);
    } catch (err: any) {
      console.error('[ProposalGenerator] PDF export error:', err);
      toast({ title: 'Export Failed', description: err?.message || 'Unknown error occurred.', variant: 'destructive' });
    } finally {
      setExporting(null);
    }
  };

  const handleWordExport = async () => {
    setExporting('word');
    try {
      const { Packer } = await import('docx');
      const brand: ProposalBrand = { brandName, palette, typography: typography as any };
      const doc = generateProposalDocx(content, brand);
      const blob = await Packer.toBlob(doc);
      const fileName = `${brandName.replace(/\s+/g, '-').toLowerCase()}-proposal.docx`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: '✓ Word Exported', description: `${fileName} downloaded successfully.` });
      setOpen(false);
    } catch (err: any) {
      console.error('[ProposalGenerator] Word export error:', err);
      toast({ title: 'Export Failed', description: err?.message || 'Unknown error occurred.', variant: 'destructive' });
    } finally {
      setExporting(null);
    }
  };


  const primaryColor = palette.find(c => /primary/i.test(c.role || ''))?.hex || palette[0]?.hex || '#1a1a2e';

  return (
    <>
      {/* Trigger button */}
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-xs"
        onClick={() => setOpen(true)}
      >
        <FileText className="h-3.5 w-3.5" />
        Create Proposal
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col p-0 gap-0">
          {/* Header */}
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: primaryColor }}>
                <FileText className="h-4 w-4 text-white" />
              </div>
              <div>
                <DialogTitle className="text-base font-black tracking-tight">Brand Proposal Generator</DialogTitle>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Brand colors, typography & logo are applied automatically from your concept.
                </p>
              </div>
            </div>
          </DialogHeader>

          {/* Scrollable form body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-0">

            {/* ── Proposal Details ── */}
            <SectionLabel>Proposal Details</SectionLabel>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label className="text-xs">Proposal Title</Label>
                <Input
                  value={content.title}
                  onChange={e => set('title', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Prepared For</Label>
                <Input
                  value={content.preparedFor}
                  placeholder="Client contact name"
                  onChange={e => set('preparedFor', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Client Company</Label>
                <Input
                  value={content.clientCompany}
                  placeholder="Acme Corp"
                  onChange={e => set('clientCompany', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Your Company Name</Label>
                <Input
                  value={content.yourCompanyName}
                  placeholder={brandName}
                  onChange={e => set('yourCompanyName', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Currency Symbol</Label>
                <Input
                  value={content.currency}
                  placeholder="$"
                  onChange={e => set('currency', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Proposal Number</Label>
                <Input
                  value={content.proposalNumber}
                  onChange={e => set('proposalNumber', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Date</Label>
                <Input
                  value={content.date}
                  onChange={e => set('date', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
            </div>

            <Divider />

            {/* ── Contact ── */}
            <SectionLabel>Contact Info (appears on cover)</SectionLabel>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Email</Label>
                <Input
                  value={content.contactEmail}
                  placeholder="hello@studio.com"
                  onChange={e => set('contactEmail', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Phone</Label>
                <Input
                  value={content.contactPhone}
                  placeholder="+1 555 000 0000"
                  onChange={e => set('contactPhone', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
              <div>
                <Label className="text-xs">Website</Label>
                <Input
                  value={content.contactWebsite}
                  placeholder="www.studio.com"
                  onChange={e => set('contactWebsite', e.target.value)}
                  className="mt-1 text-sm h-8"
                />
              </div>
            </div>

            <Divider />

            {/* ── Introduction ── */}
            <SectionLabel>Introduction</SectionLabel>
            <Textarea
              value={content.introduction}
              onChange={e => set('introduction', e.target.value)}
              rows={4}
              className="text-sm resize-none"
            />

            <Divider />

            {/* ── Services ── */}
            <div className="flex items-center justify-between mb-3">
              <SectionLabel>Services &amp; Scope</SectionLabel>
              {content.services.length < 6 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 text-xs h-6 -mt-3"
                  onClick={() => set('services', [...content.services, { name: '', description: '' }])}
                >
                  <Plus className="h-3 w-3" /> Add
                </Button>
              )}
            </div>
            <div className="space-y-2">
              {content.services.map((service, idx) => (
                <div key={idx} className="border border-border rounded-sm p-3 space-y-2">
                  <div className="flex gap-2 items-center">
                    <span className="text-[10px] font-black text-muted-foreground w-5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <Input
                      value={service.name}
                      placeholder="Service name"
                      onChange={e => setService(idx, 'name', e.target.value)}
                      className="flex-1 text-sm h-7"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                      onClick={() => set('services', content.services.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <Input
                    value={service.description}
                    placeholder="Brief description..."
                    onChange={e => setService(idx, 'description', e.target.value)}
                    className="text-xs text-muted-foreground h-7"
                  />
                </div>
              ))}
            </div>

            <Divider />

            {/* ── Process ── */}
            <div className="flex items-center justify-between mb-3">
              <SectionLabel>Our Process</SectionLabel>
              <div className="flex items-center gap-2 -mt-3">
                <span className="text-[10px] text-muted-foreground">{content.showProcess ? 'Included' : 'Hidden'}</span>
                <Switch
                  checked={content.showProcess}
                  onCheckedChange={val => set('showProcess', val)}
                />
              </div>
            </div>
            {content.showProcess && (
              <div className="space-y-2">
                {content.processSteps.map((step, idx) => (
                  <div key={idx} className="border border-border rounded-sm p-3 space-y-2">
                    <div className="flex gap-2 items-center">
                      <span className="text-[10px] font-black text-muted-foreground w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <Input
                        value={step.name}
                        placeholder="Step name"
                        onChange={e => setStep(idx, 'name', e.target.value)}
                        className="flex-1 text-sm h-7"
                      />
                    </div>
                    <Input
                      value={step.description}
                      placeholder="Brief description..."
                      onChange={e => setStep(idx, 'description', e.target.value)}
                      className="text-xs text-muted-foreground h-7"
                    />
                  </div>
                ))}
              </div>
            )}

            <Divider />

            {/* ── Investment / Pricing ── */}
            <div className="flex items-center justify-between mb-3">
              <SectionLabel>Investment / Pricing</SectionLabel>
              {content.lineItems.length < 8 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 text-xs h-6 -mt-3"
                  onClick={() => set('lineItems', [...content.lineItems, { name: '', amount: '' }])}
                >
                  <Plus className="h-3 w-3" /> Add Line
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              {content.lineItems.map((item, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <Input
                    value={item.name}
                    placeholder="Line item name"
                    onChange={e => setLineItem(idx, 'name', e.target.value)}
                    className="flex-1 text-sm h-8"
                  />
                  <div className="flex items-center w-28 border border-input rounded-md overflow-hidden">
                    <span className="px-2 text-xs text-muted-foreground border-r border-input bg-muted/30 h-8 flex items-center">
                      {content.currency || '$'}
                    </span>
                    <Input
                      value={item.amount}
                      placeholder="0.00"
                      onChange={e => setLineItem(idx, 'amount', e.target.value)}
                      className="h-8 border-0 rounded-none text-sm w-full"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => set('lineItems', content.lineItems.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}

              {/* Running total */}
              <div className="flex justify-between items-center py-2 border-t border-border mt-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total</span>
                <span className="text-sm font-bold tabular-nums">
                  {content.currency}{runningTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="mt-2">
              <Label className="text-xs">Payment Terms</Label>
              <Input
                value={content.paymentTerms}
                placeholder="e.g. 50% deposit, 50% on delivery"
                onChange={e => set('paymentTerms', e.target.value)}
                className="mt-1 text-sm h-8"
              />
            </div>

            {/* Bottom padding so footer doesn't overlap */}
            <div className="h-2" />
          </div>

          {/* Sticky footer */}
          <div className="px-6 py-4 border-t border-border shrink-0 flex items-center justify-between gap-4 bg-background/95 backdrop-blur-sm">
            {/* Brand color swatches */}
            <div className="flex items-center gap-1.5">
              {palette.slice(0, 5).map((c, i) => (
                <div
                  key={i}
                  title={c.name}
                  className="w-4 h-4 rounded-full border border-border/60 shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <span className="text-[10px] text-muted-foreground ml-1">brand colors</span>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={!!exporting}>
                Cancel
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleWordExport}
                disabled={!!exporting}
                className="gap-1.5 min-w-[130px]"
              >
                {exporting === 'word'
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating…</>
                  : <><FileType2 className="h-3.5 w-3.5" /> Export Word</>
                }
              </Button>
              <Button
                size="sm"
                onClick={handlePdfExport}
                disabled={!!exporting}
                className="gap-1.5 min-w-[120px]"
              >
                {exporting === 'pdf'
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating…</>
                  : <><Download className="h-3.5 w-3.5" /> Export PDF</>
                }
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
