

# Fix Plan: PDF/Image Content Extraction and Seed Deduplication

## Problem Summary
1. **PDFs**: `file.text()` reads raw binary bytes instead of extracting text content. Result: gibberish in the database.
2. **Images**: Falls back to direct Gemini API (quota exhausted), stores just "Image uploaded: filename".
3. **Seed duplication**: Each "Train" click inserts all 11 documents again with a new timestamp, never checking for existing data. You have 446 rows for only 19 unique topics.

---

## Plan

### 1. Fix `embed-doc` Edge Function for proper PDF/Image extraction

**PDF handling**: Use Lovable AI gateway (Gemini 2.5 Flash with vision) to extract text from PDFs. Upload the PDF to storage, create a signed URL, then send it to the AI as a document with a prompt like "Extract all text content from this document verbatim." This replaces the broken `file.text()` approach.

**Image handling**: Switch from the direct Gemini API (which hits your quota) to the Lovable AI gateway. Send images as base64 inline data for analysis.

**For both**: The AI will return actual readable content that gets stored in the `content` column.

### 2. Fix `seed-knowledge` to prevent duplicates

- Before inserting, delete all existing rows where `metadata->>'type' = 'expert_knowledge'`
- Then insert the fresh corpus
- This means "Train" always results in exactly one clean copy of the knowledge base
- "Retrain" replaces old data with the latest corpus version

### 3. Clean up existing duplicate data

- Run a migration or one-time cleanup to delete duplicate seed entries, keeping only the latest batch
- Clean up the broken PDF/image entries (raw binary content) so the knowledge base is healthy

### 4. Update `TrainingUpload.tsx`

- Rename the "Train" button behavior to make it clear it replaces (not appends) seed data
- Add a note that uploaded PDFs and images will be AI-extracted

---

## Technical Details

**Edge Function `embed-doc` changes:**
- For PDFs: Read file as ArrayBuffer, convert to base64, send to Lovable AI gateway (`https://ai.lovable.dev/chat/completions`) with model `google/gemini-2.5-flash` using inline_data with mime_type `application/pdf`
- For images: Same approach, base64 encode and send via Lovable AI gateway vision endpoint
- Both use `LOVABLE_API_KEY` (already configured) instead of `GEMINI_API_KEY`

**Edge Function `seed-knowledge` changes:**
- Add `DELETE FROM knowledge_base WHERE metadata->>'type' = 'expert_knowledge'` before inserting
- Remove the timestamp from source IDs (use static `seed_0`, `seed_1`, etc.)

**Files to modify:**
- `supabase/functions/embed-doc/index.ts`
- `supabase/functions/seed-knowledge/index.ts`
- `src/components/training/TrainingUpload.tsx` (minor label updates)

