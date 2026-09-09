import {
  Document, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, PageBreak, BorderStyle,
  ShadingType, VerticalAlign, ITableBordersOptions,
} from 'docx';
import type { ProposalContent, ProposalBrand } from './ProposalPdfDoc';

// ─── helpers ───────────────────────────────────────────────────────────────────

const cleanHex = (hex?: string): string => {
  if (!hex) return '111111';
  const h = hex.replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '0');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return full.toUpperCase();
};

const luminance = (hex: string): number => {
  const h = cleanHex(hex);
  const [r, g, b] = [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ].map(v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
};

const onColor = (hex: string): string => luminance(hex) > 0.35 ? '0A0A0A' : 'FFFFFF';

const pageBreak = (): Paragraph => new Paragraph({ children: [new PageBreak()] });

const divider = (color = 'DDDDDD'): Paragraph =>
  new Paragraph({
    spacing: { before: 200, after: 200 },
    border: { bottom: { color, space: 1, style: BorderStyle.SINGLE, size: 4 } },
    children: [],
  });

const NO_BORDERS: ITableBordersOptions = {
  top:    { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left:   { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right:  { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical:   { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const LIGHT_BORDERS: ITableBordersOptions = {
  top:    { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
  left:   { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
  right:  { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
  insideVertical:   { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
};

// ─── branded paragraph builders ───────────────────────────────────────────────

const sectionHeader = (num: string, title: string, primaryHex: string): Paragraph => {
  const bg = cleanHex(primaryHex);
  const fg = onColor(primaryHex);
  return new Paragraph({
    spacing: { before: 480, after: 0 },
    shading: { type: ShadingType.SOLID, fill: bg, color: bg },
    children: [
      new TextRun({ text: `  ${num}  `, color: fg, bold: true, size: 14 }),
      new TextRun({ text: `  ${title.toUpperCase()}`, color: fg, bold: true, size: 26, characterSpacing: 80 }),
    ],
  });
};

const sectionRule = (): Paragraph =>
  new Paragraph({
    spacing: { before: 0, after: 240 },
    border: { bottom: { color: 'E8E8E8', space: 1, style: BorderStyle.SINGLE, size: 6 } },
    children: [],
  });

const subHeading = (text: string, primaryHex: string): Paragraph =>
  new Paragraph({
    spacing: { before: 280, after: 80 },
    border: { left: { color: cleanHex(primaryHex), space: 8, style: BorderStyle.SINGLE, size: 12 } },
    children: [
      new TextRun({ text: text.toUpperCase(), bold: true, size: 20, color: '0A0A0A', characterSpacing: 40 }),
    ],
  });

const eyebrow = (text: string, primaryHex: string): Paragraph =>
  new Paragraph({
    spacing: { before: 120, after: 40 },
    children: [
      new TextRun({ text: text.toUpperCase(), size: 16, bold: true, color: cleanHex(primaryHex), characterSpacing: 80 }),
    ],
  });

const body = (text: string, opts?: { italic?: boolean; color?: string; size?: number; after?: number }): Paragraph =>
  new Paragraph({
    spacing: { before: 60, after: opts?.after ?? 160 },
    children: [
      new TextRun({
        text,
        size: opts?.size ?? 21,
        italics: opts?.italic,
        color: opts?.color ?? '444444',
      }),
    ],
  });

const labelValue = (label: string, value: string, primaryHex: string): Paragraph =>
  new Paragraph({
    spacing: { before: 60, after: 60 },
    children: [
      new TextRun({ text: `${label}: `, bold: true, size: 18, color: cleanHex(primaryHex), characterSpacing: 40 }),
      new TextRun({ text: value, size: 20, color: '333333' }),
    ],
  });

const signatureLine = (label: string): Table =>
  new Table({
    borders: NO_BORDERS,
    width: { size: 3000, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: {
              ...NO_BORDERS,
              bottom: { style: BorderStyle.SINGLE, size: 6, color: 'AAAAAA' },
            },
            children: [new Paragraph({ spacing: { before: 480, after: 0 }, children: [] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: NO_BORDERS,
            children: [
              new Paragraph({
                spacing: { before: 80, after: 0 },
                children: [new TextRun({ text: label.toUpperCase(), size: 15, bold: true, color: '999999', characterSpacing: 60 })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

// ─── main generator ────────────────────────────────────────────────────────────

export const generateProposalDocx = (
  content: ProposalContent,
  brand: ProposalBrand
): Document => {
  const palette = Array.isArray(brand.palette) ? brand.palette.filter(c => c?.hex) : [];

  const findColor = (regex: RegExp, fallbackIdx: number, def: string): string =>
    palette.find(c => regex.test(c.role || ''))?.hex
    || palette[fallbackIdx]?.hex
    || def;

  const primaryHex = findColor(/primary/i, 0, '#1a1a2e');
  const accentHex = findColor(/accent/i, 2, '#e94560');
  const primaryClean = cleanHex(primaryHex);
  const onPrimary = onColor(primaryHex);

  const cur = content.currency || '$';
  const total = content.lineItems.reduce((sum, item) => {
    return sum + (parseFloat(String(item.amount).replace(/[^0-9.-]/g, '')) || 0);
  }, 0);
  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const children: (Paragraph | Table)[] = [];

  // ══════════════════════════════════════════════════════════
  // COVER PAGE
  // ══════════════════════════════════════════════════════════

  // Accent stripe
  children.push(new Paragraph({
    spacing: { before: 0, after: 0 },
    shading: { type: ShadingType.SOLID, fill: primaryClean, color: primaryClean },
    children: [new TextRun({ text: '     ', size: 8 })],
  }));

  // Big spacer
  children.push(new Paragraph({ spacing: { before: 600, after: 0 }, children: [] }));

  // Eyebrow
  children.push(new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 0, after: 80 },
    children: [
      new TextRun({ text: (content.yourCompanyName || brand.brandName).toUpperCase(), size: 17, bold: true, color: primaryClean, characterSpacing: 100 }),
    ],
  }));

  // Brand name large
  children.push(new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 80, after: 60 },
    children: [
      new TextRun({ text: brand.brandName, size: 96, bold: true, color: '0A0A0A' }),
    ],
  }));

  // Proposal subtitle
  children.push(new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 0, after: 40 },
    children: [
      new TextRun({ text: content.title || 'Brand Identity Proposal', size: 26, italics: false, color: '666666' }),
    ],
  }));

  // Rule
  children.push(divider(primaryClean));

  // Client info table
  const metaCells = [
    { label: 'Prepared For', value: `${content.preparedFor || '—'}${content.clientCompany ? `  ·  ${content.clientCompany}` : ''}` },
    { label: 'Proposal No.', value: content.proposalNumber || 'PRO-001' },
    { label: 'Date', value: content.date },
  ];

  children.push(new Table({
    borders: NO_BORDERS,
    width: { size: 9000, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: metaCells.map(cell =>
          new TableCell({
            width: { size: 3000, type: WidthType.DXA },
            borders: {
              ...NO_BORDERS,
              top: { style: BorderStyle.SINGLE, size: 8, color: primaryClean },
            },
            children: [
              new Paragraph({
                spacing: { before: 80, after: 20 },
                children: [new TextRun({ text: cell.label.toUpperCase(), size: 14, bold: true, color: '999999', characterSpacing: 60 })],
              }),
              new Paragraph({
                children: [new TextRun({ text: cell.value, size: 22, bold: true, color: '0A0A0A' })],
              }),
            ],
          })
        ),
      }),
    ],
  }));

  // Contact footer
  const contactParts = [content.contactEmail, content.contactPhone, content.contactWebsite].filter(Boolean);
  if (contactParts.length) {
    children.push(new Paragraph({
      spacing: { before: 400, after: 0 },
      children: [new TextRun({ text: contactParts.join('  ·  '), size: 17, color: 'AAAAAA' })],
    }));
  }

  children.push(pageBreak());

  // ══════════════════════════════════════════════════════════
  // TABLE OF CONTENTS
  // ══════════════════════════════════════════════════════════
  children.push(sectionHeader('TOC', 'Table of Contents', primaryHex));
  children.push(sectionRule());

  const tocItems = [
    { num: '01', label: 'Introduction' },
    { num: '02', label: 'Services & Scope' },
    ...(content.showProcess ? [{ num: '03', label: 'Our Process' }] : []),
    { num: content.showProcess ? '04' : '03', label: 'Investment & Pricing' },
    { num: content.showProcess ? '05' : '04', label: 'Terms & Conditions' },
  ];

  tocItems.forEach(item => {
    children.push(new Paragraph({
      spacing: { before: 80, after: 80 },
      border: { bottom: { color: 'F0F0F0', space: 1, style: BorderStyle.SINGLE, size: 2 } },
      children: [
        new TextRun({ text: `${item.num}`, size: 17, bold: true, color: primaryClean, characterSpacing: 40 }),
        new TextRun({ text: `     ${item.label}`, size: 22, bold: true, color: '0A0A0A' }),
      ],
    }));
  });

  children.push(pageBreak());

  // ══════════════════════════════════════════════════════════
  // 01. INTRODUCTION
  // ══════════════════════════════════════════════════════════
  children.push(sectionHeader('01', 'Introduction', primaryHex));
  children.push(sectionRule());
  children.push(eyebrow('About This Proposal', primaryHex));
  children.push(new Paragraph({
    spacing: { before: 40, after: 200 },
    children: [new TextRun({ text: "Let's create something great.", size: 40, bold: true, color: '0A0A0A' })],
  }));
  children.push(body(content.introduction || 'We are excited to present this proposal and bring your brand vision to life.'));

  // Key meta table
  const introMetaCells = [
    { label: 'Client', value: content.preparedFor || '—' },
    { label: 'Project', value: content.title },
    { label: 'Date', value: content.date },
  ];

  children.push(new Paragraph({ spacing: { before: 200, after: 0 }, children: [] }));
  children.push(new Table({
    borders: NO_BORDERS,
    width: { size: 9000, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: introMetaCells.map(cell =>
          new TableCell({
            width: { size: 3000, type: WidthType.DXA },
            borders: {
              ...NO_BORDERS,
              top: { style: BorderStyle.SINGLE, size: 4, color: 'E0E0E0' },
            },
            children: [
              new Paragraph({
                spacing: { before: 60, after: 20 },
                children: [new TextRun({ text: cell.label.toUpperCase(), size: 14, bold: true, color: 'AAAAAA', characterSpacing: 60 })],
              }),
              new Paragraph({
                children: [new TextRun({ text: cell.value, size: 20, bold: true, color: '0A0A0A' })],
              }),
            ],
          })
        ),
      }),
    ],
  }));

  children.push(pageBreak());

  // ══════════════════════════════════════════════════════════
  // 02. SERVICES & SCOPE
  // ══════════════════════════════════════════════════════════
  children.push(sectionHeader('02', 'Services & Scope', primaryHex));
  children.push(sectionRule());
  children.push(eyebrow('What We Offer', primaryHex));
  children.push(new Paragraph({
    spacing: { before: 40, after: 200 },
    children: [new TextRun({ text: 'Scope of Work', size: 40, bold: true, color: '0A0A0A' })],
  }));

  content.services.filter(sv => sv.name).forEach((service, idx) => {
    const numStr = String(idx + 1).padStart(2, '0');
    children.push(new Paragraph({
      spacing: { before: 200, after: 40 },
      border: { left: { color: primaryClean, space: 8, style: BorderStyle.SINGLE, size: 16 } },
      children: [
        new TextRun({ text: `  ${numStr}  `, size: 16, bold: true, color: primaryClean }),
        new TextRun({ text: service.name, size: 24, bold: true, color: '0A0A0A' }),
      ],
    }));
    if (service.description) {
      children.push(new Paragraph({
        spacing: { before: 0, after: 160 },
        indent: { left: 260 },
        children: [new TextRun({ text: service.description, size: 20, color: '555555' })],
      }));
    }
    children.push(divider());
  });

  children.push(pageBreak());

  // ══════════════════════════════════════════════════════════
  // 03. OUR PROCESS (optional)
  // ══════════════════════════════════════════════════════════
  if (content.showProcess && content.processSteps.some(s => s.name)) {
    children.push(sectionHeader('03', 'Our Process', primaryHex));
    children.push(sectionRule());
    children.push(eyebrow('How We Work', primaryHex));
    children.push(new Paragraph({
      spacing: { before: 40, after: 200 },
      children: [new TextRun({ text: 'Our Approach', size: 40, bold: true, color: '0A0A0A' })],
    }));

    content.processSteps.filter(st => st.name).forEach((step, idx) => {
      const numStr = String(idx + 1).padStart(2, '0');
      children.push(new Paragraph({
        spacing: { before: 200, after: 40 },
        shading: { type: ShadingType.SOLID, fill: 'F7F7F7', color: 'F7F7F7' },
        children: [
          new TextRun({ text: `  ${numStr}  `, size: 32, bold: true, color: primaryClean }),
          new TextRun({ text: `  ${step.name}`, size: 22, bold: true, color: '0A0A0A' }),
        ],
      }));
      if (step.description) {
        children.push(new Paragraph({
          spacing: { before: 0, after: 120 },
          indent: { left: 260 },
          shading: { type: ShadingType.SOLID, fill: 'F7F7F7', color: 'F7F7F7' },
          children: [new TextRun({ text: step.description, size: 19, color: '666666' })],
        }));
      }
    });

    children.push(pageBreak());
  }

  // ══════════════════════════════════════════════════════════
  // INVESTMENT
  // ══════════════════════════════════════════════════════════
  const investNum = content.showProcess ? '04' : '03';
  children.push(sectionHeader(investNum, 'Investment', primaryHex));
  children.push(sectionRule());
  children.push(eyebrow('Pricing', primaryHex));
  children.push(new Paragraph({
    spacing: { before: 40, after: 200 },
    children: [new TextRun({ text: 'Your Investment', size: 40, bold: true, color: '0A0A0A' })],
  }));

  // Header row
  const pricingRows: TableRow[] = [
    new TableRow({
      children: [
        new TableCell({
          width: { size: 7000, type: WidthType.DXA },
          shading: { type: ShadingType.SOLID, fill: primaryClean, color: primaryClean },
          children: [
            new Paragraph({
              spacing: { before: 80, after: 80 },
              children: [new TextRun({ text: 'ITEM / DELIVERABLE', size: 17, bold: true, color: onPrimary, characterSpacing: 60 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 2000, type: WidthType.DXA },
          shading: { type: ShadingType.SOLID, fill: primaryClean, color: primaryClean },
          children: [
            new Paragraph({
              spacing: { before: 80, after: 80 },
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: 'AMOUNT', size: 17, bold: true, color: onPrimary, characterSpacing: 60 })],
            }),
          ],
        }),
      ],
    }),
  ];

  // Line items
  content.lineItems.filter(li => li.name).forEach((item, idx) => {
    const rowBg = idx % 2 === 0 ? 'FFFFFF' : 'F9F9F9';
    pricingRows.push(new TableRow({
      children: [
        new TableCell({
          width: { size: 7000, type: WidthType.DXA },
          shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
          verticalAlign: VerticalAlign.CENTER,
          children: [
            new Paragraph({
              spacing: { before: 80, after: 80 },
              children: [new TextRun({ text: item.name, size: 21, color: '222222' })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 2000, type: WidthType.DXA },
          shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
          verticalAlign: VerticalAlign.CENTER,
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 80, after: 80 },
              children: [new TextRun({ text: `${cur}${item.amount}`, size: 21, bold: true, color: '222222' })],
            }),
          ],
        }),
      ],
    }));
  });

  // Total row
  pricingRows.push(new TableRow({
    children: [
      new TableCell({
        width: { size: 7000, type: WidthType.DXA },
        shading: { type: ShadingType.SOLID, fill: 'F2F2F2', color: 'F2F2F2' },
        children: [
          new Paragraph({
            spacing: { before: 100, after: 100 },
            children: [new TextRun({ text: 'TOTAL INVESTMENT', size: 22, bold: true, color: '0A0A0A', characterSpacing: 40 })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 2000, type: WidthType.DXA },
        shading: { type: ShadingType.SOLID, fill: 'F2F2F2', color: 'F2F2F2' },
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 100, after: 100 },
            children: [new TextRun({ text: `${cur}${fmt(total)}`, size: 26, bold: true, color: primaryClean })],
          }),
        ],
      }),
    ],
  }));

  children.push(new Table({
    rows: pricingRows,
    borders: LIGHT_BORDERS,
    width: { size: 9000, type: WidthType.DXA },
  }));

  if (content.paymentTerms) {
    children.push(new Paragraph({
      spacing: { before: 200, after: 80 },
      border: { left: { color: cleanHex(accentHex), space: 8, style: BorderStyle.SINGLE, size: 12 } },
      shading: { type: ShadingType.SOLID, fill: 'F9F9F9', color: 'F9F9F9' },
      children: [
        new TextRun({ text: '  PAYMENT TERMS:  ', size: 17, bold: true, color: '0A0A0A', characterSpacing: 40 }),
        new TextRun({ text: content.paymentTerms, size: 19, color: '555555' }),
      ],
    }));
  }

  children.push(pageBreak());

  // ══════════════════════════════════════════════════════════
  // TERMS & CONDITIONS
  // ══════════════════════════════════════════════════════════
  const termsNum = content.showProcess ? '05' : '04';
  children.push(sectionHeader(termsNum, 'Terms & Conditions', primaryHex));
  children.push(sectionRule());
  children.push(eyebrow('Agreement', primaryHex));
  children.push(new Paragraph({
    spacing: { before: 40, after: 200 },
    children: [new TextRun({ text: 'Terms & Conditions', size: 40, bold: true, color: '0A0A0A' })],
  }));

  const TERMS = [
    { title: 'Copyright & Ownership', body: 'Upon receipt of full payment, all agreed deliverables and intellectual property created for this project will be transferred to the client in full.' },
    { title: 'Payment Schedule', body: 'A 50% deposit is required to commence work. The remaining balance is due upon project completion and prior to delivery of final files.' },
    { title: 'Revisions & Feedback', body: 'This proposal includes up to three rounds of revisions per deliverable. Additional revisions will be billed at the standard hourly rate.' },
    { title: 'Cancellation Policy', body: 'Either party may cancel this agreement with 14 days written notice. All work completed to date will be invoiced at the agreed rate.' },
  ];

  TERMS.forEach((term, idx) => {
    children.push(new Paragraph({
      spacing: { before: 200, after: 40 },
      children: [
        new TextRun({ text: `${String(idx + 1).padStart(2, '0')}  `, size: 16, bold: true, color: primaryClean }),
        new TextRun({ text: term.title, size: 22, bold: true, color: '0A0A0A' }),
      ],
    }));
    children.push(new Paragraph({
      spacing: { before: 0, after: 80 },
      indent: { left: 360 },
      children: [new TextRun({ text: term.body, size: 20, color: '555555' })],
    }));
  });

  children.push(divider());

  // Proposal summary box
  children.push(new Paragraph({
    spacing: { before: 200, after: 0 },
    shading: { type: ShadingType.SOLID, fill: primaryClean, color: primaryClean },
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({ text: '  PROPOSAL TOTAL:  ', size: 18, bold: true, color: onPrimary }),
      new TextRun({ text: `${cur}${fmt(total)}`, size: 32, bold: true, color: onPrimary }),
      new TextRun({ text: `     ·     Valid until: ${content.date}  `, size: 18, color: onPrimary }),
    ],
  }));

  // Signature lines (using a 3-col table)
  children.push(new Paragraph({ spacing: { before: 480, after: 0 }, children: [] }));
  children.push(subHeading('Acceptance & Signature', primaryHex));

  children.push(new Table({
    borders: NO_BORDERS,
    width: { size: 9000, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: [
          ['Client Signature', 'Client Name & Date', 'Authorized Signature'].map(label =>
            new TableCell({
              width: { size: 3000, type: WidthType.DXA },
              borders: { ...NO_BORDERS, bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BBBBBB' } },
              children: [new Paragraph({ spacing: { before: 480, after: 60 }, children: [] })],
            })
          ),
        ].flat(),
      }),
      new TableRow({
        children: ['Client Signature', 'Client Name & Date', 'Authorized Signature'].map(label =>
          new TableCell({
            width: { size: 3000, type: WidthType.DXA },
            borders: NO_BORDERS,
            children: [
              new Paragraph({
                spacing: { before: 80, after: 0 },
                children: [new TextRun({ text: label.toUpperCase(), size: 15, bold: true, color: '999999', characterSpacing: 60 })],
              }),
            ],
          })
        ),
      }),
    ],
  }));

  // ══════════════════════════════════════════════════════════
  // FOOTER / BACK MATTER
  // ══════════════════════════════════════════════════════════
  children.push(divider('0A0A0A'));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 60 },
    children: [new TextRun({ text: brand.brandName.toUpperCase(), size: 22, bold: true, color: '0A0A0A', characterSpacing: 120 })],
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 60 },
    children: [
      new TextRun({ text: `${content.proposalNumber}  ·  ${content.date}`, size: 16, color: 'AAAAAA' }),
    ],
  }));

  if (contactParts.length) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: contactParts.join('  ·  '), size: 15, color: 'BBBBBB', italics: true })],
    }));
  }

  return new Document({
    creator: 'BrandsAgent',
    title: content.title || `${brand.brandName} Proposal`,
    description: `Brand proposal for ${content.preparedFor || 'client'}`,
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 21, color: '333333' },
          paragraph: { spacing: { line: 276 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 900, right: 900 },
          },
        },
        children,
      },
    ],
  });
};
