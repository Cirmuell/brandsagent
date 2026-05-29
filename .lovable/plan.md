# Brand Style Guide Feature

A new top-level **Guide** tab that compiles strategy + visual identity into a comprehensive, downloadable Brand Style Guide PDF, with a training section for sample guide references (images/PDFs) that influence both layout and content.

## 1. New tab & navigation

- Add `guide` to `NavTab` in `src/types/index.ts` and to `BottomNav.tsx` (icon: `BookOpen`).
- Mount `<BrandGuide projectId={projectId} />` in `src/pages/Index.tsx`.

## 2. Database

New migration:
- `style_guide_samples` table — `id`, `project_id` (nullable, global library), `file_path`, `file_type`, `analysis` (jsonb: layout patterns, sections, color/typography conventions extracted by AI), `thumbnail_url`, `created_at`. GRANTs + permissive RLS (matches existing project pattern).
- `brand_guides` table — `id`, `project_id`, `strategy_id`, `content` (jsonb: full structured guide), `version`, `created_at`, `updated_at`. GRANTs + permissive RLS.
- New storage bucket `style_guide_samples` (public read), policies for insert.

## 3. Training: sample brand guides

In the Guide tab, a "Train with Sample Brand Guides" panel (mirrors `TrainingUpload` styling):
- Upload PDFs/images → new edge function `analyze-style-guide`:
  - Stores file in `style_guide_samples` bucket.
  - Calls Lovable AI (`google/gemini-2.5-pro`, vision) to extract: section structure, layout patterns, typography rules used, color presentation style, spacing/grid notes, do's/don'ts framing.
  - Saves structured `analysis` jsonb + a chunked text summary into `knowledge_base` tagged `{ source: 'style_guide_sample', sample_id }` so RAG retrieves it during guide generation.
- List of uploaded samples with thumbnail + delete.

## 4. Guide generation

New edge function `generate-brand-guide`:
- Inputs: `project_id`.
- Fetches latest `strategies` row + latest `design_concepts` (logos/palette/typography from Design Studio).
- RAG: embeds query like "comprehensive brand style guide structure best practices" → pulls top-N chunks from `knowledge_base` including `style_guide_sample` entries → uses them as layout/content reference in the system prompt.
- Lovable AI (`google/gemini-2.5-pro`) returns structured JSON:
  ```
  {
    cover: { brand_name, tagline, version, date },
    strategy: { mission, vision, values, archetype, positioning, audience, tone_of_voice, brand_personality, brand_promise },
    visual: { logos[], palette[], typography{display,body,scale}, imagery_style },
    usage: { logo_clear_space, logo_min_size, logo_dos, logo_donts, color_usage_rules, color_dos_donts, typography_rules },
    voice: { tagline, elevator_pitch, sample_headlines[], sample_body_copy[], words_to_use[], words_to_avoid[] }
  }
  ```
- Upserts into `brand_guides`.

## 5. UI: `src/components/guide/BrandGuide.tsx`

- "Generate Brand Style Guide" button (disabled if no strategy or no design concepts; show inline link to fix).
- Renders the generated guide on-screen as scrollable sectioned preview (Swiss style, B&W, no rounded corners) — Cover, Strategy, Logo System, Color Palette, Typography, Usage Guidelines, Voice & Messaging.
- "Download PDF" button using `jsPDF` + `html2canvas` (same pattern as `StyleGuideExport.tsx`): one section per page, footer pagination, cover page, includes Visual Elements / Psychological Impact / Best Use Cases per logo concept (already in StyleGuideExport — reuse helpers).
- Sub-components: `GuideCover`, `GuideStrategy`, `GuideVisual`, `GuideUsage`, `GuideVoice`, `SampleTrainer`.

## 6. Files

**New**
- `src/components/guide/BrandGuide.tsx`
- `src/components/guide/SampleTrainer.tsx`
- `src/components/guide/sections/` (Cover, Strategy, Visual, Usage, Voice)
- `src/components/guide/BrandGuidePDF.tsx` (PDF renderer, shared styles with StyleGuideExport)
- `supabase/functions/analyze-style-guide/index.ts`
- `supabase/functions/generate-brand-guide/index.ts`
- Migration: `style_guide_samples`, `brand_guides`, storage bucket + policies

**Edited**
- `src/types/index.ts` — add `'guide'` to `NavTab`
- `src/components/BottomNav.tsx` — add Guide entry
- `src/pages/Index.tsx` — route `guide` tab
- `supabase/config.toml` — `verify_jwt = false` for two new functions

## Out of scope
- Editing the generated guide inline (read-only this iteration; regenerate to change).
- Versioning UI (schema supports it; only "latest" is shown).
- Changing existing `StyleGuideExport` in Design Studio.
