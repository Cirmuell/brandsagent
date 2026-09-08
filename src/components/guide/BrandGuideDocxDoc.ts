import {
  Document, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, ImageRun, AlignmentType, PageBreak, BorderStyle,
  ShadingType, ITableBordersOptions, VerticalAlign,
} from 'docx';
import { type BrandGuideContent } from './BrandGuidePDF';
import { parseAndSortVariants } from '@/utils/logoVariants';

// ─── colour helpers ──────────────────────────────────────────────────────────

/** Always returns a clean 6-char uppercase hex safe for OOXML (no #). */
const cleanHex = (hex?: string): string => {
  if (!hex) return '000000';
  const h = hex.replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '0');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return full.toUpperCase();
};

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

/** Detect image format from magic bytes so ImageRun gets the correct type. */
function detectImageType(buffer: ArrayBuffer): 'png' | 'jpg' | 'gif' | 'bmp' {
  const b = new Uint8Array(buffer.slice(0, 4));
  if (b[0] === 0x89 && b[1] === 0x50) return 'png';
  if (b[0] === 0xFF && b[1] === 0xD8) return 'jpg';
  if (b[0] === 0x47 && b[1] === 0x49) return 'gif';
  if (b[0] === 0x42 && b[1] === 0x4D) return 'bmp';
  return 'png';
}

const formatItem = (item: any): string => {
  if (!item) return '';
  if (typeof item === 'object') return item.name || item.description || JSON.stringify(item);
  return String(item);
};

// ─── styled paragraph builders ───────────────────────────────────────────────

/** Dark full-width section header (white text on near-black background). */
function sectionHeader(num: string, title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 480, after: 0 },
    shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' },
    children: [
      new TextRun({ text: `  ${num}  `, color: 'FFFFFF', bold: true, size: 10 }),
      new TextRun({ text: title.toUpperCase(), color: 'FFFFFF', bold: true, size: 24, characterSpacing: 80 }),
    ],
  });
}

/** Thin rule below a section header for visual breathing room. */
function sectionRule(): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: 240 },
    border: { bottom: { color: 'E5E5E5', space: 1, style: BorderStyle.SINGLE, size: 6 } },
    children: [],
  });
}

/** Sub-heading with left border rule (dark grey). */
function subHeading(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 280, after: 80 },
    border: { left: { color: '0A0A0A', space: 8, style: BorderStyle.SINGLE, size: 12 } },
    children: [
      new TextRun({ text: text.toUpperCase(), bold: true, size: 20, color: '0A0A0A', characterSpacing: 40 }),
    ],
  });
}

/** Regular body paragraph. */
function bodyPara(text: string, opts?: { italic?: boolean; color?: string; size?: number; after?: number }): Paragraph {
  return new Paragraph({
    spacing: { before: 60, after: opts?.after ?? 160 },
    children: [
      new TextRun({
        text,
        size: opts?.size ?? 22,
        italics: opts?.italic,
        color: opts?.color ?? '333333',
      }),
    ],
  });
}

/** Bullet list item. */
function bulletItem(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 40, after: 40 },
    indent: { left: 360 },
    children: [
      new TextRun({ text: '▸  ', color: '666666', size: 18 }),
      new TextRun({ text, size: 20, color: '222222' }),
    ],
  });
}

/** Inline label + value pair. */
function labelValue(label: string, value: string): Paragraph {
  return new Paragraph({
    spacing: { before: 80, after: 80 },
    children: [
      new TextRun({ text: `${label.toUpperCase()}:  `, bold: true, size: 18, color: '0A0A0A', allCaps: true }),
      new TextRun({ text: value, size: 20, color: '444444' }),
    ],
  });
}

/** Page break wrapped in Paragraph (required by docx v8). */
function pageBreak(): Paragraph {
  return new Paragraph({ children: [new PageBreak()] });
}

/** Thin horizontal divider. */
function divider(color = 'DDDDDD'): Paragraph {
  return new Paragraph({
    spacing: { before: 160, after: 160 },
    border: { bottom: { color, space: 1, style: BorderStyle.SINGLE, size: 4 } },
    children: [],
  });
}

// ─── table helpers ────────────────────────────────────────────────────────────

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

// ─── public helpers ───────────────────────────────────────────────────────────

export const fetchImageAsArrayBuffer = async (url: string): Promise<ArrayBuffer | null> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await response.arrayBuffer();
  } catch (e) {
    console.error('[docx-export] Image fetch failed:', e);
    return null;
  }
};

// ─── main generator ───────────────────────────────────────────────────────────

