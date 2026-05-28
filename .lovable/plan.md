## Root cause

The `strategies` table stays empty because `generate-brand` itself is failing (credits, rate limit, missing key, or non-JSON output). The current `catch` block in `BrandBriefForm.handleGenerate` swallows the real error behind a generic "Could not generate brand identity." toast, so `insertStrategyDoc` is never reached and the manual "Save to Strategy Documents" button never renders (it lives inside `{result && …}`).

A direct insert into `strategies` with the current `project_id` works fine, confirming the DB/RLS/GRANT path is healthy.

## Fix

### 1. Surface the real generation error
In `src/components/strategy/BrandBriefForm.tsx` `handleGenerate`:
- Read both `error` and any `data?.error` returned by the edge function.
- Show the actual message in the destructive toast (e.g. "AI credits exhausted…", "Rate limit exceeded…", "LOVABLE_API_KEY is not configured", "AI did not return structured data").
- `console.error` the full error for debugging.

### 2. Save the brief even when AI fails
- Move the "Save to Strategy Documents" button out of the `{result && …}` block into the main form area, right under "Generate Brand Identity".
- `handleSaveToDocs` should work with `result || {}` so it always inserts a row built from the brief, optionally enriched with AI data when present.
- Keep the existing post-generation auto-save (so successful generations still auto-create a doc).

### 3. Add a one-line edge-function diagnostic
- On generate failure, also log the function response status from `supabase.functions.invoke` so the next failure is immediately attributable in the browser console.

### 4. Verify
After the change, in the preview:
- Click Generate with a missing/invalid provider → toast shows the real reason; clicking "Save to Strategy Documents" still creates a row.
- Click Generate with a working provider → row auto-saved, toast confirms.
- `SELECT id, name, project_id, updated_at FROM strategies ORDER BY updated_at DESC` shows new rows for the current `project_id`.

## Files to edit

- `src/components/strategy/BrandBriefForm.tsx` — real error toast, move Save button outside results, allow saving brief-only.

## Out of scope

- Changes to `generate-brand` itself, AI provider config, or the diff dialog flow.
- Schema changes to `strategies`.
