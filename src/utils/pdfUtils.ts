// Dynamically import Font when needed instead of statically to prevent react-pdf from crashing Vite builds
const registeredFonts = new Set<string>();

const standardFonts = [
  'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique',
  'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic',
  'Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique',
  'Symbol', 'ZapfDingbats', 'Times', 'Arial'
];

/**
 * Strip trailing weight/style words from a font family name so react-pdf can
 * resolve it correctly via the family + fontWeight combination.
 * e.g. "Poppins Regular" → "Poppins", "Inter Bold" → "Inter"
 */
export const normalizeFontName = (name: string): string => {
  const cleaned = name.split(',')[0].replace(/['"]/g, '').trim();
  return cleaned
    .replace(
      /[\s-]*(Regular|Normal|Roman|Book|Bold|Light|Thin|Black|Medium|SemiBold|Semi[\s-]?Bold|ExtraBold|Extra[\s-]?Bold|Italic|Oblique|Heavy|Condensed|Expanded|Extended)$/gi,
      ''
    )
    .trim() || cleaned;
};

/**
 * Check if a font family is registered or a standard built-in PDF font.
 * Accepts both the original name ("Poppins Regular") and the normalized base
 * name ("Poppins") so callers don't have to normalize first.
 */
export const isFontRegistered = (fontFamily: string): boolean => {
  if (!fontFamily) return false;
  const cleaned = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  if (standardFonts.includes(cleaned)) return true;
  if (registeredFonts.has(cleaned)) return true;
  // Also check the normalized base name
  const base = normalizeFontName(cleaned);
  return base !== cleaned && registeredFonts.has(base);
};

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
 * Try to get a Google Font's TTF data URL via GWFH or Google Fonts CSS.
 */
const fetchGoogleFontDataUrl = async (baseName: string): Promise<string | null> => {
  // 1. google-webfonts-helper – direct TTF URLs
  try {
    const fontId = baseName.toLowerCase().replace(/\s+/g, '-');
    const resp = await fetch(`https://gwfh.mranftl.com/api/fonts/${fontId}`);
    if (resp.ok) {
      const data = await resp.json();
      const variant =
        data.variants?.find((v: any) => v.id === 'regular' || v.fontWeight === '400') ||
        data.variants?.[0];
      if (variant?.ttf) {
        return fetchAsDataUrl(variant.ttf);
      }
    }
  } catch (e) {
    console.warn(`[react-pdf] GWFH lookup failed for "${baseName}"`, e);
  }

  // 2. Scrape Google Fonts CSS
  try {
    const resp = await fetch(
      `https://fonts.googleapis.com/css?family=${encodeURIComponent(baseName)}`
    );
    const css = await resp.text();
    const ttfMatch = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/i);
    if (ttfMatch?.[1]) {
      return fetchAsDataUrl(ttfMatch[1]);
    }
  } catch (e) {
    console.warn(`[react-pdf] CSS scrape failed for "${baseName}"`, e);
  }

  return null;
};

/**
 * Register a font for use in react-pdf.
 *
 * Key design decisions:
 * - Normalizes the family name (strips "Regular" / "Bold" / etc.) so react-pdf
 *   can resolve fontFamily + fontWeight correctly.
 * - For custom uploaded fonts: registers with the direct Supabase public URL.
 *   react-pdf fetches the file internally at render time – no binary conversion
 *   needed and no MIME-type guessing.
 * - Falls back to Google Fonts (GWFH / CSS scrape) for non-custom fonts.
 * - Only marks a font as registered after Font.register() succeeds; if
 *   Font.load() is available and throws, the font is NOT marked registered
 *   (so the caller's isFontRegistered guard falls back to Helvetica safely).
 */
export const registerGoogleFont = async (fontFamily: string, explicitFontUrl?: string) => {
  if (!fontFamily) return;
  const rawName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  // Always register under the base (weight-free) name
  const baseName = normalizeFontName(rawName);

  if (standardFonts.includes(baseName) || registeredFonts.has(baseName)) {
    // Still track the original name so isFontRegistered works for both
    if (rawName !== baseName) registeredFonts.add(rawName);
    return;
  }

  // ── Resolve the font source URL ──────────────────────────────────────────
  // Priority: explicit arg → localStorage by raw name → localStorage by base name
  let customFontUrl: string | null = null;
  if (typeof window !== 'undefined') {
    customFontUrl =
      explicitFontUrl ||
      localStorage.getItem(`custom_font_${rawName}`) ||
      (rawName !== baseName ? localStorage.getItem(`custom_font_${baseName}`) : null) ||
      null;
  }

  // ── Attempt 1: Direct URL (react-pdf fetches internally) ─────────────────
  if (customFontUrl) {
    const registered = await tryRegisterFont(baseName, customFontUrl, 'direct-url');
    if (registered) {
      registeredFonts.add(baseName);
      if (rawName !== baseName) registeredFonts.add(rawName);
      console.log(`[react-pdf] Registered custom font "${baseName}" via direct URL`);
      return;
    }

    // ── Attempt 2: Data URL fallback (if direct URL fails, e.g. CORS) ────
    try {
      console.log(`[react-pdf] Direct URL failed for "${baseName}", trying data URL...`);
      const dataUrl = await fetchAsDataUrl(customFontUrl);
      const registered2 = await tryRegisterFont(baseName, dataUrl, 'data-url');
      if (registered2) {
        registeredFonts.add(baseName);
        if (rawName !== baseName) registeredFonts.add(rawName);
        console.log(`[react-pdf] Registered custom font "${baseName}" via data URL`);
        return;
      }
    } catch (e) {
      console.warn(`[react-pdf] Data URL conversion failed for "${baseName}":`, e);
    }
  }

  // ── Attempt 3: Google Fonts ───────────────────────────────────────────────
  const googleDataUrl = await fetchGoogleFontDataUrl(baseName);
  if (googleDataUrl) {
    const registered3 = await tryRegisterFont(baseName, googleDataUrl, 'google-fonts');
    if (registered3) {
      registeredFonts.add(baseName);
      if (rawName !== baseName) registeredFonts.add(rawName);
      console.log(`[react-pdf] Registered Google Font "${baseName}"`);
      return;
    }
  }

  console.warn(`[react-pdf] All font sources exhausted for "${rawName}". Will fall back to Helvetica.`);
};

/**
 * Core registration helper. Registers the font with react-pdf under the given
 * family name, then validates it via Font.load() if available.
 * Returns true if registration + validation succeeded, false otherwise.
 */
async function tryRegisterFont(
  family: string,
  src: string,
  label: string
): Promise<boolean> {
  try {
    const { Font } = await import('@react-pdf/renderer');
    Font.register({
      family,
      fonts: [
        { src, fontWeight: 100 },
        { src, fontWeight: 200 },
        { src, fontWeight: 300 },
        { src, fontWeight: 400 },
        { src, fontWeight: 500 },
        { src, fontWeight: 600 },
        { src, fontWeight: 700 },
        { src, fontWeight: 800 },
        { src, fontWeight: 900 },
      ],
    });

    // Validate that react-pdf can actually resolve the font binary.
    if (typeof (Font as any).load === 'function') {
      await (Font as any).load({ fontFamily: family, fontWeight: 400 });
    }

    return true;
  } catch (e) {
    console.warn(`[react-pdf] Font registration/validation failed via ${label} for "${family}":`, e);
    // Attempt to clean up the stale registration
    try {
      const { Font } = await import('@react-pdf/renderer');
      (Font as any).clear?.();
    } catch { /* ignore */ }
    return false;
  }
}

/**
 * Prefetch remote image and convert it into a base64 Data URL to bypass CORS and load-time issues.
 */
export const prefetchImageToDataUrl = async (url: string): Promise<string> => {
  if (!url) return '';
  if (url.startsWith('data:')) return url;

  try {
    return await fetchAsDataUrl(url);
  } catch (e) {
    console.error(`[react-pdf] Image prefetch failed for "${url}":`, e);
    return url;
  }
};
