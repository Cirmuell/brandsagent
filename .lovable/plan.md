## Problem

The Brand Brief form's "Generate Brand Identity" button is supposed to auto-insert a new row into the `strategies` table (Strategy Documents) right after generation. The code path exists in `src/components/strategy/BrandBriefForm.tsx` (`handleGenerate`), but the `strategies` table is currently empty — confirmed via DB query — so the insert is silently not happening when the user generates.

Most likely causes:
1. The insert payload uses ARRAY columns (`values`, `tone_of_voice`) with values that may arrive as strings/undefined from the AI response, causing Postgres to reject the row. The catch block swallows the error and only shows a generic toast.
2. The auto-save runs only inside the Brand Brief form. If the user generates via another path (image extractor, chat refinement, or simply pastes into the form), no doc is created.
3. The user has no visible signal of what actually failed.

## Fix

### 1. Harden the auto-save in `BrandBriefForm.handleGenerate`
- Normalize array fields before insert:
  - `values`: coerce to `string[]` (if string, split on commas; if array, keep; else `[]`).
  - `tone_of_voice`: same coercion; fall back to `brief.tone` only if it is already an array of strings.
- Ensure `name` always has a value (fallback `'Untitled Strategy'`) so the row is recognisable in the Documents list.
- Trim all string fields and drop `undefined`s explicitly.
- Surface the real error in the toast (`saveErr.message`) and log the full Supabase error object so it's visible in console/network when the next attempt happens.
- After a successful insert, also pass the new doc id back via `onGenerated` so the calling page can optionally navigate to it.

### 2. Re-use the same save helper from `StrategyDiffDialog.handleApply`
- Extract a small pure helper `buildStrategyDocFromAI(brief, data)` in a shared module (`src/lib/strategyAutoSave.ts`) so:
  - "Generate" auto-creates the doc.
  - "Apply to Strategy" (via the diff dialog) — when invoked on a brand-new brief with no `loadStrategyId` — also performs an insert (matches the project memory rule that Apply always creates a distinct record per brand).
- The helper returns `{ id, error }` and the caller decides toast wording.

### 3. Verify
- After the change, generate a brand identity once, then run `SELECT id, name, project_id, updated_at FROM strategies ORDER BY updated_at DESC` to confirm a row appears.
- If the insert still fails, the toast and console will now show the exact column/constraint error so the next fix is targeted.

## Files to edit

- `src/components/strategy/BrandBriefForm.tsx` — robust payload, real error toast, return new id.
- `src/components/strategy/StrategyDiffDialog.tsx` — call the same helper for unsaved briefs.
- `src/lib/strategyAutoSave.ts` — new shared helper (payload builder + insert).

## Out of scope

- Auto-save from `BrandChat` and `BrandImageExtractor` (user confirmed scope is the Brand Brief flow only).
- Schema changes to `strategies`.
