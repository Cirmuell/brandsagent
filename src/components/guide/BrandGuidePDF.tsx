import React from 'react';
import { parseAndSortVariants, chunkVariants } from '@/utils/logoVariants';

export type TemplateId = 'editorial' | 'minimal' | 'magazine' | 'corporate' | 'dark-luxury' | 'startup';

export interface PaletteColor {
  name?: string;
  hex?: string;
  role?: string;
  psychology?: string;
}

export interface BrandGuideContent {
  cover?: { brand_name?: string; tagline?: string; version?: string; date?: string };
  template?: TemplateId;
  style_dna?: {
    visual_style?: string;
    layout_patterns?: string;
    typography_style?: string;
    color_presentation?: string;
    logo_usage_rules?: string;
    sources?: number;
  };
  strategy?: {
    mission?: string; vision?: string; values?: string[];
    archetype_primary?: string; archetype_secondary?: string;
    positioning_statement?: string; audience?: string;
    tone_of_voice?: string[]; brand_personality?: string; brand_promise?: string;
  };
  visual?: {
    logo_overview?: string;
    logos?: { title?: string; description?: string; rationale?: string; image_url?: string | null; variants?: Record<string, string> }[];
    palette?: PaletteColor[];
    typography?: { display?: string; body?: string; scale?: string; rationale?: string };
    imagery_style?: string;
  };
  usage?: {
    logo_clear_space?: string; logo_min_size?: string;
    logo_dos?: string[]; logo_donts?: string[];
    color_usage_rules?: string; color_dos?: string[]; color_donts?: string[];
    typography_rules?: string;
  };
  voice?: {
    tagline?: string; elevator_pitch?: string;
    voice_principles?: { name?: string; description?: string }[];
    sample_headlines?: string[]; sample_body_copy?: string[];
    words_to_use?: string[]; words_to_avoid?: string[];
  };
}

