import React from 'react';
import { registerGoogleFont, prefetchImageToDataUrl, normalizeFontName } from '@/utils/pdfUtils';
import { type TemplateId } from '@/components/guide/BrandGuidePDF';

export const TEMPLATE_FONT_DEFAULTS: Record<TemplateId, { display: string; body: string }> = {
  editorial: { display: 'Playfair Display', body: 'Helvetica' },
  minimal: { display: 'Helvetica', body: 'Helvetica' },
  magazine: { display: 'Archivo Black', body: 'Helvetica' },
  corporate: { display: 'Merriweather', body: 'Source Sans Pro' },
  'dark-luxury': { display: 'Cormorant Garamond', body: 'Montserrat' },
  startup: { display: 'Space Grotesk', body: 'Inter' },
};

export const exportBrandGuidePdf = async (guide: any) => {
  if (!guide) throw new Error("No guide provided");
  const name = String(guide?.cover?.brand_name || 'brand').replace(/\s+/g, '-').toLowerCase();
  
  // Register fonts dynamically
  const tpl = (guide.template || 'editorial') as TemplateId;
  const fontDefaults = TEMPLATE_FONT_DEFAULTS[tpl] || TEMPLATE_FONT_DEFAULTS.editorial;
  const displayFont = guide.visual?.typography?.display || fontDefaults.display;
  const bodyFont = guide.visual?.typography?.body || fontDefaults.body;
  const typo = guide.visual?.typography as any;

  // Resolve font URL: prefer explicit field on typography, then custom_fonts map,
  // then fall back to localStorage (set by CustomFontsSettings or ConceptGeneration).
  // Also tries the normalized base name (e.g. "Poppins" for "Poppins Regular").
  const resolveUrl = (font: string, explicit?: string) => {
    if (explicit) return explicit;
    if (typo?.custom_fonts?.[font]) return typo.custom_fonts[font];
    const base = normalizeFontName(font);
    if (base !== font && typo?.custom_fonts?.[base]) return typo.custom_fonts[base];
    try {
      return (
        localStorage.getItem(`custom_font_${font}`) ||
        (base !== font ? localStorage.getItem(`custom_font_${base}`) : null) ||
        undefined
      );
    } catch {
      return undefined;
    }
  };

  const displayUrl = resolveUrl(displayFont, typo?.display_url);
  const bodyUrl = resolveUrl(bodyFont, typo?.body_url);

  try {
    await registerGoogleFont(displayFont, displayUrl);
  } catch (err) {
    console.warn(`[exportBrandGuidePdf] Could not register display font "${displayFont}":`, err);
  }

  try {
    await registerGoogleFont(bodyFont, bodyUrl);
  } catch (err) {
    console.warn(`[exportBrandGuidePdf] Could not register body font "${bodyFont}":`, err);
  }

  // Prefetch images to Base64 to bypass CORS in react-pdf
  let resolvedGuide = { ...guide };
  if (guide.visual?.logos) {
    const prefetchPromises = guide.visual.logos.map(async (logo: any) => {
      const resolvedLogo = { ...logo };
      if (logo.image_url) {
        resolvedLogo.image_url = await prefetchImageToDataUrl(logo.image_url);
      }
      if (logo.variants && typeof logo.variants === 'object') {
        const variantEntries = Object.entries(logo.variants);
        const resolvedVariants: Record<string, string> = {};
        for (const [key, val] of variantEntries) {
          if (typeof val === 'string' && val.trim().length > 0) {
            resolvedVariants[key] = await prefetchImageToDataUrl(val);
          }
        }
        resolvedLogo.variants = resolvedVariants;
      }
      return resolvedLogo;
    });
    const resolvedLogos = await Promise.all(prefetchPromises);
    resolvedGuide.visual = { ...guide.visual, logos: resolvedLogos };
  }

  const { pdf } = await import('@react-pdf/renderer');
  const { BrandGuidePdfDoc } = await import('@/components/guide/BrandGuidePdfDoc');
  
  let blob: Blob;
  try {
    blob = await pdf(<BrandGuidePdfDoc guide={resolvedGuide} />).toBlob();
  } catch (renderError: any) {
    console.warn('[exportBrandGuidePdf] Render failed with custom typography, retrying with safe standard Helvetica fallback:', renderError);
    // Bulletproof fallback: sanitize typography to standard Helvetica so export NEVER fails
    const safeFallbackGuide = {
      ...resolvedGuide,
      visual: {
        ...(resolvedGuide.visual || {}),
        typography: {
          ...(resolvedGuide.visual?.typography || {}),
          display: 'Helvetica',
          body: 'Helvetica',
        },
      },
    };
    blob = await pdf(<BrandGuidePdfDoc guide={safeFallbackGuide} />).toBlob();
  }
  
  // Trigger download
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}-brand-guidelines.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
