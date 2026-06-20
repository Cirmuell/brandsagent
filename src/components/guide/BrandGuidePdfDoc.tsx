import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet, Font } from '@react-pdf/renderer';

export type TemplateId = 'editorial' | 'minimal' | 'magazine';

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
    logos?: { title?: string; description?: string; rationale?: string; image_url?: string | null }[];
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
  const displayFont = brandTypography?.display?.split(',')[0].replace(/['"]/g, '').trim() || (
    tpl === 'editorial' ? 'Playfair Display' : tpl === 'magazine' ? 'Archivo Black' : 'Helvetica'
  );
  const bodyFont = brandTypography?.body?.split(',')[0].replace(/['"]/g, '').trim() || 'Helvetica';
  
  const standardFonts = ['Helvetica', 'Times-Roman', 'Courier', 'Arial'];
  
  return {
    display: standardFonts.includes(displayFont) ? displayFont : displayFont,
    body: standardFonts.includes(bodyFont) ? bodyFont : 'Helvetica',
    label: tpl === 'minimal' ? 'Courier' : (standardFonts.includes(bodyFont) ? bodyFont : 'Helvetica')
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
  coverStyle: 'fullbleed' | 'minimal' | 'editorial';
  showAccentStripe: boolean;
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
}

const PageShell = ({ children, bg, ink, num, brand, fullBleed = false }: PageShellProps) => {
  return (
    <Page size="A4" orientation="landscape" style={{
      backgroundColor: bg,
      color: ink,
      padding: fullBleed ? 0 : '56pt 88pt',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    }}>
      <View style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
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
      }}>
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
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {[
            { label: 'Brand Strategy', show: !!guide.strategy },
            { label: 'Logo System', show: !!guide.visual?.logos?.length },
            { label: 'Color Palette', show: !!guide.visual?.palette?.length },
            { label: 'Typography', show: !!guide.visual?.typography },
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
              <Text style={{ fontFamily: cfg.labelFont, fontSize: '11pt', color: accent, fontWeight: 700 }}>
                {String(idx + 1).padStart(2, '0')}
              </Text>
              <Text style={{ fontFamily: cfg.displayFont, fontSize: '18pt', fontWeight: cfg.displayWeight }}>
                {t.label}
              </Text>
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
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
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
                  {guide.usage.logo_dos?.slice(0, 5).map((d, i) => (
                    <Text key={i} style={{ ...styles.body, fontSize: '10pt', marginBottom: '8pt' }}>
                      • {typeof d === 'object' ? (d as any).name || (d as any).description : String(d)}
                    </Text>
                  ))}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...styles.label, color: '#dc2626', opacity: 1, marginBottom: '12pt' }}>Don't</Text>
                  {guide.usage.logo_donts?.slice(0, 5).map((d, i) => (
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
              {palette.full.slice(0, 8).map((c, i) => (
                <View key={i} style={{ width: '22%', display: 'flex', flexDirection: 'column' }}>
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

      {/* 7. USAGE GUIDELINES */}
      {guide.usage && (guide.usage.color_usage_rules || guide.usage.color_dos?.length || guide.usage.typography_rules) ? (
        <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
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
                {guide.usage.color_dos.slice(0, 4).map((item, i) => (
                  <Text key={i} style={{ ...styles.body, fontSize: '9pt', marginTop: '6pt' }}>
                    • {typeof item === 'object' ? (item as any).name || (item as any).description : String(item)}
                  </Text>
                ))}
              </View>
            ) : null}
            {guide.usage.color_donts?.length ? (
              <View style={{ flex: 1, backgroundColor: '#fdf4f4', borderLeft: '3pt solid #dc2626', padding: '12pt', borderRadius: '4pt' }}>
                <Text style={{ ...styles.label, color: '#dc2626', opacity: 1 }}>Color Don'ts</Text>
                {guide.usage.color_donts.slice(0, 4).map((item, i) => (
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
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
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
          <PageShell bg={cfg.pageBg} ink={cfg.inkOnPage} num={pn()} brand={brand}>
            {renderSectionHeader('Voice in Action')}
            {guide.voice.voice_principles?.length ? (
              <View style={{ marginBottom: '20pt' }}>
                <Text style={styles.label}>Core Communication Principles</Text>
                <View style={{ flexDirection: 'row', gap: '12pt', marginTop: '8pt' }}>
                  {guide.voice.voice_principles.slice(0, 4).map((p, i) => (
                    <View key={i} style={{ flex: 1, borderTop: `2pt solid ${accent}`, backgroundColor: `${accent}05`, padding: '10pt', borderRadius: '4pt' }}>
                      <Text style={{ fontFamily: cfg.displayFont, fontSize: '12pt', fontWeight: 'bold' }}>{p?.name}</Text>
                      <Text style={{ ...styles.body, fontSize: '9pt', marginTop: '6pt', opacity: 0.8 }}>{p?.description}</Text>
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
                    {guide.voice.words_to_use.slice(0, 10).map((w, i) => (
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
                    {guide.voice.words_to_avoid.slice(0, 10).map((w, i) => (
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
    </Document>
  );
}