export const generateBrandGuideDocx = async (
  guide: BrandGuideContent,
  logoBuffer: ArrayBuffer | null
): Promise<Document> => {
  const brand   = guide.cover?.brand_name || 'Brand';
  const tagline = guide.cover?.tagline    || '';
  const version = guide.cover?.version   || '1.0';
  const date    = guide.cover?.date      || new Date().toISOString().slice(0, 10);
  const palette = guide.visual?.palette  || [];

  const children: (Paragraph | Table)[] = [];

  // ══════════════════════════════════════════════════════════
  // COVER PAGE
  // ══════════════════════════════════════════════════════════

  // Top accent bar (black)
  children.push(new Paragraph({
    spacing: { before: 0, after: 0 },
    shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' },
    children: [new TextRun({ text: '  ', size: 6 })],
  }));

  // Spacer
  children.push(new Paragraph({ spacing: { before: 800, after: 0 }, children: [] }));

  // "BRAND GUIDELINES" label
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 200 },
    children: [
      new TextRun({ text: 'BRAND GUIDELINES DOCUMENT', size: 18, color: '999999', characterSpacing: 120, bold: true }),
    ],
  }));

  // Brand name — large
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 200 },
    children: [
      new TextRun({ text: brand, size: 96, bold: true, color: '0A0A0A' }),
    ],
  }));

  // Divider
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 100, after: 200 },
    children: [new TextRun({ text: '─────────────', color: 'CCCCCC', size: 24 })],
  }));

  // Tagline
  if (tagline) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 600 },
      children: [new TextRun({ text: `"${tagline}"`, size: 28, italics: true, color: '555555' })],
    }));
  }

  // Meta — version / date / prepared by
  const metaTable = new Table({
    borders: NO_BORDERS,
    width: { size: 5000, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 1667, type: WidthType.DXA },
            borders: { top: { style: BorderStyle.SINGLE, size: 6, color: '0A0A0A' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
            verticalAlign: VerticalAlign.TOP,
            children: [
              new Paragraph({ spacing: { before: 80, after: 20 }, children: [new TextRun({ text: 'VERSION', size: 14, bold: true, color: '999999', characterSpacing: 60 })] }),
              new Paragraph({ children: [new TextRun({ text: version, size: 22, bold: true, color: '0A0A0A' })] }),
            ],
          }),
          new TableCell({
            width: { size: 1667, type: WidthType.DXA },
            borders: { top: { style: BorderStyle.SINGLE, size: 6, color: '0A0A0A' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
            verticalAlign: VerticalAlign.TOP,
            children: [
              new Paragraph({ spacing: { before: 80, after: 20 }, children: [new TextRun({ text: 'ISSUED', size: 14, bold: true, color: '999999', characterSpacing: 60 })] }),
              new Paragraph({ children: [new TextRun({ text: date, size: 22, bold: true, color: '0A0A0A' })] }),
            ],
          }),
          new TableCell({
            width: { size: 1666, type: WidthType.DXA },
            borders: { top: { style: BorderStyle.SINGLE, size: 6, color: '0A0A0A' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
            verticalAlign: VerticalAlign.TOP,
            children: [
              new Paragraph({ spacing: { before: 80, after: 20 }, children: [new TextRun({ text: 'PREPARED BY', size: 14, bold: true, color: '999999', characterSpacing: 60 })] }),
              new Paragraph({ children: [new TextRun({ text: 'BrandsAgent', size: 22, bold: true, color: '0A0A0A' })] }),
            ],
          }),
        ],
      }),
    ],
  });

  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 40, after: 0 }, children: [] }));
  // Wrap meta table in a centered paragraph indentation by using indent on cells
  children.push(new Paragraph({ spacing: { before: 600, after: 0 }, children: [] }));

  // Footer note
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 1200, after: 100 },
    children: [new TextRun({ text: 'Identity · Voice · Usage · Guidelines', size: 16, color: 'BBBBBB', characterSpacing: 60 })],
  }));

  children.push(pageBreak());

  // ══════════════════════════════════════════════════════════
  // 01. BRAND STRATEGY
  // ══════════════════════════════════════════════════════════
  if (guide.strategy) {
    const s = guide.strategy;
    children.push(sectionHeader('01', 'Brand Strategy'));
    children.push(sectionRule());

    if (s.mission) {
      children.push(subHeading('Mission'));
      children.push(bodyPara(s.mission));
    }
    if (s.vision) {
      children.push(subHeading('Vision'));
      children.push(bodyPara(s.vision));
    }
    if (s.brand_promise) {
      children.push(subHeading('Brand Promise'));
      children.push(bodyPara(`"${s.brand_promise}"`, { italic: true, color: '111111', size: 24 }));
    }
    if (s.positioning_statement) {
      children.push(subHeading('Positioning Statement'));
      children.push(bodyPara(s.positioning_statement));
    }
    if (s.audience) {
      children.push(subHeading('Target Audience'));
      children.push(bodyPara(s.audience));
    }
    if (s.archetype_primary || s.archetype_secondary) {
      children.push(subHeading('Brand Archetype'));
      const archetypes = [s.archetype_primary, s.archetype_secondary].filter(Boolean).join(' & ');
      children.push(bodyPara(archetypes));
    }
    if (s.values?.length) {
      children.push(subHeading('Core Values'));
      s.values.forEach(v => children.push(bulletItem(formatItem(v))));
    }
    if (s.tone_of_voice?.length) {
      children.push(subHeading('Tone of Voice'));
      children.push(bodyPara(s.tone_of_voice.map(t => formatItem(t)).join('  ·  ')));
    }
    children.push(pageBreak());
  }

  // ══════════════════════════════════════════════════════════
  // 02. LOGO SYSTEM
  // ══════════════════════════════════════════════════════════
  const logo = guide.visual?.logos?.[0];
  if (logo) {
    children.push(sectionHeader('02', 'Logo System'));
    children.push(sectionRule());

    children.push(subHeading(`Primary Mark — ${logo.title || 'Brandmark'}`));

    if (logoBuffer) {
      const imgType = detectImageType(logoBuffer);
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240, after: 240 },
        shading: { type: ShadingType.SOLID, fill: 'F8F8F8', color: 'F8F8F8' },
        children: [
          new ImageRun({
            type: imgType,
            data: logoBuffer,
            transformation: { width: 220, height: 220 },
          } as any),
        ],
      }));
    }

    if (logo.description) children.push(bodyPara(logo.description));
    if (logo.rationale)   children.push(bodyPara(`Design Rationale: ${logo.rationale}`, { italic: true, color: '666666' }));

    const validVariants = parseAndSortVariants(logo.variants);
    if (validVariants.length > 0) {
      children.push(subHeading('Logo Variants'));
      validVariants.forEach(v => {
        children.push(labelValue(v.label, v.desc));
      });
    }

    if (guide.usage?.logo_clear_space || guide.usage?.logo_min_size) {
      children.push(subHeading('Construction & Layout Rules'));
      if (guide.usage.logo_clear_space) children.push(labelValue('Clear Space', guide.usage.logo_clear_space));
      if (guide.usage.logo_min_size)   children.push(labelValue('Minimum Size', guide.usage.logo_min_size));
    }

    if (guide.usage?.logo_dos?.length || guide.usage?.logo_donts?.length) {
      children.push(subHeading('Logo Usage Constraints'));
      if (guide.usage.logo_dos?.length) {
        children.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: "DO'S", bold: true, size: 18, color: '166534', characterSpacing: 60 })] }));
        guide.usage.logo_dos.forEach(item => children.push(bulletItem(formatItem(item))));
      }
      if (guide.usage.logo_donts?.length) {
        children.push(new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: "DON'TS", bold: true, size: 18, color: '991B1B', characterSpacing: 60 })] }));
        guide.usage.logo_donts.forEach(item => children.push(bulletItem(formatItem(item))));
      }
    }

    children.push(pageBreak());
  }

  // ══════════════════════════════════════════════════════════
  // 03. COLOR PALETTE
  // ══════════════════════════════════════════════════════════
  if (palette.length) {
    children.push(sectionHeader('03', 'Color Palette'));
    children.push(sectionRule());

    children.push(bodyPara(
      'The following palette defines the brand\'s primary, secondary, and accent colors. Apply in the stated proportions.',
      { color: '555555', after: 240 }
    ));

    // Header row (dark shaded)
    const paletteRows: TableRow[] = [
      new TableRow({
        children: [
          new TableCell({ width: { size: 900, type: WidthType.DXA }, shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' }, children: [new Paragraph({ children: [new TextRun({ text: 'SWATCH', size: 16, bold: true, color: 'FFFFFF' })] })] }),
          new TableCell({ width: { size: 2000, type: WidthType.DXA }, shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' }, children: [new Paragraph({ children: [new TextRun({ text: 'NAME', size: 16, bold: true, color: 'FFFFFF' })] })] }),
          new TableCell({ width: { size: 1400, type: WidthType.DXA }, shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' }, children: [new Paragraph({ children: [new TextRun({ text: 'ROLE', size: 16, bold: true, color: 'FFFFFF' })] })] }),
          new TableCell({ width: { size: 1300, type: WidthType.DXA }, shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' }, children: [new Paragraph({ children: [new TextRun({ text: 'HEX', size: 16, bold: true, color: 'FFFFFF' })] })] }),
          new TableCell({ width: { size: 1200, type: WidthType.DXA }, shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' }, children: [new Paragraph({ children: [new TextRun({ text: 'RGB', size: 16, bold: true, color: 'FFFFFF' })] })] }),
          new TableCell({ width: { size: 2200, type: WidthType.DXA }, shading: { type: ShadingType.SOLID, fill: '0A0A0A', color: '0A0A0A' }, children: [new Paragraph({ children: [new TextRun({ text: 'NOTES', size: 16, bold: true, color: 'FFFFFF' })] })] }),
        ],
      }),
    ];

    palette.forEach((c, i) => {
      const fill = cleanHex(c.hex);
      const rgb  = c.hex ? rgbStr(c.hex) : '';
      const rowBg = i % 2 === 0 ? 'FFFFFF' : 'F8F8F8';

      paletteRows.push(new TableRow({
        children: [
          // Colour swatch cell
          new TableCell({
            width: { size: 900, type: WidthType.DXA },
            shading: { type: ShadingType.SOLID, fill, color: fill },
            verticalAlign: VerticalAlign.CENTER,
            children: [new Paragraph({ children: [new TextRun({ text: ' ', size: 20 })] })],
          }),
          new TableCell({
            width: { size: 2000, type: WidthType.DXA },
            shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
            verticalAlign: VerticalAlign.CENTER,
            children: [new Paragraph({ children: [new TextRun({ text: c.name || 'Untitled', size: 20, bold: true, color: '0A0A0A' })] })],
          }),
          new TableCell({
            width: { size: 1400, type: WidthType.DXA },
            shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
            verticalAlign: VerticalAlign.CENTER,
            children: [new Paragraph({ children: [new TextRun({ text: c.role || '—', size: 18, color: '444444' })] })],
          }),
          new TableCell({
            width: { size: 1300, type: WidthType.DXA },
            shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
            verticalAlign: VerticalAlign.CENTER,
            children: [new Paragraph({ children: [new TextRun({ text: (c.hex || '').toUpperCase(), size: 18, bold: true, color: '222222', font: 'Courier New' })] })],
          }),
          new TableCell({
            width: { size: 1200, type: WidthType.DXA },
            shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
            verticalAlign: VerticalAlign.CENTER,
            children: [new Paragraph({ children: [new TextRun({ text: rgb, size: 16, color: '666666', font: 'Courier New' })] })],
          }),
          new TableCell({
            width: { size: 2200, type: WidthType.DXA },
            shading: { type: ShadingType.SOLID, fill: rowBg, color: rowBg },
            verticalAlign: VerticalAlign.CENTER,
            children: [new Paragraph({ children: [new TextRun({ text: c.psychology || c.role || '', size: 16, color: '666666', italics: true })] })],
          }),
        ],
      }));
    });

    children.push(new Table({
      rows: paletteRows,
      borders: LIGHT_BORDERS,
      width: { size: 9000, type: WidthType.DXA },
    }));

    if (guide.usage?.color_usage_rules) {
      children.push(subHeading('Color Application Rules'));
      children.push(bodyPara(guide.usage.color_usage_rules));
    }
    children.push(pageBreak());
  }

  // ══════════════════════════════════════════════════════════
  // 04. TYPOGRAPHY
  // ══════════════════════════════════════════════════════════
  if (guide.visual?.typography) {
    const t = guide.visual.typography;
    children.push(sectionHeader('04', 'Typography'));
    children.push(sectionRule());

    if (t.display) {
      children.push(subHeading('Display / Heading Typeface'));
      children.push(new Paragraph({
        spacing: { before: 80, after: 60 },
        children: [
          new TextRun({ text: t.display, size: 48, bold: true, color: '0A0A0A' }),
        ],
      }));
      children.push(new Paragraph({
        spacing: { before: 0, after: 160 },
        children: [
          new TextRun({ text: 'Aa Bb Cc Dd Ee Ff Gg 01 23', size: 24, color: '888888', italics: true }),
        ],
      }));
      children.push(labelValue('Weight', (t as any).display_weight || 'Bold'));
      children.push(labelValue('Usage', 'Covers, section headers, hero copy'));
    }

    if (t.body) {
      children.push(subHeading('Body / Reading Typeface'));
      children.push(new Paragraph({
        spacing: { before: 80, after: 60 },
        children: [
          new TextRun({ text: t.body, size: 36, bold: false, color: '333333' }),
        ],
      }));
      children.push(new Paragraph({
        spacing: { before: 0, after: 160 },
        children: [
          new TextRun({ text: 'The quick brown fox jumps over the lazy dog.', size: 22, color: '888888' }),
        ],
      }));
      children.push(labelValue('Weight', (t as any).body_weight || 'Regular'));
      children.push(labelValue('Usage', 'Body copy, captions, labels'));
    }

    if (t.rationale) {
      children.push(subHeading('Typographic Rationale'));
      children.push(bodyPara(t.rationale, { italic: true }));
    }
    if (guide.usage?.typography_rules) {
      children.push(subHeading('Typography Usage Rules'));
      children.push(bodyPara(guide.usage.typography_rules));
    }
    children.push(pageBreak());
  }

  // ══════════════════════════════════════════════════════════
  // 05. VOICE & MESSAGING
  // ══════════════════════════════════════════════════════════
  if (guide.voice) {
    const v = guide.voice;
    children.push(sectionHeader('05', 'Voice & Messaging'));
    children.push(sectionRule());

    if (v.tagline) {
      children.push(subHeading('Brand Tagline'));
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240, after: 240 },
        shading: { type: ShadingType.SOLID, fill: 'F5F5F5', color: 'F5F5F5' },
        border: { left: { color: '0A0A0A', space: 12, style: BorderStyle.SINGLE, size: 20 } },
        children: [
          new TextRun({ text: `"${v.tagline}"`, size: 36, bold: true, italics: true, color: '111111' }),
        ],
      }));
    }

    if (v.elevator_pitch) {
      children.push(subHeading('Elevator Pitch'));
      children.push(bodyPara(v.elevator_pitch, { size: 23 }));
    }

    if (v.voice_principles?.length) {
      children.push(subHeading('Voice Principles'));
      v.voice_principles.forEach(p => {
        children.push(new Paragraph({
          spacing: { before: 120, after: 60 },
          children: [
            new TextRun({ text: `${formatItem(p.name)}: `, bold: true, size: 21, color: '0A0A0A' }),
            new TextRun({ text: formatItem(p.description), size: 20, color: '444444' }),
          ],
        }));
      });
    }

    if (v.words_to_use?.length || v.words_to_avoid?.length) {
      children.push(subHeading('Vocabulary Guidelines'));

      if (v.words_to_use?.length) {
        children.push(new Paragraph({
          spacing: { before: 160, after: 60 },
          shading: { type: ShadingType.SOLID, fill: 'F0FDF4', color: 'F0FDF4' },
          children: [new TextRun({ text: "  ✓  WORDS TO USE", bold: true, size: 18, color: '166534', characterSpacing: 60 })],
        }));
        children.push(bodyPara(v.words_to_use.map(w => formatItem(w)).join('  ·  '), { color: '166534' }));
      }

      if (v.words_to_avoid?.length) {
        children.push(new Paragraph({
          spacing: { before: 160, after: 60 },
          shading: { type: ShadingType.SOLID, fill: 'FEF2F2', color: 'FEF2F2' },
          children: [new TextRun({ text: "  ✕  WORDS TO AVOID", bold: true, size: 18, color: '991B1B', characterSpacing: 60 })],
        }));
        children.push(bodyPara(v.words_to_avoid.map(w => formatItem(w)).join('  ·  '), { color: '991B1B' }));
      }
    }

    if ((v as any).sample_copy?.length) {
      children.push(subHeading('Sample Copy'));
      ((v as any).sample_copy as any[]).forEach(item => {
        children.push(bodyPara(`"${formatItem(item)}"`, { italic: true, color: '333333' }));
      });
    }
  }

  // ══════════════════════════════════════════════════════════
  // END MATTER
  // ══════════════════════════════════════════════════════════
  children.push(divider('0A0A0A'));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 60 },
    children: [new TextRun({ text: brand.toUpperCase(), size: 22, bold: true, color: '0A0A0A', characterSpacing: 120 })],
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 60 },
    children: [new TextRun({ text: `Brand Guidelines  ·  v${version}  ·  ${date}`, size: 16, color: 'AAAAAA' })],
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Generated by BrandsAgent', size: 14, color: 'CCCCCC', italics: true })],
  }));

  // ─── assemble Document ────────────────────────────────────
  return new Document({
    creator: 'BrandsAgent',
    title: `${brand} Brand Guidelines`,
    description: `Brand identity guidelines document for ${brand}`,
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 22, color: '333333' },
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
