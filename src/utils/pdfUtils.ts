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
 * Helper to construct a proper base64 font Data URI with an explicit MIME type.
 */
const buildFontDataUrl = (rawDataUrl: string, format: string): string => {
  const base64Part = rawDataUrl.split(',')[1];
  const mime = format === 'ttf' ? 'font/ttf' : `font/${format}`;
  return `data:${mime};base64,${base64Part}`;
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
 * Register a font from Google Fonts dynamically.
 * Fetches the font file, base64 encodes it with an explicit font MIME type, and registers
 * it for all common weights to prevent resolution crashes in react-pdf.
 */
/**
 * Try to fetch a Google Font's regular (400) TTF as a data URL.
 * Returns null on any failure so the caller can safely fall back to a standard font.
 */
const fetchGoogleFontTtfDataUrl = async (cleanName: string): Promise<string | null> => {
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
        const rawDataUrl = await fetchAsDataUrl(variant.ttf);
        return buildFontDataUrl(rawDataUrl, 'ttf');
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
      const rawDataUrl = await fetchAsDataUrl(ttfMatch[1]);
      return buildFontDataUrl(rawDataUrl, 'ttf');
    }
  } catch (e) {
    console.warn(`[react-pdf] CSS scrape failed for "${cleanName}"`, e);
  }

  return null;
};

export const registerGoogleFont = async (fontFamily: string, explicitFontUrl?: string) => {
  if (!fontFamily) return;
  const cleanName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();

  if (standardFonts.includes(cleanName) || registeredFonts.has(cleanName)) {
    return;
  }

  let fontDataUrl = null;
  if (typeof window !== 'undefined') {
    const customFontUrl = explicitFontUrl || localStorage.getItem(`custom_font_${cleanName}`);
    if (customFontUrl) {
      try {
        console.log(`[react-pdf] Loading custom uploaded font for "${cleanName}" from: ${customFontUrl}`);
        const rawDataUrl = await fetchAsDataUrl(customFontUrl);
        fontDataUrl = buildFontDataUrl(rawDataUrl, 'ttf');
        localStorage.setItem(`custom_font_${cleanName}`, customFontUrl);
      } catch (e) {
        console.error(`[react-pdf] Failed to fetch custom uploaded font for "${cleanName}":`, e);
      }
    }
  }

  if (!fontDataUrl) {
    fontDataUrl = await fetchGoogleFontTtfDataUrl(cleanName);
  }

  if (!fontDataUrl) {
    console.warn(
      `[react-pdf] Could not fetch font binary for "${cleanName}". It will fall back to Helvetica.`
    );
    return;
  }


  try {
    const { Font } = await import('@react-pdf/renderer');
    Font.register({
      family: cleanName,
      fonts: [
        { src: fontDataUrl, fontWeight: 100 },
        { src: fontDataUrl, fontWeight: 200 },
        { src: fontDataUrl, fontWeight: 300 },
        { src: fontDataUrl, fontWeight: 400 },
        { src: fontDataUrl, fontWeight: 500 },
        { src: fontDataUrl, fontWeight: 600 },
        { src: fontDataUrl, fontWeight: 700 },
        { src: fontDataUrl, fontWeight: 800 },
        { src: fontDataUrl, fontWeight: 900 },
      ],
    });

    // Verify the font actually loads. react-pdf throws "Could not resolve font ..."
    // at render time if the binary is invalid – do that check up-front so we can
    // safely fall back to a standard font instead of failing the whole export.
    if (typeof (Font as any).load === 'function') {
      await (Font as any).load({ fontFamily: cleanName, fontWeight: 400 });
    }

    registeredFonts.add(cleanName);
    console.log(`[react-pdf] Registered Google Font: "${cleanName}"`);
  } catch (e) {
    console.warn(
      `[react-pdf] Font.register/load failed for "${cleanName}", falling back to Helvetica.`,
      e
    );
    try {
      const { Font } = await import('@react-pdf/renderer');
      (Font as any).clear?.(cleanName);
    } catch {}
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
