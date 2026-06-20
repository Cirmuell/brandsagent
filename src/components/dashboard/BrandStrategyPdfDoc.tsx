import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

interface BrandStrategyPdfDocProps {
  strategy: any;
  concepts: any[];
  strategyName: string;
  colors: {
    lightest: string;
    darkest: string;
  };
}

export function BrandStrategyPdfDoc({ strategy, concepts, strategyName, colors }: BrandStrategyPdfDocProps) {
  const name = strategy?.name || strategyName;
  const values = Array.isArray(strategy?.values) ? strategy.values : [];
  const tones = Array.isArray(strategy?.tone_of_voice) ? strategy.tone_of_voice : [];

  const styles = StyleSheet.create({
    page: {
      width: '100%',
      height: '100%',
      backgroundColor: colors.lightest,
      color: colors.darkest,
      fontFamily: 'Helvetica',
      padding: '80pt',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    },
    coverPage: {
      width: '100%',
      height: '100%',
      backgroundColor: colors.lightest,
      color: colors.darkest,
      fontFamily: 'Helvetica',
      padding: '80pt',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      position: 'relative',
    },
    coverSubtitle: {
      fontSize: '10pt',
      letterSpacing: '2.5pt',
      textTransform: 'uppercase',
      color: colors.darkest,
      opacity: 0.6,
      marginBottom: '16pt',
      fontWeight: 'bold',
    },
    coverTitle: {
      fontSize: '42pt',
      fontWeight: 'bold',
      lineHeight: 1,
      marginBottom: '12pt',
    },
    coverBar: {
      width: '48pt',
      height: '2pt',
      backgroundColor: colors.darkest,
      marginBottom: '24pt',
    },
    coverDesc: {
      fontSize: '14pt',
      color: colors.darkest,
      opacity: 0.8,
      maxWidth: '380pt',
      lineHeight: 1.6,
    },
    pageHeader: {
      fontSize: '24pt',
      fontWeight: 'bold',
      marginBottom: '32pt',
      letterSpacing: '-0.5pt',
      borderBottomWidth: 1,
      borderBottomColor: `${colors.darkest}33`,
      borderBottomStyle: 'solid',
      paddingBottom: '16pt',
    },
    sectionBlock: {
      marginBottom: '28pt',
    },
    sectionLabel: {
      fontSize: '9pt',
      letterSpacing: '1.5pt',
      textTransform: 'uppercase',
      color: colors.darkest,
      opacity: 0.6,
      fontWeight: 'bold',
      marginBottom: '12pt',
    },
    bodyText: {
      fontSize: '12pt',
      lineHeight: 1.6,
      color: colors.darkest,
      marginBottom: '8pt',
    },
    bulletList: {
      paddingLeft: '12pt',
    },
    bulletItem: {
      fontSize: '12pt',
      lineHeight: 1.6,
      color: colors.darkest,
      marginBottom: '6pt',
    },
    tagContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: '8pt',
      marginTop: '6pt',
    },
    tag: {
      fontSize: '10pt',
      padding: '4pt 8pt',
      backgroundColor: `${colors.darkest}11`,
      color: colors.darkest,
      borderRadius: '4pt',
    },
    conceptLayout: {
      flexDirection: 'row',
      gap: '24pt',
      alignItems: 'flex-start',
      marginBottom: '32pt',
    },
    logoWrapper: {
      width: '160pt',
      height: '160pt',
      backgroundColor: colors.lightest,
      borderWidth: 1,
      borderColor: `${colors.darkest}22`,
      borderStyle: 'solid',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '12pt',
    },
    conceptDetails: {
      flex: 1,
    },
    conceptBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: '10pt',
      marginBottom: '8pt',
    },
    conceptTypeBadge: {
      fontSize: '8pt',
      borderWidth: 1,
      borderColor: `${colors.darkest}33`,
      borderStyle: 'solid',
      padding: '3pt 6pt',
      borderRadius: '4pt',
      textTransform: 'uppercase',
      letterSpacing: '1pt',
      backgroundColor: colors.lightest,
    },
    conceptTitle: {
      fontSize: '18pt',
      fontWeight: 'bold',
      color: colors.darkest,
    },
    conceptDesc: {
      fontSize: '12pt',
      color: colors.darkest,
      opacity: 0.8,
      lineHeight: 1.6,
      marginBottom: '12pt',
    },
    rationaleBlock: {
      backgroundColor: `${colors.darkest}08`,
      padding: '12pt 16pt',
      borderLeftWidth: 2,
      borderLeftColor: colors.darkest,
      borderLeftStyle: 'solid',
    },
    rationaleText: {
      fontSize: '11pt',
      color: colors.darkest,
      opacity: 0.9,
      lineHeight: 1.6,
      fontStyle: 'italic',
    },
    swatchList: {
      flexDirection: 'row',
      gap: '16pt',
      marginTop: '12pt',
    },
    swatchItem: {
      alignItems: 'center',
    },
    swatchBox: {
      width: '48pt',
      height: '48pt',
      borderWidth: 1,
      borderColor: `${colors.darkest}22`,
      borderStyle: 'solid',
      marginBottom: '6pt',
    },
    swatchHex: {
      fontSize: '8pt',
      fontWeight: 'bold',
      color: colors.darkest,
    },
    swatchRole: {
      fontSize: '8pt',
      color: colors.darkest,
      opacity: 0.7,
      marginTop: '2pt',
    },
    typoPair: {
      flexDirection: 'row',
      gap: '32pt',
      marginTop: '8pt',
    },
    typoItem: {
      flex: 1,
    },
    typoLabel: {
      fontSize: '8pt',
      color: colors.darkest,
      opacity: 0.5,
      textTransform: 'uppercase',
      marginBottom: '4pt',
    },
    typoName: {
      fontSize: '24pt',
      fontWeight: 'bold',
      color: colors.darkest,
    },
    footer: {
      position: 'absolute',
      bottom: '40pt',
      left: '80pt',
      right: '80pt',
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: `${colors.darkest}22`,
      borderTopStyle: 'solid',
      paddingTop: '20pt',
    },
    footerLeft: {
      fontSize: '9pt',
      color: colors.darkest,
      opacity: 0.5,
      letterSpacing: '1.5pt',
      fontWeight: 'bold',
    },
    footerRight: {
      fontSize: '9pt',
      color: colors.darkest,
      opacity: 0.6,
      fontWeight: 'bold',
    }
  });

  const Footer = () => (
    <View style={styles.footer}>
      <Text style={styles.footerLeft}>CONFIDENTIAL</Text>
      <Text style={styles.footerRight}>{new Date().toLocaleDateString()}</Text>
    </View>
  );

  const formatItem = (item: any) => {
    if (!item) return '';
    if (typeof item === 'object') {
      return item.name || item.description || JSON.stringify(item);
    }
    return String(item);
  };

  const hasCorePage = strategy?.mission || strategy?.vision || strategy?.brand_promise || values.length > 0;
  const hasPosPage = strategy?.positioning_statement || strategy?.audience || strategy?.archetype_primary || strategy?.archetype_secondary || tones.length > 0;

  return (
    <Document>
      {/* 1. COVER PAGE */}
      <Page size="A4" orientation="portrait" style={styles.coverPage}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text style={styles.coverSubtitle}>Brand Strategy Document</Text>
          <Text style={styles.coverTitle}>{name}</Text>
          <View style={styles.coverBar} />
          <Text style={styles.coverDesc}>A comprehensive guide to your brand's core identity, positioning, and visual foundation.</Text>
        </View>
        <Footer />
      </Page>

      {/* 2. CORE STRATEGY */}
      {hasCorePage ? (
        <Page size="A4" orientation="portrait" style={styles.page}>
          <Text style={styles.pageHeader}>Core Strategy</Text>
          
          {/* Mission & Vision */}
          {(strategy?.mission || strategy?.vision || strategy?.brand_promise) ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Mission & Vision</Text>
              {strategy.mission ? (
                <Text style={styles.bodyText}>
                  <Text style={{ fontWeight: 'bold' }}>Mission: </Text>
                  {strategy.mission}
                </Text>
              ) : null}
              {strategy.vision ? (
                <Text style={styles.bodyText}>
                  <Text style={{ fontWeight: 'bold' }}>Vision: </Text>
                  {strategy.vision}
                </Text>
              ) : null}
              {strategy.brand_promise ? (
                <Text style={styles.bodyText}>
                  <Text style={{ fontWeight: 'bold' }}>Promise: </Text>
                  {strategy.brand_promise}
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Core Values */}
          {values.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Core Values</Text>
              <View style={styles.bulletList}>
                {values.map((v, i) => (
                  <Text key={i} style={styles.bulletItem}>
                    • {formatItem(v)}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          <Footer />
        </Page>
      ) : null}

      {/* 3. POSITIONING & VOICE */}
      {hasPosPage ? (
        <Page size="A4" orientation="portrait" style={styles.page}>
          <Text style={styles.pageHeader}>Positioning & Voice</Text>
          
          {/* Brand Archetype */}
          {(strategy?.archetype_primary || strategy?.archetype_secondary) ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Brand Archetype</Text>
              <Text style={styles.bodyText}>
                {[strategy.archetype_primary, strategy.archetype_secondary].filter(Boolean).join(' & ')}
              </Text>
            </View>
          ) : null}

          {/* Positioning & Audience */}
          {(strategy?.positioning_statement || strategy?.audience) ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Positioning & Audience</Text>
              {strategy.positioning_statement ? (
                <Text style={styles.bodyText}>
                  <Text style={{ fontWeight: 'bold' }}>Positioning: </Text>
                  {strategy.positioning_statement}
                </Text>
              ) : null}
              {strategy.audience ? (
                <Text style={styles.bodyText}>
                  <Text style={{ fontWeight: 'bold' }}>Audience: </Text>
                  {strategy.audience}
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Tone of Voice */}
          {tones.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Tone of Voice</Text>
              <View style={styles.tagContainer}>
                {tones.map((t, i) => (
                  <Text key={i} style={styles.tag}>
                    {formatItem(t)}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          <Footer />
        </Page>
      ) : null}

      {/* 4. VISUAL CONCEPTS */}
      {concepts.map((c, idx) => {
        const meta = c.vector_data || {};
        const colorsArr = Array.isArray(c.colors) ? c.colors : [];
        const typo = c.typography || {};

        return (
          <Page key={idx} size="A4" orientation="portrait" style={styles.page}>
            <Text style={styles.pageHeader}>Visual Concept {String(idx + 1).padStart(2, '0')}</Text>

            <View style={styles.conceptLayout}>
              {c.image_url ? (
                <View style={styles.logoWrapper}>
                  <Image src={c.image_url} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </View>
              ) : null}
              <View style={styles.conceptDetails}>
                <View style={styles.conceptBadgeRow}>
                  {meta.logo_type ? (
                    <Text style={styles.conceptTypeBadge}>{meta.logo_type}</Text>
                  ) : null}
                  <Text style={styles.conceptTitle}>{c.title || 'Untitled Concept'}</Text>
                </View>
                <Text style={styles.conceptDesc}>{c.description || ''}</Text>
                <View style={styles.rationaleBlock}>
                  <Text style={styles.rationaleText}>{c.rationale || ''}</Text>
                </View>
              </View>
            </View>

            {/* Colors */}
            {colorsArr.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>Color Palette</Text>
                <View style={styles.swatchList}>
                  {colorsArr.map((cl: any, i: number) => (
                    <View key={i} style={styles.swatchItem}>
                      <View style={{ ...styles.swatchBox, backgroundColor: cl.hex }} />
                      <Text style={styles.swatchHex}>{String(cl.hex || '').toUpperCase()}</Text>
                      <Text style={styles.swatchRole}>{cl.role || ''}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Typography */}
            {typo.display ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>Typography Pairing</Text>
                <View style={styles.typoPair}>
                  <View style={styles.typoItem}>
                    <Text style={styles.typoLabel}>Display</Text>
                    <Text style={styles.typoName}>{typo.display}</Text>
                  </View>
                  <View style={styles.typoItem}>
                    <Text style={styles.typoLabel}>Body</Text>
                    <Text style={{ ...styles.typoName, fontWeight: 'normal', fontSize: '18pt' }}>{typo.body || 'System Default'}</Text>
                  </View>
                </View>
              </View>
            ) : null}

            <Footer />
          </Page>
        );
      })}
    </Document>
  );
}
