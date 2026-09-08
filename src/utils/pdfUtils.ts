// Dynamically import Font when needed instead of statically to prevent react-pdf from crashing Vite builds
const registeredFonts = new Set<string>();

const standardFonts = [
  'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique',
  'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic',
  'Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique',
  'Symbol', 'ZapfDingbats', 'Times', 'Arial'
];

/**
 * Helper to fetch any remote URL and convert it to a base64 Data URL.
 */
const fetchAsDataUrl = async (url: string): Promise<string> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob as Data URL'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

/**
 * Helper to fetch any remote URL and convert it to an ArrayBuffer.
 * react-pdf handles ArrayBuffer natively – it's more reliable than data-URL base64.
 */
const fetchAsArrayBuffer = async (url: string): Promise<ArrayBuffer> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  return response.arrayBuffer();
};

/**
 * Check if a font family is registered or a standard built-in PDF font.
 */
export const isFontRegistered = (fontFamily: string): boolean => {
  if (!fontFamily) return false;
  const cleanName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  return standardFonts.includes(cleanName) || registeredFonts.has(cleanName);
};

/**
 * Try to fetch a Google Font's regular (400) TTF as an ArrayBuffer.
 * Returns null on any failure so the caller can safely fall back to a standard font.
 */
const fetchGoogleFontTtfArrayBuffer = async (cleanName: string): Promise<ArrayBuffer | null> => {
  // 1. google-webfonts-helper (GWFH) – direct TTF URLs
  try {
    const fontId = cleanName.toLowerCase().replace(/\s+/g, '-');
    const response = await fetch(`https://gwfh.mranftl.com/api/fonts/${fontId}`);
    if (response.ok) {
      const data = await response.json();
      const variant =
        data.variants?.find((v: any) => v.id === 'regular' || v.fontWeight === '400') ||
        data.variants?.[0];
      if (variant?.ttf) {
        return fetchAsArrayBuffer(variant.ttf);
      }
    }
  } catch (e) {
    console.warn(`[react-pdf] GWFH lookup failed for "${cleanName}"`, e);
  }

  // 2. Scrape Google Fonts CSS endpoint
  try {
    const response = await fetch(
      `https://fonts.googleapis.com/css?family=${encodeURIComponent(cleanName)}`
    );
    const css = await response.text();
    const ttfMatch = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/i);
    if (ttfMatch?.[1]) {
      return fetchAsArrayBuffer(ttfMatch[1]);
    }
  } catch (e) {
    console.warn(`[react-pdf] CSS scrape failed for "${cleanName}"`, e);
  }

  return null;
};

/**
 * Register a font for use in react-pdf.
 *
 * Strategy (in priority order):
 *  1. If a custom upload URL is available (explicit arg or localStorage), fetch it as
 *     an ArrayBuffer and register using the raw binary – this is the most reliable path.
 *  2. Fall back to Google Fonts via the GWFH helper.
 *  3. If nothing works, return without registering (react-pdf will use Helvetica via the
 *     isFontRegistered guard in BrandGuidePdfDoc).
 */
export const registerGoogleFont = async (fontFamily: string, explicitFontUrl?: string) => {
  if (!fontFamily) return;
  const cleanName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();

  if (standardFonts.includes(cleanName) || registeredFonts.has(cleanName)) {
    return;
  }

  // ── 1. Try custom uploaded font ──────────────────────────────────────────
  let fontSrc: ArrayBuffer | string | null = null;
  let customFontUrl: string | null = null;

  if (typeof window !== 'undefined') {
    customFontUrl = explicitFontUrl || localStorage.getItem(`custom_font_${cleanName}`) || null;
    if (customFontUrl) {
      try {
        console.log(`[react-pdf] Loading custom font "${cleanName}" from: ${customFontUrl}`);
        // Prefer ArrayBuffer for custom fonts (no MIME-type guessing needed)
        fontSrc = await fetchAsArrayBuffer(customFontUrl);
        console.log(`[react-pdf] Fetched custom font "${cleanName}" as ArrayBuffer (${(fontSrc as ArrayBuffer).byteLength} bytes)`);
      } catch (e) {
        console.warn(`[react-pdf] ArrayBuffer fetch failed for "${cleanName}", trying data-URL fallback:`, e);
        try {
          const raw = await fetchAsDataUrl(customFontUrl);
          // Pass the raw data URL as the src – react-pdf accepts data: URIs
          fontSrc = raw;
        } catch (e2) {
          console.error(`[react-pdf] All fetch methods failed for custom font "${cleanName}":`, e2);
        }
      }
    }
  }

  // ── 2. Fall back to Google Fonts ─────────────────────────────────────────
  if (!fontSrc) {
    const buf = await fetchGoogleFontTtfArrayBuffer(cleanName);
    if (buf) fontSrc = buf;
  }

  if (!fontSrc) {
    console.warn(`[react-pdf] Could not fetch font binary for "${cleanName}". It will fall back to Helvetica.`);
    return;
  }

  // ── 3. Register with react-pdf ───────────────────────────────────────────
  try {
    const { Font } = await import('@react-pdf/renderer');
    Font.register({
      family: cleanName,
      fonts: [
        { src: fontSrc as any, fontWeight: 100 },
        { src: fontSrc as any, fontWeight: 200 },
        { src: fontSrc as any, fontWeight: 300 },
        { src: fontSrc as any, fontWeight: 400 },
        { src: fontSrc as any, fontWeight: 500 },
        { src: fontSrc as any, fontWeight: 600 },
        { src: fontSrc as any, fontWeight: 700 },
        { src: fontSrc as any, fontWeight: 800 },
        { src: fontSrc as any, fontWeight: 900 },
      ],
    });

    // Verify the font actually resolves before we mark it registered.
    // Font.load is present in @react-pdf/renderer ≥ 2.x but optional.
    if (typeof (Font as any).load === 'function') {
      try {
        await (Font as any).load({ fontFamily: cleanName, fontWeight: 400 });
      } catch (loadErr) {
        console.warn(`[react-pdf] Font.load() failed for "${cleanName}", will still attempt render:`, loadErr);
        // Don't abort – some versions of react-pdf throw here for data-URL fonts
        // but still render correctly.
      }
    }

    registeredFonts.add(cleanName);
    console.log(`[react-pdf] Registered font: "${cleanName}"`);
  } catch (e) {
    console.warn(
      `[react-pdf] Font.register() failed for "${cleanName}", falling back to Helvetica.`,
      e
    );
    registeredFonts.delete(cleanName);
  }
};

/**
 * Prefetch remote image and convert it into a base64 Data URL to bypass CORS and load-time issues.
 */
export const prefetchImageToDataUrl = async (url: string): Promise<string> => {
  if (!url) return '';
  if (url.startsWith('data:')) return url;

  try {
    const rawDataUrl = await fetchAsDataUrl(url);
    return rawDataUrl;
  } catch (e) {
    console.error(`[react-pdf] Image prefetch failed for "${url}":`, e);
    // If it fails, return original URL as a fallback
    return url;
  }
};
