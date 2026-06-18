## Root cause (from edge logs)

```
AI error 402 {"type":"payment_required","message":"Not enough credits"}
generate-brand-guide error: Error: AI generation failed (402): ...
```

The Guide function and its prompt are fine — it just can't call the model because **Lovable AI credits are exhausted**. The current code throws a generic 500 on any non-OK AI response, so the client displays the unhelpful "Edge Function returned a non-2xx status code."

## Recommended fix

You have two unblock paths. Both are supported by the current code with no architecture change.

**A. Top up Lovable AI credits** — Workspace → Plans & credits → buy credits. Nothing else to change; generation works again immediately.

**B. Use your own AI key (already wired in this app)** — Settings → AI Provider Settings → paste an OpenAI / Gemini / Anthropic key + model. The Guide function already branches to `customProvider` when present (`supabase/functions/generate-brand-guide/index.ts` lines 65–84), bypassing the Lovable Gateway, so it works independent of Lovable credit balance.

In parallel, make the error surface clearly so this is never opaque again.

## Code changes (presentation-only, no business logic)

1. `supabase/functions/generate-brand-guide/index.ts`
   - At the `if (!aiRes.ok)` branch (line 269), inspect `aiRes.status`. Instead of throwing a generic error, return HTTP 200 with a structured payload — same pattern we used in `send-invite-email`:
     - `402` → `{ success: false, errorCode: "AI_CREDITS_EXHAUSTED", message: "Lovable AI credits are exhausted. Top up in Workspace → Plans & credits, or add your own AI key in Settings → AI Provider Settings.", providerStatus: 402 }`
     - `429` → `AI_RATE_LIMITED` with a "try again shortly" message.
     - `401` / `403` → `AI_AUTH_FAILED` with a "check your custom AI key" message (only meaningful when `hasCustomProvider`).
     - other → `AI_ERROR` with the raw provider message.
   - Keep the existing `system_error_logs` insert so admins still see the trail.

2. `src/components/guide/BrandGuide.tsx`
   - Where it calls `supabase.functions.invoke('generate-brand-guide', ...)`, read `data.errorCode`. When it equals `AI_CREDITS_EXHAUSTED`, show a toast with the actionable copy and an "Open AI Provider Settings" hint. Fall back to a generic toast otherwise.

No DB, RLS, prompt, schema, or generation-pipeline changes. Strictly: clearer error surfacing + the two recovery paths above.

## Verification

- With credits still empty → trigger "Generate brand style guide": user sees a clear, named error pointing to the two recovery paths, not "non-2xx status code".
- After topping up credits **or** adding a custom AI key in Settings → generation completes end-to-end with no other code changes.
