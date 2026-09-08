import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet, Font } from '@react-pdf/renderer';
import { isFontRegistered, normalizeFontName } from '../../utils/pdfUtils';
import { parseAndSortVariants, chunkVariants } from '../../utils/logoVariants';

export type TemplateId = 'editorial' | 'minimal' | 'magazine' | 'corporate' | 'dark-luxury' | 'startup';

interface PaletteColor {
  name?: string;
  hex?: string;
  role?: string;
  psychology?: string;
}

interface BrandGuideContent {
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
    logos?: {
      title?: string;
      description?: string;
      rationale?: string;
      image_url?: string | null;
      analysis?: any;
      variants?: Record<string, string> | null;
    }[];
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
function rgbStr(hex?: string) {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}
function luminance(hex?: string): number {
  const { r, g, b } = hexToRgb(hex);
  const a = [r, g, b].map(v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}
function readableOn(bgHex?: string, dark: string = '#0a0a0a', light: string = '#ffffff') {
  return luminance(bgHex) > 0.5 ? dark : light;
}

function resolvePalette(palette?: PaletteColor[]) {
  const safe = (Array.isArray(palette) ? palette : []).filter(c => c && c.hex);
  const hex = (i: number, fb: string) => safe[i]?.hex ? String(safe[i].hex) : fb;
  
  let lightest = '#ffffff';
  let darkest = '#0a0a0a';
  if (safe.length) {
    const sorted = [...safe].sort((a, b) => luminance(b.hex) - luminance(a.hex));
    lightest = String(sorted[0].hex!);
    darkest = String(sorted[sorted.length - 1].hex!);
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

const getFontConfig = (tpl: TemplateId, brandTypography?: { display?: string; body?: string }) => {
  const tplDisplayDefaults: Record<TemplateId, string> = {
    editorial: 'Playfair Display',
    minimal: 'Helvetica',
    magazine: 'Archivo Black',
    corporate: 'Merriweather',
    'dark-luxury': 'Cormorant Garamond',
    startup: 'Space Grotesk',
  };
  // Normalize font names so "Poppins Regular" → "Poppins" etc., matching what
  // was registered in react-pdf's Font store via registerGoogleFont.
  const rawDisplay = brandTypography?.display?.split(',')[0].replace(/['"]/g, '').trim() || tplDisplayDefaults[tpl] || 'Helvetica';
  const rawBody = brandTypography?.body?.split(',')[0].replace(/['"]/g, '').trim() || 'Helvetica';
  const displayFont = normalizeFontName(rawDisplay);
  const bodyFont = normalizeFontName(rawBody);
  
  return {
    display: isFontRegistered(displayFont) ? displayFont : 'Helvetica',
    body: isFontRegistered(bodyFont) ? bodyFont : 'Helvetica',
    label: tpl === 'minimal' ? 'Courier' : (isFontRegistered(bodyFont) ? bodyFont : 'Helvetica')
  };
};

/* ---------------- template layout configuration ---------------- */
interface TplConfig {
  pageBg: string;
  inkOnPage: string;
  displayFont: string;
  bodyFont: string;
  labelFont: string;
  displayWeight: number;
  letterTight: number;
  ruleWeight: number;
  coverStyle: 'fullbleed' | 'minimal' | 'editorial' | 'corporate' | 'dark-luxury' | 'startup';
  showAccentStripe: boolean;
  accentColor?: string; // explicit override (luxury gold, startup gradient start)
}

function tplConfig(tpl: TemplateId, brandTypography?: { display?: string; body?: string }, palette?: any): TplConfig {
  const fonts = getFontConfig(tpl, brandTypography);
  const lightColor = palette?.lightest || '#ffffff';
  const darkColor = palette?.darkest || '#0a0a0a';

  if (tpl === 'minimal') {
    return {
      pageBg: lightColor,
      inkOnPage: darkColor,
      displayFont: fonts.display,
      bodyFont: fonts.body,
      labelFont: fonts.label,
      displayWeight: 600,
      letterTight: -0.02,
      ruleWeight: 1,
      coverStyle: 'minimal',
      showAccentStripe: true,
    };
  }
  if (tpl === 'magazine') {
    return {
      pageBg: darkColor,
      inkOnPage: lightColor,
      displayFont: fonts.display,
      bodyFont: fonts.body,
      labelFont: fonts.body,
      displayWeight: 900,
      letterTight: -0.035,
      ruleWeight: 4,
      coverStyle: 'fullbleed',
      showAccentStripe: false,
    };
  }
  if (tpl === 'corporate') {
    return {
      pageBg: '#f8f9fb',
      inkOnPage: '#1a2235',
      displayFont: fonts.display,
      bodyFont: fonts.body,
      labelFont: fonts.body,
      displayWeight: 700,
      letterTight: -0.01,
      ruleWeight: 2,
      coverStyle: 'corporate',
      showAccentStripe: true,
      accentColor: '#1e3a6e',
    };
  }
  if (tpl === 'dark-luxury') {
    return {
      pageBg: '#0d0d0d',
      inkOnPage: '#f5ead0',
      displayFont: fonts.display,
      bodyFont: fonts.body,
      labelFont: fonts.body,
      displayWeight: 300,
      letterTight: 0.04,
      ruleWeight: 1,
      coverStyle: 'dark-luxury',
      showAccentStripe: false,
      accentColor: '#c9a84c',
    };
  }
  if (tpl === 'startup') {
    return {
      pageBg: '#ffffff',
      inkOnPage: '#0f0f0f',
      displayFont: fonts.display,
      bodyFont: fonts.body,
      labelFont: fonts.body,
      displayWeight: 800,
      letterTight: -0.03,
      ruleWeight: 3,
      coverStyle: 'startup',
      showAccentStripe: false,
      accentColor: '#6c47ff',
    };
  }
  // editorial (default)
  return {
    pageBg: lightColor,
    inkOnPage: darkColor,
    displayFont: fonts.display,
    bodyFont: fonts.body,
    labelFont: fonts.body,
    displayWeight: 700,
    letterTight: -0.025,
    ruleWeight: 2,
    coverStyle: 'editorial',
    showAccentStripe: true,
  };
}

/* ---------------- react-pdf page shell ---------------- */
interface PageShellProps {
  children: React.ReactNode;
  bg: string;
  ink: string;
  num: string;
  brand: string;
  fullBleed?: boolean;
  autoHeight?: boolean;
}

const PageShell = ({ children, bg, ink, num, brand, fullBleed = false }: PageShellProps) => {
  return (
    <Page size="A4" orientation="landscape" wrap={true} style={{
      backgroundColor: bg,
      color: ink,
      padding: fullBleed ? 0 : '56pt 88pt',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
    }}>
      <View style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingBottom: fullBleed ? 0 : '36pt' }}>
        {children}
      </View>
      <View style={{
        position: 'absolute',
        bottom: '24pt',
        left: fullBleed ? '56pt' : '88pt',
        right: fullBleed ? '56pt' : '88pt',
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'space-between',
        fontSize: '9pt',
        textTransform: 'uppercase',
        opacity: 0.45,
      }} fixed>
        <Text>{brand} • Brand Guidelines</Text>
        <Text>{num}</Text>
      </View>
    </Page>
  );
};

/* ---------------- helper blocks ---------------- */
interface BlockProps {
  label: string;
  text: string;
  labelStyle: any;
  bodyStyle: any;
  accent: string;
  tpl: TemplateId;
}

const Block = ({ label, text, labelStyle, bodyStyle, accent, tpl }: BlockProps) => (
  <View style={{ marginBottom: '16pt', width: '45%' }}>
    <Text style={labelStyle}>{label}</Text>
    <View style={tpl === 'editorial' ? { borderLeft: `2pt solid ${accent}`, paddingLeft: '8pt', marginTop: '4pt' } : { marginTop: '4pt' }}>
      <Text style={bodyStyle}>{text}</Text>
    </View>
  </View>
);

interface ChipsProps {
  label: string;
  items: string[];
  labelStyle: any;
  accent: string;
  cfg: TplConfig;
}

const Chips = ({ label, items, labelStyle, accent, cfg }: ChipsProps) => (
  <View style={{ marginBottom: '16pt', width: '45%' }}>
    <Text style={labelStyle}>{label}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '6pt', marginTop: '6pt' }}>
      {items.map((item, idx) => (
        <View key={idx} style={{
          backgroundColor: `${accent}15`,
          padding: '4pt 8pt',
          borderRadius: '4pt',
        }}>
          <Text style={{ fontSize: '9pt', color: cfg.inkOnPage, fontFamily: cfg.bodyFont }}>
            {typeof item === 'object' ? (item as any).name || (item as any).description : String(item)}
          </Text>
        </View>
      ))}
    </View>
  </View>
);

export function BrandGuidePdfDoc({ guide }: { guide: BrandGuideContent }) {
  const tpl = guide.template || 'editorial';
  const palette = resolvePalette(guide.visual?.palette);
  const cfg = tplConfig(tpl, guide.visual?.typography, palette);
  const accent = palette.accent;
  const brand = guide.cover?.brand_name || 'Brand';
  const tagline = guide.cover?.tagline || '';
  const version = guide.cover?.version || '1.0';
  const date = guide.cover?.date || new Date().toISOString().slice(0, 10);

  let n = 1;
  const pn = () => String(n++).padStart(2, '0');

  const styles = StyleSheet.create({
    label: {
      fontSize: '9pt',
      textTransform: 'uppercase',
      fontWeight: 600,
      opacity: 0.55,
      fontFamily: cfg.labelFont,
      marginBottom: '4pt',
    },
    body: {
      fontSize: '12pt',
      lineHeight: 1.6,
      opacity: 0.85,
      fontFamily: cfg.bodyFont,
    },
    sectionHeader: {
      fontSize: '10pt',
      textTransform: 'uppercase',
      fontWeight: 700,
      fontFamily: cfg.labelFont,
      borderBottomWidth: tpl === 'minimal' ? 0 : 2,
      borderBottomColor: accent,
      borderBottomStyle: 'solid',
      paddingBottom: '8pt',
      marginBottom: '24pt',
      width: tpl === 'magazine' ? 'auto' : '100%',
      backgroundColor: tpl === 'magazine' ? accent : 'transparent',
      color: tpl === 'magazine' ? readableOn(accent) : cfg.inkOnPage,
      padding: tpl === 'magazine' ? '8pt 16pt' : 0,
    }
  });

  const renderSectionHeader = (title: string) => {
    return (
      <View style={{ width: '100%', display: 'flex', flexDirection: 'row' }}>
        <Text style={styles.sectionHeader}>{title}</Text>
      </View>
    );
  };

  return (
    <Document>
      {/* 1. COVER PAGE */}
      {cfg.coverStyle === 'fullbleed' ? (
        <Page size="A4" orientation="landscape" style={{ backgroundColor: accent, color: readableOn(accent), padding: '64pt 72pt', position: 'relative' }}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={{ fontSize: '10pt', textTransform: 'uppercase', opacity: 0.7, marginBottom: '24pt' }}>
              Brand Style Guide • v{version}
            </Text>
            <Text style={{ fontFamily: cfg.displayFont, fontSize: '64pt', fontWeight: cfg.displayWeight, textTransform: 'uppercase', lineHeight: 0.9 }}>
              {brand}
            </Text>
            {tagline ? (
              <Text style={{ fontFamily: cfg.bodyFont, fontSize: '16pt', marginTop: '24pt', opacity: 0.8, maxWidth: '500pt', lineHeight: 1.4 }}>
                {tagline}
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', fontSize: '9pt', opacity: 0.7 }}>
            <View>
              <Text style={{ textTransform: 'uppercase', marginBottom: '4pt' }}>Issued</Text>
              <Text style={{ fontWeight: 600, fontSize: '12pt' }}>{date}</Text>
            </View>
            <Text style={{ textTransform: 'uppercase', alignSelf: 'flex-end' }}>Prepared with BrandsAgent</Text>
          </View>
        </Page>
      ) : cfg.coverStyle === 'minimal' ? (
        <Page size="A4" orientation="landscape" style={{ backgroundColor: cfg.pageBg, color: cfg.inkOnPage, padding: '56pt 88pt', position: 'relative' }}>
          {cfg.showAccentStripe && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '6pt', backgroundColor: accent }} />}
          <View style={{ flex: 1, justifyContent: 'center', paddingTop: '40pt' }}>
            <Text style={{ ...styles.label, fontSize: '10pt', color: accent, opacity: 1, marginBottom: '24pt' }}>01 / COVER</Text>
            <Text style={{ fontFamily: cfg.displayFont, fontSize: '56pt', fontWeight: cfg.displayWeight, lineHeight: 0.9 }}>
              {brand}
            </Text>
            {tagline ? (
              <Text style={{ fontFamily: cfg.bodyFont, fontSize: '14pt', marginTop: '20pt', opacity: 0.7, maxWidth: '500pt', lineHeight: 1.5 }}>
                {tagline}
              </Text>
            ) : null}
          </View>
          <View style={{ borderTop: `1pt solid ${accent}33`, paddingTop: '20pt', flexDirection: 'row', gap: '48pt' }}>
            <View>
              <Text style={styles.label}>Version</Text>
              <Text style={{ ...styles.body, fontSize: '12pt', fontWeight: 600 }}>{version}</Text>
            </View>
            <View>
              <Text style={styles.label}>Date</Text>
              <Text style={{ ...styles.body, fontSize: '12pt', fontWeight: 600 }}>{date}</Text>
            </View>
          </View>
        </Page>
      ) : cfg.coverStyle === 'corporate' ? (
        <Page size="A4" orientation="landscape" style={{ backgroundColor: cfg.pageBg, color: cfg.inkOnPage, position: 'relative' }}>
          <View style={{ position: 'absolute', top: 0, left: 0, width: '8pt', bottom: 0, backgroundColor: cfg.accentColor || '#1e3a6e' }} />
          <View style={{ flexDirection: 'row', height: '100%', padding: '48pt 56pt 48pt 72pt' }}>
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
              <View>
                <Text style={{ fontSize: '8pt', letterSpacing: '3pt', textTransform: 'uppercase', color: cfg.accentColor || '#1e3a6e', fontWeight: 700, marginBottom: '32pt' }}>
                  Brand Identity Guidelines
                </Text>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '44pt', fontWeight: cfg.displayWeight, lineHeight: 1.0, color: cfg.inkOnPage }}>
                  {brand}
                </Text>
                {tagline ? (
                  <Text style={{ fontFamily: cfg.bodyFont, fontSize: '12pt', marginTop: '16pt', color: cfg.inkOnPage, opacity: 0.65, lineHeight: 1.5, maxWidth: '380pt' }}>
                    {tagline}
                  </Text>
                ) : null}
              </View>
              <View style={{ borderTop: `1pt solid ${cfg.accentColor || '#1e3a6e'}44`, paddingTop: '16pt', flexDirection: 'row', gap: '32pt' }}>
                <View>
                  <Text style={{ fontSize: '7pt', letterSpacing: '1.5pt', textTransform: 'uppercase', opacity: 0.5, marginBottom: '4pt' }}>Version</Text>
                  <Text style={{ fontFamily: cfg.bodyFont, fontSize: '10pt', fontWeight: 700, color: cfg.accentColor || '#1e3a6e' }}>{version}</Text>
                </View>
                <View>
                  <Text style={{ fontSize: '7pt', letterSpacing: '1.5pt', textTransform: 'uppercase', opacity: 0.5, marginBottom: '4pt' }}>Issued</Text>
                  <Text style={{ fontFamily: cfg.bodyFont, fontSize: '10pt', fontWeight: 700 }}>{date}</Text>
                </View>
                <View>
                  <Text style={{ fontSize: '7pt', letterSpacing: '1.5pt', textTransform: 'uppercase', opacity: 0.5, marginBottom: '4pt' }}>Prepared by</Text>
                  <Text style={{ fontFamily: cfg.bodyFont, fontSize: '10pt', fontWeight: 700 }}>BrandsAgent</Text>
                </View>
              </View>
            </View>
            <View style={{ width: '120pt', backgroundColor: `${cfg.accentColor || '#1e3a6e'}12`, marginLeft: '32pt', padding: '24pt', justifyContent: 'center', alignItems: 'center' }}>
              <View style={{ width: '48pt', height: '48pt', backgroundColor: cfg.accentColor || '#1e3a6e', marginBottom: '16pt' }} />
              <Text style={{ fontSize: '7pt', letterSpacing: '1.5pt', textTransform: 'uppercase', textAlign: 'center', color: cfg.accentColor || '#1e3a6e', fontWeight: 700, opacity: 0.7 }}>Confidential</Text>
            </View>
          </View>
        </Page>
      ) : cfg.coverStyle === 'dark-luxury' ? (
        <Page size="A4" orientation="landscape" style={{ backgroundColor: '#0d0d0d', color: '#f5ead0', padding: '0', position: 'relative' }}>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '1pt', backgroundColor: '#c9a84c' }} />
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '1pt', backgroundColor: '#c9a84c' }} />
          <View style={{ flex: 1, justifyContent: 'center', padding: '72pt 96pt' }}>
            <Text style={{ fontSize: '8pt', letterSpacing: '5pt', textTransform: 'uppercase', color: '#c9a84c', marginBottom: '48pt', opacity: 0.9 }}>
              Brand Identity System
            </Text>
            <Text style={{ fontFamily: cfg.displayFont, fontSize: '56pt', fontWeight: cfg.displayWeight, letterSpacing: '4pt', color: '#f5ead0', lineHeight: 1.1 }}>
              {brand}
            </Text>
            {tagline ? (
              <Text style={{ fontFamily: cfg.bodyFont, fontSize: '12pt', marginTop: '28pt', color: '#f5ead0', opacity: 0.55, letterSpacing: '1pt', lineHeight: 1.6, maxWidth: '480pt' }}>
                {tagline}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: '16pt', marginTop: '56pt' }}>
              <View style={{ height: '1pt', width: '32pt', backgroundColor: '#c9a84c' }} />
              <Text style={{ fontSize: '7pt', letterSpacing: '3pt', textTransform: 'uppercase', color: '#c9a84c', opacity: 0.7 }}>
                v{version} · {date}
              </Text>
            </View>
          </View>
        </Page>
      ) : cfg.coverStyle === 'startup' ? (
        <Page size="A4" orientation="landscape" style={{ backgroundColor: '#ffffff', position: 'relative' }}>
          <View style={{ position: 'absolute', top: 0, right: 0, width: '220pt', bottom: 0, backgroundColor: '#6c47ff' }} />
          <View style={{ position: 'absolute', top: '40pt', right: '40pt', width: '80pt', height: '80pt', borderRadius: '40pt', backgroundColor: '#8b6cff', opacity: 0.4 }} />
          <View style={{ position: 'absolute', bottom: '30pt', right: '160pt', width: '40pt', height: '40pt', borderRadius: '20pt', backgroundColor: '#6c47ff', opacity: 0.15 }} />
          <View style={{ flex: 1, padding: '56pt 72pt', justifyContent: 'center', maxWidth: '560pt' }}>
            <Text style={{ fontSize: '9pt', letterSpacing: '3pt', textTransform: 'uppercase', color: '#6c47ff', fontWeight: 700, marginBottom: '28pt' }}>
              Brand Guidelines
            </Text>
            <Text style={{ fontFamily: cfg.displayFont, fontSize: '52pt', fontWeight: cfg.displayWeight, color: '#0f0f0f', lineHeight: 0.92 }}>
              {brand}
            </Text>
            {tagline ? (
              <Text style={{ fontFamily: cfg.bodyFont, fontSize: '13pt', marginTop: '20pt', color: '#444', lineHeight: 1.55, maxWidth: '340pt' }}>
                {tagline}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: '24pt', marginTop: '48pt' }}>
              <View style={{ paddingVertical: '8pt', paddingHorizontal: '16pt', backgroundColor: '#6c47ff' }}>
                <Text style={{ fontSize: '9pt', color: '#fff', fontWeight: 700 }}>v{version}</Text>
              </View>
              <View style={{ paddingVertical: '8pt', borderBottom: '2pt solid #6c47ff' }}>
                <Text style={{ fontSize: '9pt', color: '#0f0f0f', fontWeight: 600 }}>{date}</Text>
              </View>
            </View>
          </View>
        </Page>
      ) : (
        <Page size="A4" orientation="landscape" style={{ backgroundColor: cfg.pageBg, color: cfg.inkOnPage, position: 'relative' }}>
          <View style={{ flexDirection: 'row', height: '100%' }}>
            <View style={{ flex: 1, backgroundColor: accent, padding: '64pt 56pt', color: readableOn(accent), justifyContent: 'space-between' }}>
              <Text style={{ fontSize: '10pt', textTransform: 'uppercase', fontWeight: 700, opacity: 0.8 }}>Brand Style Guide</Text>
              <View style={{ width: '48pt', height: '3pt', backgroundColor: readableOn(accent) }} />
              <View>
                <Text style={{ fontSize: '10pt', textTransform: 'uppercase', opacity: 0.7 }}>v{version}</Text>
                <Text style={{ fontSize: '10pt', textTransform: 'uppercase', opacity: 0.7, marginTop: '4pt' }}>{date}</Text>
              </View>
            </View>
            <View style={{ flex: 1.2, padding: '64pt 56pt', justifyContent: 'center' }}>
              <Text style={{ fontFamily: cfg.displayFont, fontSize: '48pt', fontWeight: cfg.displayWeight, lineHeight: 0.95 }}>
                {brand}
              </Text>
              {tagline ? (
                <Text style={{ fontFamily: cfg.bodyFont, fontSize: '13pt', marginTop: '20pt', fontStyle: 'italic', opacity: 0.8, lineHeight: 1.5 }}>
                  “{tagline}”
                </Text>
              ) : null}
              <View style={{ borderTop: '1pt solid #0a0a0a22', paddingTop: '16pt', marginTop: '32pt' }}>
                <Text style={{ fontSize: '9pt', color: '#666', textTransform: 'uppercase' }}>Prepared by BrandsAgent</Text>
              </View>
            </View>
          </View>
        </Page>
      )}

      {/* 2. TABLE OF CONTENTS */}
      <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
        {renderSectionHeader('Contents')}
        <View style={{ display: 'flex', flexDirection: 'column', marginTop: '24pt' }}>
          {[
            { label: 'Brand Strategy', show: !!guide.strategy },
            { label: 'Logo System', show: !!guide.visual?.logos?.length },
            { label: 'Color Palette', show: !!guide.visual?.palette?.length },
            { label: 'Typography', show: !!guide.visual?.typography },
            { label: 'Art Direction', show: !!guide.visual?.imagery_style },
            { label: 'Usage Guidelines', show: !!guide.usage },
            { label: 'Voice & Messaging', show: !!guide.voice },
          ].filter(item => item.show).map((t, idx) => (
            <View key={idx} style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              paddingVertical: '12pt',
              borderBottom: `1pt solid ${cfg.inkOnPage}15`,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: '24pt', flex: 1 }}>
                <Text style={{ fontFamily: cfg.labelFont, fontSize: '11pt', color: accent, fontWeight: 700, width: '20pt' }}>
                  {String(idx + 1).padStart(2, '0')}
                </Text>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '18pt', fontWeight: cfg.displayWeight }}>
                  {t.label}
                </Text>
              </View>
              <Text style={{ fontSize: '11pt', opacity: 0.5, fontFamily: cfg.labelFont }}>
                {String(idx + 2).padStart(2, '0')}
              </Text>
            </View>
          ))}
        </View>
      </PageShell>

      {/* 3. BRAND STRATEGY */}
      {guide.strategy ? (
        <>
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} autoHeight>
            {renderSectionHeader('01 — Brand Strategy')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: '12pt' }}>
              {guide.strategy.mission && <Block label="Mission" text={guide.strategy.mission} labelStyle={styles.label} bodyStyle={styles.body} accent={accent} tpl={tpl} />}
              {guide.strategy.vision && <Block label="Vision" text={guide.strategy.vision} labelStyle={styles.label} bodyStyle={styles.body} accent={accent} tpl={tpl} />}
              {guide.strategy.positioning_statement && <Block label="Positioning" text={guide.strategy.positioning_statement} labelStyle={styles.label} bodyStyle={styles.body} accent={accent} tpl={tpl} />}
              {guide.strategy.audience && <Block label="Audience" text={guide.strategy.audience} labelStyle={styles.label} bodyStyle={styles.body} accent={accent} tpl={tpl} />}
              {guide.strategy.brand_personality && <Block label="Personality" text={guide.strategy.brand_personality} labelStyle={styles.label} bodyStyle={styles.body} accent={accent} tpl={tpl} />}
              {(guide.strategy.archetype_primary || guide.strategy.archetype_secondary) && (
                <Block label="Archetype" text={[guide.strategy.archetype_primary, guide.strategy.archetype_secondary].filter(Boolean).join(' • ')} labelStyle={styles.label} bodyStyle={styles.body} accent={accent} tpl={tpl} />
              )}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: '20pt', borderTop: `1pt solid ${cfg.inkOnPage}15`, paddingTop: '16pt' }}>
              {guide.strategy.values?.length ? <Chips label="Core Values" items={guide.strategy.values} accent={accent} cfg={cfg} labelStyle={styles.label} /> : null}
              {guide.strategy.tone_of_voice?.length ? <Chips label="Tone of Voice" items={guide.strategy.tone_of_voice} accent={accent} cfg={cfg} labelStyle={styles.label} /> : null}
            </View>
          </PageShell>

          {/* BRAND PROMISE */}
          {guide.strategy.brand_promise ? (
            <Page size="A4" orientation="landscape" style={{ backgroundColor: accent, color: readableOn(accent), padding: '120pt 96pt', justifyContent: 'center' }}>
              <Text style={{ fontSize: '10pt', textTransform: 'uppercase', opacity: 0.75, letterSpacing: '2pt' }}>Brand Promise</Text>
              <Text style={{ fontFamily: cfg.displayFont, fontSize: '32pt', fontWeight: cfg.displayWeight, lineHeight: 1.2, marginTop: '32pt', maxWidth: '520pt' }}>
                “{guide.strategy.brand_promise}”
              </Text>
            </Page>
          ) : null}
        </>
      ) : null}

      {/* 4. LOGO SYSTEM */}
      {guide.visual?.logos?.length ? (
        <>
          {guide.visual.logos.map((logo, idx) => (
            <PageShell key={idx} bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
              {renderSectionHeader('02 — Logo System')}
              <View style={{ flexDirection: 'row', gap: '32pt', flex: 1, alignItems: 'center' }}>
                <View style={{
                  flex: 1.2,
                  backgroundColor: palette.light !== cfg.pageBg ? palette.light : '#f4f2ee',
                  height: '240pt',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '24pt',
                  borderRadius: '4pt',
                }}>
                  {logo.image_url ? (
                    <Image src={logo.image_url} style={{ maxWidth: '80%', maxHeight: '80%', objectFit: 'contain' }} />
                  ) : (
                    <Text style={{ fontSize: '12pt', color: '#bbb' }}>No logo image</Text>
                  )}
                </View>
                <View style={{ flex: 1, justifyContent: 'center' }}>
                  <Text style={styles.label}>Primary Mark</Text>
                  <Text style={{ fontFamily: cfg.displayFont, fontSize: '24pt', fontWeight: cfg.displayWeight, marginVertical: '8pt' }}>{logo.title}</Text>
                  <Text style={styles.label}>About</Text>
                  <Text style={{ ...styles.body, fontSize: '11pt', marginTop: '4pt' }}>{logo.description}</Text>
                  {logo.rationale ? (
                    <Text style={{ ...styles.body, fontSize: '10pt', marginTop: '16pt', paddingLeft: '12pt', borderLeft: `2pt solid ${accent}`, fontStyle: 'italic', opacity: 0.7 }}>
                      {logo.rationale}
                    </Text>
                  ) : null}
                </View>
              </View>
            </PageShell>
          ))}

          {/* LOGO VARIANTS */}
          {(() => {
            const logo = guide.visual?.logos?.[0];
            const validVariants = parseAndSortVariants(logo?.variants);
            if (validVariants.length === 0) return null;

            const variantPages = chunkVariants(validVariants, 6);

            return variantPages.map((pageVariants, pageIdx) => {
              const totalOnPage = pageVariants.length;
              const isSmall = totalOnPage <= 3;
              const cols = isSmall ? totalOnPage : totalOnPage === 4 ? 2 : 3;
              const rows = chunkVariants(pageVariants, cols);

              return (
                <PageShell key={`variants-page-${pageIdx}`} bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
                  {renderSectionHeader('Logo Variants')}
                  <View style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    {rows.map((row, rIdx) => (
                      <View
                        key={`r-${rIdx}`}
                        style={{
                          flexDirection: 'row',
                          gap: '20pt',
                          marginBottom: rIdx < rows.length - 1 ? '16pt' : 0,
                          flex: 1,
                        }}
                      >
                        {row.map((v) => (
                          <View key={v.key} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                            <View style={{
                              flex: 1,
                              backgroundColor: palette.light !== cfg.pageBg ? palette.light : '#f4f2ee',
                              borderRadius: '4pt',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '14pt',
                              minHeight: isSmall ? '190pt' : '100pt',
                              maxHeight: isSmall ? '240pt' : '135pt',
                            }}>
                              <Image
                                src={v.url}
                                style={{ maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' }}
                              />
                            </View>
                            <View style={{ marginTop: '6pt' }}>
                              <Text style={{
                                fontFamily: cfg.labelFont,
                                fontSize: '9pt',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.4pt',
                                color: cfg.inkOnPage,
                              }}>
                                {v.label}
                              </Text>
                              <Text style={{
                                fontFamily: cfg.bodyFont,
                                fontSize: '8pt',
                                color: cfg.inkOnPage,
                                opacity: 0.65,
                                marginTop: '2pt',
                                lineHeight: 1.25,
                              }}>
                                {v.desc}
                              </Text>
                            </View>
                          </View>
                        ))}
                        {row.length < cols && Array.from({ length: cols - row.length }).map((_, fIdx) => (
                          <View key={`filler-${fIdx}`} style={{ flex: 1 }} />
                        ))}
                      </View>
                    ))}
                  </View>
                </PageShell>
              );
            });
          })()}

          {/* LOGO CONSTRUCTION */}
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
            {renderSectionHeader('Logo Construction')}
            <View style={{ flexDirection: 'row', gap: '32pt', flex: 1 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Clear Space</Text>
                <View style={{
                  backgroundColor: palette.light,
                  height: '220pt',
                  marginTop: '12pt',
                  borderRadius: '4pt',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '32pt',
                  position: 'relative',
                }}>
                  <View style={{ border: `1pt dashed ${accent}66`, width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                    {guide.visual.logos[0].image_url ? (
                      <Image src={guide.visual.logos[0].image_url} style={{ maxWidth: '70%', maxHeight: '70%', objectFit: 'contain' }} />
                    ) : (
                      <View style={{ width: '60pt', height: '60pt', backgroundColor: accent }} />
                    )}
                  </View>
                  <Text style={{ position: 'absolute', top: '12pt', left: '12pt', fontSize: '9pt', color: accent, fontWeight: 700 }}>X</Text>
                  <Text style={{ position: 'absolute', top: '12pt', right: '12pt', fontSize: '9pt', color: accent, fontWeight: 700 }}>X</Text>
                  <Text style={{ position: 'absolute', bottom: '12pt', left: '12pt', fontSize: '9pt', color: accent, fontWeight: 700 }}>X</Text>
                  <Text style={{ position: 'absolute', bottom: '12pt', right: '12pt', fontSize: '9pt', color: accent, fontWeight: 700 }}>X</Text>
                </View>
                <Text style={{ ...styles.body, fontSize: '10pt', marginTop: '12pt', opacity: 0.7 }}>
                  {guide.usage?.logo_clear_space || 'Preserve a buffer equal to the value of "X" on all sides of the mark.'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Minimum Size</Text>
                <View style={{
                  backgroundColor: palette.light,
                  height: '220pt',
                  marginTop: '12pt',
                  borderRadius: '4pt',
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  justifyContent: 'space-around',
                  padding: '24pt',
                }}>
                  {[80, 56, 36, 20].map((sz, i) => (
                    <View key={i} style={{ alignItems: 'center' }}>
                      {guide.visual.logos[0].image_url ? (
                        <Image src={guide.visual.logos[0].image_url} style={{ width: `${sz}pt`, height: `${sz}pt`, objectFit: 'contain' }} />
                      ) : (
                        <View style={{ width: `${sz}pt`, height: `${sz}pt`, backgroundColor: accent }} />
                      )}
                      <Text style={{ fontSize: '8pt', color: '#888', marginTop: '8pt' }}>{sz}pt</Text>
                    </View>
                  ))}
                </View>
                <Text style={{ ...styles.body, fontSize: '10pt', marginTop: '12pt', opacity: 0.7 }}>
                  {guide.usage?.logo_min_size || 'The minimum logo reproduction size is 24px/pt in digital layouts.'}
                </Text>
              </View>
            </View>
          </PageShell>

          {/* DO'S & DON'TS */}
          {guide.usage?.logo_dos?.length || guide.usage?.logo_donts?.length ? (
            <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
              {renderSectionHeader('Logo Usage')}
              <View style={{ flexDirection: 'row', gap: '32pt', flex: 1 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...styles.label, color: '#16a34a', opacity: 1, marginBottom: '12pt' }}>Do</Text>
                  {guide.usage.logo_dos?.map((d, i) => (
                    <Text key={i} style={{ ...styles.body, fontSize: '10pt', marginBottom: '8pt' }}>
                      • {typeof d === 'object' ? (d as any).name || (d as any).description : String(d)}
                    </Text>
                  ))}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...styles.label, color: '#dc2626', opacity: 1, marginBottom: '12pt' }}>Don't</Text>
                  {guide.usage.logo_donts?.map((d, i) => (
                    <Text key={i} style={{ ...styles.body, fontSize: '10pt', marginBottom: '8pt' }}>
                      • {typeof d === 'object' ? (d as any).name || (d as any).description : String(d)}
                    </Text>
                  ))}
                </View>
              </View>
            </PageShell>
          ) : null}
        </>
      ) : null}

      {/* 5. COLOR PALETTE */}
      {palette.full?.length ? (
        <>
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
            {renderSectionHeader('03 — Color Palette')}
            <View style={{ flexDirection: 'row', gap: '16pt', flexWrap: 'wrap', marginTop: '12pt' }}>
              {palette.full.map((c, i) => (
                <View key={i} style={{ width: '22%', display: 'flex', flexDirection: 'column', marginBottom: '12pt' }}>
                  <View style={{ backgroundColor: c.hex || '#000', height: '120pt', borderRadius: '4pt', padding: '10pt', justifyContent: 'space-between', color: readableOn(c.hex) }}>
                    <Text style={{ fontSize: '7pt', textTransform: 'uppercase', opacity: 0.8, color: readableOn(c.hex) }}>{c.role || `Color ${i + 1}`}</Text>
                    <Text style={{ fontFamily: cfg.displayFont, fontSize: '14pt', fontWeight: 'bold', color: readableOn(c.hex) }}>{c.name || 'Untitled'}</Text>
                  </View>
                  <View style={{ paddingVertical: '8pt' }}>
                    <Text style={{ fontSize: '9pt', fontWeight: 700 }}>{String(c.hex || '').toUpperCase()}</Text>
                    <Text style={{ fontSize: '8pt', color: '#888', marginTop: '2pt' }}>RGB {rgbStr(c.hex)}</Text>
                  </View>
                </View>
              ))}
            </View>
            {palette.full[0]?.psychology ? (
              <View style={{ borderLeft: `3pt solid ${accent}`, paddingLeft: '12pt', backgroundColor: `${accent}08`, paddingVertical: '8pt', marginTop: '16pt' }}>
                <Text style={styles.label}>Psychology</Text>
                <Text style={{ ...styles.body, fontSize: '10pt', marginTop: '4pt' }}>{palette.full[0].psychology}</Text>
              </View>
            ) : null}
          </PageShell>

          {/* COLOR RATIOS */}
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
            {renderSectionHeader('Color Ratios')}
            <Text style={{ ...styles.body, marginBottom: '24pt', maxWidth: '500pt' }}>
              Apply colors in these proportions to maintain visual harmony across the brand identity system.
            </Text>
            <View style={{ flexDirection: 'row', height: '140pt', borderRadius: '4pt', overflow: 'hidden', marginBottom: '24pt' }}>
              {[
                { hex: palette.full[0]?.hex || '#0a0a0a', pct: 60, label: 'Dominant' },
                { hex: palette.full[1]?.hex || '#2a2a2a', pct: 30, label: 'Secondary' },
                { hex: palette.full[2]?.hex || accent, pct: 10, label: 'Accent' },
              ].map((slice, i) => (
                <View key={i} style={{ flex: slice.pct, backgroundColor: slice.hex, padding: '12pt', justifyContent: 'flex-end' }}>
                  <Text style={{ fontSize: '12pt', fontWeight: 700, color: readableOn(slice.hex) }}>{slice.pct}%</Text>
                  <Text style={{ fontSize: '8pt', textTransform: 'uppercase', opacity: 0.8, color: readableOn(slice.hex), marginTop: '2pt' }}>{slice.label}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.label}>Contrast Testing</Text>
            <View style={{ flexDirection: 'row', gap: '12pt', marginTop: '10pt' }}>
              {palette.full.slice(0, 3).map((c, i) => (
                <View key={i} style={{ flex: 1, backgroundColor: c.hex, padding: '16pt', borderRadius: '4pt' }}>
                  <Text style={{ fontFamily: cfg.displayFont, fontSize: '18pt', fontWeight: 'bold', color: readableOn(c.hex) }}>Aa</Text>
                  <Text style={{ fontSize: '9pt', color: readableOn(c.hex), opacity: 0.8, marginTop: '6pt' }}>Readability specimen on {c.name || 'base'}.</Text>
                </View>
              ))}
            </View>
          </PageShell>
        </>
      ) : null}

      {/* 6. TYPOGRAPHY */}
      {guide.visual?.typography ? (
        <>
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
            {renderSectionHeader('04 — Typography')}
            <View style={{ flexDirection: 'row', gap: '48pt', flex: 1, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Display Typeface</Text>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '20pt', marginVertical: '8pt' }}>{guide.visual.typography.display || 'Display Face'}</Text>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '144pt', fontWeight: cfg.displayWeight, color: accent, lineHeight: 0.9 }}>
                  Aa
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '32pt', fontWeight: cfg.displayWeight, lineHeight: 1.1 }}>
                  The quick brown fox jumps over the lazy dog.
                </Text>
                <Text style={{ fontFamily: cfg.labelFont, fontSize: '10pt', color: '#888', marginTop: '24pt', lineHeight: 1.4 }}>
                  ABCDEFGHIJKLMNOPQRSTUVWXYZ{"\n"}abcdefghijklmnopqrstuvwxyz{"\n"}0123456789 — & ? !
                </Text>
              </View>
            </View>
          </PageShell>

          {/* TYPOGRAPHY SCALE */}
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
            {renderSectionHeader('Type Hierarchy')}
            <View style={{ flexDirection: 'row', gap: '32pt', flex: 1 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Body Typeface</Text>
                <Text style={{ fontFamily: cfg.bodyFont, fontSize: '20pt', marginVertical: '8pt' }}>{guide.visual.typography.body || 'Body Face'}</Text>
                <Text style={{ ...styles.body, fontSize: '12pt', opacity: 0.8, lineHeight: 1.6 }}>
                  Typography defines the visual hierarchy and voice of the brand.
                  Pair display typefaces for key headings and marketing messages, while retaining clean, readable fonts for body text.
                </Text>
                {guide.visual.typography.rationale ? (
                  <Text style={{ ...styles.body, fontSize: '10pt', color: '#666', fontStyle: 'italic', marginTop: '16pt' }}>
                    {guide.visual.typography.rationale}
                  </Text>
                ) : null}
              </View>
              <View style={{ flex: 1.2 }}>
                <Text style={styles.label}>Type Specimen Ladder</Text>
                <View style={{ marginTop: '8pt' }}>
                  {[
                    { label: 'Display', size: 36, weight: cfg.displayWeight, font: cfg.displayFont },
                    { label: 'H1 / Header', size: 24, weight: 700, font: cfg.displayFont },
                    { label: 'H2 / Section', size: 18, weight: 600, font: cfg.displayFont },
                    { label: 'Body Text', size: 12, weight: 400, font: cfg.bodyFont },
                    { label: 'Caption', size: 9, weight: 400, font: cfg.bodyFont },
                  ].map((row, i) => (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: '8pt', borderBottom: '1pt solid #00000010' }}>
                      <Text style={{ fontFamily: cfg.labelFont, fontSize: '8pt', color: '#999', width: '80pt' }}>{row.label}</Text>
                      <Text style={{ fontFamily: cfg.labelFont, fontSize: '8pt', color: '#999', width: '40pt' }}>{row.size}pt</Text>
                      <Text style={{ fontFamily: row.font, fontSize: `${row.size}pt`, flex: 1, textOverflow: 'ellipsis' }}>{brand}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </PageShell>
        </>
      ) : null}

      {/* 6.5. IMAGERY & ART DIRECTION */}
      {guide.visual?.imagery_style ? (
        <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} autoHeight>
          {renderSectionHeader('Art Direction')}
          <View style={{ marginTop: '20pt', maxWidth: '500pt' }}>
            <Text style={styles.label}>Imagery & Photography Guidelines</Text>
            <Text style={{ ...styles.body, fontSize: '12pt', lineHeight: 1.65, marginTop: '12pt' }}>
              {guide.visual.imagery_style}
            </Text>
          </View>
        </PageShell>
      ) : null}

      {/* 7. USAGE GUIDELINES */}
      {guide.usage && (guide.usage.color_usage_rules || guide.usage.color_dos?.length || guide.usage.typography_rules) ? (
        <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} autoHeight>
          {renderSectionHeader('05 — Usage Guidelines')}
          {guide.usage.color_usage_rules ? (
            <View style={{ marginBottom: '20pt' }}>
              <Text style={styles.label}>Color Application</Text>
              <Text style={{ ...styles.body, fontSize: '11pt', marginTop: '4pt' }}>{guide.usage.color_usage_rules}</Text>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: '24pt', marginBottom: '20pt' }}>
            {guide.usage.color_dos?.length ? (
              <View style={{ flex: 1, backgroundColor: '#f4faf4', borderLeft: '3pt solid #16a34a', padding: '12pt', borderRadius: '4pt' }}>
                <Text style={{ ...styles.label, color: '#16a34a', opacity: 1 }}>Color Do's</Text>
                {guide.usage.color_dos.map((item, i) => (
                  <Text key={i} style={{ ...styles.body, fontSize: '9pt', marginTop: '6pt' }}>
                    • {typeof item === 'object' ? (item as any).name || (item as any).description : String(item)}
                  </Text>
                ))}
              </View>
            ) : null}
            {guide.usage.color_donts?.length ? (
              <View style={{ flex: 1, backgroundColor: '#fdf4f4', borderLeft: '3pt solid #dc2626', padding: '12pt', borderRadius: '4pt' }}>
                <Text style={{ ...styles.label, color: '#dc2626', opacity: 1 }}>Color Don'ts</Text>
                {guide.usage.color_donts.map((item, i) => (
                  <Text key={i} style={{ ...styles.body, fontSize: '9pt', marginTop: '6pt' }}>
                    • {typeof item === 'object' ? (item as any).name || (item as any).description : String(item)}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
          {guide.usage.typography_rules ? (
            <View>
              <Text style={styles.label}>Typography Usage Rules</Text>
              <Text style={{ ...styles.body, fontSize: '11pt', marginTop: '4pt' }}>{guide.usage.typography_rules}</Text>
            </View>
          ) : null}
        </PageShell>
      ) : null}

      {/* 8. VOICE & MESSAGING */}
      {guide.voice ? (
        <>
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} autoHeight>
            {renderSectionHeader('06 — Voice & Messaging')}
            {guide.voice.tagline ? (
              <View style={{ marginTop: '24pt' }}>
                <Text style={styles.label}>Tagline</Text>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '40pt', fontWeight: cfg.displayWeight, color: accent, lineHeight: 1.1, marginTop: '8pt' }}>
                  {guide.voice.tagline}
                </Text>
              </View>
            ) : null}
            {guide.voice.elevator_pitch ? (
              <View style={{ marginTop: '32pt', maxWidth: '500pt' }}>
                <Text style={styles.label}>Elevator Pitch</Text>
                <Text style={{ ...styles.body, fontSize: '14pt', lineHeight: 1.6, marginTop: '8pt' }}>
                  {guide.voice.elevator_pitch}
                </Text>
              </View>
            ) : null}
          </PageShell>

          {/* SAMPLES & PRINCIPLES */}
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand} autoHeight>
            {renderSectionHeader('Voice in Action')}
            {guide.voice.voice_principles?.length ? (
              <View style={{ marginBottom: '20pt' }}>
                <Text style={styles.label}>Core Communication Principles</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '12pt', marginTop: '8pt' }}>
                  {guide.voice.voice_principles.map((p, i) => (
                    <View key={i} style={{ width: '48%', borderTop: `2pt solid ${accent}`, backgroundColor: `${accent}05`, padding: '10pt', borderRadius: '4pt', marginBottom: '8pt' }}>
                      <Text style={{ fontFamily: cfg.displayFont, fontSize: '12pt', fontWeight: 'bold' }}>{p?.name}</Text>
                      <Text style={{ ...styles.body, fontSize: '9pt', marginTop: '6pt', opacity: 0.8 }}>{p?.description}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {guide.voice.sample_headlines?.length ? (
              <View style={{ marginBottom: '20pt' }}>
                <Text style={styles.label}>Sample Headlines</Text>
                <View style={{ marginTop: '8pt' }}>
                  {guide.voice.sample_headlines.map((h, i) => (
                    <View key={i} style={{ borderLeft: `2pt solid ${accent}`, paddingLeft: '12pt', marginVertical: '4pt' }}>
                      <Text style={{ fontFamily: cfg.displayFont, fontSize: '14pt', fontWeight: 'bold' }}>
                        "{typeof h === 'object' ? (h as any).text || (h as any).headline || JSON.stringify(h) : String(h)}"
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: '24pt' }}>
              {guide.voice.words_to_use?.length ? (
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Vocabulary: Preferred Words</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '6pt', marginTop: '8pt' }}>
                    {guide.voice.words_to_use.map((w, i) => (
                      <View key={i} style={{ backgroundColor: '#f4faf4', padding: '4pt 8pt', borderRadius: '4pt' }}>
                        <Text style={{ fontSize: '9pt', color: '#16a34a' }}>{String(w)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              {guide.voice.words_to_avoid?.length ? (
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Vocabulary: Words to Avoid</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '6pt', marginTop: '8pt' }}>
                    {guide.voice.words_to_avoid.map((w, i) => (
                      <View key={i} style={{ backgroundColor: '#fdf4f4', padding: '4pt 8pt', borderRadius: '4pt' }}>
                        <Text style={{ fontSize: '9pt', color: '#dc2626' }}>{String(w)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          </PageShell>
        </>
      ) : null}

      {/* 9. BACK COVER */}
      {(() => {
        const backBg = cfg.coverStyle === 'dark-luxury' ? '#0d0d0d'
          : cfg.coverStyle === 'corporate' ? (cfg.accentColor || '#1e3a6e')
          : cfg.coverStyle === 'startup' ? '#6c47ff'
          : accent;
        const backInk = cfg.coverStyle === 'dark-luxury' ? '#f5ead0'
          : readableOn(backBg, palette.darkest, palette.lightest);
        return (
          <Page size="A4" orientation="landscape" style={{ backgroundColor: backBg, color: backInk, padding: '96pt 72pt', position: 'relative' }}>
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
              <Text style={{ fontSize: '9pt', textTransform: 'uppercase', letterSpacing: '3pt', opacity: 0.7 }}>
                End of document
              </Text>
              <View>
                <Text style={{ fontFamily: cfg.displayFont, fontSize: '48pt', fontWeight: cfg.displayWeight, lineHeight: 1 }}>
                  {brand}
                </Text>
                <Text style={{ fontFamily: cfg.bodyFont, fontSize: '12pt', marginTop: '16pt', opacity: 0.8, maxWidth: '400pt', lineHeight: 1.5 }}>
                  This guide is a living document — review and refresh as the brand evolves.
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', fontSize: '9pt', opacity: 0.7 }}>
                <Text>v{version} • {date}</Text>
                <Text>Prepared with BrandsAgent</Text>
              </View>
            </View>
          </Page>
        );
      })()}
    </Document>
  );
}
