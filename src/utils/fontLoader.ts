/**
 * Universal dynamic in-browser font loader.
 * Supports:
 * 1. Custom uploaded fonts (.ttf) via the native browser FontFace API.
 * 2. Google Fonts via dynamic stylesheet links.
 */
export async function loadFontInBrowser(fontFamily?: string, explicitUrl?: string): Promise<void> {
  if (!fontFamily || typeof window === 'undefined') return;
  const cleanName = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  if (
    !cleanName ||
    cleanName === 'Helvetica' ||
    cleanName === 'Arial' ||
    cleanName === 'sans-serif' ||
    cleanName === 'serif' ||
    cleanName === 'Courier' ||
    cleanName === 'monospace'
  ) {
    return;
  }

  // 1. Check if a custom font URL is available (explicitly or in localStorage)
  const customUrl = explicitUrl || localStorage.getItem(`custom_font_${cleanName}`);
  if (customUrl) {
    try {
      // Check if already registered in document.fonts
      let alreadyLoaded = false;
      document.fonts.forEach((font) => {
        if (font.family.toLowerCase().replace(/['"]/g, '') === cleanName.toLowerCase()) {
          alreadyLoaded = true;
        }
      });
      if (alreadyLoaded) return;

      const fontFace = new FontFace(cleanName, `url(${customUrl})`);
      const loadedFace = await fontFace.load();
      document.fonts.add(loadedFace);
      console.log(`[fontLoader] Loaded custom font "${cleanName}" into browser document.fonts`);
      return;
    } catch (err) {
      console.warn(`[fontLoader] Failed to load custom font "${cleanName}" in browser:`, err);
    }
  }

  // 2. Otherwise load via Google Fonts
  try {
    const linkId = `google-font-${cleanName.toLowerCase().replace(/\s+/g, '-')}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      const encoded = cleanName.replace(/\s+/g, '+');
      link.href = `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400&display=swap`;
      document.head.appendChild(link);
    }
  } catch (err) {
    console.warn(`[fontLoader] Failed to load Google Font "${cleanName}":`, err);
  }
}
