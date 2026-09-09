// Dynamically import Font when needed instead of statically to prevent react-pdf from crashing Vite builds
const registeredFonts = new Set<string>();

// Standard 14 PDF fonts natively supported by react-pdf / PDF specification without registration
const standardFonts = [
  'Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique',
  'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic',
  'Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique',
  'Symbol', 'ZapfDingbats'
];

/**
 * Strip trailing weight/style words from a font family name so react-pdf can
 * resolve it correctly via the family + fontWeight combination.
 * e.g. "Poppins Regular" → "Poppins", "Inter Bold" → "Inter"
 */
export const normalizeFontName = (name: string): string => {
  if (!name) return '';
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
  return base !== cleaned && (standardFonts.includes(base) || registeredFonts.has(base));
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
 * Try to get a Google Font's TTF data URL via jsdelivr fontsource, GWFH, or Google Fonts CSS.
 */
const fetchGoogleFontDataUrl = async (baseName: string): Promise<string | null> => {
  const fontId = baseName.toLowerCase().replace(/\s+/g, '-');

  // 1. jsdelivr fontsource – direct static TTF from high-performance global CDN
  try {
    const fontsourceUrl = `https://cdn.jsdelivr.net/fontsource/fonts/${fontId}@latest/latin-400-normal.ttf`;
    const resp = await fetch(fontsourceUrl);
    if (resp.ok) {
      const blob = await resp.blob();
      if (blob.size > 1000) {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Failed to read font blob'));
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      }
    }
  } catch (e) {
    console.warn(`[react-pdf] jsdelivr fontsource lookup failed for "${baseName}"`, e);
  }

  // 2. google-webfonts-helper – direct TTF URLs
  try {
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

  // 3. Scrape Google Fonts CSS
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
 * Look up a custom uploaded font's remote URL across localStorage.
 * Checks direct key `custom_font_{name}`, normalized base name, and the
 * `custom_fonts_list` JSON array stored by CustomFontsSettings.
 */
export const lookupCustomFontUrl = (fontName: string): string | null => {
  if (!fontName || typeof window === 'undefined') return null;
  const clean = fontName.split(',')[0].replace(/['"]/g, '').trim();
  const base = normalizeFontName(clean);

  // 1. Check direct keys
  try {
    const directClean = localStorage.getItem(`custom_font_${clean}`);
    if (directClean) return directClean;

    if (base !== clean) {
      const directBase = localStorage.getItem(`custom_font_${base}`);
      if (directBase) return directBase;
    }

    // 2. Search custom_fonts_list JSON array
    const listStr = localStorage.getItem('custom_fonts_list');
    if (listStr) {
      const list: Array<{ name: string; url: string }> = JSON.parse(listStr);
      if (Array.isArray(list)) {
        const cleanLower = clean.toLowerCase();
        const baseLower = base.toLowerCase();

        // Exact match by name
        const exact = list.find(f => {
          const fn = (f.name || '').trim().toLowerCase();
          return fn === cleanLower || fn === baseLower;
        });
        if (exact?.url) return exact.url;

        // Substring / word match (e.g. "cinzel bold" matches uploaded font named "cinzel")
        const partial = list.find(f => {
          const fn = (f.name || '').trim().toLowerCase();
          return (
            (fn.length > 2 && cleanLower.includes(fn)) ||
            (baseLower.length > 2 && fn.includes(baseLower))
          );
        });
        if (partial?.url) return partial.url;
      }
    }
  } catch (e) {
    console.warn('[pdfUtils] Error looking up custom font in localStorage:', e);
  }

  return null;
};

/**
 * Safely resolves a font family for react-pdf style definitions.
 * Returns either the registered family name (or its normalized base) or 'Helvetica'.
 */
export const resolvePdfFont = (fontFamily?: string): string => {
  if (!fontFamily) return 'Helvetica';
  const cleaned = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  if (standardFonts.includes(cleaned)) return cleaned;
  if (registeredFonts.has(cleaned)) return cleaned;
  const base = normalizeFontName(cleaned);
  if (standardFonts.includes(base) || registeredFonts.has(base)) return base;
  return 'Helvetica';
};

/**
 * Register a font for use in react-pdf.
 *
 * Key design decisions:
 * - Normalizes the family name (strips "Regular" / "Bold" / etc.) so react-pdf
 *   can resolve fontFamily + fontWeight correctly.
 * - Registers BOTH baseName ("Cinzel") AND rawName ("Cinzel Bold") in react-pdf's
 *   Font registry so direct references under either name resolve properly.
 * - For custom uploaded fonts: resolves direct URLs from localStorage (direct key or custom_fonts_list).
 * - Falls back to Google Fonts (jsdelivr fontsource / GWFH / CSS scrape) for non-custom fonts.
 * - Registers BOTH fontStyle: 'normal' and fontStyle: 'italic' for all weights 100-900 so
 *   italicized text elements never crash font resolution.
 * - Only marks a font as registered after Font.register() and Font.load() succeed.
 */
export const registerGoogleFont = async (fontFamily: string, explicitFontUrl?: string) => {
  if (!fontFamily) return;
  const rawName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  // Always register under the base (weight-free) name
  const baseName = normalizeFontName(rawName);

  const rawIsStd = standardFonts.includes(rawName);
  const baseIsStd = standardFonts.includes(baseName);
  const rawIsReg = registeredFonts.has(rawName);
  const baseIsReg = registeredFonts.has(baseName);

  if ((rawIsStd || rawIsReg) && (baseIsStd || baseIsReg)) {
    return;
  }

  // ── Resolve the font source URL ──────────────────────────────────────────
  // Priority: explicit arg → lookupCustomFontUrl by raw name → lookupCustomFontUrl by base name
  let customFontUrl: string | null = null;
  if (typeof window !== 'undefined') {
    customFontUrl =
      explicitFontUrl ||
      lookupCustomFontUrl(rawName) ||
      (rawName !== baseName ? lookupCustomFontUrl(baseName) : null) ||
      null;
  }

  // ── Attempt 1: Direct URL (react-pdf fetches internally) ─────────────────
  if (customFontUrl) {
    const registered = await tryRegisterFont(baseName, customFontUrl, 'direct-url', rawName);
    if (registered) {
      registeredFonts.add(baseName);
      registeredFonts.add(rawName);
      console.log(`[react-pdf] Registered custom font "${baseName}" ("${rawName}") via direct URL`);
      return;
    }

    // ── Attempt 2: Data URL fallback (if direct URL fails, e.g. CORS) ────
    try {
      console.log(`[react-pdf] Direct URL failed for "${baseName}", trying data URL...`);
      const dataUrl = await fetchAsDataUrl(customFontUrl);
      const registered2 = await tryRegisterFont(baseName, dataUrl, 'data-url', rawName);
      if (registered2) {
        registeredFonts.add(baseName);
        registeredFonts.add(rawName);
        console.log(`[react-pdf] Registered custom font "${baseName}" ("${rawName}") via data URL`);
        return;
      }
    } catch (e) {
      console.warn(`[react-pdf] Data URL conversion failed for "${baseName}":`, e);
    }
  }

  // ── Attempt 3: Google Fonts / CDN ──────────────────────────────────────────
  const googleDataUrl = await fetchGoogleFontDataUrl(baseName);
  if (googleDataUrl) {
    const registered3 = await tryRegisterFont(baseName, googleDataUrl, 'google-fonts', rawName);
    if (registered3) {
      registeredFonts.add(baseName);
      registeredFonts.add(rawName);
      console.log(`[react-pdf] Registered Google Font "${baseName}" ("${rawName}")`);
      return;
    }
  }

  console.warn(`[react-pdf] All font sources exhausted for "${rawName}". Will fall back to Helvetica.`);
};

/**
 * Core registration helper. Registers the font with react-pdf under the given
 * family name across all weights AND both normal and italic styles,
 * then validates it via Font.load() if available.
 * Also registers aliasFamily (e.g. "Cinzel Bold") if provided and distinct from family.
 * Returns true if registration + validation succeeded, false otherwise.
 */
async function tryRegisterFont(
  family: string,
  src: string,
  label: string,
  aliasFamily?: string
): Promise<boolean> {
  try {
    const { Font } = await import('@react-pdf/renderer');
    const weights = [100, 200, 300, 400, 500, 600, 700, 800, 900];
    const fonts: { src: string; fontWeight: number; fontStyle: 'normal' | 'italic' }[] = [];
    for (const w of weights) {
      fonts.push({ src, fontWeight: w, fontStyle: 'normal' });
      fonts.push({ src, fontWeight: w, fontStyle: 'italic' });
    }

    Font.register({
      family,
      fonts,
    });

    if (aliasFamily && aliasFamily !== family) {
      Font.register({
        family: aliasFamily,
        fonts,
      });
    }

    // Validate that react-pdf can actually resolve the font binary for both normal and italic
    if (typeof (Font as any).load === 'function') {
      await (Font as any).load({ fontFamily: family, fontWeight: 400, fontStyle: 'normal' });
      await (Font as any).load({ fontFamily: family, fontWeight: 400, fontStyle: 'italic' });
      if (aliasFamily && aliasFamily !== family) {
        await (Font as any).load({ fontFamily: aliasFamily, fontWeight: 400, fontStyle: 'normal' });
        await (Font as any).load({ fontFamily: aliasFamily, fontWeight: 400, fontStyle: 'italic' });
      }
    }

    return true;
  } catch (e) {
    console.warn(`[react-pdf] Font registration/validation failed via ${label} for "${family}":`, e);
    // Cleanup stale failed registration from FontStore so it does not poison future lookups
    try {
      const { Font } = await import('@react-pdf/renderer');
      const registered = (Font as any).getRegisteredFonts?.();
      if (registered && registered[family]) {
        delete registered[family];
      }
      if (aliasFamily && registered && registered[aliasFamily]) {
        delete registered[aliasFamily];
      }
    } catch { /* ignore */ }
    registeredFonts.delete(family);
    if (aliasFamily) registeredFonts.delete(aliasFamily);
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
