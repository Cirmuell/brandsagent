import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import type { GeneratedVisuals } from './types';
import { resolvePdfFont } from '@/utils/pdfUtils';

interface StyleGuidePdfDocProps {
  visuals: GeneratedVisuals;
  conceptImages: Record<number, string>;
  projectName?: string;
  colors: {
    lightest: string;
    darkest: string;
    palette: any[];
  };
}

export function StyleGuidePdfDoc({ visuals, conceptImages, projectName = 'Brand', colors }: StyleGuidePdfDocProps) {
  const concepts = Array.isArray(visuals?.concepts) ? visuals.concepts : [];
  const typography = visuals?.typography || { display: 'Helvetica', body: 'Helvetica', display_weight: '800', body_weight: '400', tracking: 'Tight', hierarchy_example: '', rationale: '' };
  const displayFamily = resolvePdfFont(typography.display);
  const bodyFamily = resolvePdfFont(typography.body);

  const styles = StyleSheet.create({
    page: {
      width: '100%',
      height: '100%',
      backgroundColor: colors.lightest,
      color: colors.darkest,
      fontFamily: 'Helvetica',
      padding: '64pt 72pt',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    },
    coverPage: {
      width: '100%',
      height: '100%',
      backgroundColor: colors.darkest,
      color: colors.lightest,
      padding: '64pt 72pt',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    },
    eyebrow: {
      fontSize: '9pt',
      letterSpacing: '2pt',
      textTransform: 'uppercase',
      color: '#8a8a8a',
      fontWeight: 'bold',
      marginBottom: '16pt',
    },
    title: {
      fontSize: '44pt',
      fontWeight: 'bold',
      lineHeight: 0.95,
      marginBottom: '8pt',
    },
    subtitle: {
      fontSize: '14pt',
      color: '#999',
      fontWeight: 'normal',
      marginBottom: '32pt',
    },
    stripe: {
      height: '2pt',
      backgroundColor: colors.lightest,
      width: '48pt',
      marginBottom: '32pt',
    },
    metaBlock: {
      borderTopWidth: 1,
      borderTopColor: `${colors.lightest}33`,
      borderTopStyle: 'solid',
      paddingTop: '24pt',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    metaItem: {
      flex: 1,
    },
    metaLabel: {
      fontSize: '8pt',
      letterSpacing: '1.5pt',
      textTransform: 'uppercase',
      color: '#999',
      fontWeight: 'bold',
      marginBottom: '4pt',
    },
    metaValue: {
      fontSize: '11pt',
      fontWeight: 'bold',
      color: colors.lightest,
    },
    sectionLabel: {
      fontSize: '10pt',
      letterSpacing: '2pt',
      textTransform: 'uppercase',
      fontWeight: 'bold',
      borderBottomWidth: 2,
      borderBottomColor: colors.darkest,
      borderBottomStyle: 'solid',
      paddingBottom: '8pt',
      marginBottom: '24pt',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    sectionLabelText: {
      color: colors.darkest,
    },
    logoGrid: {
      flexDirection: 'row',
      gap: '24pt',
      marginBottom: '24pt',
      alignItems: 'center',
    },
    logoWrapper: {
      width: '160pt',
      height: '160pt',
      borderWidth: 1,
      borderColor: '#ececec',
      borderStyle: 'solid',
      backgroundColor: '#fafafa',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    logoDetails: {
      flex: 1,
    },
    conceptEyebrow: {
      fontSize: '9pt',
      color: '#8a8a8a',
      textTransform: 'uppercase',
      letterSpacing: '1.5pt',
      marginBottom: '6pt',
    },
    conceptTitle: {
      fontSize: '24pt',
      fontWeight: 'bold',
      marginBottom: '10pt',
      lineHeight: 1.1,
    },
    conceptDesc: {
      fontSize: '11pt',
      lineHeight: 1.6,
      color: '#3a3a3a',
    },
    rationaleBlock: {
      backgroundColor: '#0a0a0a',
      padding: '16pt 20pt',
      marginBottom: '24pt',
      borderLeftWidth: 2,
      borderLeftColor: colors.darkest,
      borderLeftStyle: 'solid',
    },
    rationaleLabel: {
      fontSize: '8pt',
      color: '#888',
      textTransform: 'uppercase',
      letterSpacing: '1pt',
      marginBottom: '4pt',
      fontWeight: 'bold',
    },
    rationaleText: {
      fontSize: '11pt',
      lineHeight: 1.6,
      color: '#f0f0f0',
      fontStyle: 'italic',
    },
    trioGrid: {
      flexDirection: 'row',
      gap: '16pt',
    },
    trioCol: {
      flex: 1,
      borderWidth: 1,
      borderColor: '#ececec',
      borderStyle: 'solid',
      padding: '16pt',
      minHeight: '140pt',
    },
    trioLabel: {
      fontSize: '8pt',
      letterSpacing: '1.5pt',
      textTransform: 'uppercase',
      color: '#999',
      fontWeight: 'bold',
      marginBottom: '6pt',
    },
    trioBody: {
      fontSize: '10pt',
      lineHeight: 1.5,
      color: '#2a2a2a',
    },
    trioBodyStrong: {
      color: '#666',
      fontWeight: 'bold',
    },
    footer: {
      position: 'absolute',
      bottom: '32pt',
      left: '72pt',
      right: '72pt',
      flexDirection: 'row',
      justifyContent: 'space-between',
      fontSize: '8pt',
      letterSpacing: '1.5pt',
      textTransform: 'uppercase',
      opacity: 0.45,
    },
    swatchGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: '16pt',
      marginTop: '12pt',
    },
    swatchItem: {
      width: '45%',
      marginBottom: '16pt',
    },
    swatchColor: {
      width: '100%',
      height: '80pt',
      borderWidth: 1,
      borderColor: '#ececec',
      borderStyle: 'solid',
      marginBottom: '8pt',
    },
    swatchName: {
      fontSize: '12pt',
      fontWeight: 'bold',
      marginBottom: '2pt',
    },
    swatchRole: {
      fontSize: '8pt',
      color: '#999',
      textTransform: 'uppercase',
      letterSpacing: '1pt',
      marginBottom: '6pt',
    },
    swatchCode: {
      fontSize: '9pt',
      fontWeight: 'bold',
      marginBottom: '2pt',
    },
    swatchSubcode: {
      fontSize: '8pt',
      color: '#666',
      marginBottom: '2pt',
    },
    swatchPsychology: {
      fontSize: '9pt',
      color: '#666',
      lineHeight: 1.4,
      marginTop: '8pt',
      borderTopWidth: 1,
      borderTopColor: '#eee',
      borderTopStyle: 'solid',
      paddingTop: '6pt',
    },
    typoBlock: {
      borderBottomWidth: 1,
      borderBottomColor: '#ececec',
      borderBottomStyle: 'solid',
      paddingBottom: '20pt',
      marginBottom: '20pt',
    },
    typoSpecimen: {
      fontSize: '36pt',
      fontWeight: 'bold',
      marginVertical: '6pt',
      lineHeight: 1.1,
    },
    typoSub: {
      fontSize: '9pt',
      color: '#999',
      letterSpacing: '0.5pt',
    },
    previewBox: {
      backgroundColor: '#fafafa',
      padding: '16pt',
      borderWidth: 1,
      borderColor: '#eee',
      borderStyle: 'solid',
      marginTop: '8pt',
    },
    previewHeader: {
      fontSize: '18pt',
      fontWeight: 'bold',
      marginBottom: '8pt',
    },
    previewBody: {
      fontSize: '11pt',
      lineHeight: 1.55,
      color: '#444',
    }
  });

  const totalPages = 1 /* cover */ + concepts.length + 1 /* palette */ + 1 /* type */;

  const getPageNumStr = (n: number) => {
    return `${String(n).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
  };

  return (
    <Document>
      {/* 1. COVER PAGE */}
      <Page size="A4" orientation="portrait" style={styles.coverPage}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text style={{ ...styles.eyebrow, color: colors.lightest, opacity: 0.6 }}>Brand Identity System</Text>
          <View style={styles.stripe} />
          <Text style={{ ...styles.title, color: colors.lightest }}>{projectName}</Text>
          <Text style={styles.subtitle}>Brand Style Guide & Visual Identity System</Text>
        </View>

        <View style={styles.metaBlock}>
          <View style={styles.metaItem}>
            <Text style={{ ...styles.metaLabel, color: colors.lightest, opacity: 0.6 }}>Document</Text>
            <Text style={styles.metaValue}>Style Guide v1.0</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={{ ...styles.metaLabel, color: colors.lightest, opacity: 0.6 }}>Issued</Text>
            <Text style={styles.metaValue}>{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={{ ...styles.metaLabel, color: colors.lightest, opacity: 0.6 }}>Prepared by</Text>
            <Text style={styles.metaValue}>BrandsAgent</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text>{projectName} — Brand Style Guide</Text>
          <Text>{getPageNumStr(1)}</Text>
        </View>
      </Page>

      {/* 2. LOGO CONCEPTS */}
      {concepts.map((concept, idx) => (
        <Page key={idx} size="A4" orientation="portrait" style={styles.page}>
          <View style={styles.sectionLabel}>
            <Text style={styles.sectionLabelText}>Logo Concept — {String(idx + 1).padStart(2, '0')}</Text>
            <Text style={{ fontSize: '9pt', color: '#999', letterSpacing: '1.5pt' }}>{concept.logo_type}</Text>
          </View>

          <View style={styles.logoGrid}>
            <View style={styles.logoWrapper}>
              {conceptImages[idx] ? (
                <Image src={conceptImages[idx]} style={{ width: '85%', height: '85%', objectFit: 'contain' }} />
              ) : (
                <Text style={{ fontSize: '9pt', color: '#bbb', letterSpacing: '1pt', textTransform: 'uppercase' }}>No preview</Text>
              )}
            </View>
            <View style={styles.logoDetails}>
              <Text style={styles.conceptEyebrow}>Concept {String(idx + 1).padStart(2, '0')}</Text>
              <Text style={styles.conceptTitle}>{concept.title}</Text>
              <Text style={styles.conceptDesc}>{concept.description}</Text>
            </View>
          </View>

          <View style={{ ...styles.rationaleBlock, backgroundColor: colors.darkest }}>
            <Text style={styles.rationaleLabel}>Design Rationale</Text>
            <Text style={{ ...styles.rationaleText, color: colors.lightest }}>{concept.rationale}</Text>
          </View>

          <View style={styles.trioGrid}>
            <View style={styles.trioCol}>
              <Text style={styles.trioLabel}>Visual Elements</Text>
              <Text style={styles.trioBody}>
                {concept.visual_elements || 'Distinctive marks, proportions, and structural cues that define this concept\u2019s signature.'}
              </Text>
            </View>
            <View style={{ ...styles.trioCol, backgroundColor: '#fafafa' }}>
              <Text style={styles.trioLabel}>Color & Typography</Text>
              <Text style={{ ...styles.trioBody, fontSize: '9pt', marginBottom: '6pt' }}>
                <Text style={styles.trioBodyStrong}>Color App: </Text>
                {concept.color_application || 'Default application.'}
              </Text>
              <Text style={{ ...styles.trioBody, fontSize: '9pt' }}>
                <Text style={styles.trioBodyStrong}>Type Treatment: </Text>
                {concept.typography_treatment || 'Standard spacing.'}
              </Text>
            </View>
            <View style={styles.trioCol}>
              <Text style={styles.trioLabel}>Best Use Cases</Text>
              <Text style={styles.trioBody}>
                {concept.use_cases || 'Contexts, surfaces, and applications where this concept performs strongest across the brand system.'}
              </Text>
            </View>
          </View>

          <View style={styles.footer}>
            <Text>{projectName} — Brand Style Guide</Text>
            <Text>{getPageNumStr(2 + idx)}</Text>
          </View>
        </Page>
      ))}

      {/* 3. COLOR PALETTE */}
      <Page size="A4" orientation="portrait" style={styles.page}>
        <View style={styles.sectionLabel}>
          <Text style={styles.sectionLabelText}>Color Palette</Text>
        </View>
        <Text style={{ fontSize: '12pt', color: '#555', lineHeight: 1.6, marginBottom: '20pt', maxWidth: '500pt' }}>
          The brand\u2019s color system, calibrated for emotional resonance and structural balance across digital and physical surfaces.
        </Text>

        <View style={styles.swatchGrid}>
          {colors.palette.map((color, i) => (
            <View key={i} style={styles.swatchItem}>
              <View style={{ ...styles.swatchColor, backgroundColor: color.hex }} />
              <Text style={styles.swatchName}>{color.name}</Text>
              <Text style={styles.swatchRole}>{color.role}</Text>
              <Text style={styles.swatchCode}>HEX: {String(color.hex || '').toUpperCase()}</Text>
              {color.rgb && <Text style={styles.swatchSubcode}>RGB: {color.rgb}</Text>}
              {color.cmyk && <Text style={styles.swatchSubcode}>CMYK: {color.cmyk}</Text>}
              {color.psychology && (
                <Text style={styles.swatchPsychology}>{color.psychology}</Text>
              )}
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <Text>{projectName} — Brand Style Guide</Text>
          <Text>{getPageNumStr(2 + concepts.length)}</Text>
        </View>
      </Page>

      {/* 4. TYPOGRAPHY */}
      <Page size="A4" orientation="portrait" style={styles.page}>
        <View style={styles.sectionLabel}>
          <Text style={styles.sectionLabelText}>Typography</Text>
        </View>

        <View style={styles.typoBlock}>
          <Text style={styles.metaLabel}>Display / Headings</Text>
          <Text style={{ ...styles.typoSpecimen, fontFamily: displayFamily }}>{typography.display}</Text>
          <Text style={styles.typoSub}>Weight: {typography.display_weight || 'Bold'} • Tracking: {typography.tracking || 'Tight'}</Text>
        </View>

        <View style={styles.typoBlock}>
          <Text style={styles.metaLabel}>Body / Reading</Text>
          <Text style={{ ...styles.typoSpecimen, fontFamily: bodyFamily, fontSize: '20pt', fontWeight: 'normal' }}>{typography.body}</Text>
          <Text style={styles.typoSub}>Weight: {typography.body_weight || 'Regular'} • Tracking: Standard</Text>
        </View>

        {typography.hierarchy_example ? (
          <View style={styles.typoBlock}>
            <Text style={styles.metaLabel}>Hierarchy Example</Text>
            <View style={styles.previewBox}>
              <Text style={{ ...styles.previewHeader, fontFamily: displayFamily }}>{typography.hierarchy_example}</Text>
              <Text style={{ ...styles.previewBody, fontFamily: bodyFamily }}>This paragraph demonstrates how the body copy flows beneath the main heading. It shows the balance and contrast between the chosen typefaces, ensuring readability and brand personality alignment across all platforms.</Text>
            </View>
          </View>
        ) : null}

        <View style={{ marginTop: '12pt' }}>
          <Text style={styles.metaLabel}>Rationale</Text>
          <Text style={{ fontSize: '11pt', lineHeight: 1.6, color: '#333', marginTop: '6pt', maxWidth: '500pt' }}>{typography.rationale}</Text>
        </View>

        <View style={styles.footer}>
          <Text>{projectName} — Brand Style Guide</Text>
          <Text>{getPageNumStr(totalPages)}</Text>
        </View>
      </Page>
    </Document>
  );
}
