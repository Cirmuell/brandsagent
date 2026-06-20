import { Font } from '@react-pdf/renderer';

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
export const registerGoogleFont = async (fontFamily: string) => {
  if (!fontFamily) return;
  const cleanName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();

  if (standardFonts.includes(cleanName) || registeredFonts.has(cleanName)) {
    return;
  }

  // 1. Try google-webfonts-helper (GWFH) API first - direct reliable TTF URLs
  try {
    const fontId = cleanName.toLowerCase().replace(/\s+/g, '-');
    const response = await fetch(`https://gwfh.mranftl.com/api/fonts/${fontId}`);
    if (response.ok) {
      const data = await response.json();
      const variant = data.variants.find((v: any) => v.id === 'regular' || v.fontWeight === '400') || data.variants[0];
      if (variant && variant.ttf) {
        console.log(`[react-pdf] Fetching and base64-encoding font binary for "${cleanName}"...`);
        const rawDataUrl = await fetchAsDataUrl(variant.ttf);
        const fontDataUrl = buildFontDataUrl(rawDataUrl, 'ttf');
        
        Font.register({
          family: cleanName,
          fonts: [
            { src: fontDataUrl, fontWeight: 400, fontStyle: 'normal' },
            { src: fontDataUrl, fontWeight: 500, fontStyle: 'normal' },
            { src: fontDataUrl, fontWeight: 600, fontStyle: 'normal' },
            { src: fontDataUrl, fontWeight: 700, fontStyle: 'normal' },
            { src: fontDataUrl, fontWeight: 800, fontStyle: 'normal' },
            { src: fontDataUrl, fontWeight: 'normal', fontStyle: 'normal' },
            { src: fontDataUrl, fontWeight: 'bold', fontStyle: 'normal' }
          ]
        });
        registeredFonts.add(cleanName);
        console.log(`[react-pdf] Registered custom Google Font via base64 GWFH: "${cleanName}"`);
        return;
      }
    }
  } catch (e) {
    console.warn(`[react-pdf] Base64 GWFH registry failed for: "${cleanName}", trying CSS scraping.`, e);
  }

  // 2. Fallback to scraping Google Fonts CSS endpoint
  try {
    const response = await fetch(`https://fonts.googleapis.com/css?family=${encodeURIComponent(cleanName)}`);
    const css = await response.text();
    // Regular expression to match TTF url
    const match = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/i);
    
    if (match && match[1]) {
      const rawDataUrl = await fetchAsDataUrl(match[1]);
      const fontDataUrl = buildFontDataUrl(rawDataUrl, 'ttf');
      
      Font.register({
        family: cleanName,
        fonts: [
          { src: fontDataUrl, fontWeight: 400, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 500, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 600, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 700, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 800, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 'normal', fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 'bold', fontStyle: 'normal' }
        ]
      });
      registeredFonts.add(cleanName);
      console.log(`[react-pdf] Registered Google Font via base64 CSS Scraping: "${cleanName}"`);
      return;
    }

    // Check if there is a woff/woff2 URL in the CSS we can try as a last resort
    const anyUrlMatch = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.(woff2|woff|ttf))\)/i);
    if (anyUrlMatch && anyUrlMatch[1]) {
      const extension = anyUrlMatch[2].toLowerCase(); // 'woff2', 'woff', or 'ttf'
      const rawDataUrl = await fetchAsDataUrl(anyUrlMatch[1]);
      const fontDataUrl = buildFontDataUrl(rawDataUrl, extension);
      
      Font.register({
        family: cleanName,
        fonts: [
          { src: fontDataUrl, fontWeight: 400, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 500, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 600, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 700, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 800, fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 'normal', fontStyle: 'normal' },
          { src: fontDataUrl, fontWeight: 'bold', fontStyle: 'normal' }
        ]
      });
      registeredFonts.add(cleanName);
      console.log(`[react-pdf] Registered Google Font (${extension}) via base64 CSS Scraping: "${cleanName}"`);
      return;
    }

    console.warn(`[react-pdf] Could not find TTF/WOFF url for: "${cleanName}". Falling back to system fonts.`);
  } catch (e) {
    console.error(`[react-pdf] Error in fallback registering font "${cleanName}":`, e);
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
