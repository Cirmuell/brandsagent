import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

const BRAND_KNOWLEDGE_CORPUS = [
  {
    topic: "Color Psychology Research — Empirical Foundations",
    content: `## Color Psychology in Branding: Evidence-Based Principles

### Source: Labrecque & Milne (2012) — "Exciting Red and Competent Blue"
Published in the Journal of the Academy of Marketing Science, this landmark study empirically tested how specific hue, saturation, and value (HSV) dimensions influence brand personality perceptions:

**Key Findings:**
- **Hue effects on brand personality:** Blue hues increase perceptions of competence and trust. Red hues increase perceptions of excitement and energy. Yellow hues increase sincerity perceptions. Purple hues map strongly to sophistication.
- **Saturation effects:** Higher saturation increases excitement perceptions across all hues. Lower saturation increases sincerity and ruggedness perceptions.
- **Value (lightness) effects:** Lighter values increase sincerity. Darker values increase sophistication and competence.

### Source: Elliot & Maier (2014) — "Color Psychology: Effects of Perceiving Color on Psychological Functioning"
Published in the Annual Review of Psychology:
- Color-in-context theory: the same color can evoke different psychological responses depending on context.
- Red in achievement contexts signals danger/failure (reduces performance); red in romantic/social contexts signals attractiveness and status.
- Blue consistently improves creative task performance across studies.

### Source: Singh (2006) — "Impact of Color on Marketing"
Published in Management Decision:
- 62-90% of snap judgements about products are based on color alone.
- Color increases brand recognition by up to 80%.
- Appropriateness of color for the specific brand is more important than any universal color association.

### Color-Archetype Mapping — Derived from Jungian Archetype Theory (Mark & Pearson, 2001)
Rather than prescribing specific hex codes, the relationship between archetypes and color is based on the emotional territory each archetype occupies:

**Motivation: Stability & Control**
- The Ruler archetype occupies authority, order, and premium quality → colors should convey gravitas and exclusivity. Historically: deep navy, burgundy, gold tones.
- The Caregiver occupies warmth, protection, and trust → colors should feel nurturing. Research shows warm greens and soft teals score highest on trust + warmth dimensions (Labrecque & Milne, 2012).

**Motivation: Independence & Fulfillment**
- The Sage values knowledge and truth → colors should signal intellectual depth. Blue is the most universally associated with trust and intelligence across 10+ cross-cultural studies (Hupka et al., 1997).
- The Explorer values freedom and discovery → colors should evoke the natural world. Earth tones and sky tones map to openness and adventure.
- The Innocent values simplicity and optimism → light, airy, unsaturated palettes with high value (lightness) score highest on sincerity.

**Motivation: Mastery & Risk**
- The Hero values courage and achievement → high-saturation, warm hues (red-orange range) with strong contrast signal energy and action.
- The Outlaw/Rebel values disruption → high contrast, unconventional color combinations, often involving black as a dominant with a single high-energy accent.
- The Magician values transformation → traditionally associated with violet/purple (rarity in nature = special quality) and metallic tones.

**Motivation: Belonging & Enjoyment**
- The Lover values intimacy and passion → warm, rich tones in the red-pink-burgundy family, often with luxurious depth.
- The Jester values joy and spontaneity → high-saturation, high-value (bright) colors, often in unexpected or playful combinations.
- The Everyman values belonging → approachable, unsaturated, warm neutral tones. Nothing that feels exclusive or intimidating.
- The Creator values self-expression → creative palettes that break convention while maintaining harmony.

### Color Harmony Theory — Source: Itten (1961), "The Art of Color"
Johannes Itten's color harmony principles from the Bauhaus:
- **Complementary harmony:** Colors opposite on the color wheel create maximum contrast and vibrance. Use when the brand needs to feel energetic and dynamic.
- **Analogous harmony:** Colors adjacent on the wheel create cohesion and calm. Use for brands that need to feel harmonious and natural.
- **Triadic harmony:** Three evenly spaced hues create balanced variety. Use when the brand needs to feel versatile and colorful.
- **Split-complementary:** A base hue + two hues adjacent to its complement. Vibrant but less tense than pure complementary.

### WCAG Contrast — Source: W3C Web Content Accessibility Guidelines 2.1
- AA Normal Text: 4.5:1 minimum contrast ratio
- AA Large Text (18px+ or 14px+ bold): 3:1 minimum
- AAA Normal Text: 7:1 minimum
- These are legal requirements in many jurisdictions (ADA, EU Accessibility Act).

### Building a Brand Color Palette — Process
1. Start with the brand's archetype emotional territory (not a predefined hex code)
2. Consider the industry context — what colors are overused vs. underrepresented (competitive differentiation)
3. Apply color psychology research to select hue families that align with desired brand personality dimensions
4. Use saturation and value to fine-tune the emotional register (exciting vs. sincere vs. sophisticated)
5. Apply a color harmony system (complementary, analogous, triadic) for palette coherence
6. Validate WCAG contrast for all foreground/background combinations
7. Test across contexts: digital screens, print, photography overlay, dark/light backgrounds`
  },
  {
    topic: "Typography Science and Brand Perception",
    content: `## Typography in Brand Identity — Research-Based Principles

### Source: Doyle & Bottomley (2006) — "Font Appropriateness and Brand Choice"
Published in Journal of Business Research:
- Typeface personality significantly affects brand attitude and purchase intent.
- Serif typefaces increase perceptions of elegance, refinement, and tradition.
- Sans-serif typefaces increase perceptions of modernity, cleanliness, and innovation.
- The fit between typeface personality and brand personality is more important than the typeface itself.

### Source: Henderson, Giese & Cote (2004) — "Impression Management Using Typeface Design"
Published in Journal of Marketing:
- Identified six dimensions of typeface perception: elaborate, harmony, natural, weight, compressed, flourish.
- Typefaces with high "natural" scores (humanist sans-serifs) increase perceived sincerity.
- Typefaces with high "weight" scores (bold grotesques) increase perceived ruggedness and competence.
- Typefaces with high "elaborate" and "flourish" scores (script, decorative serif) increase perceived sophistication.

### Type Classification and Brand Personality Mapping
**Old Style Serif (Garamond, Caslon, Palatino):**
Origin: 15th-16th century humanist calligraphy. Characteristics: diagonal stress, moderate contrast, bracketed serifs.
Brand fit: Heritage, literary, academic, legal, finance. Communicates: tradition, credibility, establishment.

**Transitional Serif (Baskerville, Times New Roman, Georgia):**
Origin: 18th century rationalism. Higher contrast, more vertical stress.
Brand fit: Publishing, journalism, corporate institutional. Research note: Baskerville was found to be the most "trustworthy" typeface in a New York Times experiment (Morris, 2012).

**Modern/Didone Serif (Bodoni, Didot, Playfair Display):**
Origin: Late 18th century. Extreme thick-thin contrast, unbracketed hairline serifs.
Brand fit: Fashion, luxury, beauty, high-end editorial. The high contrast creates visual drama and elegance.

**Slab Serif (Rockwell, Clarendon, Zilla Slab):**
Origin: 19th century advertising. Heavy, rectangular serifs with low contrast.
Brand fit: Technology with personality, sports, construction, retail. Communicates: confidence, approachability with substance.

**Humanist Sans-Serif (Gill Sans, Frutiger, Source Sans 3):**
Origin: Early 20th century, based on classical Roman letter proportions.
Brand fit: Healthcare, education, nonprofits, government. Communicates: warmth, approachability, humanity. High legibility.

**Geometric Sans-Serif (Futura, Avant Garde, Nunito Sans):**
Origin: Bauhaus movement, built from perfect geometric shapes.
Brand fit: Architecture, tech, fashion-as-minimalism. Communicates: progress, precision, idealism.

**Neo-Grotesque (Helvetica, Inter, DM Sans, Plus Jakarta Sans):**
Origin: 1950s Swiss design. Neutral, functional, optimized for versatility.
Brand fit: SaaS, apps, digital-first brands. Communicates: neutrality, professionalism, modernity.

### Font Pairing Principles — Source: Lupton (2010), "Thinking with Type"
Ellen Lupton's principles from the Rhode Island School of Design:
1. **Contrast over similarity:** Pair fonts that differ in classification (serif + sans-serif) for clear hierarchy.
2. **Shared structural qualities:** Even contrasting fonts should share similar x-height or proportions for visual harmony.
3. **Limit to 2 families:** Professional constraint. A third family only if functionally justified (e.g., monospace for code).
4. **Weight hierarchy:** Use weight variation within a family before reaching for another family.

### Proven Google Fonts Pairings (Professionally Validated)
- **Luxury/Editorial:** Cormorant Garamond (Display) + Jost (Body) — contrast of old-style elegance with geometric neutrality
- **Tech/SaaS:** Space Grotesk (Display) + Inter (Body) — geometric display with optimized screen body
- **Healthcare/Trust:** Libre Baskerville (Display) + Source Sans 3 (Body) — transitional authority with humanist warmth
- **Startup/Modern:** Plus Jakarta Sans (Display) + DM Sans (Body) — contemporary geometric pairing
- **Editorial/Magazine:** Playfair Display (Display) + Lato (Body) — high-contrast drama with neutral warmth
- **Artisan/Craft:** Fraunces (Display) + Work Sans (Body) — expressive variable serif with functional grotesque
- **Corporate/Finance:** EB Garamond (Display) + IBM Plex Sans (Body) — classical authority with institutional modernity

### Typographic Scale — Source: Modular Scale (Tim Brown, A List Apart)
Mathematical relationships create natural visual rhythm:
- Golden Ratio (1.618): 10, 16, 26, 42, 68 — creates dramatic hierarchy
- Major Third (1.250): 10, 12.5, 15.6, 19.5, 24.4 — subtle, refined hierarchy
- Perfect Fourth (1.333): 10, 13.3, 17.8, 23.7, 31.6 — balanced middle ground`
  },
  {
    topic: "Logo Design Methodology — Industry Standard Practice",
    content: `## Logo Design: From Brief to Final Mark

### Source: Wheeler (2017), "Designing Brand Identity" (5th Edition, Wiley)
Alina Wheeler's industry-standard framework used by agencies worldwide:

### The 7 Logo Classifications
**1. Wordmark (Logotype):** Brand name rendered in a distinctive typeface, often custom-lettered.
Requirements: Short name (1-3 words). Examples: Google (custom geometric sans), Coca-Cola (Spencerian script), FedEx (negative space arrow).
Strength: Maximum name recognition. Best for new brands that need name awareness.

**2. Lettermark (Monogram):** Logo built from initials.
Requirements: Established brand or very long name. Examples: IBM, HP, NASA, CNN.
Strength: Compact, works at any scale. Weakness: Requires existing brand awareness.

**3. Pictorial Mark (Symbol):** A recognizable image or icon.
Examples: Apple (bitten apple), Twitter/X (bird), Shell (scallop shell), WWF (panda).
Strength: Transcends language, instantly recognizable. Weakness: Requires significant investment to build association.

**4. Abstract Mark:** Non-representational geometric or organic form.
Examples: Nike swoosh, Pepsi globe, Chase octagon, Airbnb Bélo.
Strength: Unique, ownable, free from literal associations. Weakness: No inherent meaning — meaning must be built through use.

**5. Mascot:** Illustrated character embodying the brand personality.
Examples: KFC Colonel, Michelin Man, Duolingo owl.
Strength: Emotional connection, storytelling potential. Weakness: Can feel dated; challenging to modernize.

**6. Combination Mark:** Wordmark + symbol used together.
Examples: Adidas, Burger King, Lacoste, Doritos.
Strength: Most versatile — elements can separate once brand equity is established.

**7. Emblem:** Text integrated within a symbol or badge shape.
Examples: Starbucks siren, Harley-Davidson shield, Warner Bros. shield.
Strength: Heritage quality, badge-like authority. Weakness: Complex at small sizes.

### Construction Principles — Source: Elam (2001), "Geometry of Design"
Kimberly Elam's geometric construction methods used at top design schools:
- **Golden Ratio (φ = 1.618):** Proportional relationships for element sizing and spacing. The Apple logo, Pepsi globe, and Toyota mark all use golden ratio construction.
- **Grid-based construction:** Build from an underlying grid of circles, squares, and triangles for mathematical precision.
- **Negative space design:** Meaning encoded in the space around/between forms. FedEx arrow, Spartan Golf Club, NBC peacock.
- **Gestalt principles (Source: Wertheimer, 1923):** Closure (brain completes incomplete shapes), figure-ground (reversible foreground/background), proximity (grouped elements read as units).

### The Professional Logo Design Process — Source: Pentagram methodology
1. **Strategic immersion:** Absorb brand strategy, competitive landscape, audience research
2. **Visual audit:** Map competitors' visual territories on axes (e.g., classic ↔ modern, minimal ↔ ornate)
3. **Concept development:** Generate 3-5 strategically distinct directions, not variations of one idea
4. **Rapid iteration:** 50+ thumbnail sketches per direction before touching vector software
5. **Digital refinement:** Vector construction with geometric precision, optical corrections
6. **Stress testing:** Verify the mark works at 16px favicon, 32px app icon, full-page print, single-color, reversed, on photography

### Scalability Requirements (Non-negotiable)
A professional logo must work: full color, single color black, reversed white, on light and dark backgrounds, from 16px to billboard, on screen and in print, as a square lockup (for social avatars/app icons).`
  },
  {
    topic: "Brand Strategy Framework — Academic and Industry Foundations",
    content: `## Brand Strategy: Evidence-Based Frameworks

### Source: Aaker (1996), "Building Strong Brands"
David Aaker's Brand Identity Model from UC Berkeley — the most widely cited framework in brand management:

**Brand Identity System:**
- **Core Identity:** The timeless essence (2-4 associations that remain constant). This is what the brand stands for at its deepest level.
- **Extended Identity:** Elements that provide texture and completeness — brand personality, relationship, visual identity.

**Brand as a Product:** Scope, attributes, quality/value, uses, users, country of origin.
**Brand as an Organization:** Organizational attributes, local vs. global.
**Brand as a Person:** Personality (the Aaker Brand Personality Scale: sincerity, excitement, competence, sophistication, ruggedness).
**Brand as a Symbol:** Visual imagery, brand heritage.

### Source: Keller (2001), "Building Customer-Based Brand Equity"
Kevin Lane Keller's CBBE Model (Dartmouth/Tuck):
- **Brand Salience:** Awareness, recognition — does the customer think of you?
- **Brand Performance + Imagery:** Functional and emotional associations
- **Brand Judgments + Feelings:** Quality assessment and emotional response
- **Brand Resonance:** The pinnacle — active engagement, loyalty, community, attachment

### The 12 Jungian Brand Archetypes — Source: Mark & Pearson (2001), "The Hero and the Outlaw"
Carol S. Pearson and Margaret Mark's framework connecting Carl Jung's archetypes to brand strategy. Each archetype has a core desire, goal, and shadow:

1. **The Innocent** — Core desire: experience paradise. Goal: to be happy. Shadow: denial, naivety. Brands: Dove, Coca-Cola (happiness campaigns), Nintendo.
2. **The Sage** — Core desire: discover truth. Goal: to use intelligence to understand the world. Shadow: dogmatism, ivory tower. Brands: Google, The Economist, McKinsey.
3. **The Explorer** — Core desire: freedom to discover. Goal: experience a more authentic life. Shadow: aimless wandering, misfit. Brands: Patagonia, Jeep, REI.
4. **The Outlaw (Rebel)** — Core desire: revenge or revolution. Goal: destroy what isn't working. Shadow: criminal behavior, self-destruction. Brands: Harley-Davidson, Virgin, Diesel.
5. **The Magician** — Core desire: knowledge of fundamental laws. Goal: make dreams come true. Shadow: manipulation, sorcery. Brands: Apple, Disney, Tesla, Dyson.
6. **The Hero** — Core desire: prove worth through courage. Goal: exert mastery to improve the world. Shadow: arrogance, ruthlessness. Brands: Nike, BMW, FedEx, Under Armour.
7. **The Lover** — Core desire: attain intimacy and sensory experience. Goal: being in relationship with people and experiences they love. Shadow: jealousy, obsession. Brands: Chanel, Godiva, Häagen-Dazs.
8. **The Jester** — Core desire: to live in the moment with enjoyment. Goal: to have a great time. Shadow: cruelty, irresponsibility. Brands: Old Spice, M&Ms, Ben & Jerry's.
9. **The Everyman** — Core desire: belonging and connection. Goal: to fit in. Shadow: losing self, mob mentality. Brands: IKEA, Target, Gap.
10. **The Caregiver** — Core desire: protect people from harm. Goal: to help others. Shadow: martyrdom, enabling. Brands: Johnson & Johnson, TOMS, Unicef.
11. **The Ruler** — Core desire: control. Goal: create a prosperous, successful family/community. Shadow: tyranny, authoritarianism. Brands: Mercedes-Benz, Rolex, American Express.
12. **The Creator** — Core desire: create something of enduring value. Goal: give form to a vision. Shadow: perfectionism, creative block. Brands: Lego, Adobe, Apple (secondary).

### Brand Positioning — Source: Ries & Trout (2001), "Positioning: The Battle for Your Mind"
- A brand can only own one word/idea in the prospect's mind
- Positioning is not what you do to the product — it's what you do in the mind of the prospect
- The first brand into the mind wins (Law of Leadership)
- If you can't be first in a category, create a new category you can be first in

### Positioning Statement Format (Standard Industry Template):
"For [target audience] who [need/situation], [Brand] is the [category/frame of reference] that [key benefit/point of difference] because [reason to believe/evidence]."

### Brand Values — Best Practice
- Maximum 5 values (more = dilution)
- Each value must be specific and actionable, not generic platitudes
- Test: Would a competitor be embarrassed claiming the same value? If not, it's too generic
- Values should guide decisions: "When faced with X, our value of Y tells us to do Z"`
  },
  {
    topic: "Brand Voice Architecture — Communication Frameworks",
    content: `## Brand Voice & Tone: Systematic Frameworks

### Source: Margot Bloomstein (2012), "Content Strategy at Work"
The message architecture framework — mapping brand voice along specifiable dimensions:

### The Voice Spectrum Model
Map your brand's voice on each dimension (1-10 scale):
- **Formal (1) ←→ Casual (10):** Determines vocabulary complexity and sentence structure.
- **Serious (1) ←→ Playful (10):** Determines use of humor, wordplay, cultural references.
- **Respectful (1) ←→ Irreverent (10):** Determines willingness to challenge convention.
- **Matter-of-fact (1) ←→ Enthusiastic (10):** Determines emotional intensity of claims.

Real-world calibrations:
- Goldman Sachs: Formal (2), Serious (2), Respectful (1), Matter-of-fact (2)
- Mailchimp: Casual (7), Playful (8), Irreverent (6), Enthusiastic (7)
- Apple: Casual (6), Serious (4), Respectful (3), Enthusiastic (8)

### Source: Nielsen Norman Group — "The Four Dimensions of Tone of Voice"
NN/g's research-validated framework for web/digital content:
1. **Funny vs. Serious** — Does the brand use humor?
2. **Formal vs. Casual** — How structured is the language?
3. **Respectful vs. Irreverent** — How does it treat conventions?
4. **Enthusiastic vs. Matter-of-fact** — How emotionally charged is the copy?

### Archetype Voice Mapping
Each archetype naturally maps to specific voice characteristics:
- **Hero:** Confident, direct, action-oriented. Short sentences. Imperative mood. "Just do it."
- **Sage:** Articulate, evidence-based, measured. Complex sentences acceptable. "Think different" (ironic — actually Magician).
- **Innocent:** Simple, warm, positive. Short words, gentle rhythm. "Open happiness."
- **Rebel:** Provocative, blunt, counter-cultural. Rule-breaking grammar acceptable. "Think outside the bun."
- **Creator:** Expressive, imaginative, detail-rich. Poetic license. "Imagination at work."
- **Caregiver:** Empathetic, reassuring, nurturing. Second person, warm. "Because you're worth it."
- **Ruler:** Authoritative, commanding, precise. No hedging language. "The ultimate driving machine."
- **Magician:** Visionary, transformative, mysterious. Future tense, possibility language. "Impossible is nothing."

### Writing Principles — Source: Strunk & White, "The Elements of Style" (Applied to Brand)
1. Use the active voice
2. Put statements in positive form (say what it IS, not what it ISN'T)
3. Use definite, specific, concrete language
4. Omit needless words
5. Place emphatic words at the end of a sentence

### Brand Lexicon Development
- **Always use these words:** (aligned with brand personality and archetype)
- **Never use these words:** (conflict with brand personality or sound inauthentic)
- **Competitor words to avoid:** (terms too closely associated with a competitor)
- **Technical vocabulary policy:** Define when jargon is acceptable vs. when plain language is required`
  },
  {
    topic: "Visual Identity Systems — Professional Practice Standards",
    content: `## Visual Identity Systems: Industry Methodology

### Source: Per Mollerup (2013), "Marks of Excellence: The History and Taxonomy of Trademarks"
Mollerup's comprehensive taxonomy is the academic standard for logo classification and analysis.

### Competitive Visual Audit — Source: Wheeler (2017)
Before designing, map every competitor on two axes:
- Axis 1: Traditional ←→ Modern
- Axis 2: Serious/Corporate ←→ Approachable/Playful
Identify the unoccupied quadrant — the visual "white space" your brand can own.

**Color differentiation in competitive landscapes:**
If every fintech uses blue, choosing warm tones creates instant differentiation.
If every organic brand uses green, a deep navy or warm terracotta stands out.
The goal: be immediately distinguishable from competitors in a thumbnail grid.

### Building a Complete Color System — Source: Material Design Color System (Google) + Brand Identity Standards
**Primary palette (1-2 colors):** The dominant brand association. Used for 60% of visual communications (the 60-30-10 rule from interior design, applied to brand).
**Secondary palette (2-3 colors):** Extends expression without losing cohesion. Used for 30%.
**Accent colors (1-2):** Emphasis, CTAs, interactive states. Maximum 10% of visual surface.
**Neutral palette:** Tinted warm or cool to harmonize with brand colors. Never pure grey — always push slightly toward brand hue.
**Semantic colors:** Reserved for system communication: success, warning, error, info.

### Photography Direction — Source: Brand Guidelines Best Practice (Pentagram, Wolff Olins)
Define:
- Subject matter: what/who appears in brand imagery
- Composition style: centered, rule-of-thirds, asymmetric
- Lighting mood: natural, studio, dramatic, soft
- Color treatment: saturated, desaturated, duotone, brand color overlay
- Human representation: diversity, authenticity, candid vs. posed

### Iconography Systems — Source: IBM Design Language, Material Design
- **Style:** Outlined, filled, duotone, or mixed
- **Grid:** Icons built on a consistent pixel grid (24×24, 48×48)
- **Corner radius:** Consistent across all icons (sharp = modern, rounded = friendly)
- **Stroke weight:** Consistent 1.5-2px at standard size
- **Metaphor consistency:** Use the same visual metaphor system across all icons

### Brand Guidelines Document Structure — Source: AIGA Standards
1. Brand overview, positioning, and archetype definition
2. Logo system: primary, secondary, icon lockups, exclusion zones, minimum sizes
3. Color system: primary, secondary, accent, neutral, semantic — with Hex/RGB/CMYK/Pantone values
4. Typography system: families, scale, hierarchy, usage rules
5. Photography and illustration guidelines
6. Iconography standards
7. Layout grids, spacing systems, and composition rules
8. Motion and animation principles
9. Voice and tone guidelines with examples
10. Application examples: digital, print, environmental, social media`
  },
  {
    topic: "Packaging and Environmental Brand Design",
    content: `## Packaging Design: Research-Backed Principles

### Source: Orth & Malkewitz (2008) — "Holistic Package Design and Consumer Brand Impressions"
Published in Journal of Marketing:
- Package design holistically affects brand impressions through five design factors: natural, harmonious, elaborate, contrasting, and massive.
- Natural + harmonious designs increase sincerity perceptions.
- Contrasting + elaborate designs increase excitement perceptions.
- Massive designs increase ruggedness perceptions.

### The Packaging Design Hierarchy — Source: Procter & Gamble "First Moment of Truth" Research
P&G's research established that purchase decisions happen in 3-7 seconds at shelf:

**Level 1 — Brand Block (10+ feet):** Category identification and brand color blocking. The consumer identifies "that's the category I want" and "I recognize that brand."
**Level 2 — Brand Identity (5 feet):** Logo, brand name, key visual assets. Confirmation: "this is my brand."
**Level 3 — Product Information (2 feet):** Variant, claims, hero image. Selection: "this is the SKU I want."
**Level 4 — Engagement (in-hand):** Story, ingredients, sustainability credentials.

### Materials and Perceived Value — Source: Peck & Childers (2003), "Individual Differences in Haptic Information Processing"
Published in Journal of Consumer Research:
- Soft-touch coating increases perceived product value by approximately 20%
- Weight of packaging correlates with perceived quality
- Matte finishes signal sophistication; gloss signals vibrancy
- Uncoated/kraft materials signal authenticity and environmental consciousness

### E-Commerce Packaging Considerations
- Thumbnail clarity at 100×100px is the digital equivalent of "shelf impact"
- The unboxing experience is a brand touchpoint — branded interiors, tissue, inserts
- Shipping-safe design: primary packaging may also be outer packaging`
  },
  {
    topic: "Social Media Brand Identity — Platform-Specific Standards",
    content: `## Social Media Branding: Evidence-Based Visual Strategy

### Source: Sprout Social Index (2023) — Consumer and Brand Data
- 68% of consumers say a brand's visual identity is the primary factor in recognizing content in their feed.
- Consistent visual branding across platforms increases revenue by 23% on average (Lucidpress Brand Consistency Report, 2021).

### Platform Visual Requirements (2024)
**Instagram:** Profile 320×320px (shows 110×110). Feed: 1080×1080 (square) or 1080×1350 (portrait — more screen real estate). Stories/Reels: 1080×1920.
**LinkedIn:** Banner 1584×396. Posts: 1200×627 or 1080×1080. More restrained, professional palette.
**X/Twitter:** Banner 1500×500. Images: 1200×675. Bold, text-heavy graphics perform.
**TikTok:** 1080×1920. Raw authenticity outperforms polished production.
**YouTube:** Banner 2560×1440 (safe area 1546×423). Thumbnails 1280×720 — the single most important brand asset on YouTube.

### Source: BuzzSumo Analysis (2023) — 100M+ Social Posts
- Posts with human faces receive 38% more engagement
- High-contrast visuals stop the scroll more effectively than low-contrast
- Warm colors (red, orange, yellow) generate more engagement than cool colors in feed contexts
- Images with negative space (not overcrowded) perform better on mobile

### Social Media Style Guide Components
1. Color usage per platform (which palette colors for backgrounds, overlays, accents)
2. Typography for graphics (1-2 fonts, mobile-legible sizes)
3. Template library for recurring content types
4. Logo usage policy (icon vs. wordmark vs. no logo by context)
5. Photography/video style standards`
  },
  {
    topic: "Motion Design and Brand Animation Principles",
    content: `## Motion Design in Brand Identity

### Source: IBM Design Language — Motion Principles
IBM's publicly documented motion system establishes industry standards:

**The Role of Motion in Brand:**
- Motion communicates brand personality through timing, easing, and choreography
- Consistent motion language creates recognition just like consistent color and typography
- Motion should serve function first (guide attention, show state change) and expression second

### Easing and Brand Personality — Source: Material Design Motion Guidelines (Google)
- **Linear motion:** Mechanical, precise, technical. Rarely appropriate for brands.
- **Ease-in:** Acceleration from rest. Feels deliberate, slightly formal.
- **Ease-out (deceleration):** Most natural for UI — objects arrive at destination smoothly. Approachable.
- **Ease-in-out:** Smooth start and end. Feels sophisticated, premium. Preferred for brand animations.
- **Spring/bounce:** Playful, energetic, youthful. Match to Jester/Creator archetypes.
- **Snappy (short duration + ease-out):** Confident, modern, decisive. Match to Hero/Ruler archetypes.

### Timing and Personality
- **Fast (100-200ms):** Energetic, decisive, tech-forward
- **Medium (200-400ms):** Balanced, professional, most versatile
- **Slow (400-700ms):** Luxurious, contemplative, premium
- **Very slow (700ms+):** Dramatic, cinematic. Use sparingly.

### Logo Animation Principles — Source: Brand New (UnderConsideration)
1. The animation should reveal the logo's construction logic
2. Movement should feel inevitable, not arbitrary
3. The animation should resolve to a perfectly static final mark
4. Duration: 2-4 seconds for a logo reveal; 0.5-1 second for a loader/app icon`
  },
  {
    topic: "Brand Naming Methodology — Linguistic and Strategic Foundations",
    content: `## Brand Naming: Evidence-Based Methodology

### Source: Klink (2000) — "Creating Brand Names with Meaning"
Published in Marketing Letters:
- **Sound symbolism:** Front vowels (ee, ih) are perceived as smaller, lighter, and faster. Back vowels (oo, ah) are perceived as larger, heavier, and slower.
- Example: "Mil" feels lighter than "Mal." A sports car brand might use front vowels; a luxury furniture brand might use back vowels.
- Plosive consonants (B, D, G, K, P, T) feel more energetic and powerful.
- Fricatives and sibilants (F, S, Sh, V, Z) feel more sophisticated and smooth.

### Name Type Taxonomy — Source: Landor & Fitch Naming Framework
1. **Descriptive:** Says what it does (YouTube, PayPal). Pro: instant clarity. Con: limiting, hard to trademark.
2. **Evocative:** Suggests a quality or feeling (Amazon, Patagonia, Lululemon). Pro: emotional resonance, strong trademark. Con: requires explanation.
3. **Invented/Coined:** No prior meaning (Kodak, Xerox, Spotify). Pro: highly ownable, strong trademark. Con: requires significant investment to build meaning.
4. **Founder:** Named after people (Ford, Burberry, Dell). Pro: personal authority. Con: personality-dependent, succession challenges.
5. **Acronym:** Initials (IBM, BMW, KFC). Pro: compact. Con: rarely works for new brands — these evolved from full names.
6. **Metaphorical:** Borrowed meaning from another domain (Apple, Amazon, Jaguar). Pro: rich associations. Con: need to own the new meaning.

### Naming Evaluation Criteria — Source: Interbrand Naming Methodology
1. **Distinctiveness:** Does it stand out in the competitive set?
2. **Memorability:** Can someone recall it after one exposure?
3. **Pronounceability:** Can the target audience say it easily?
4. **Spellability:** Can they find it online after hearing it?
5. **Trademark availability:** Can it be legally protected?
6. **Domain availability:** Is the .com (or relevant TLD) obtainable?
7. **Cross-cultural safety:** No negative meanings in target markets?
8. **Scalability:** Does it allow the brand to expand beyond its initial offering?`
  },
  {
    topic: "UX/UI Brand Integration — Digital-First Identity",
    content: `## UX/UI Design as Brand Expression

### Source: Norman (2004), "Emotional Design: Why We Love (or Hate) Everyday Things"
Don Norman's three levels of design processing:
- **Visceral (immediate):** Color, shape, visual appeal — first impression of the interface
- **Behavioral (using):** Does it work well? Is it satisfying to use? Functionality and usability
- **Reflective (after):** What does using this say about me? Brand meaning and identity

### Design Systems as Brand Infrastructure — Source: Alla Kholmatova (2017), "Design Systems"
A design system is the codified expression of brand identity in digital product:
- **Design tokens:** The atomic values (colors, spacing, typography, shadow, motion) that encode brand DNA
- **Components:** Reusable UI elements that embody brand personality
- **Patterns:** Repeated solutions to common UX problems, branded through component styling

### Micro-interactions and Brand Personality — Source: Dan Saffer (2013), "Microinteractions"
Every small interaction is a brand touchpoint:
- **Button hover states:** Subtle = sophisticated. Bouncy = playful. Instant = decisive.
- **Loading indicators:** Branded loaders (not generic spinners) reinforce identity during wait states.
- **Form validation:** Tone of error messages reflects brand voice.
- **Transitions:** Page transitions embody brand energy level.

### Color in UI — Applying Brand to Interface
- **Primary action color:** Should be the brand's most distinctive color. This is what users associate with "clicking to do something" in your product.
- **Surface hierarchy:** Background, card, elevated — use lightness/darkness of brand neutrals, never pure grey.
- **Data visualization:** Use brand palette with accessible contrast. Assign meaning consistently.
- **Dark mode:** Not just inverted — requires separate palette optimization. Brand colors may need adjusted saturation and lightness.

### Accessibility as Brand Value — Source: WCAG 2.1 + Inclusive Design Principles (Microsoft)
- Accessible design is not a constraint — it's a quality signal
- 15% of the global population has some form of disability
- Brands that prioritize accessibility demonstrate care and professionalism
- Minimum: WCAG AA compliance. Aspire to: WCAG AAA for core interactions`
  },
]

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Check which topics already exist to avoid duplicates
    const { data: existing } = await supabase
      .from('knowledge_base')
      .select('metadata')
      .eq('metadata->>type', 'expert_knowledge')

    const existingTopics = new Set(
      (existing || []).map((row: any) => row.metadata?.topic).filter(Boolean)
    )

    const newRows = BRAND_KNOWLEDGE_CORPUS
      .filter((item) => !existingTopics.has(item.topic))
      .map((item, idx) => ({
        content: `# ${item.topic}\n\n${item.content}`,
        metadata: { 
          source: `seed_${Date.now()}_${idx}`, 
          topic: item.topic,
          type: 'expert_knowledge'
        },
        media_type: 'text/markdown',
      }))

    if (newRows.length === 0) {
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'All expert knowledge topics already exist. Nothing new to add.',
        seeded: true,
        count: 0,
        skipped: BRAND_KNOWLEDGE_CORPUS.length
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const { error } = await supabase.from('knowledge_base').insert(newRows)
    if (error) throw new Error(`DB insert failed: ${error.message}`)

    return new Response(JSON.stringify({ 
      success: true, 
      message: `Added ${newRows.length} new expert knowledge documents. ${BRAND_KNOWLEDGE_CORPUS.length - newRows.length} already existed.`,
      seeded: true,
      count: newRows.length,
      skipped: BRAND_KNOWLEDGE_CORPUS.length - newRows.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('seed-knowledge error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
