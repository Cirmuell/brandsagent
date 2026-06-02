## Goal

Every newly generated or extracted brand strategy should become its **own** entry in Strategy Documents. Nothing should silently overwrite a previously saved strategy.

## Root cause

Two code paths can replace an existing strategy:

1. **`BrandImageExtractor` apply** (`src/pages/Index.tsx`, lines ~125–134): finds the first existing strategy for the project and `UPDATE`s it with extracted fields, then reloads. → overwrites the prior saved doc.
2. **`useStrategySync` (TriangleForm)**: when opened without a `loadStrategyId`, it starts blank and inserts on first save (good), but if the user re-opens the Strategy tab and edits, no `loadStrategyId` is passed and a *fresh* row is created — which is correct. However, after a Generate run, the in-memory row id is reused, so subsequent typed edits update that generated row (acceptable). No change needed here, but we should make Generate always start a new row even when one is currently in memory.

The `BrandBriefForm` Generate flow and `StrategyDiffDialog` already use `insertStrategyDoc` (plain insert) — they're fine and should stay.

## Changes

### 1. `src/pages/Index.tsx` — stop overwriting on brand image/URL extract
Replace the inline `select → update → reload` block in the `BrandImageExtractor.onApply` handler with a call to `insertStrategyDoc`, so each extraction creates a brand-new Strategy Document. Drop the `window.location.reload()`; instead toast and navigate to the Strategies list (or just toast — keeping current tab).

```ts
onApply={async (fields) => {
  const { insertStrategyDoc } = await import('@/lib/strategyAutoSave');
  await insertStrategyDoc(projectId, {
    brand_name: fields.name,
    target_audience: fields.audience,
    competitors: fields.competitors,
    differentiator: fields.differentiators,
    tone: fields.tone_of_voice,
  }, { /* AI-shape fields */ }, fields);
  // toast + optionally refresh stats
}}
```

(We pass `fields` as the `overrides` arg so all extracted columns land verbatim on the new row.)

### 2. `src/components/strategy/BrandBriefForm.tsx` — keep auto-save as new row (already correct)
No code change. Add a small clarifying comment: every Generate click intentionally creates a new Strategy Document.

### 3. `src/hooks/useStrategySync.ts` — expose a `reset()` helper
Add a `reset()` that clears the in-memory `id` so the next `save()` inserts a new row. This lets future "start a new strategy from blank" buttons work without reload. Not wired to UI yet (no UI change requested), just provided for completeness.

### 4. Verification
- Generate a strategy → confirm a new row appears in `strategies`.
- Generate a second one → confirm two distinct rows in Strategy Documents (not 1).
- Apply a URL-extracted brand → confirm a third distinct row, prior rows untouched.
- TriangleForm edits on an opened existing strategy (`loadStrategyId` set) still update that one row (expected — explicit edit, not generation).

## Files touched
- `src/pages/Index.tsx` (extractor onApply handler)
- `src/components/strategy/BrandBriefForm.tsx` (comment only)
- `src/hooks/useStrategySync.ts` (add `reset` helper)

No DB migrations needed.
