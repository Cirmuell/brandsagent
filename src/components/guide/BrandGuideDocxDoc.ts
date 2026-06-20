import { Document, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType, PageBreak } from 'docx';
import { type BrandGuideContent } from './BrandGuidePDF';

// Always returns a clean, 6-char, uppercase hex string safe for OOXML shading
const cleanHex = (hex?: string): string => {
  if (!hex) return '000000';
  const h = hex.replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '0');
  // expand 3-char shorthand
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return full.toUpperCase();
};

// Detect MIME type from ArrayBuffer magic bytes for safe ImageRun embedding
function detectImageType(buffer: ArrayBuffer): 'png' | 'jpg' | 'gif' | 'bmp' {
  const bytes = new Uint8Array(buffer.slice(0, 4));
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'png'; // PNG
  if (bytes[0] === 0xFF && bytes[1] === 0xD8) return 'jpg'; // JPEG
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return 'gif'; // GIF
  if (bytes[0] === 0x42 && bytes[1] === 0x4D) return 'bmp'; // BMP
  return 'png'; // fallback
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

const formatItem = (item: any) => {
  if (!item) return '';
  if (typeof item === 'object') {
    return item.name || item.description || JSON.stringify(item);
  }
  return String(item);
};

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

export const generateBrandGuideDocx = async (
  guide: BrandGuideContent,
  logoBuffer: ArrayBuffer | null
): Promise<Document> => {
  const brand = guide.cover?.brand_name || 'Brand';
  const tagline = guide.cover?.tagline || '';
  const version = guide.cover?.version || '1.0';
  const date = guide.cover?.date || new Date().toISOString().slice(0, 10);
  const palette = guide.visual?.palette || [];

  const children: any[] = [];

  // ==========================================
  // 1. COVER PAGE
  // ==========================================
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2000, after: 200 },
      children: [
        new TextRun({
          text: "Brand Guidelines Document",
          size: 20, // 10pt
          color: "666666",
          bold: true,
          allCaps: true,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 200 },
      children: [
        new TextRun({
          text: brand,
          size: 72, // 36pt
          bold: true,
          color: "000000",
        }),
      ],
    })
  );

  if (tagline) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 1200 },
        children: [
          new TextRun({
            text: `“${tagline}”`,
            size: 28, // 14pt
            italics: true,
            color: "444444",
          }),
        ],
      })
    );
  }

  // Cover Page Divider
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1200 },
      children: [
        new TextRun({
          text: "___________________________",
          color: "cccccc",
          bold: true,
        }),
      ],
    })
  );

  // Cover Page Metadata
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Version ${version}`,
          bold: true,
          size: 22,
          color: "333333",
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Issued on ${date}`,
          size: 20,
          color: "666666",
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: "Prepared with BrandsAgent",
          size: 18,
          color: "999999",
          italics: true,
        }),
      ],
    })
  );

  children.push(    new Paragraph({ children: [new PageBreak()] }));

  // ==========================================
  // 2. BRAND STRATEGY
  // ==========================================
  if (guide.strategy) {
    const s = guide.strategy;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 300 },
        children: [
          new TextRun({
            text: "01. Brand Strategy",
            size: 40,
            bold: true,
            color: "000000",
          }),
        ],
      })
    );

    if (s.mission) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Mission", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: s.mission, size: 22 })],
        })
      );
    }

    if (s.vision) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Vision", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: s.vision, size: 22 })],
        })
      );
    }

    if (s.brand_promise) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Brand Promise", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: `“${s.brand_promise}”`,
              size: 24,
              italics: true,
              color: "111111",
            }),
          ],
        })
      );
    }

    if (s.positioning_statement) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Positioning Statement", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: s.positioning_statement, size: 22 })],
        })
      );
    }

    if (s.audience) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Target Audience", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: s.audience, size: 22 })],
        })
      );
    }

    if (s.archetype_primary || s.archetype_secondary) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Brand Archetype", bold: true, size: 28 })],
        })
      );
      const archetypes = [s.archetype_primary, s.archetype_secondary].filter(Boolean).join(" & ");
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: archetypes, size: 22 })],
        })
      );
    }

    if (s.values?.length) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Core Values", bold: true, size: 28 })],
        })
      );
      s.values.forEach((v) => {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: formatItem(v), size: 22 })],
          })
        );
      });
    }

    if (s.tone_of_voice?.length) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Tone of Voice", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: s.tone_of_voice.map((t) => formatItem(t)).join(", "),
              size: 22,
            }),
          ],
        })
      );
    }

    children.push(    new Paragraph({ children: [new PageBreak()] }));
  }

  // ==========================================
  // 3. LOGO SYSTEM
  // ==========================================
  const logo = guide.visual?.logos?.[0];
  if (logo) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 300 },
        children: [
          new TextRun({
            text: "02. Logo System",
            size: 40,
            bold: true,
            color: "000000",
          }),
        ],
      })
    );

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: `Primary Mark: ${logo.title || 'Brandmark'}`, bold: true, size: 28 })],
      })
    );

    // Insert logo image if binary buffer is provided
    if (logoBuffer) {
      const imgType = detectImageType(logoBuffer);
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 200 },
          children: [
            new ImageRun({
              type: imgType,
              data: logoBuffer,
              transformation: {
                width: 250,
                height: 250,
              },
            } as any),
          ],
        })
      );
    }

    if (logo.description) {
      children.push(
        new Paragraph({
          spacing: { after: 150 },
          children: [new TextRun({ text: logo.description, size: 22 })],
        })
      );
    }

    if (logo.rationale) {
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: `Design Rationale: ${logo.rationale}`,
              size: 20,
              italics: true,
              color: "555555",
            }),
          ],
        })
      );
    }

    // Logo Construction Rules
    if (guide.usage?.logo_clear_space || guide.usage?.logo_min_size) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Logo Construction & Layout Rules", bold: true, size: 28 })],
        })
      );

      if (guide.usage.logo_clear_space) {
        children.push(
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({ text: "Clear Space Rule: ", bold: true, size: 22 }),
              new TextRun({ text: guide.usage.logo_clear_space, size: 22 }),
            ],
          })
        );
      }

      if (guide.usage.logo_min_size) {
        children.push(
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({ text: "Minimum Size Rule: ", bold: true, size: 22 }),
              new TextRun({ text: guide.usage.logo_min_size, size: 22 }),
            ],
          })
        );
      }
    }

    // Do's & Don'ts
    if (guide.usage?.logo_dos?.length || guide.usage?.logo_donts?.length) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Logo Usage Constraints", bold: true, size: 28 })],
        })
      );

      if (guide.usage.logo_dos?.length) {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 50 },
            children: [new TextRun({ text: "Recommended Applications (Do's)", bold: true, size: 22, color: "16a34a" })],
          })
        );
        guide.usage.logo_dos.forEach((item) => {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              children: [new TextRun({ text: formatItem(item), size: 22 })],
            })
          );
        });
      }

      if (guide.usage.logo_donts?.length) {
        children.push(
          new Paragraph({
            spacing: { before: 150, after: 50 },
            children: [new TextRun({ text: "Prohibited Applications (Don'ts)", bold: true, size: 22, color: "dc2626" })],
          })
        );
        guide.usage.logo_donts.forEach((item) => {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              children: [new TextRun({ text: formatItem(item), size: 22 })],
            })
          );
        });
      }
    }

    children.push(    new Paragraph({ children: [new PageBreak()] }));
  }

  // ==========================================
  // 4. COLOR PALETTE
  // ==========================================
  if (palette.length) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 300 },
        children: [
          new TextRun({
            text: "03. Color Palette",
            size: 40,
            bold: true,
            color: "000000",
          }),
        ],
      })
    );

    children.push(
      new Paragraph({
        spacing: { after: 300 },
        children: [
          new TextRun({
            text: "The following color palette defines the brand's primary, secondary, and accent colors. Apply these in the proportions stated in the brand rules.",
            size: 22,
          }),
        ],
      })
    );

    // Create Color Table
    const tableRows = [
      new TableRow({
        children: [
          new TableCell({ width: { size: 1200, type: WidthType.DXA }, children: [new Paragraph({ children: [new TextRun({ text: "Color", bold: true, size: 20 })] })] }),
          new TableCell({ width: { size: 2000, type: WidthType.DXA }, children: [new Paragraph({ children: [new TextRun({ text: "Name", bold: true, size: 20 })] })] }),
          new TableCell({ width: { size: 1500, type: WidthType.DXA }, children: [new Paragraph({ children: [new TextRun({ text: "Role", bold: true, size: 20 })] })] }),
          new TableCell({ width: { size: 1500, type: WidthType.DXA }, children: [new Paragraph({ children: [new TextRun({ text: "HEX", bold: true, size: 20 })] })] }),
          new TableCell({ width: { size: 2800, type: WidthType.DXA }, children: [new Paragraph({ children: [new TextRun({ text: "Details / Psychology", bold: true, size: 20 })] })] }),
        ],
      }),
    ];

    palette.forEach((c) => {
      const rgb = c.hex ? rgbStr(c.hex) : '';
      const cmyk = c.hex ? hexToRgb(c.hex) : null; // CMYK detail or other notes
      
      tableRows.push(
        new TableRow({
          children: [
            new TableCell({
              width: { size: 1200, type: WidthType.DXA },
              shading: {
                fill: cleanHex(c.hex),
              },
              children: [new Paragraph("")],
            }),
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: c.name || 'Untitled', size: 20, bold: true })] })],
            }),
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: c.role || 'Secondary', size: 20 })] })],
            }),
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: String(c.hex || '').toUpperCase(), size: 20, bold: true })] })],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: c.psychology || `${c.role || 'Secondary'} color. RGB: ${rgb}`, size: 18 }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    });

    children.push(
      new Table({
        rows: tableRows,
        width: {
          size: 9000,
          type: WidthType.DXA,
        },
      })
    );

    if (guide.usage?.color_usage_rules) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 400, after: 100 },
          children: [new TextRun({ text: "Color Application & Rules", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: guide.usage.color_usage_rules, size: 22 })],
        })
      );
    }

    children.push(    new Paragraph({ children: [new PageBreak()] }));
  }

  // ==========================================
  // 5. TYPOGRAPHY
  // ==========================================
  if (guide.visual?.typography) {
    const t = guide.visual.typography;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 300 },
        children: [
          new TextRun({
            text: "04. Typography",
            size: 40,
            bold: true,
            color: "000000",
          }),
        ],
      })
    );

    if (t.display) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Display Headings Typeface", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({ text: t.display, bold: true, size: 24, color: "000000" }),
            new TextRun({ text: ` (Recommended Weight: ${(t as any).display_weight || 'Bold'}, Tracking: ${(t as any).tracking || 'Standard'})`, size: 20, color: "666666" }),
          ],
        })
      );
    }

    if (t.body) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Body / Reading Typeface", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({ text: t.body, bold: true, size: 24, color: "000000" }),
            new TextRun({ text: ` (Recommended Weight: ${(t as any).body_weight || 'Regular'}, Tracking: Standard)`, size: 20, color: "666666" }),
          ],
        })
      );
    }

    if (t.rationale) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Typographic Rationale", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: t.rationale, size: 22, italics: true })],
        })
      );
    }

    if (guide.usage?.typography_rules) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Typography Usage Rules", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: guide.usage.typography_rules, size: 22 })],
        })
      );
    }

    children.push(    new Paragraph({ children: [new PageBreak()] }));
  }

  // ==========================================
  // 6. VOICE & MESSAGING
  // ==========================================
  if (guide.voice) {
    const v = guide.voice;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 300 },
        children: [
          new TextRun({
            text: "05. Voice & Messaging",
            size: 40,
            bold: true,
            color: "000000",
          }),
        ],
      })
    );

    if (v.tagline) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Brand Tagline", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: `“${v.tagline}”`,
              size: 28,
              bold: true,
              italics: true,
              color: "111111",
            }),
          ],
        })
      );
    }

    if (v.elevator_pitch) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Elevator Pitch", bold: true, size: 28 })],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: v.elevator_pitch, size: 22 })],
        })
      );
    }

    if (v.voice_principles?.length) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Voice Principles", bold: true, size: 28 })],
        })
      );
      v.voice_principles.forEach((p) => {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 100 },
            children: [
              new TextRun({ text: `${formatItem(p.name)}: `, bold: true, size: 22 }),
              new TextRun({ text: formatItem(p.description), size: 22 }),
            ],
          })
        );
      });
    }

    if (v.words_to_use?.length || v.words_to_avoid?.length) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: "Vocabulary Guidelines", bold: true, size: 28 })],
        })
      );

      if (v.words_to_use?.length) {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 50 },
            children: [new TextRun({ text: "Preferred Vocabulary (Words to Use)", bold: true, size: 22, color: "16a34a" })],
          })
        );
        children.push(
          new Paragraph({
            spacing: { after: 150 },
            children: [
              new TextRun({
                text: v.words_to_use.map((w) => formatItem(w)).join(", "),
                size: 22,
              }),
            ],
          })
        );
      }

      if (v.words_to_avoid?.length) {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 50 },
            children: [new TextRun({ text: "Avoided Vocabulary (Words to Avoid)", bold: true, size: 22, color: "dc2626" })],
          })
        );
        children.push(
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: v.words_to_avoid.map((w) => formatItem(w)).join(", "),
                size: 22,
              }),
            ],
          })
        );
      }
    }
  }

  // Create the final Document
  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return doc;
};
