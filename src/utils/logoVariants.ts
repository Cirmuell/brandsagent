export interface LogoVariantMeta {
  label: string;
  desc: string;
  order: number;
}

export const LOGO_VARIANT_META: Record<string, LogoVariantMeta> = {
  primary: {
    label: 'Primary Logo',
    desc: 'Main logo with full design and tagline.',
    order: 1,
  },
  secondary: {
    label: 'Secondary Logo',
    desc: 'Alternate layout for flexible usage.',
    order: 2,
  },
  submark: {
    label: 'Submark',
    desc: 'Simplified symbol for smaller spaces.',
    order: 3,
  },
  wordmark: {
    label: 'Wordmark',
    desc: 'Text-only logo using brand font.',
    order: 4,
  },
  stacked: {
    label: 'Stacked Logo',
    desc: 'Vertical version for tighter spaces.',
    order: 5,
  },
  favicon: {
    label: 'Favicon / Icon',
    desc: 'Tiny icon for browser tabs & app icons.',
    order: 6,
  },
};

export function getVariantInfo(key: string): LogoVariantMeta {
  const normalized = key.toLowerCase().trim();
  if (LOGO_VARIANT_META[normalized]) {
    return LOGO_VARIANT_META[normalized];
  }
  const formatted = key
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    label: formatted.endsWith('Logo') || formatted.endsWith('Mark') ? formatted : `${formatted} Logo`,
    desc: 'Alternate mark for specialized brand applications.',
    order: 99,
  };
}

export interface PreparedLogoVariant extends LogoVariantMeta {
  key: string;
  url: string;
}

export function parseAndSortVariants(variants?: Record<string, string> | null): PreparedLogoVariant[] {
  if (!variants || typeof variants !== 'object') return [];

  return Object.entries(variants)
    .filter(([_, url]) => typeof url === 'string' && url.trim().length > 0)
    .map(([key, url]) => ({
      key,
      url,
      ...getVariantInfo(key),
    }))
    .sort((a, b) => a.order - b.order);
}

export function chunkVariants<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}
