import { Font } from '@react-pdf/renderer';

const registeredFonts = new Set<string>();

/**
 * Register a font from Google Fonts dynamically.
 * Fallbacks to standard fonts if registry fails.
 */
export const registerGoogleFont = async (fontFamily: string) => {
  if (!fontFamily) return;
  const cleanName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  
  // Standard built-in PDF fonts that do not require registration
  const standardFonts = [
    'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique',
    'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic',
    'Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique',
    'Symbol', 'ZapfDingbats'
  ];

  if (standardFonts.includes(cleanName) || registeredFonts.has(cleanName)) {
    return;
  }

  try {
    // Fetch Google Fonts CSS using a generic User-Agent (gets TTF url)
    const response = await fetch(`https://fonts.googleapis.com/css?family=${encodeURIComponent(cleanName)}`);
    const css = await response.text();
    // Regular expression to match TTF url
    const match = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/i);
    
    if (match && match[1]) {
      Font.register({
        family: cleanName,
        src: match[1],
      });
      registeredFonts.add(cleanName);
      console.log(`[react-pdf] Registered Google Font: "${cleanName}" -> ${match[1]}`);
    } else {
      console.warn(`[react-pdf] Could not find TTF font url for: "${cleanName}". Falling back to system fonts.`);
    }
  } catch (e) {
    console.error(`[react-pdf] Error registering font "${cleanName}":`, e);
  }
};

/**
 * Prefetch remote image and convert it into a base64 Data URL to bypass CORS and load-time issues.
 */
export const prefetchImageToDataUrl = async (url: string): Promise<string> => {
  if (!url) return '';
  if (url.startsWith('data:')) return url;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const blob = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to read image blob as Data URL'));
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.error(`[react-pdf] Image prefetch failed for "${url}":`, e);
    // If it fails, return original URL as a fallback
    return url;
  }
};
