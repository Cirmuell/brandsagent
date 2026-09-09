import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';
import { resolvePdfFont } from '@/utils/pdfUtils';

export interface ProposalContent {
  title: string;
  preparedFor: string;
  clientCompany: string;
  proposalNumber: string;
  date: string;
  introduction: string;
  services: Array<{ name: string; description: string }>;
  processSteps: Array<{ name: string; description: string }>;
  showProcess: boolean;
  lineItems: Array<{ name: string; amount: string }>;
  currency: string;
  paymentTerms: string;
  contactEmail: string;
  contactPhone: string;
  contactWebsite: string;
  yourCompanyName: string;
}

export interface ProposalBrand {
  brandName: string;
  palette: Array<{ hex: string; name: string; role: string }>;
  typography?: {
    display?: string;
    body?: string;
    display_weight?: string;
    body_weight?: string;
  };
  logoUrl?: string;
}

interface ProposalPdfDocProps {
  content: ProposalContent;
  brand: ProposalBrand;
}

const luminance = (hex: string): number => {
  const h = String(hex || '#000000').replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const [r, g, b] = [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ].map(v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
};

export function ProposalPdfDoc({ content, brand }: ProposalPdfDocProps) {
  const palette = Array.isArray(brand.palette) ? brand.palette.filter(c => c && c.hex) : [];

  const findColor = (regex: RegExp, fallbackIdx: number): string => {
    return palette.find(c => regex.test(c.role || ''))?.hex
      || palette[fallbackIdx]?.hex
      || (fallbackIdx === 0 ? '#1a1a2e' : fallbackIdx === 1 ? '#16213e' : '#e94560');
  };

  const primaryHex = findColor(/primary/i, 0);
  const secondaryHex = findColor(/secondary/i, 1);
  const accentHex = findColor(/accent/i, 2);

  // Compute darkest for back cover
  const sorted = [...palette].sort((a, b) => luminance(a.hex) - luminance(b.hex));
  const darkestHex = sorted[0]?.hex || '#0a0a0a';
  const lightestHex = sorted[sorted.length - 1]?.hex || '#ffffff';
  const darkCoverBg = luminance(darkestHex) < 0.08 ? darkestHex : '#0a0a0a';

  const onPrimary = luminance(primaryHex) > 0.3 ? '#0a0a0a' : '#ffffff';

  const displayFont = resolvePdfFont(brand.typography?.display);
  const bodyFont = resolvePdfFont(brand.typography?.body);

  const parsedTotal = content.lineItems.reduce((sum, item) => {
    return sum + (parseFloat(String(item.amount).replace(/[^0-9.-]/g, '')) || 0);
  }, 0);

  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cur = content.currency || '$';

  const innerPageCount = 1 /* intro */ + 1 /* services */ + (content.showProcess ? 1 : 0) + 1 /* pricing */ + 1 /* terms */;
  const totalPages = 1 /* cover */ + 1 /* toc */ + innerPageCount + 1 /* back */;
  const pn = (n: number) => `${String(n).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;

  const DIVIDER = '#ebebeb';
  const MUTED = '#888888';
  const DARK = '#0a0a0a';
  const BODY_COLOR = '#3d3d3d';

  const s = StyleSheet.create({
    /* ── Page shells ── */
    coverPage: { backgroundColor: primaryHex, flexDirection: 'column' },
    whitePage: { backgroundColor: '#ffffff', flexDirection: 'column' },
    backPage: { backgroundColor: darkCoverBg, flexDirection: 'column' },

    /* ── Cover layout ── */
    coverWrap: { flex: 1, padding: '56pt 64pt', flexDirection: 'column', justifyContent: 'space-between' },
    coverTag: { fontSize: '7pt', letterSpacing: '4pt', textTransform: 'uppercase', color: onPrimary, opacity: 0.55, marginBottom: '40pt' },
    coverRule: { width: '40pt', height: '2.5pt', backgroundColor: onPrimary, opacity: 0.35, marginBottom: '24pt' },
    coverBrandName: { fontFamily: displayFont, fontSize: '54pt', fontWeight: 'bold', color: onPrimary, lineHeight: 0.92, marginBottom: '12pt', letterSpacing: '-1pt' },
    coverProposalWord: { fontFamily: bodyFont, fontSize: '15pt', color: onPrimary, opacity: 0.7, fontWeight: 'normal', marginBottom: '48pt' },
    coverClientBox: {
      backgroundColor: onPrimary === '#ffffff' ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.07)',
      padding: '20pt 24pt',
    },
    coverClientRow: { flexDirection: 'row', gap: '0pt' },
    coverClientCell: { flex: 1 },
    coverClientLabel: { fontSize: '6.5pt', letterSpacing: '2pt', textTransform: 'uppercase', color: onPrimary, opacity: 0.5, marginBottom: '4pt' },
    coverClientValue: { fontFamily: displayFont, fontSize: '11pt', fontWeight: 'bold', color: onPrimary },
    coverClientSub: { fontFamily: bodyFont, fontSize: '8.5pt', color: onPrimary, opacity: 0.6, marginTop: '2pt' },
    coverFooterRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: '16pt',
      paddingTop: '12pt',
      borderTopWidth: 0.5,
      borderTopColor: onPrimary,
      borderTopStyle: 'solid',
      opacity: 0.3,
    },
    coverFooterText: { fontSize: '7pt', color: onPrimary, letterSpacing: '0.5pt' },

    /* ── Inner page chrome ── */
    pagePad: { padding: '48pt 64pt 56pt 64pt', flex: 1, flexDirection: 'column' },
    pageHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '28pt',
      paddingBottom: '10pt',
      borderBottomWidth: 1,
      borderBottomColor: DIVIDER,
      borderBottomStyle: 'solid',
    },
    pageHeaderBrand: { fontFamily: displayFont, fontSize: '9pt', fontWeight: 'bold', color: primaryHex, letterSpacing: '0.5pt' },
    pageHeaderLabel: { fontSize: '7pt', letterSpacing: '2pt', textTransform: 'uppercase', color: MUTED },

    /* ── Section heading pattern ── */
    eyebrow: { fontSize: '6.5pt', letterSpacing: '3pt', textTransform: 'uppercase', color: primaryHex, fontWeight: 'bold', marginBottom: '8pt' },
    sectionH: { fontFamily: displayFont, fontSize: '26pt', fontWeight: 'bold', color: DARK, lineHeight: 1.1, marginBottom: '16pt' },
    sectionBody: { fontFamily: bodyFont, fontSize: '10pt', lineHeight: 1.7, color: BODY_COLOR, maxWidth: '380pt' },
    accentBar: { width: '28pt', height: '3pt', backgroundColor: primaryHex, marginBottom: '16pt' },

    /* ── TOC ── */
    tocRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: '8pt',
      borderBottomWidth: 0.5,
      borderBottomColor: DIVIDER,
      borderBottomStyle: 'solid',
    },
    tocNum: { fontSize: '7pt', letterSpacing: '1.5pt', color: primaryHex, fontWeight: 'bold', width: '22pt' },
    tocLabel: { flex: 1, fontFamily: displayFont, fontSize: '11.5pt', fontWeight: 'bold', color: DARK },
    tocDots: { flex: 1, height: '0.5pt', backgroundColor: '#dddddd', marginHorizontal: '8pt' },
    tocPage: { fontSize: '8pt', color: MUTED, width: '18pt', textAlign: 'right' },

    /* ── Service items ── */
    serviceRow: {
      flexDirection: 'row',
      paddingBottom: '16pt',
      marginBottom: '16pt',
      borderBottomWidth: 0.5,
      borderBottomColor: DIVIDER,
      borderBottomStyle: 'solid',
      alignItems: 'flex-start',
    },
    serviceNum: { fontFamily: displayFont, fontSize: '24pt', fontWeight: 'bold', color: primaryHex, opacity: 0.2, width: '40pt', lineHeight: 1 },
    serviceName: { fontFamily: displayFont, fontSize: '12.5pt', fontWeight: 'bold', color: DARK, marginBottom: '4pt' },
    serviceDesc: { fontFamily: bodyFont, fontSize: '9.5pt', lineHeight: 1.6, color: BODY_COLOR },

    /* ── Process ── */
    processGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: '12pt' },
    processCard: { width: '215pt', padding: '18pt', backgroundColor: '#f7f7f7' },
    processNum: { fontFamily: displayFont, fontSize: '30pt', fontWeight: 'bold', color: primaryHex, lineHeight: 1, marginBottom: '10pt' },
    processLine: { width: '20pt', height: '2pt', backgroundColor: primaryHex, marginBottom: '10pt' },
    processName: { fontFamily: displayFont, fontSize: '11pt', fontWeight: 'bold', color: DARK, marginBottom: '5pt' },
    processDesc: { fontFamily: bodyFont, fontSize: '9pt', lineHeight: 1.55, color: BODY_COLOR },

    /* ── Pricing table ── */
    tableHeader: { flexDirection: 'row', backgroundColor: primaryHex, padding: '9pt 16pt' },
    tableHeaderTxt: { fontSize: '7pt', letterSpacing: '1.5pt', textTransform: 'uppercase', color: onPrimary, fontWeight: 'bold' },
    tableRow: {
      flexDirection: 'row',
      padding: '9pt 16pt',
      borderBottomWidth: 0.5,
      borderBottomColor: DIVIDER,
      borderBottomStyle: 'solid',
      alignItems: 'center',
    },
    tableRowAlt: { backgroundColor: '#fafafa' },
    tableName: { flex: 1, fontFamily: bodyFont, fontSize: '10pt', color: '#222222' },
    tableAmt: { width: '72pt', textAlign: 'right', fontFamily: bodyFont, fontSize: '10pt', color: '#222222', fontWeight: 'bold' },
    totalRow: { flexDirection: 'row', padding: '11pt 16pt', backgroundColor: '#f2f2f2', alignItems: 'center' },
    totalLabel: { flex: 1, fontFamily: displayFont, fontSize: '11pt', fontWeight: 'bold', color: DARK, letterSpacing: '0.3pt' },
    totalAmt: { width: '72pt', textAlign: 'right', fontFamily: displayFont, fontSize: '14pt', fontWeight: 'bold', color: primaryHex },
    payNote: {
      marginTop: '14pt',
      padding: '11pt 14pt',
      backgroundColor: '#f9f9f9',
      borderLeftWidth: 3,
      borderLeftColor: accentHex,
      borderLeftStyle: 'solid',
    },
    payNoteLabel: { fontFamily: displayFont, fontSize: '8pt', fontWeight: 'bold', color: DARK, marginBottom: '3pt' },
    payNoteText: { fontFamily: bodyFont, fontSize: '9pt', lineHeight: 1.55, color: BODY_COLOR },

    /* ── Terms ── */
    termRow: { flexDirection: 'row', marginBottom: '14pt', alignItems: 'flex-start' },
    termBadge: { width: '20pt', height: '20pt', backgroundColor: primaryHex, alignItems: 'center', justifyContent: 'center', marginRight: '12pt', flexShrink: 0 },
    termBadgeText: { fontSize: '7.5pt', fontWeight: 'bold', color: onPrimary },
    termTitle: { fontFamily: displayFont, fontSize: '10.5pt', fontWeight: 'bold', color: DARK, marginBottom: '3pt' },
    termBody: { fontFamily: bodyFont, fontSize: '9pt', lineHeight: 1.55, color: BODY_COLOR },

    /* ── Signature ── */
    signRow: { flexDirection: 'row', gap: '24pt', marginTop: '28pt' },
    signCol: { flex: 1 },
    signLine: { borderBottomWidth: 0.75, borderBottomColor: '#bbbbbb', borderBottomStyle: 'solid', height: '28pt', marginBottom: '6pt' },
    signLabel: { fontSize: '7pt', letterSpacing: '1.5pt', textTransform: 'uppercase', color: MUTED },

    /* ── Back cover ── */
    backWrap: { flex: 1, padding: '56pt 64pt', flexDirection: 'column', justifyContent: 'space-between' },
    backStripe: { flexDirection: 'row', gap: '4pt' },
    backBrand: { fontFamily: displayFont, fontSize: '30pt', fontWeight: 'bold', color: '#ffffff', opacity: 0.9 },
    backSub: { fontFamily: bodyFont, fontSize: '11pt', color: '#ffffff', opacity: 0.4, marginTop: '6pt' },
    backBar: { width: '44pt', height: '3pt', backgroundColor: primaryHex, marginTop: '14pt' },
    backDivider: { height: '0.5pt', backgroundColor: '#ffffff', opacity: 0.1, marginBottom: '18pt' },
    backContact: { fontFamily: bodyFont, fontSize: '8.5pt', color: '#ffffff', opacity: 0.5, lineHeight: 1.7 },

    /* ── Shared footer ── */
    footer: {
      position: 'absolute',
      bottom: '20pt',
      left: '64pt',
      right: '64pt',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    footerText: { fontFamily: bodyFont, fontSize: '6.5pt', color: '#bbbbbb', letterSpacing: '0.5pt' },
    footerRule: { flex: 1, height: '0.5pt', backgroundColor: DIVIDER, marginHorizontal: '10pt' },
  });

  const TOC_ITEMS = [
    { num: '01', label: 'Introduction', page: '03' },
    { num: '02', label: 'Services & Scope', page: '04' },
    ...(content.showProcess ? [{ num: '03', label: 'Our Process', page: '05' }] : []),
    { num: content.showProcess ? '04' : '03', label: 'Investment', page: content.showProcess ? '06' : '05' },
    { num: content.showProcess ? '05' : '04', label: 'Terms & Conditions', page: content.showProcess ? '07' : '06' },
  ];

  const TERMS = [
    { title: 'Copyright & Ownership', body: 'Upon receipt of full payment, all agreed deliverables and intellectual property created for this project will be transferred to the client in full.' },
    { title: 'Payment Schedule', body: 'A 50% deposit is required to commence work. The remaining balance is due upon project completion and prior to delivery of final files.' },
    { title: 'Revisions & Feedback', body: 'This proposal includes up to three rounds of revisions per deliverable. Additional revisions will be billed at the standard hourly rate.' },
    { title: 'Cancellation Policy', body: 'Either party may cancel this agreement with 14 days written notice. All work completed to date will be invoiced at the agreed rate.' },
  ];

  const ContactLine = () => {
    const parts = [content.contactEmail, content.contactPhone, content.contactWebsite].filter(Boolean);
    return parts.length > 0 ? <Text style={s.backContact}>{parts.join('  ·  ')}</Text> : null;
  };

  return (
    <Document>

      {/* ─────────────────────── COVER ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.coverPage}>
        <View style={s.coverWrap}>

          {/* Logotype / brand tag */}
          <View>
            {brand.logoUrl ? (
              <Image
                src={brand.logoUrl}
                style={{ width: '72pt', height: '36pt', objectFit: 'contain', objectPositionX: 0 }}
              />
            ) : (
              <Text style={s.coverTag}>{content.yourCompanyName || brand.brandName}</Text>
            )}
          </View>

          {/* Hero text */}
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <View style={s.coverRule} />
            <Text style={s.coverBrandName}>{brand.brandName}</Text>
            <Text style={s.coverProposalWord}>{content.title || 'Brand Identity Proposal'}</Text>
          </View>

          {/* Client block */}
          <View>
            <View style={s.coverClientBox}>
              <View style={s.coverClientRow}>
                <View style={s.coverClientCell}>
                  <Text style={s.coverClientLabel}>Prepared for</Text>
                  <Text style={s.coverClientValue}>{content.preparedFor || 'Client Name'}</Text>
                  {content.clientCompany ? <Text style={s.coverClientSub}>{content.clientCompany}</Text> : null}
                </View>
                <View style={s.coverClientCell}>
                  <Text style={s.coverClientLabel}>Proposal No.</Text>
                  <Text style={s.coverClientValue}>{content.proposalNumber || 'PRO-001'}</Text>
                </View>
                <View style={s.coverClientCell}>
                  <Text style={s.coverClientLabel}>Date</Text>
                  <Text style={s.coverClientValue}>{content.date}</Text>
                </View>
              </View>
            </View>
            <View style={s.coverFooterRow}>
              <Text style={s.coverFooterText}>{content.contactEmail}</Text>
              <Text style={s.coverFooterText}>{content.contactWebsite}</Text>
              <Text style={s.coverFooterText}>{content.contactPhone}</Text>
            </View>
          </View>
        </View>
      </Page>

      {/* ─────────────────────── TABLE OF CONTENTS ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.whitePage}>
        <View style={s.pagePad}>
          <View style={s.pageHeader}>
            <Text style={s.pageHeaderBrand}>{brand.brandName}</Text>
            <Text style={s.pageHeaderLabel}>Table of Contents</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: '48pt', flex: 1, alignItems: 'flex-start' }}>
            {/* TOC list */}
            <View style={{ flex: 1 }}>
              <View style={s.accentBar} />
              <Text style={s.eyebrow}>Navigation</Text>
              <Text style={{ ...s.sectionH, fontSize: '20pt', marginBottom: '24pt' }}>What's Inside</Text>
              {TOC_ITEMS.map(item => (
                <View key={item.num} style={s.tocRow}>
                  <Text style={s.tocNum}>{item.num}</Text>
                  <Text style={s.tocLabel}>{item.label}</Text>
                  <View style={s.tocDots} />
                  <Text style={s.tocPage}>{item.page}</Text>
                </View>
              ))}
            </View>

            {/* Brand sidebar */}
            <View style={{ width: '148pt', backgroundColor: primaryHex, padding: '24pt', alignSelf: 'stretch', justifyContent: 'flex-end' }}>
              <Text style={{ fontSize: '7pt', letterSpacing: '2pt', textTransform: 'uppercase', color: onPrimary, opacity: 0.6, marginBottom: '10pt' }}>Prepared by</Text>
              <Text style={{ fontFamily: displayFont, fontSize: '13pt', fontWeight: 'bold', color: onPrimary, lineHeight: 1.3 }}>
                {content.yourCompanyName || brand.brandName}
              </Text>
              <View style={{ height: '2pt', width: '28pt', backgroundColor: onPrimary, opacity: 0.4, marginTop: '10pt' }} />
            </View>
          </View>
        </View>
        <View style={s.footer}>
          <Text style={s.footerText}>{brand.brandName} — {content.title}</Text>
          <View style={s.footerRule} />
          <Text style={s.footerText}>{pn(2, totalPages)}</Text>
        </View>
      </Page>

      {/* ─────────────────────── INTRODUCTION ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.whitePage}>
        <View style={s.pagePad}>
          <View style={s.pageHeader}>
            <Text style={s.pageHeaderBrand}>{brand.brandName}</Text>
            <Text style={s.pageHeaderLabel}>01 — Introduction</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: '40pt', flex: 1 }}>
            <View style={{ flex: 1 }}>
              <View style={s.accentBar} />
              <Text style={s.eyebrow}>About This Proposal</Text>
              <Text style={s.sectionH}>Let's create something great.</Text>
              <Text style={s.sectionBody}>
                {content.introduction || `We are excited to present this proposal and share how we can bring your brand vision to life. Our team brings a unique combination of creative excellence and strategic thinking to every project.`}
              </Text>

              {/* Key meta row */}
              <View style={{ flexDirection: 'row', marginTop: '28pt', gap: '20pt', paddingTop: '20pt', borderTopWidth: 0.5, borderTopColor: DIVIDER, borderTopStyle: 'solid' }}>
                {[
                  { label: 'Client', value: content.preparedFor || '—' },
                  { label: 'Project', value: content.title },
                  { label: 'Date', value: content.date },
                ].map(meta => (
                  <View key={meta.label} style={{ flex: 1 }}>
                    <Text style={{ fontSize: '6.5pt', letterSpacing: '2pt', textTransform: 'uppercase', color: MUTED, marginBottom: '4pt' }}>{meta.label}</Text>
                    <Text style={{ fontFamily: displayFont, fontSize: '10pt', fontWeight: 'bold', color: DARK }}>{meta.value}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Right accent line */}
            <View style={{ width: '3pt', backgroundColor: primaryHex, opacity: 0.12, alignSelf: 'stretch' }} />
          </View>
        </View>
        <View style={s.footer}>
          <Text style={s.footerText}>{brand.brandName} — {content.title}</Text>
          <View style={s.footerRule} />
          <Text style={s.footerText}>{pn(3, totalPages)}</Text>
        </View>
      </Page>

      {/* ─────────────────────── SERVICES ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.whitePage}>
        <View style={s.pagePad}>
          <View style={s.pageHeader}>
            <Text style={s.pageHeaderBrand}>{brand.brandName}</Text>
            <Text style={s.pageHeaderLabel}>02 — Services & Scope</Text>
          </View>

          <View style={s.accentBar} />
          <Text style={s.eyebrow}>What We Offer</Text>
          <Text style={{ ...s.sectionH, marginBottom: '20pt' }}>Scope of Work</Text>

          {content.services.filter(sv => sv.name).map((service, idx) => (
            <View key={idx} style={s.serviceRow}>
              <Text style={s.serviceNum}>{String(idx + 1).padStart(2, '0')}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.serviceName}>{service.name}</Text>
                {service.description ? <Text style={s.serviceDesc}>{service.description}</Text> : null}
              </View>
            </View>
          ))}
        </View>
        <View style={s.footer}>
          <Text style={s.footerText}>{brand.brandName} — {content.title}</Text>
          <View style={s.footerRule} />
          <Text style={s.footerText}>{pn(4, totalPages)}</Text>
        </View>
      </Page>

      {/* ─────────────────────── PROCESS (optional) ─────────────────────── */}
      {content.showProcess && (
        <Page size="A4" orientation="portrait" style={s.whitePage}>
          <View style={s.pagePad}>
            <View style={s.pageHeader}>
              <Text style={s.pageHeaderBrand}>{brand.brandName}</Text>
              <Text style={s.pageHeaderLabel}>03 — Our Process</Text>
            </View>

            <View style={s.accentBar} />
            <Text style={s.eyebrow}>How We Work</Text>
            <Text style={{ ...s.sectionH, marginBottom: '24pt' }}>Our Approach</Text>

            <View style={s.processGrid}>
              {content.processSteps.filter(st => st.name).map((step, idx) => (
                <View key={idx} style={s.processCard}>
                  <Text style={s.processNum}>{String(idx + 1).padStart(2, '0')}</Text>
                  <View style={s.processLine} />
                  <Text style={s.processName}>{step.name}</Text>
                  {step.description ? <Text style={s.processDesc}>{step.description}</Text> : null}
                </View>
              ))}
            </View>
          </View>
          <View style={s.footer}>
            <Text style={s.footerText}>{brand.brandName} — {content.title}</Text>
            <View style={s.footerRule} />
            <Text style={s.footerText}>{pn(5, totalPages)}</Text>
          </View>
        </Page>
      )}

      {/* ─────────────────────── INVESTMENT ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.whitePage}>
        <View style={s.pagePad}>
          <View style={s.pageHeader}>
            <Text style={s.pageHeaderBrand}>{brand.brandName}</Text>
            <Text style={s.pageHeaderLabel}>{content.showProcess ? '04' : '03'} — Investment</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '20pt' }}>
            <View>
              <View style={s.accentBar} />
              <Text style={s.eyebrow}>Pricing</Text>
              <Text style={{ ...s.sectionH, marginBottom: '0pt' }}>Your Investment</Text>
            </View>
            <Text style={{ fontFamily: bodyFont, fontSize: '8pt', color: MUTED, fontStyle: 'italic' }}>All amounts in {cur}</Text>
          </View>

          {/* Table */}
          <View style={s.tableHeader}>
            <Text style={{ ...s.tableHeaderTxt, flex: 1 }}>Item / Deliverable</Text>
            <Text style={{ ...s.tableHeaderTxt, width: '72pt', textAlign: 'right' }}>Amount</Text>
          </View>

          {content.lineItems.filter(li => li.name).map((item, idx) => (
            <View key={idx} style={[s.tableRow, idx % 2 === 1 ? s.tableRowAlt : {}]}>
              <Text style={s.tableName}>{item.name}</Text>
              <Text style={s.tableAmt}>{cur}{item.amount}</Text>
            </View>
          ))}

          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Total Investment</Text>
            <Text style={s.totalAmt}>{cur}{fmt(parsedTotal)}</Text>
          </View>

          {content.paymentTerms ? (
            <View style={s.payNote}>
              <Text style={s.payNoteLabel}>Payment Terms</Text>
              <Text style={s.payNoteText}>{content.paymentTerms}</Text>
            </View>
          ) : null}
        </View>
        <View style={s.footer}>
          <Text style={s.footerText}>{brand.brandName} — {content.title}</Text>
          <View style={s.footerRule} />
          <Text style={s.footerText}>{pn(content.showProcess ? 6 : 5, totalPages)}</Text>
        </View>
      </Page>

      {/* ─────────────────────── TERMS & SIGNATURE ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.whitePage}>
        <View style={s.pagePad}>
          <View style={s.pageHeader}>
            <Text style={s.pageHeaderBrand}>{brand.brandName}</Text>
            <Text style={s.pageHeaderLabel}>{content.showProcess ? '05' : '04'} — Terms & Conditions</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: '36pt', flex: 1, alignItems: 'flex-start' }}>
            {/* Terms list */}
            <View style={{ flex: 1 }}>
              <View style={s.accentBar} />
              <Text style={s.eyebrow}>Agreement</Text>
              <Text style={{ ...s.sectionH, fontSize: '20pt', marginBottom: '20pt' }}>Terms & Conditions</Text>
              {TERMS.map((term, idx) => (
                <View key={idx} style={s.termRow}>
                  <View style={s.termBadge}>
                    <Text style={s.termBadgeText}>{String(idx + 1).padStart(2, '0')}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.termTitle}>{term.title}</Text>
                    <Text style={s.termBody}>{term.body}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Right sidebar */}
            <View style={{ width: '156pt', gap: '12pt' }}>
              <View style={{ backgroundColor: '#f7f7f7', padding: '18pt' }}>
                <Text style={{ fontSize: '6.5pt', letterSpacing: '2pt', textTransform: 'uppercase', color: MUTED, marginBottom: '8pt' }}>Proposal Valid Until</Text>
                <Text style={{ fontFamily: displayFont, fontSize: '12pt', fontWeight: 'bold', color: primaryHex }}>{content.date}</Text>
              </View>
              <View style={{ backgroundColor: primaryHex, padding: '18pt' }}>
                <Text style={{ fontSize: '6.5pt', letterSpacing: '2pt', textTransform: 'uppercase', color: onPrimary, opacity: 0.7, marginBottom: '6pt' }}>Proposal Total</Text>
                <Text style={{ fontFamily: displayFont, fontSize: '17pt', fontWeight: 'bold', color: onPrimary }}>{cur}{fmt(parsedTotal)}</Text>
              </View>
            </View>
          </View>

          {/* Signature row */}
          <View style={s.signRow}>
            {['Client Signature', 'Client Name & Date', 'Authorized Signature'].map(label => (
              <View key={label} style={s.signCol}>
                <View style={s.signLine} />
                <Text style={s.signLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={s.footer}>
          <Text style={s.footerText}>{brand.brandName} — {content.title}</Text>
          <View style={s.footerRule} />
          <Text style={s.footerText}>{pn(content.showProcess ? 7 : 6, totalPages)}</Text>
        </View>
      </Page>

      {/* ─────────────────────── BACK COVER ─────────────────────── */}
      <Page size="A4" orientation="portrait" style={s.backPage}>
        <View style={s.backWrap}>
          {/* Accent stripes */}
          <View style={s.backStripe}>
            <View style={{ flex: 3, height: '3.5pt', backgroundColor: primaryHex }} />
            <View style={{ flex: 1, height: '3.5pt', backgroundColor: accentHex }} />
          </View>

          {/* Brand center */}
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={s.backBrand}>{brand.brandName}</Text>
            <Text style={s.backSub}>{content.title}</Text>
            <View style={s.backBar} />
          </View>

          {/* Contact footer */}
          <View>
            <View style={s.backDivider} />
            <ContactLine />
          </View>
        </View>
      </Page>

    </Document>
  );
}