/* ---------------- color helpers ---------------- */
function hexToRgb(hex?: any): { r: number; g: number; b: number } {
  if (!hex) return { r: 0, g: 0, b: 0 };
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}
function rgbStr(hex?: string) { const { r, g, b } = hexToRgb(hex); return `${r}, ${g}, ${b}`; }
function luminance(hex?: string): number {
  const { r, g, b } = hexToRgb(hex);
  const a = [r, g, b].map(v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}
function readableOn(bgHex?: string, dark: string = '#0a0a0a', light: string = '#ffffff') { return luminance(bgHex) > 0.5 ? dark : light; }

function renderListItem(item: any): string {
  if (!item) return '';
  if (typeof item === 'object') {
    return item.name || item.description || item.text || JSON.stringify(item);
  }
  return String(item);
}

interface ResolvedPalette {
  primary: string;
  secondary: string;
  neutral: string;
  light: string;
  accent: string;
  darkest: string;
  lightest: string;
  full: PaletteColor[];
}
function resolvePalette(palette?: PaletteColor[]): ResolvedPalette {
  const safe = (Array.isArray(palette) ? palette : []).filter(c => c && c.hex);
  const hex = (i: number, fb: string) => safe[i]?.hex ? String(safe[i].hex) : fb;
  
  // Find lightest and darkest for contrast
  let lightest = '#ffffff';
  let darkest = '#0a0a0a';
  if (safe.length) {
    const sorted = [...safe].sort((a, b) => luminance(b.hex) - luminance(a.hex)); // highest luminance first
    lightest = String(sorted[0].hex!);
    darkest = String(sorted[sorted.length - 1].hex!);
    // Ensure sufficient contrast, otherwise fallback
    if (luminance(lightest) < 0.6) lightest = '#ffffff';
    if (luminance(darkest) > 0.4) darkest = '#0a0a0a';
  }

  const foundAccent = safe.find(c => c && /accent|primary/i.test(c.role || ''))?.hex;
  const accent = foundAccent ? String(foundAccent) : hex(0, '#0a0a0a');

  return {
    primary: hex(0, '#0a0a0a'),
    secondary: hex(1, '#2a2a2a'),
    neutral: hex(2, '#8a8a8a'),
    light: hex(3, lightest),
    accent,
    darkest,
    lightest,
    full: safe.length ? safe : [
      { name: 'Ink', hex: '#0a0a0a', role: 'Primary' },
      { name: 'Slate', hex: '#2a2a2a', role: 'Secondary' },
      { name: 'Stone', hex: '#8a8a8a', role: 'Neutral' },
      { name: 'Bone', hex: '#ffffff', role: 'Background' },
    ],
  };
}

/* ---------------- template config ---------------- */
interface TplConfig {
  pageBg: string;
  inkOnPage: string;
  displayFont: string;
  bodyFont: string;
  labelFont: string;
  displayWeight: number;
  letterTight: string;
  ruleWeight: number;
  coverStyle: 'fullbleed' | 'minimal' | 'editorial' | 'corporate' | 'dark-luxury' | 'startup';
  sectionHeader: (label: string, accent: string) => React.CSSProperties;
  showAccentStripe: boolean;
  accentColor?: string;
}

function tplConfig(tpl: TemplateId, brandTypography?: { display?: string; body?: string }, palette?: ResolvedPalette): TplConfig {
  const display = brandTypography?.display
    ? `${brandTypography.display}, Georgia, 'Times New Roman', serif`
    : tpl === 'editorial' ? "'Playfair Display', Georgia, serif"
    : tpl === 'magazine' ? "'Archivo Black', Impact, 'Helvetica Neue', sans-serif"
    : tpl === 'corporate' ? "'Merriweather', Georgia, serif"
    : tpl === 'dark-luxury' ? "'Cormorant Garamond', Georgia, serif"
    : tpl === 'startup' ? "'Space Grotesk', 'Helvetica Neue', sans-serif"
    : "'Helvetica Neue', Helvetica, Arial, sans-serif";
  const body = brandTypography?.body
    ? `${brandTypography.body}, 'Helvetica Neue', Arial, sans-serif`
    : tpl === 'corporate' ? "'Source Sans Pro', 'Helvetica Neue', sans-serif"
    : tpl === 'dark-luxury' ? "'Montserrat', 'Helvetica Neue', sans-serif"
    : tpl === 'startup' ? "'Inter', 'Helvetica Neue', sans-serif"
    : "'Helvetica Neue', Helvetica, Arial, sans-serif";

  const lightColor = palette?.lightest || '#ffffff';
  const darkColor = palette?.darkest || '#0a0a0a';

  if (tpl === 'minimal') {
    return {
      pageBg: lightColor,
      inkOnPage: darkColor,
      displayFont: display,
      bodyFont: body,
      labelFont: "'JetBrains Mono', 'Courier New', monospace",
      displayWeight: 600,
      letterTight: '-0.02em',
      ruleWeight: 1,
      coverStyle: 'minimal',
      showAccentStripe: true,
      sectionHeader: (label, accent) => ({
        fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase',
        color: darkColor, fontWeight: 500, fontFamily: "'JetBrains Mono', monospace", opacity: 0.6,
        display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '40px',
      }),
    };
  }
  if (tpl === 'magazine') {
    return {
      pageBg: darkColor,
      inkOnPage: lightColor,
      displayFont: display,
      bodyFont: body,
      labelFont: body,
      displayWeight: 900,
      letterTight: '-0.035em',
      ruleWeight: 4,
      coverStyle: 'fullbleed',
      showAccentStripe: false,
      sectionHeader: (label, accent) => ({
        fontSize: '11px', letterSpacing: '0.35em', textTransform: 'uppercase',
        color: readableOn(accent, darkColor, lightColor), backgroundColor: accent, fontWeight: 900,
        padding: '14px 20px', marginBottom: '32px',
        display: 'inline-block',
      }),
    };
  }
  if (tpl === 'corporate') {
    return {
      pageBg: '#f8f9fb',
      inkOnPage: '#1a2235',
      displayFont: display,
      bodyFont: body,
      labelFont: body,
      displayWeight: 700,
      letterTight: '-0.01em',
      ruleWeight: 2,
      coverStyle: 'corporate',
      showAccentStripe: true,
      accentColor: '#1e3a6e',
      sectionHeader: (label, accent) => ({
        fontSize: '11px', letterSpacing: '0.28em', textTransform: 'uppercase',
        color: '#1e3a6e', fontWeight: 700, borderLeft: '3px solid #1e3a6e',
        paddingLeft: '10px', marginBottom: '32px',
      }),
    };
  }
  if (tpl === 'dark-luxury') {
    return {
      pageBg: '#0d0d0d',
      inkOnPage: '#f5ead0',
      displayFont: display,
      bodyFont: body,
      labelFont: body,
      displayWeight: 300,
      letterTight: '0.04em',
      ruleWeight: 1,
      coverStyle: 'dark-luxury',
      showAccentStripe: false,
      accentColor: '#c9a84c',
      sectionHeader: (label, accent) => ({
        fontSize: '10px', letterSpacing: '0.45em', textTransform: 'uppercase',
        color: '#c9a84c', fontWeight: 400, borderBottom: '1px solid #c9a84c55',
        paddingBottom: '10px', marginBottom: '32px',
      }),
    };
  }
  if (tpl === 'startup') {
    return {
      pageBg: '#ffffff',
      inkOnPage: '#0f0f0f',
      displayFont: display,
      bodyFont: body,
      labelFont: body,
      displayWeight: 800,
      letterTight: '-0.03em',
      ruleWeight: 3,
      coverStyle: 'startup',
      showAccentStripe: false,
      accentColor: '#6c47ff',
      sectionHeader: (label, accent) => ({
        fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase',
        color: '#6c47ff', fontWeight: 800, backgroundColor: '#6c47ff15',
        padding: '6px 12px', display: 'inline-block', marginBottom: '32px',
      }),
    };
  }
  return {
    pageBg: lightColor,
    inkOnPage: darkColor,
    displayFont: display,
    bodyFont: body,
    labelFont: body,
    displayWeight: 700,
    letterTight: '-0.025em',
    ruleWeight: 2,
    coverStyle: 'editorial',
    showAccentStripe: true,
    sectionHeader: (label, accent) => ({
      fontSize: '10px', letterSpacing: '0.32em', textTransform: 'uppercase',
      color: darkColor, fontWeight: 700,
      borderBottom: `2px solid ${accent}`, paddingBottom: '12px', marginBottom: '32px',
    }),
  };
}

/* ---------------- page primitive (LANDSCAPE A4) ---------------- */
const A4_W = 1123; // landscape width
const A4_H = 794;  // landscape height

function PageShell({
  children, bg, ink, num, brand, fullBleed = false,
}: { children: React.ReactNode; bg: string; ink: string; num: string; brand: string; fullBleed?: boolean }) {
  return (
    <section
      className="pdf-page"
      style={{
        width: `${A4_W}px`, minHeight: `${A4_H}px`,
        backgroundColor: bg, color: ink,
        position: 'relative',
        pageBreakAfter: 'always',
        padding: fullBleed ? 0 : '56px 88px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ flex: 1, paddingBottom: fullBleed ? 0 : '48px' }}>
        {children}
      </div>
      <div style={{
        position: 'absolute', bottom: '24px', left: fullBleed ? '56px' : '88px',
        right: fullBleed ? '56px' : '88px',
        display: 'flex', justifyContent: 'space-between',
        fontSize: '9px', letterSpacing: '0.24em', textTransform: 'uppercase',
        color: ink, opacity: 0.45,
      }}>
        <span>{brand} · Brand Guidelines</span>
        <span>{num}</span>
      </div>
    </section>
  );
}

/* ---------------- main renderer ---------------- */
export function GuidePdfPages({ guide }: { guide: BrandGuideContent }) {
  const tpl: TemplateId = guide.template || 'editorial';
  const palette = resolvePalette(guide.visual?.palette);
  const cfg = tplConfig(tpl, guide.visual?.typography, palette);
  const accent = palette.accent;
  const brand = guide.cover?.brand_name || 'Brand';
  const tagline = guide.cover?.tagline || '';
  const version = guide.cover?.version || '1.0';
  const date = guide.cover?.date || new Date().toISOString().slice(0, 10);

  const pages: React.ReactNode[] = [];
  let n = 1;
  const pn = () => String(n++).padStart(2, '0');

  const labelStyle: React.CSSProperties = {
    fontSize: '9px', letterSpacing: '0.26em', textTransform: 'uppercase',
    fontWeight: 600, color: cfg.inkOnPage, opacity: 0.55,
    fontFamily: cfg.labelFont, margin: '0 0 8px',
  };
  const bodyStyle: React.CSSProperties = {
    fontSize: '12px', lineHeight: 1.7, color: cfg.inkOnPage,
    opacity: 0.85, fontFamily: cfg.bodyFont, margin: 0,
  };

  /* ============ COVER ============ */
  if (cfg.coverStyle === 'fullbleed') {
    // Magazine: full-bleed accent color
    pages.push(
      <PageShell key="cover" bg={accent} ink={readableOn(accent)} num={pn()} brand={brand} fullBleed>
        <div style={{ padding: '64px 72px', height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
          <p style={{ fontSize: '10px', letterSpacing: '0.4em', textTransform: 'uppercase', fontWeight: 700, color: readableOn(accent), opacity: 0.7, margin: 0 }}>
            Brand Style Guide · v{version}
          </p>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <h1 style={{
              fontFamily: cfg.displayFont, fontSize: '96px', fontWeight: cfg.displayWeight,
              lineHeight: 0.85, letterSpacing: cfg.letterTight, margin: 0,
              color: readableOn(accent, palette.darkest, palette.lightest), textTransform: 'uppercase',
            }}>{brand}</h1>
            {tagline && <p style={{
              fontFamily: cfg.bodyFont, fontSize: '18px', fontWeight: 300,
              margin: '24px 0 0', maxWidth: '520px', lineHeight: 1.4,
              color: readableOn(accent, palette.darkest, palette.lightest), opacity: 0.85,
            }}>{tagline}</p>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <p style={{ fontSize: '9px', letterSpacing: '0.3em', textTransform: 'uppercase', margin: 0, opacity: 0.6 }}>Issued</p>
              <p style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0' }}>{date}</p>
            </div>
            <p style={{ fontSize: '9px', letterSpacing: '0.3em', textTransform: 'uppercase', margin: 0, opacity: 0.6 }}>BrandsAgent</p>
          </div>
        </div>
      </PageShell>
    );
  } else if (cfg.coverStyle === 'minimal') {
    pages.push(
      <PageShell key="cover" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        {cfg.showAccentStripe && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '6px', backgroundColor: accent }} />}
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', paddingTop: '40px' }}>
          <p style={{ ...labelStyle, fontSize: '10px' }}>Brand Style Guide · {date}</p>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontSize: '120px', fontWeight: 200, color: accent, lineHeight: 0.8, fontFamily: cfg.labelFont, marginBottom: '32px' }}>01</div>
            <h1 style={{
              fontFamily: cfg.displayFont, fontSize: '72px', fontWeight: cfg.displayWeight,
              lineHeight: 0.95, letterSpacing: cfg.letterTight, margin: 0,
            }}>{brand}</h1>
            {tagline && <p style={{
              fontFamily: cfg.bodyFont, fontSize: '16px', fontWeight: 300,
              margin: '20px 0 0', maxWidth: '520px', lineHeight: 1.55, color: '#555',
            }}>{tagline}</p>}
          </div>
          <div style={{ borderTop: `1px solid ${accent}33`, paddingTop: '20px', display: 'flex', gap: '48px' }}>
            <div><p style={labelStyle}>Version</p><p style={{ ...bodyStyle, fontSize: '13px', fontWeight: 600 }}>{version}</p></div>
            <div><p style={labelStyle}>Document</p><p style={{ ...bodyStyle, fontSize: '13px', fontWeight: 600 }}>Brand Identity</p></div>
          </div>
        </div>
      </PageShell>
    );
  } else if (cfg.coverStyle === 'corporate') {
    pages.push(
      <PageShell key="cover" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} fullBleed>
        <div style={{ position: 'relative', height: '100%', display: 'flex', backgroundColor: cfg.pageBg, color: cfg.inkOnPage }}>
          <div style={{ position: 'absolute', top: 0, left: 0, width: '16px', bottom: 0, backgroundColor: cfg.accentColor || '#1e3a6e' }} />
          <div style={{ display: 'flex', flex: 1, padding: '72px 80px 72px 100px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: cfg.accentColor || '#1e3a6e', fontWeight: 700, margin: '0 0 40px' }}>
                  Brand Identity Guidelines
                </p>
                <h1 style={{ fontFamily: cfg.displayFont, fontSize: '64px', fontWeight: cfg.displayWeight, lineHeight: 1.0, color: cfg.inkOnPage, margin: 0 }}>
                  {brand}
                </h1>
                {tagline && (
                  <p style={{ fontFamily: cfg.bodyFont, fontSize: '16px', margin: '24px 0 0', color: cfg.inkOnPage, opacity: 0.65, lineHeight: 1.5, maxWidth: '520px' }}>
                    {tagline}
                  </p>
                )}
              </div>
              <div style={{ borderTop: `1px solid ${cfg.accentColor || '#1e3a6e'}44`, paddingTop: '24px', display: 'flex', gap: '48px' }}>
                <div>
                  <p style={{ fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase', opacity: 0.5, margin: '0 0 6px' }}>Version</p>
                  <p style={{ fontFamily: cfg.bodyFont, fontSize: '14px', fontWeight: 700, color: cfg.accentColor || '#1e3a6e', margin: 0 }}>{version}</p>
                </div>
                <div>
                  <p style={{ fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase', opacity: 0.5, margin: '0 0 6px' }}>Issued</p>
                  <p style={{ fontFamily: cfg.bodyFont, fontSize: '14px', fontWeight: 700, margin: 0 }}>{date}</p>
                </div>
                <div>
                  <p style={{ fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase', opacity: 0.5, margin: '0 0 6px' }}>Prepared by</p>
                  <p style={{ fontFamily: cfg.bodyFont, fontSize: '14px', fontWeight: 700, margin: 0 }}>BrandsAgent</p>
                </div>
              </div>
            </div>
            <div style={{ width: '180px', backgroundColor: `${cfg.accentColor || '#1e3a6e'}12`, marginLeft: '48px', padding: '36px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
              <div style={{ width: '64px', height: '64px', backgroundColor: cfg.accentColor || '#1e3a6e', marginBottom: '24px' }} />
              <p style={{ fontSize: '10px', letterSpacing: '0.2em', textTransform: 'uppercase', textAlign: 'center', color: cfg.accentColor || '#1e3a6e', fontWeight: 700, opacity: 0.7, margin: 0 }}>Confidential</p>
            </div>
          </div>
        </div>
      </PageShell>
    );
  } else if (cfg.coverStyle === 'dark-luxury') {
    pages.push(
      <PageShell key="cover" bg="#0d0d0d" ink="#f5ead0" num={pn()} brand={brand} fullBleed>
        <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '96px 128px', backgroundColor: '#0d0d0d', color: '#f5ead0' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', backgroundColor: '#c9a84c' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '2px', backgroundColor: '#c9a84c' }} />
          <div>
            <p style={{ fontSize: '11px', letterSpacing: '0.5em', textTransform: 'uppercase', color: '#c9a84c', margin: '0 0 48px', opacity: 0.9 }}>
              Brand Identity System
            </p>
            <h1 style={{ fontFamily: cfg.displayFont, fontSize: '72px', fontWeight: cfg.displayWeight, letterSpacing: '0.05em', color: '#f5ead0', lineHeight: 1.1, margin: 0 }}>
              {brand}
            </h1>
            {tagline && (
              <p style={{ fontFamily: cfg.bodyFont, fontSize: '16px', margin: '32px 0 0', color: '#f5ead0', opacity: 0.6, letterSpacing: '0.04em', lineHeight: 1.6, maxWidth: '580px' }}>
                {tagline}
              </p>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginTop: '64px' }}>
              <div style={{ height: '1px', width: '48px', backgroundColor: '#c9a84c' }} />
              <p style={{ fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#c9a84c', opacity: 0.75, margin: 0 }}>
                v{version} · {date}
              </p>
            </div>
          </div>
        </div>
      </PageShell>
    );
  } else if (cfg.coverStyle === 'startup') {
    pages.push(
      <PageShell key="cover" bg="#ffffff" ink="#0f0f0f" num={pn()} brand={brand} fullBleed>
        <div style={{ position: 'relative', height: '100%', overflow: 'hidden', backgroundColor: '#ffffff', color: '#0f0f0f', display: 'flex' }}>
          <div style={{ position: 'absolute', top: 0, right: 0, width: '320px', bottom: 0, backgroundColor: '#6c47ff' }} />
          <div style={{ position: 'absolute', top: '60px', right: '60px', width: '120px', height: '120px', borderRadius: '50%', backgroundColor: '#8b6cff', opacity: 0.4 }} />
          <div style={{ position: 'absolute', bottom: '50px', right: '240px', width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#6c47ff', opacity: 0.15 }} />
          <div style={{ flex: 1, padding: '80px 96px', display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: '720px', position: 'relative', zIndex: 1 }}>
            <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#6c47ff', fontWeight: 700, margin: '0 0 32px' }}>
              Brand Guidelines
            </p>
            <h1 style={{ fontFamily: cfg.displayFont, fontSize: '72px', fontWeight: cfg.displayWeight, color: '#0f0f0f', lineHeight: 0.95, margin: 0 }}>
              {brand}
            </h1>
            {tagline && (
              <p style={{ fontFamily: cfg.bodyFont, fontSize: '16px', margin: '24px 0 0', color: '#444', lineHeight: 1.55, maxWidth: '460px' }}>
                {tagline}
              </p>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginTop: '56px' }}>
              <div style={{ padding: '8px 18px', backgroundColor: '#6c47ff' }}>
                <p style={{ fontSize: '11px', color: '#fff', fontWeight: 700, margin: 0 }}>v{version}</p>
              </div>
              <div style={{ padding: '8px 0', borderBottom: '2px solid #6c47ff' }}>
                <p style={{ fontSize: '11px', color: '#0f0f0f', fontWeight: 600, margin: 0 }}>{date}</p>
              </div>
            </div>
          </div>
        </div>
      </PageShell>
    );
  } else {
    // Editorial split
    pages.push(
      <PageShell key="cover" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} fullBleed>
        <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
          <div style={{ backgroundColor: accent, padding: '64px 56px', color: readableOn(accent, palette.darkest, palette.lightest), position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '10px', letterSpacing: '0.4em', textTransform: 'uppercase', fontWeight: 700, margin: 0, opacity: 0.75 }}>Brand · Style · Guide</p>
            <div style={{ width: '64px', height: '4px', backgroundColor: readableOn(accent, palette.darkest, palette.lightest) }} />
            <div>
              <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', margin: 0, opacity: 0.7 }}>v{version}</p>
              <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', margin: '6px 0 0', opacity: 0.7 }}>{date}</p>
            </div>
          </div>
          <div style={{ padding: '64px 56px', display: 'flex', flexDirection: 'column', justifyContent: 'center', backgroundColor: cfg.pageBg }}>
            <h1 style={{
              fontFamily: cfg.displayFont, fontSize: '56px', fontWeight: cfg.displayWeight,
              lineHeight: 0.95, letterSpacing: cfg.letterTight, margin: 0, color: cfg.inkOnPage,
            }}>{brand}</h1>
            {tagline && <p style={{
              fontFamily: cfg.bodyFont, fontSize: '14px', fontWeight: 400,
              margin: '24px 0 0', lineHeight: 1.55, color: cfg.inkOnPage, fontStyle: 'italic', opacity: 0.8
            }}>“{tagline}”</p>}
            <div style={{ marginTop: '32px', borderTop: '1px solid #0a0a0a22', paddingTop: '16px' }}>
              <p style={{ fontSize: '9px', letterSpacing: '0.26em', textTransform: 'uppercase', margin: 0, color: '#666' }}>Prepared by BrandsAgent</p>
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  /* ============ TABLE OF CONTENTS ============ */
  const toc: { label: string; key: string }[] = [];
  if (guide.strategy) toc.push({ label: 'Brand Strategy', key: 'strategy' });
  if (guide.visual?.logos?.length) toc.push({ label: 'Logo System', key: 'logos' });
  if (guide.visual?.palette?.length) toc.push({ label: 'Color Palette', key: 'palette' });
  if (guide.visual?.typography) toc.push({ label: 'Typography', key: 'type' });
  if (guide.visual?.imagery_style) toc.push({ label: 'Art Direction', key: 'imagery' });
  if (guide.usage) toc.push({ label: 'Usage Guidelines', key: 'usage' });
  if (guide.voice) toc.push({ label: 'Voice & Messaging', key: 'voice' });

  pages.push(
    <PageShell key="toc" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
      <div style={cfg.sectionHeader('Contents', accent)}>Contents</div>
      <div>
        {toc.map((t, i) => (
          <div key={t.key} style={{
            display: 'grid', gridTemplateColumns: '60px 1fr 60px',
            alignItems: 'baseline', padding: '20px 0',
            borderBottom: `1px solid ${cfg.inkOnPage}15`,
          }}>
            <span style={{ fontFamily: cfg.labelFont, fontSize: '11px', color: accent, fontWeight: 700, letterSpacing: '0.15em' }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span style={{ fontFamily: cfg.displayFont, fontSize: '22px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight, letterSpacing: '-0.01em' }}>
              {t.label}
            </span>
            <span style={{ textAlign: 'right', fontSize: '11px', color: cfg.inkOnPage, opacity: 0.5, fontFamily: cfg.labelFont }}>
              {String(i + 2).padStart(2, '0')}
            </span>
          </div>
        ))}
      </div>
    </PageShell>
  );

  /* ============ STRATEGY ============ */
  if (guide.strategy) {
    const s = guide.strategy;
    pages.push(
      <PageShell key="strategy" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Strategy', accent)}>01 — Brand Strategy</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '36px 48px' }}>
          {s.mission && <Block label="Mission" text={s.mission} labelStyle={labelStyle} bodyStyle={bodyStyle} accent={accent} cfg={cfg} />}
          {s.vision && <Block label="Vision" text={s.vision} labelStyle={labelStyle} bodyStyle={bodyStyle} accent={accent} cfg={cfg} />}
          {s.positioning_statement && <Block label="Positioning" text={s.positioning_statement} labelStyle={labelStyle} bodyStyle={bodyStyle} accent={accent} cfg={cfg} />}
          {s.audience && <Block label="Audience" text={s.audience} labelStyle={labelStyle} bodyStyle={bodyStyle} accent={accent} cfg={cfg} />}
          {s.brand_personality && <Block label="Personality" text={s.brand_personality} labelStyle={labelStyle} bodyStyle={bodyStyle} accent={accent} cfg={cfg} />}
          {(s.archetype_primary || s.archetype_secondary) && (
            <Block label="Archetype" text={[s.archetype_primary, s.archetype_secondary].filter(Boolean).join(' · ')} labelStyle={labelStyle} bodyStyle={bodyStyle} accent={accent} cfg={cfg} />
          )}
        </div>
        {(Array.isArray(s.values) || Array.isArray(s.tone_of_voice)) && (
          <div style={{ marginTop: '40px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '48px' }}>
            {Array.isArray(s.values) && s.values.length ? <Chips label="Core Values" items={s.values} accent={accent} cfg={cfg} labelStyle={labelStyle} /> : <div />}
            {Array.isArray(s.tone_of_voice) && s.tone_of_voice.length ? <Chips label="Tone of Voice" items={s.tone_of_voice} accent={accent} cfg={cfg} labelStyle={labelStyle} /> : <div />}
          </div>
        )}
      </PageShell>
    );

    // Brand Promise hero
    if (s.brand_promise) {
      pages.push(
        <PageShell key="promise" bg={accent} ink={readableOn(accent, palette.darkest, palette.lightest)} num={pn()} brand={brand} fullBleed>
          <div style={{ padding: '120px 96px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <p style={{ fontSize: '10px', letterSpacing: '0.4em', textTransform: 'uppercase', fontWeight: 700, color: readableOn(accent, palette.darkest, palette.lightest), opacity: 0.7, margin: 0 }}>Brand Promise</p>
            <p style={{
              fontFamily: cfg.displayFont,
              fontSize: '54px', fontWeight: cfg.displayWeight, lineHeight: 1.1,
              letterSpacing: cfg.letterTight, color: readableOn(accent, palette.darkest, palette.lightest),
              margin: '40px 0 0', maxWidth: '620px',
            }}>“{s.brand_promise}”</p>
          </div>
        </PageShell>
      );
    }
  }

  /* ============ LOGO ============ */
  const logo = guide.visual?.logos?.[0];
  if (logo) {
    // Logo hero — landscape side-by-side
    pages.push(
      <PageShell key="logo-hero" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Logo', accent)}>02 — Logo System</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '48px', alignItems: 'stretch', height: 'calc(100% - 120px)' }}>
          <div style={{
            backgroundColor: palette.light !== cfg.pageBg ? palette.light : '#f4f2ee',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {logo.image_url ? (
              <img src={logo.image_url} alt={logo.title} crossOrigin="anonymous" style={{ maxWidth: '70%', maxHeight: '70%', objectFit: 'contain' }} />
            ) : (
              <span style={{ fontSize: '12px', color: '#bbb' }}>No logo uploaded</span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <p style={labelStyle}>Primary Mark</p>
            <p style={{ fontFamily: cfg.displayFont, fontSize: '32px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight, margin: '8px 0 24px', letterSpacing: '-0.02em', lineHeight: 1.05 }}>{logo.title}</p>
            <p style={labelStyle}>About</p>
            <p style={{ ...bodyStyle, marginTop: '8px' }}>{logo.description}</p>
            {logo.rationale && (
              <p style={{ ...bodyStyle, marginTop: '20px', paddingLeft: '16px', borderLeft: `2px solid ${accent}`, fontStyle: 'italic' }}>{logo.rationale}</p>
            )}
          </div>
        </div>
      </PageShell>
    );

    if (logo.variants && Object.keys(logo.variants).length > 0) {
      const validVariants = parseAndSortVariants(logo.variants);
      if (validVariants.length > 0) {
        const variantPages = chunkVariants(validVariants, 6);
        variantPages.forEach((pageVariants, pageIdx) => {
          const totalOnPage = pageVariants.length;
          const isSmall = totalOnPage <= 3;
          const cols = isSmall ? totalOnPage : totalOnPage === 4 ? 2 : 3;

          pages.push(
            <PageShell key={`logo-variants-${pageIdx}`} bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
              <div style={cfg.sectionHeader('Logo Variants', accent)}>Logo Variants</div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${cols}, 1fr)`,
                gridAutoRows: isSmall ? '1fr' : 'minmax(0, 1fr)',
                gap: '24px',
                height: 'calc(100% - 90px)',
                boxSizing: 'border-box',
              }}>
                {pageVariants.map((v) => (
                  <div key={v.key} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <div style={{
                      flex: 1,
                      backgroundColor: palette.light !== cfg.pageBg ? palette.light : '#f4f2ee',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: isSmall ? '32px' : '20px',
                      overflow: 'hidden',
                      minHeight: isSmall ? '320px' : '170px',
                    }}>
                      <img
                        src={v.url}
                        alt={v.label}
                        crossOrigin="anonymous"
                        style={{ maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' }}
                      />
                    </div>
                    <div style={{ marginTop: '12px' }}>
                      <p style={{
                        fontFamily: cfg.labelFont,
                        fontSize: '11px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        margin: 0,
                        color: cfg.inkOnPage,
                      }}>
                        {v.label}
                      </p>
                      <p style={{
                        fontFamily: cfg.bodyFont,
                        fontSize: '11px',
                        color: cfg.inkOnPage,
                        opacity: 0.65,
                        margin: '4px 0 0',
                        lineHeight: 1.4,
                      }}>
                        {v.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </PageShell>
          );
        });
      }
    }

    // Clear space + minimum size
    pages.push(
      <PageShell key="logo-rules" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Logo Construction', accent)}>Clear Space & Minimum Size</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px' }}>
          <div>
            <p style={labelStyle}>Clear Space</p>
            {/* Visual: logo with measurement frame */}
            <div style={{ position: 'relative', backgroundColor: palette.light, height: '320px', marginTop: '12px' }}>
              <div style={{ position: 'absolute', inset: '32px', border: `1px dashed ${accent}66`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {logo.image_url ? (
                  <img src={logo.image_url} alt="" crossOrigin="anonymous" style={{ maxWidth: '70%', maxHeight: '70%', objectFit: 'contain' }} />
                ) : (
                  <div style={{ width: '80px', height: '80px', backgroundColor: accent }} />
                )}
              </div>
              {/* X markers */}
              {(['12px 12px', '12px auto auto auto', 'auto 12px auto auto', 'auto auto 12px auto', 'auto auto auto 12px'] as string[]).slice(0).map((_, i) => null)}
              <div style={{ position: 'absolute', top: '12px', left: '12px', fontSize: '10px', fontFamily: cfg.labelFont, color: accent, fontWeight: 700 }}>X</div>
              <div style={{ position: 'absolute', top: '12px', right: '12px', fontSize: '10px', fontFamily: cfg.labelFont, color: accent, fontWeight: 700 }}>X</div>
              <div style={{ position: 'absolute', bottom: '12px', left: '12px', fontSize: '10px', fontFamily: cfg.labelFont, color: accent, fontWeight: 700 }}>X</div>
              <div style={{ position: 'absolute', bottom: '12px', right: '12px', fontSize: '10px', fontFamily: cfg.labelFont, color: accent, fontWeight: 700 }}>X</div>
            </div>
            <p style={{ ...bodyStyle, marginTop: '16px', fontSize: '11px' }}>
              {guide.usage?.logo_clear_space || 'Always preserve a margin equal to "X" (the height of the logo mark) on all sides.'}
            </p>
          </div>
          <div>
            <p style={labelStyle}>Minimum Size</p>
            <div style={{ backgroundColor: palette.light, padding: '32px', height: '320px', marginTop: '12px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around' }}>
              {[120, 80, 48, 24].map((sz, i) => (
                <div key={i} style={{ textAlign: 'center' }}>
                  {logo.image_url ? (
                    <img src={logo.image_url} alt="" crossOrigin="anonymous" style={{ width: `${sz}px`, height: `${sz}px`, objectFit: 'contain' }} />
                  ) : (
                    <div style={{ width: `${sz}px`, height: `${sz}px`, backgroundColor: accent, margin: '0 auto' }} />
                  )}
                  <p style={{ fontFamily: cfg.labelFont, fontSize: '9px', marginTop: '8px', color: '#888', letterSpacing: '0.15em' }}>{sz}px</p>
                </div>
              ))}
            </div>
            <p style={{ ...bodyStyle, marginTop: '16px', fontSize: '11px' }}>
              {guide.usage?.logo_min_size || 'Never reproduce the logo smaller than 24px in digital or 12mm in print.'}
            </p>
          </div>
        </div>
      </PageShell>
    );

    // Do's & Don'ts
    if (guide.usage?.logo_dos?.length || guide.usage?.logo_donts?.length) {
      pages.push(
        <PageShell key="logo-dosdonts" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
          <div style={cfg.sectionHeader('Logo Usage', accent)}>Do's & Don'ts</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <div style={{ width: '28px', height: '28px', backgroundColor: '#16a34a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', fontWeight: 700 }}>✓</div>
                <p style={{ ...labelStyle, margin: 0, opacity: 1, fontSize: '11px' }}>Do</p>
              </div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {(Array.isArray(guide.usage?.logo_dos) ? guide.usage.logo_dos : []).map((d, i) => (
                  <li key={i} style={{ ...bodyStyle, fontSize: '11px', marginBottom: '10px', paddingLeft: '16px', position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 0, color: accent, fontWeight: 700 }}>·</span>{renderListItem(d)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <div style={{ width: '28px', height: '28px', backgroundColor: '#dc2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', fontWeight: 700 }}>✕</div>
                <p style={{ ...labelStyle, margin: 0, opacity: 1, fontSize: '11px' }}>Don't</p>
              </div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {(Array.isArray(guide.usage?.logo_donts) ? guide.usage.logo_donts : []).map((d, i) => (
                  <li key={i} style={{ ...bodyStyle, fontSize: '11px', marginBottom: '10px', paddingLeft: '16px', position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 0, color: '#dc2626', fontWeight: 700 }}>·</span>{renderListItem(d)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </PageShell>
      );
    }
  }

  /* ============ PALETTE ============ */
  if (palette.full.length && Array.isArray(guide.visual?.palette)) {
    // Swatches with codes
    pages.push(
      <PageShell key="palette" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Palette', accent)}>03 — Color Palette</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(palette.full.length, 4)}, 1fr)`, gap: '20px' }}>
          {palette.full.map((c, i) => {
            const ink = readableOn(c.hex, palette.darkest, palette.lightest);
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ backgroundColor: c.hex, aspectRatio: '3/4', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', color: ink }}>
                  <p style={{ fontSize: '9px', letterSpacing: '0.22em', textTransform: 'uppercase', fontWeight: 700, margin: 0, opacity: 0.75 }}>{c.role || `Color ${i + 1}`}</p>
                  <div>
                    <p style={{ fontFamily: cfg.displayFont, fontSize: '20px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight, margin: 0, letterSpacing: '-0.01em' }}>{c.name || 'Untitled'}</p>
                  </div>
                </div>
                <div style={{ padding: '12px 0' }}>
                  <p style={{ fontFamily: cfg.labelFont, fontSize: '10px', fontWeight: 700, margin: '0 0 4px', letterSpacing: '0.04em' }}>{String(c.hex || '').toUpperCase()}</p>
                  <p style={{ fontFamily: cfg.labelFont, fontSize: '9px', margin: 0, color: '#888' }}>RGB {rgbStr(c.hex)}</p>
                </div>
              </div>
            );
          })}
        </div>
        {palette.full[0]?.psychology && (
          <div style={{ marginTop: '32px', padding: '20px', borderLeft: `3px solid ${accent}`, backgroundColor: `${accent}08` }}>
            <p style={labelStyle}>Psychology</p>
            <p style={{ ...bodyStyle, fontSize: '11px', marginTop: '6px' }}>{palette.full[0].psychology}</p>
          </div>
        )}
      </PageShell>
    );

    // Proportion / ratio bar
    pages.push(
      <PageShell key="palette-ratio" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Palette Application', accent)}>Color Ratios</div>
        <p style={{ ...bodyStyle, marginBottom: '32px', maxWidth: '540px' }}>
          Apply colors in these proportions to maintain visual balance across all brand materials.
        </p>
        <div style={{ display: 'flex', height: '180px', marginBottom: '24px' }}>
          {[
            { hex: palette.full[0]?.hex || '#0a0a0a', pct: 60 },
            { hex: palette.full[1]?.hex || '#2a2a2a', pct: 30 },
            { hex: palette.full[2]?.hex || accent, pct: 10 },
          ].map((slice, i) => (
            <div key={i} style={{
              flex: slice.pct, backgroundColor: slice.hex, color: readableOn(slice.hex, palette.darkest, palette.lightest),
              display: 'flex', alignItems: 'flex-end', padding: '16px',
            }}>
              <div>
                <p style={{ fontFamily: cfg.labelFont, fontSize: '12px', fontWeight: 700, margin: 0, letterSpacing: '0.05em' }}>{slice.pct}%</p>
                <p style={{ fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase', margin: '4px 0 0', opacity: 0.75 }}>
                  {i === 0 ? 'Dominant' : i === 1 ? 'Secondary' : 'Accent'}
                </p>
              </div>
            </div>
          ))}
        </div>
        {/* Pairings */}
        <p style={labelStyle}>Pairings</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginTop: '12px' }}>
          {palette.full.slice(0, 3).map((c, i) => (
            <div key={i} style={{ backgroundColor: c.hex, padding: '20px', color: readableOn(c.hex, palette.darkest, palette.lightest) }}>
              <p style={{ fontFamily: cfg.displayFont, fontSize: '20px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight, margin: 0, letterSpacing: '-0.01em' }}>Aa</p>
              <p style={{ fontSize: '10px', margin: '8px 0 0', opacity: 0.8 }}>Text reads clearly on {c.name || 'this color'}.</p>
            </div>
          ))}
        </div>
      </PageShell>
    );
  }

  /* ============ TYPOGRAPHY ============ */
  if (guide.visual?.typography) {
    const t = guide.visual.typography;
    // Display specimen — landscape: Aa giant on left, scale + sample on right
    pages.push(
      <PageShell key="type-display" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Typography', accent)}>04 — Typography</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '56px', alignItems: 'center', height: 'calc(100% - 120px)' }}>
          <div>
            <p style={labelStyle}>Display Typeface</p>
            <p style={{ fontFamily: cfg.displayFont, fontSize: '22px', margin: '6px 0 12px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight }}>{t.display || 'Display Typeface'}</p>
            <p style={{
              fontFamily: cfg.displayFont, fontSize: '200px', fontWeight: cfg.displayWeight,
              letterSpacing: cfg.letterTight, lineHeight: 0.85, margin: 0,
              color: accent,
            }}>Aa</p>
          </div>
          <div>
            <p style={{ fontFamily: cfg.displayFont, fontSize: '42px', fontWeight: cfg.displayWeight, margin: 0, letterSpacing: cfg.letterTight, lineHeight: 1 }}>
              The quick brown fox<br />jumps over<br />the lazy dog.
            </p>
            <p style={{ fontFamily: cfg.labelFont, fontSize: '10px', margin: '24px 0 0', letterSpacing: '0.18em', color: '#888' }}>
              ABCDEFGHIJKLMNOPQRSTUVWXYZ<br />abcdefghijklmnopqrstuvwxyz<br />0123456789 — &amp; ? !
            </p>
          </div>
        </div>
      </PageShell>
    );

    // Body + scale — landscape: body essay left, scale ladder right
    pages.push(
      <PageShell key="type-body" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Body & Scale', accent)}>Body Type & Hierarchy</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '56px', height: 'calc(100% - 120px)' }}>
          <div>
            <p style={labelStyle}>Body Typeface</p>
            <p style={{ fontFamily: cfg.bodyFont, fontSize: '22px', margin: '6px 0 24px', fontWeight: 400 }}>{t.body || 'Body Typeface'}</p>
            <p style={{
              fontFamily: cfg.bodyFont, fontSize: '14px', lineHeight: 1.65, color: cfg.inkOnPage, margin: 0, opacity: 0.9,
            }}>
              Typography sets the tone before a single word is read. Pair the display face for impact —
              headlines, hero moments, product names — with the body face for the long-form reading
              that carries the brand's substance forward.
            </p>
            {t.rationale && (
              <p style={{ ...bodyStyle, marginTop: '24px', fontSize: '11px', fontStyle: 'italic', color: '#666' }}>{t.rationale}</p>
            )}
          </div>
          <div>
            <p style={labelStyle}>Type Scale</p>
            <div style={{ marginTop: '12px' }}>
              {[
                { label: 'Display', size: 56, weight: cfg.displayWeight, font: cfg.displayFont },
                { label: 'H1', size: 40, weight: 700, font: cfg.displayFont },
                { label: 'H2', size: 28, weight: 600, font: cfg.displayFont },
                { label: 'H3', size: 20, weight: 600, font: cfg.bodyFont },
                { label: 'Body', size: 14, weight: 400, font: cfg.bodyFont },
                { label: 'Caption', size: 11, weight: 400, font: cfg.bodyFont },
              ].map((row, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '70px 60px 1fr', alignItems: 'baseline', padding: '10px 0', borderBottom: '1px solid #00000010' }}>
                  <p style={{ fontFamily: cfg.labelFont, fontSize: '10px', color: '#999', margin: 0, letterSpacing: '0.15em', textTransform: 'uppercase' }}>{row.label}</p>
                  <p style={{ fontFamily: cfg.labelFont, fontSize: '10px', color: '#999', margin: 0 }}>{row.size}px</p>
                  <p style={{ fontFamily: row.font, fontSize: `${row.size}px`, fontWeight: row.weight, margin: 0, letterSpacing: cfg.letterTight, lineHeight: 1.05 }}>
                    {brand}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  /* ============ IMAGERY STYLE ============ */
  if (guide.visual?.imagery_style) {
    pages.push(
      <PageShell key="imagery-style" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Art Direction', accent)}>Imagery & Art Direction</div>
        <div style={{ marginTop: '24px', maxWidth: '720px' }}>
          <p style={labelStyle}>Visual Aesthetic & Photography</p>
          <p style={{ ...bodyStyle, fontSize: '14px', lineHeight: 1.75, marginTop: '14px' }}>
            {guide.visual.imagery_style}
          </p>
        </div>
      </PageShell>
    );
  }

  /* ============ USAGE (color) ============ */
  if (guide.usage && (guide.usage.color_usage_rules || guide.usage.color_dos?.length || guide.usage.typography_rules)) {
    const u = guide.usage;
    pages.push(
      <PageShell key="usage-color" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Usage', accent)}>05 — Usage Guidelines</div>
        {u.color_usage_rules && (
          <div style={{ marginBottom: '32px' }}>
            <p style={labelStyle}>Color Usage</p>
            <p style={{ ...bodyStyle, marginTop: '8px' }}>{u.color_usage_rules}</p>
          </div>
        )}
        {((Array.isArray(u.color_dos) && u.color_dos.length) || (Array.isArray(u.color_donts) && u.color_donts.length)) && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '32px' }}>
            {Array.isArray(u.color_dos) && u.color_dos.length ? (
              <div style={{ padding: '20px', backgroundColor: '#f4faf4', borderLeft: '3px solid #16a34a' }}>
                <p style={{ ...labelStyle, color: '#16a34a', opacity: 1 }}>Do</p>
                <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none' }}>
                  {u.color_dos.map((d, i) => <li key={i} style={{ ...bodyStyle, fontSize: '11px', marginBottom: '6px' }}>· {renderListItem(d)}</li>)}
                </ul>
              </div>
            ) : <div />}
            {Array.isArray(u.color_donts) && u.color_donts.length ? (
              <div style={{ padding: '20px', backgroundColor: '#fdf4f4', borderLeft: '3px solid #dc2626' }}>
                <p style={{ ...labelStyle, color: '#dc2626', opacity: 1 }}>Don't</p>
                <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none' }}>
                  {u.color_donts.map((d, i) => <li key={i} style={{ ...bodyStyle, fontSize: '11px', marginBottom: '6px' }}>· {renderListItem(d)}</li>)}
                </ul>
              </div>
            ) : <div />}
          </div>
        )}
        {u.typography_rules && (
          <div>
            <p style={labelStyle}>Typography Rules</p>
            <p style={{ ...bodyStyle, marginTop: '8px' }}>{u.typography_rules}</p>
          </div>
        )}
      </PageShell>
    );
  }

  /* ============ VOICE ============ */
  if (guide.voice) {
    const v = guide.voice;
    // Tagline hero
    if (v.tagline) {
      pages.push(
        <PageShell key="voice-hero" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
          <div style={cfg.sectionHeader('Voice', accent)}>06 — Voice & Messaging</div>
          <div style={{ marginTop: '60px' }}>
            <p style={labelStyle}>Tagline</p>
            <p style={{
              fontFamily: cfg.displayFont, fontSize: '64px', fontWeight: cfg.displayWeight,
              lineHeight: 1, letterSpacing: cfg.letterTight, color: accent,
              margin: '16px 0 0', maxWidth: '600px',
            }}>{v.tagline}</p>
          </div>
          {v.elevator_pitch && (
            <div style={{ marginTop: '60px', maxWidth: '540px' }}>
              <p style={labelStyle}>Elevator Pitch</p>
              <p style={{ ...bodyStyle, fontSize: '16px', lineHeight: 1.6, marginTop: '12px' }}>{v.elevator_pitch}</p>
            </div>
          )}
        </PageShell>
      );
    }

    // Samples + vocabulary
    pages.push(
      <PageShell key="voice-samples" bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        <div style={cfg.sectionHeader('Voice in Action', accent)}>Sample Copy & Vocabulary</div>
        {Array.isArray(v.voice_principles) && v.voice_principles.length ? (
          <div style={{ marginBottom: '28px' }}>
            <p style={labelStyle}>Voice Principles</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginTop: '12px' }}>
              {v.voice_principles.map((p, i) => (
                <div key={i} style={{ padding: '14px', borderTop: `2px solid ${accent}`, backgroundColor: `${accent}06` }}>
                  <p style={{ fontFamily: cfg.displayFont, fontSize: '15px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight, margin: 0, letterSpacing: '-0.01em' }}>{renderListItem(p?.name)}</p>
                  <p style={{ ...bodyStyle, fontSize: '11px', marginTop: '6px' }}>{renderListItem(p?.description)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {Array.isArray(v.sample_headlines) && v.sample_headlines.length ? (
          <div style={{ marginBottom: '32px' }}>
            <p style={labelStyle}>Sample Headlines</p>
            <div style={{ marginTop: '12px' }}>
              {v.sample_headlines.map((h, i) => (
                <p key={i} style={{
                  fontFamily: cfg.displayFont, fontSize: '24px', fontWeight: cfg.displayWeight === 900 ? 700 : cfg.displayWeight,
                  letterSpacing: cfg.letterTight, lineHeight: 1.2, margin: '0 0 12px',
                  paddingLeft: '20px', borderLeft: `2px solid ${accent}`,
                }}>"{renderListItem(h)}"</p>
              ))}
            </div>
          </div>
        ) : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
          {Array.isArray(v.words_to_use) && v.words_to_use.length ? (
            <div>
              <p style={{ ...labelStyle, color: accent, opacity: 1 }}>Words to Use</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
                {v.words_to_use.map((w, i) => (
                  <span key={i} style={{ fontFamily: cfg.bodyFont, fontSize: '11px', padding: '6px 12px', backgroundColor: `${accent}15`, color: cfg.inkOnPage, border: `1px solid ${accent}30` }}>{renderListItem(w)}</span>
                ))}
              </div>
            </div>
          ) : <div />}
          {Array.isArray(v.words_to_avoid) && v.words_to_avoid.length ? (
            <div>
              <p style={{ ...labelStyle, color: '#dc2626', opacity: 1 }}>Words to Avoid</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
                {v.words_to_avoid.map((w, i) => (
                  <span key={i} style={{ fontFamily: cfg.bodyFont, fontSize: '11px', padding: '6px 12px', backgroundColor: '#fdf4f4', color: '#999', textDecoration: 'line-through', border: '1px solid #fce5e5' }}>{renderListItem(w)}</span>
                ))}
              </div>
            </div>
          ) : <div />}
        </div>
      </PageShell>
    );
  }

  /* ============ BACK COVER ============ */
  const backBg = cfg.coverStyle === 'dark-luxury' ? '#0d0d0d'
    : cfg.coverStyle === 'corporate' ? (cfg.accentColor || '#1e3a6e')
    : cfg.coverStyle === 'startup' ? '#6c47ff'
    : accent;
  const backInk = cfg.coverStyle === 'dark-luxury' ? '#f5ead0'
    : readableOn(backBg, palette.darkest, palette.lightest);

  pages.push(
    <PageShell key="back" bg={backBg} ink={backInk} num={pn()} brand={brand} fullBleed>
      <div style={{ padding: '96px 72px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <p style={{ fontSize: '10px', letterSpacing: '0.4em', textTransform: 'uppercase', fontWeight: 700, margin: 0, opacity: 0.7 }}>End of document</p>
        <div>
          <p style={{ fontFamily: cfg.displayFont, fontSize: '64px', fontWeight: cfg.displayWeight, margin: 0, letterSpacing: cfg.letterTight, lineHeight: 0.95 }}>{brand}</p>
          <p style={{ fontFamily: cfg.bodyFont, fontSize: '14px', margin: '20px 0 0', opacity: 0.8, maxWidth: '420px', lineHeight: 1.55 }}>
            This guide is a living document — review and refresh as the brand evolves.
          </p>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', opacity: 0.7 }}>
          <span>v{version}</span>
          <span>{date}</span>
          <span>BrandsAgent</span>
        </div>
      </div>
    </PageShell>
  );

  return <>{pages}</>;
}

/* ---------- small page helpers ---------- */
function Block({
  label, text, labelStyle, bodyStyle, accent, cfg,
}: { label: string; text: string; labelStyle: React.CSSProperties; bodyStyle: React.CSSProperties; accent: string; cfg: TplConfig }) {
  return (
    <div>
      <p style={{ ...labelStyle, color: accent, opacity: 1 }}>{label}</p>
      <p style={{ ...bodyStyle, fontFamily: cfg.bodyFont }}>{renderListItem(text)}</p>
    </div>
  );
}
function Chips({
  label, items, accent, cfg, labelStyle,
}: { label: string; items: string[]; accent: string; cfg: TplConfig; labelStyle: React.CSSProperties }) {
  const safeItems = Array.isArray(items) ? items : typeof items === 'string' ? [items] : [];
  return (
    <div>
      <p style={{ ...labelStyle, color: accent, opacity: 1 }}>{label}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
        {safeItems.slice(0, 8).map((it, i) => (
          <span key={i} style={{
            fontFamily: cfg.bodyFont, fontSize: '11px', padding: '8px 14px',
            border: `1px solid ${accent}`, color: cfg.inkOnPage,
            fontWeight: 500,
          }}>{renderListItem(it)}</span>
        ))}
      </div>
    </div>
  );
}
