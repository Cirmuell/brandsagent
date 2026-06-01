## Why the current output looks basic

Two real problems:

1. **The PDF templates are plain.** Today's renderer (`GuidePdfPages` inside `BrandGuide.tsx`) is one Swiss/B&W layout with a few border/typography tweaks per template. No hero pages, no full-bleed color, no large typography specimens, no palette ratio bars, no logo lockup pages, no quote pages, no imagery — i.e. none of the things that make a modern brand guideline (Spotify, Mailchimp, Stripe, Notion, Linear, Uber) feel like a brand guideline.
2. **Sample uploads don't actually influence the output.** The `analyze-style-guide` function stores rich JSON (`layout_patterns`, `typography_style`, `color_presentation`, `visual_style`, `sections`) but the generator only pulls a flat text summary from `knowledge_base` and passes it as "mirror structure & depth, not content". Nothing in the renderer ever sees the sample analysis, so visual learning is impossible.

This plan fixes both.

## What we'll build

### 1. Feed sample DNA into both generation and rendering

`generate-brand-guide` will:
- Query `style_guide_samples` directly (not only `knowledge_base`) for the 3 most recent samples scoped first to the selected `project_id`, then global.
- Aggregate their `analysis` into a `style_dna` object: dominant `visual_style`, common `sections`, `layout_patterns`, `typography_style`, `color_presentation`, `logo_usage_rules`.
- Inject `style_dna` into the system prompt as concrete instructions ("guides like these use full-bleed color pages, oversized type specimens, …").
- Persist `style_dna` inside `brand_guides.content.style_dna` so the renderer can read it too.

The renderer will read `style_dna` and use it to bias layout choices (density, hero composition, color-block usage, type-specimen size).

### 2. Replace the renderer with a modern, multi-layout PDF engine

New file `src/components/guide/BrandGuidePDF.tsx` exporting `GuidePdfPages`, replacing the inline one. It will use the brand's **own palette and typography** (loaded from `design_concepts`) so each guide looks branded — not a white Swiss template.

Pages per section (each is a `.pdf-page` A4 div, rendered by the existing html2canvas pipeline):

- **Cover** — full-bleed primary-color page, oversized brand name in display font, tagline, version chip.
- **Index / Contents** — numbered TOC with section markers.
- **Strategy** — 1-page mission/vision/values spread + a full-bleed "Brand Promise" quote page set in the display font on the brand's accent color.
- **Logo System** — large hero of the analyzed logo on neutral, then a "Clear Space" page (logo with measured padding ring), "Minimum Size" page (scale ladder), "Do's & Don'ts" grid (4 + 4 with red-cross overlays generated as CSS).
- **Color Palette** — (a) Hero swatch grid with HEX/RGB/CMYK and role; (b) Proportion / ratio bar page (60-30-10) computed from the palette; (c) Color pairings page (text-on-color legibility samples).
- **Typography** — (a) Display specimen page ("Aa" 320pt in the display font); (b) Body specimen page with paragraph in the body font; (c) Type scale page (H1–caption ladder with px values).
- **Voice & Messaging** — Tagline hero, elevator pitch column, sample headlines as oversized pull quotes, words-to-use / words-to-avoid as two-column list.
- **Back cover** — brand mark + version + date on accent color.

All pages will use real CSS (gradients, large type, full-bleed color, vertical labels, grid systems) so html2canvas captures a rich layout, not a B&W form.

### 3. Three visually distinct templates (not just typography tweaks)

The three templates will differ in actual layout language, not just borders:

- **Editorial Swiss** — white + 1 accent, thin rules, vertical sidebar labels, restrained, magazine grid.
- **Modern Minimal** — generous whitespace, single accent stripe, oversized numerals as section markers, mono labels.
- **Bold Magazine** — full-bleed color hero pages, oversized condensed display type, color blocks behind sections, expressive pull quotes.

Each template is a config object (palette mapping, type scale, page background rules, hero composition) consumed by the same renderer.

### 4. Make the on-screen preview match the PDF

Reuse the same `GuidePdfPages` for the visible preview (scaled down) so what users see in "Live Preview" and after generation is what they download. Drop the separate Swiss-only `GuidePreview` block.

### 5. Surface "sample influence" to the user

Under the Live Preview header, show a small chip: "Learning from N samples · style: <visual_style>" so it's visible the trainer is actually doing something. Empty state shows "No samples uploaded — using default modern guideline patterns."

## Technical notes

- No DB migrations required; `brand_guides.content` is `jsonb` and we just add a `style_dna` key.
- Renderer stays HTML + html2canvas + jsPDF (no new deps). Each page is a fixed A4 div (`794×1123px @ 96dpi`, captured at scale 2).
- Brand fonts: load Google Fonts dynamically based on `design_concepts.typography.display` / `.body` with a safe fallback chain. If a font isn't loadable, fall back to Inter / Playfair.
- Logo image: continue using the analyzed-logo-only rule already in `generate-brand-guide`.
- All colors are HSL via inline styles on the PDF pages (PDF pages can't use Tailwind tokens reliably with html2canvas), but on-screen chrome stays on the semantic design tokens per project rules.

## Files

**Edited**
- `supabase/functions/generate-brand-guide/index.ts` — fetch samples, build `style_dna`, inject into prompt, persist in content.
- `src/components/guide/BrandGuide.tsx` — swap inline renderer for `BrandGuidePDF`, add sample-influence chip, share renderer between preview and export.

**New**
- `src/components/guide/BrandGuidePDF.tsx` — `GuidePdfPages` + per-template config + page components (`CoverPage`, `LogoSystemPage`, `PaletteRatioPage`, `TypeSpecimenPage`, etc.).

## Out of scope (this pass)

- Generating new brand imagery/photography for the imagery section (we'll style the text block instead).
- Editing the guide inline.
- Per-page custom reordering.
