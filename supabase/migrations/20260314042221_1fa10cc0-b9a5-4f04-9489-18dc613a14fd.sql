ALTER TABLE public.strategies 
ADD COLUMN IF NOT EXISTS brand_personality text,
ADD COLUMN IF NOT EXISTS tone_of_voice text[],
ADD COLUMN IF NOT EXISTS positioning_statement text,
ADD COLUMN IF NOT EXISTS tagline text,
ADD COLUMN IF NOT EXISTS competitors text,
ADD COLUMN IF NOT EXISTS differentiators text,
ADD COLUMN IF NOT EXISTS brand_promise text,
ADD COLUMN IF NOT EXISTS elevator_pitch text;