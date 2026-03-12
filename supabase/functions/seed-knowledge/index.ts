import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

const BRAND_KNOWLEDGE_CORPUS = [
  {
    topic: "Color Theory for Brand Identity",
    content: `## Color Theory in Brand Identity Design

### Psychological Associations by Hue
**Red (0°):** Energy, urgency, passion, danger. Used by Coca-Cola, Netflix, YouTube. Best for brands targeting excitement, appetite stimulation, or urgency. Warm red (#E63946) reads as bold and modern; deep crimson (#9B1D20) reads as heritage and power.

**Orange (30°):** Enthusiasm, creativity, affordability, friendliness. Used by Amazon, Harley-Davidson, Fanta. Conveys approachability without the danger-connotation of red. Burnt orange (#CC5500) reads as artisanal; bright orange (#FF6B35) reads as tech-forward.

**Yellow (60°):** Optimism, clarity, warmth, caution. Used by McDonald's, IKEA, Snapchat. High visibility but fatigues eyes at large areas. Best as accent. Golden yellow (#F4C542) reads as premium; bright yellow (#FFD700) reads as playful.

**Green (120°):** Health, nature, growth, wealth, permission. Used by Whole Foods, Starbucks, Spotify. Most restful hue to the eye. Forest green (#228B22) reads as organic and premium; bright green (#00FF41) reads as tech/matrix.

**Blue (240°):** Trust, security, calm, intelligence, authority. Most universally preferred hue globally. Used by Facebook, IBM, Chase, Samsung. Navy (#003580) reads as corporate authority; sky blue (#0EA5E9) reads as open and digital.

**Purple (270°):** Royalty, luxury, creativity, spirituality, mystery. Used by Cadbury, Hallmark, Twitch. Rare in nature — signals rarity and premium quality. Deep violet (#4C1D95) reads as luxury; lavender (#9B8EC4) reads as creative.

**Pink (330°):** Femininity, romance, playfulness, care, youthfulness. Used by Barbie, Victoria's Secret, Glossier. Dusty rose (#C9A9A6) reads as sophisticated; hot pink (#FF007F) reads as bold and disruptive.

**Brown/Earth tones:** Reliability, earthiness, organic quality, tradition. Used by UPS, Hershey's, Timberland. Warm brown (#8B5E3C) reads as handcrafted; dark espresso (#2C1810) reads as premium.

**Black:** Sophistication, luxury, authority, mystery, elegance. Used by Chanel, Apple, Nike. Pure black (#000000) can feel stark; off-black (#1A1A1A) feels more refined and premium.

**White/Light neutrals:** Purity, simplicity, cleanliness, minimalism. Used by Apple, Tesla, Muji. Works as primary background or breathing space; never use as sole palette.

### Color Harmony Systems
**Monochromatic:** Single hue at varying lightness/saturation. Creates cohesion and sophistication. Example: Pale blue, medium blue, navy.

**Analogous:** Adjacent hues (60° apart). Creates natural, harmonious feel. Used by Instagram. Example: Red, orange, yellow.

**Complementary:** Opposite hues (180° apart). High contrast, vibrant. Example: Blue (#0047AB) + Orange (#FF6600).

**Split-complementary:** One hue + two colors adjacent to its complement. Vibrant but less tension. Example: Blue + yellow-orange + red-orange.

**Triadic:** Three evenly spaced hues (120° apart). Balanced and colorful. Example: Red, yellow, blue.

### WCAG Contrast Requirements
- **AA Large Text:** 3:1 contrast ratio minimum
- **AA Normal Text:** 4.5:1 contrast ratio minimum  
- **AAA:** 7:1 contrast ratio minimum
- Dark text on light background: Black (#000) on white (#FFF) = 21:1
- Safe dark text: #1A1A1A on #FFFFFF = 19.5:1
- Safe mid-tone: #595959 on #FFFFFF = 7:1 (AAA)

### Archetype Color Mapping
- **The Hero:** Bold red, strong navy, energetic orange — action and courage
- **The Sage:** Deep blue, forest green, warm grey — wisdom and knowledge  
- **The Innocent:** Soft white, pale blue, light yellow — purity and optimism
- **The Creator:** Creative purple, expressive orange, warm yellow — imagination
- **The Ruler:** Navy, gold, deep burgundy — authority and premium quality
- **The Caregiver:** Warm green, soft teal, gentle orange — nurturing and trust
- **The Explorer:** Earth tones, forest green, sky blue — adventure and freedom
- **The Rebel:** Black, electric red, raw yellow — disruption and boldness
- **The Lover:** Deep rose, burgundy, warm cream — passion and intimacy
- **The Jester:** Bright yellow, playful orange, electric blue — fun and humor
- **The Everyman:** Warm brown, medium blue, neutral grey — relatable and friendly
- **The Magician:** Deep purple, gold, midnight blue — transformation and mystery`
  },
  {
    topic: "Typography Fundamentals for Brand Design",
    content: `## Typography in Brand Identity

### Type Classification and Brand Personality
**Old Style Serif (e.g., Garamond, Caslon):** 400+ years of refinement. High-class, editorial, traditional authority. Best for: Law firms, publishing, finance, heritage brands. Low x-height, angled stress, bracketed serifs.

**Transitional Serif (e.g., Times New Roman, Baskerville):** Crisp, neutral, authoritative. Best for: Academic, journalism, corporate. Higher contrast, more upright stress than Old Style.

**Modern Serif (e.g., Didot, Bodoni):** High contrast, dramatic hairlines. Luxury, fashion, high-end editorial. Best for: Fashion, cosmetics, premium goods. Extreme thick-thin contrast creates elegance.

**Slab Serif (e.g., Rockwell, Zilla Slab, Clarendon):** Confident, bold, mechanical or handcrafted feel. Best for: Tech brands with personality, sports, retail. Monolinear or near-monolinear with squared serifs.

**Humanist Sans-Serif (e.g., Gill Sans, Frutiger, Myriad):** Warm, approachable, human. Best for: Healthcare, education, nonprofits. Based on classical letter proportions.

**Grotesque Sans-Serif (e.g., Helvetica, Akzidenz-Grotesk, Univers):** Neutral, functional, modernist. Best for: Corporate, Swiss design, fashion as antidesign. The "invisible" typeface.

**Geometric Sans-Serif (e.g., Futura, Gill Sans, Avenir, Nunito):** Clean, mathematical, progressive. Best for: Tech, architecture, modern brands. Based on pure geometric shapes.

**Neo-Grotesque (e.g., Inter, DM Sans, Plus Jakarta Sans):** Digital-native, neutral, accessible. Best for: SaaS, apps, digital-first brands. Optimized for screens.

### Typographic Scale and Hierarchy
Golden Ratio scale: 8, 13, 21, 34, 55, 89px — creates natural visual rhythm.
Major Third scale (×1.25): 10, 12.5, 15.6, 19.5, 24.4, 30.5, 38.1px

**Line Height Rules:**
- Display/Headings: 1.1–1.2× font size
- Body text: 1.5–1.7× font size (optimal reading ~1.6)
- Captions/small text: 1.3–1.4× font size

**Line Length (Measure):** 
- Optimal for body: 50–75 characters per line
- Mobile: 35–50 characters per line

### Font Pairing Principles
1. **Contrast is key:** Pair a serif display with sans-serif body (or vice versa)
2. **Shared mood:** Both fonts should reinforce the same brand emotion
3. **Different weights, same family:** Works reliably (variable fonts ideal)
4. **Avoid two similar fonts:** Creates visual confusion, not variety
5. **No more than 2-3 typefaces:** Restraint = sophistication

### Proven Google Fonts Pairings for Brand Work
- **Luxury/Fashion:** Cormorant Garamond (Display) + Jost (Body)
- **Tech/SaaS:** Space Grotesk (Display) + Inter (Body)  
- **Creative Agency:** Clash Display (Display) + Satoshi (Body)
- **Healthcare:** Libre Baskerville (Display) + Source Sans 3 (Body)
- **Startup:** Plus Jakarta Sans (Display) + DM Sans (Body)
- **Editorial:** Playfair Display (Display) + Lato (Body)
- **Artisan/Craft:** Fraunces (Display) + Work Sans (Body)
- **Finance:** EB Garamond (Display) + IBM Plex Sans (Body)`
  },
  {
    topic: "Logo Design Principles and Methodology",
    content: `## Logo Design: From Brief to Final Mark

### The 7 Logo Classifications
**1. Wordmark (Logotype):** Brand name as the logo using custom lettering. Requirements: short name (1-2 words), distinctive letterforms. Examples: Google, Coca-Cola, FedEx, Visa. Strength: maximum name recognition. Weakness: doesn't scale to icon.

**2. Lettermark (Monogram):** Initials-based logo. Requirements: established brand or long name. Examples: IBM, HP, NASA, LV, GE. Strength: compact, memorable when brand is known. Weakness: unknown brands need name alongside.

**3. Pictorial Mark (Symbol/Icon):** A literal or slightly abstracted image. Requirements: universally recognizable concept. Examples: Apple, Twitter bird, Target bullseye. Strength: transcends language. Weakness: literal = less ownable.

**4. Abstract Mark:** Purely conceptual geometric/organic form. Requirements: strong strategic rationale. Examples: Nike swoosh, Pepsi globe, Adidas stripes, Chase octagon. Strength: highly ownable, flexible. Weakness: requires significant brand awareness to work alone.

**5. Mascot:** Illustrated character representing the brand. Requirements: approachable brand personality. Examples: KFC Colonel, Michelin Man, Mailchimp monkey. Strength: emotional connection, storytelling. Weakness: can feel dated, hard to modernize.

**6. Combination Mark:** Wordmark + symbol/icon. Requirements: works when icon alone isn't recognizable yet. Examples: Burger King, Lacoste, Doritos. Strength: most versatile, both elements can be used independently. Weakness: complex, harder to use at small sizes.

**7. Emblem:** Text inside/integrated with symbol. Requirements: institutional or heritage context. Examples: Starbucks, Harley-Davidson, UPS shield. Strength: strong unity, badge quality. Weakness: less flexible, complex at small sizes.

### Construction Principles
**Golden Ratio (φ = 1.618):** Use for proportional relationships — circle sizes, spacing, element positioning. NASA meatball, Apple logo constructed on golden spirals.

**Rule of Thirds:** Divide mark into 3×3 grid; place focal point at intersections. Creates natural visual tension and interest.

**Negative Space:** Design meaning into the space AROUND the form. Examples: FedEx arrow, Amazon smile, WWF panda. Marks with hidden meaning create engagement and memorability.

**Geometric Construction:** Build from simple shapes (circles, squares, triangles). Creates perfection and repeatability. Use grid and snap in vector tools.

**Visual Weight and Balance:** Geometric shapes read differently — triangles feel dynamic/sharp, circles feel complete/safe, squares feel stable/trustworthy, organic curves feel approachable.

### The Logo Design Process
1. **Brief analysis:** Understand brand values, audience, positioning, competitive landscape
2. **Competitive audit:** Map the visual space competitors occupy
3. **Moodboard:** Gather visual references, not for copying but for direction
4. **Keyword exploration:** List 5-10 words describing desired brand perception
5. **Rapid sketching:** 20-50 thumbnail sketches without judgement
6. **Refinement:** Select 3-5 strongest directions, develop in vector
7. **Testing:** Check at 16px (favicon), 32px (app icon), 200px (web), 2000px (print), white/black versions, color versions

### Scalability and Versatility Requirements
A professional logo must work:
- In full color, single color (black), and white (reverse)
- From 16px (favicon) to billboard scale
- On screen and print
- On light backgrounds, dark backgrounds, and photography
- Horizontally and as a square/icon lockup`
  },
  {
    topic: "Brand Strategy Fundamentals",
    content: `## Brand Strategy: The Foundation of Identity

### What is a Brand?
A brand is the sum of all experiences, perceptions, and emotions that a person associates with an organization, product, or person. It is NOT a logo, color, or tagline — those are brand EXPRESSIONS. The brand itself lives in the minds of the audience.

Jeff Bezos: "Your brand is what people say about you when you're not in the room."

### The Brand Strategy Framework
**Brand Purpose (Why):** The fundamental reason the organization exists beyond profit. Simon Sinek's Golden Circle: Start with WHY (purpose/cause/belief), then HOW (process/values), then WHAT (products/services). Example: Patagonia's why = "Save our home planet."

**Brand Vision:** Long-term aspirational future state. Where is the brand trying to go in 5-10 years? Should be ambitious but believable. Example: Tesla's vision = "Accelerate the world's transition to sustainable energy."

**Brand Mission:** How the brand achieves its vision day-to-day. The operational expression of purpose. Example: Google's mission = "Organize the world's information and make it universally accessible and useful."

**Brand Values:** The principles that guide every decision. Should be specific (not generic "integrity" or "excellence"). Max 5 values. Should be ownable — would a competitor be embarrassed to claim the same value?

**Brand Positioning:** Where the brand sits in the competitive landscape relative to competitors. The space it uniquely owns in the customer's mind. Positioning statement format: "For [target audience] who [need/want], [Brand] is the [category] that [key benefit] because [reason to believe]."

**Brand Personality:** If the brand were a person, how would they talk, dress, behave? Articulated as 4-6 personality traits. Should guide tone of voice, visual language, and behavior.

### The 12 Jungian Brand Archetypes (Mark & Pearson)
1. **The Innocent:** Pure, good, optimistic. Values happiness and simplicity. Shadow: naivety. Brands: Dove, Coca-Cola, Nintendo
2. **The Sage:** Wise, expert, analytical. Values truth and insight. Shadow: dogmatism. Brands: Google, McKinsey, The Economist
3. **The Explorer:** Free, adventurous, authentic. Values discovery and freedom. Shadow: aimless wandering. Brands: Patagonia, Jeep, REI
4. **The Outlaw (Rebel):** Revolutionary, radical, disruptive. Values freedom from convention. Shadow: self-destruction. Brands: Harley-Davidson, Virgin, Diesel
5. **The Magician:** Transformative, visionary, charismatic. Values transformation and enlightenment. Shadow: manipulation. Brands: Apple, Disney, Dyson
6. **The Hero:** Courageous, skilled, determined. Values mastery and achievement. Shadow: arrogance. Brands: Nike, BMW, FedEx
7. **The Lover:** Passionate, intimate, sensual. Values relationships and beauty. Shadow: people-pleasing. Brands: Victoria's Secret, Chanel, Häagen-Dazs
8. **The Jester:** Fun, spontaneous, humorous. Values joy and living in the moment. Shadow: cruelty/irresponsibility. Brands: Old Spice, M&Ms, Skittles
9. **The Everyman:** Belonging, realistic, empathetic. Values connection and equality. Shadow: losing identity. Brands: IKEA, Target, eBay
10. **The Caregiver:** Nurturing, generous, compassionate. Values protecting others. Shadow: martyrdom. Brands: Johnson & Johnson, Campbell's, Unicef
11. **The Ruler:** Controlling, responsible, authoritative. Values power and order. Shadow: tyranny. Brands: Mercedes-Benz, American Express, Microsoft
12. **The Creator:** Imaginative, inventive, expressive. Values creativity and self-expression. Shadow: perfectionism. Brands: Lego, Adobe, Crayola

### Brand Naming Principles
**Types of brand names:**
- Descriptive: YouTube, Facebook (describe what it does)
- Invented/Coined: Kodak, Xerox, Häagen-Dazs (no prior meaning)
- Acronym: IBM, GE, KFC (initials of longer name)
- Founder: Ford, Johnson & Johnson, Dell
- Metaphorical: Apple, Amazon, Caterpillar
- Evocative: Patagonia, Lululemon (associated imagery)

Good names are: Short (1-3 syllables optimal), easy to spell and say, URL available, trademark available, no negative meanings in target markets.

### Brand Identity System Components
1. **Logo system:** Primary + secondary + icon lockups
2. **Color palette:** Primary (1-2), secondary (2-3), accent (1-2), neutral, semantic
3. **Typography system:** Display + body + UI fonts + size scale
4. **Photography style:** Subject matter, mood, lighting, composition guidelines
5. **Illustration style:** Line weight, color usage, characters
6. **Iconography:** Style, weight, corner radius consistency
7. **Motion and animation:** Timing, easing, personality
8. **Voice and tone:** Personality, vocabulary, grammar guidelines
9. **Brand patterns/textures:** Supporting graphic elements
10. **Spatial system:** Spacing rules, layout grids, margins`
  },
  {
    topic: "Visual Identity Design Process and Systems",
    content: `## Visual Identity Systems: Professional Practice

### The Discovery Phase
Before designing anything, a professional identity designer answers:
1. What does the brand do, and for whom?
2. What makes it meaningfully different from competitors?
3. What should customers think, feel, and do after encountering the brand?
4. What visual languages do competitors use? (map the category)
5. What visual languages are UNDERUSED in the category? (opportunity space)
6. What 3 adjectives should describe the brand's visual identity?

### Competitive Visual Audit
Map every major competitor on two axes (e.g., Traditional-Modern, Serious-Playful). Identify the empty quadrant — the white space your brand can own visually. 

Example: If every tech brand uses blue, choosing green creates differentiation. If everyone uses geometric sans-serifs, a refined serif creates distinctiveness.

### The Mood Board Process
Gather 15-25 images in a grid layout. Sources: Behance, Dribbble, Pinterest, Are.na, Google Images, actual brand examples. Include: typography examples, color palettes, photography styles, texture/pattern references, logo examples, packaging. Do NOT include direct competitor logos.

Identify common threads across the images you were drawn to — this becomes the design DNA.

### Building a Complete Color System
**Primary palette (1-2 colors):** The dominant brand colors. Used for 60% of communications. Must work in all contexts including single-color.

**Secondary palette (2-4 colors):** Complement the primary. Expand expression without losing cohesion. Used for 30% of communications.

**Accent colors (1-2 colors):** Used sparingly for emphasis, CTAs, interactive states. The "pop" colors. Maximum 10% of visual surface.

**Neutral palette:** Light and dark neutrals for text, backgrounds, UI. Should be warm or cool tinted to harmonize with brand colors.

**Semantic colors:** Fixed colors for system communication — success (#22C55E), warning (#F59E0B), error (#EF4444), info (#3B82F6).

### Typography Hierarchy in Brand Systems
**Level 1 - Display/Hero:** Largest, most expressive. Used for brand statements, covers, hero sections. Often the most personality-forward typeface.

**Level 2 - Heading:** Section titles, article headlines. Should be distinctive but readable.

**Level 3 - Subheading:** Division of content, card titles. Usually bold or medium weight body font.

**Level 4 - Body:** The workhorse. Must be optimized for reading at 14-18px. Minimum 400 weight for body, 700 for emphasis.

**Level 5 - Caption/Label:** Metadata, overlines, UI labels. Often spaced uppercase for visual distinction.

### Brand Guidelines Document Structure
1. Brand overview and positioning statement
2. Logo: primary, secondary, icon, do's and don'ts
3. Clear space and minimum size rules
4. Color: primary palette with Hex/RGB/CMYK/Pantone values
5. Typography: typefaces, scale, usage rules
6. Photography and image treatment guidelines
7. Iconography style and examples
8. Motion and animation principles
9. Stationery applications
10. Digital applications (web, social, email)
11. Brand voice and tone with copy examples

### Common Brand Identity Mistakes to Avoid
1. Choosing trends over timelessness (trendy = dated in 2 years)
2. Too many colors (more than 3 primary colors creates chaos)
3. Using stock imagery that anyone can license
4. Following competitors instead of differentiating
5. Prioritizing the CEO's preferences over the audience's needs
6. Creating a logo that only works large (no small-scale consideration)
7. Insufficient contrast (accessibility as afterthought)
8. Using too many typefaces (2 max, 3 only if justified)
9. Not defining clear usage rules (inconsistency destroys brand equity)
10. Treating brand as static (brands must evolve while maintaining recognition)`
  },
  {
    topic: "Brand Voice and Tone Guidelines",
    content: `## Brand Voice & Tone: How Your Brand Speaks

### What is Brand Voice?
Brand voice is the consistent personality expressed through words. It remains constant across all communications. Tone shifts based on context (celebratory vs. apologetic) but voice stays the same.

### Defining Your Voice: The 3×3 Framework
Choose 3 core voice attributes, then define each with:
1. **What it IS** (positive expression)
2. **What it is NOT** (guardrails)
3. **Example** (concrete illustration)

Example for a tech brand:
- **Bold** — We state facts with confidence, not arrogance. "We built the fastest engine on the market" not "We're probably one of the better options."
- **Clear** — We use plain language, not jargon. "Your site loads in 0.3 seconds" not "Leveraging our proprietary CDN infrastructure..."
- **Warm** — We're human and approachable, not robotic. "We've got your back" not "Our support team will process your inquiry."

### Voice Dimensions (Spectrum Mapping)
Map your brand on each axis:
- **Formal ←→ Casual:** Legal firm (1) vs. Glossier (9)
- **Serious ←→ Playful:** IBM (2) vs. Mailchimp (8)
- **Respectful ←→ Irreverent:** Mayo Clinic (1) vs. Dollar Shave Club (9)
- **Matter-of-fact ←→ Enthusiastic:** Wikipedia (2) vs. Apple launch copy (8)

### Tone Variations by Context
| Context | Tone Shift | Example |
|---------|-----------|---------|
| Marketing/Hero | Aspirational, bold | "Design without limits." |
| Onboarding | Encouraging, patient | "Great start! Let's set up your first project." |
| Error/Failure | Empathetic, solution-focused | "Something went wrong. Here's how to fix it." |
| Success | Celebratory, warm | "You did it! Your brand is live." |
| Legal/Compliance | Clear, direct, neutral | "We collect data to improve your experience." |

### Writing Principles for Brand Copy
1. **Lead with benefit:** "Save 4 hours a week" not "Our tool has automation features"
2. **Use active voice:** "We designed this for you" not "This was designed by our team"
3. **Be specific:** "12,000 brands trust us" not "Thousands of brands trust us"
4. **Cut filler words:** Remove "really," "very," "just," "actually," "basically"
5. **One idea per sentence:** Clarity over complexity
6. **Read aloud test:** If it sounds unnatural spoken, rewrite it

### Vocabulary and Glossary
Create a brand dictionary:
- **Words we use:** launch, craft, build, empower, unlock
- **Words we avoid:** synergy, leverage, disrupt, pivot, circle back
- **Our name:** Always "BrandName" — never "brandname," "Brand Name," or "BN"
- **Product names:** Capitalize consistently; never abbreviate without defining first

### Punctuation and Style Rules
- **Oxford comma:** Yes/No (pick one, be consistent)
- **Exclamation marks:** Max one per page (overuse = desperation)
- **Emoji:** Define where acceptable (social media yes, legal docs no)
- **Numbers:** Spell out one through nine; use numerals for 10+
- **Capitalization:** Sentence case for headings (preferred for modern brands) vs. Title Case`
  },
  {
    topic: "Packaging Design Principles",
    content: `## Packaging Design: The Silent Salesman

### Why Packaging Matters
Packaging is often the first physical touchpoint with your brand. 70% of purchase decisions are made at the shelf. Packaging must work in under 3 seconds — the average time a consumer scans a shelf.

### The Packaging Design Hierarchy
**Level 1 — Brand Block (must read at 10+ feet):**
Category identification, brand color blocking, overall shape silhouette. The consumer should recognize the brand and category instantly from across the store.

**Level 2 — Brand Identity (readable at 5 feet):**
Logo, brand name, key brand assets (brand pattern, mascot, signature element). The consumer confirms "this is the brand I'm looking for."

**Level 3 — Product Information (readable at 2 feet):**
Product variant, flavor, size, key claims, hero image. The consumer identifies the specific SKU they want.

**Level 4 — Engagement (in-hand):**
Detailed copy, ingredients, usage instructions, brand story, QR codes, sustainability info. The consumer evaluates and builds connection.

### Structural Design Principles
**Form follows function:** The package must protect, contain, and dispense the product effectively before it can be beautiful.

**Ergonomics:** Consider how the package is held, opened, used, stored, and disposed of. Test with real hands — a bottle that looks elegant but is hard to grip fails.

**Sustainability considerations:**
- Mono-material packaging (one material type) is easier to recycle
- Right-sizing: eliminate unnecessary void space
- Refillable and reusable models are growing 20% annually
- "How Recycled" labels outperform "Recyclable" labels in consumer trust

### Visual Design for Packaging
**Color blocking:** Use brand colors in large, confident blocks. Timid color usage gets lost on shelf. The "billboard effect" — if you squint and still recognize the brand, the color blocking works.

**Typography on packaging:**
- Product name: largest text element, high contrast
- Brand name: consistent placement, never competing with product name
- Legal/regulatory text: minimum required sizes vary by market (FDA, EU regulations)
- Hierarchy through weight and size, not through using multiple typefaces

**Photography vs. illustration:**
- Photography: realistic expectation, appetite appeal, premium feel
- Illustration: artisanal quality, differentiation, storytelling
- Abstract/pattern: premium, luxury, minimalist positioning

### Materials and Finishes
**Paper/Cardboard finishes:**
- Matte: sophisticated, natural, tactile
- Gloss: vibrant, eye-catching, premium
- Soft-touch: luxury, sensory experience (proven to increase perceived value 20%)
- Kraft/uncoated: eco-conscious, artisanal, honest

**Special techniques:**
- Foil stamping: metallic accent for premium positioning (gold, silver, copper)
- Embossing/debossing: tactile dimension, premium quality signal
- Spot UV: selective gloss on matte for contrast and visual interest
- Die-cutting: unique window shapes, reveal product

### Packaging for E-Commerce
Online packaging has different requirements:
1. **Thumbnail clarity:** Must be identifiable at 100×100px on a product grid
2. **Unboxing experience:** The inside matters — branded tissue paper, thank-you cards, stickers
3. **Shipping durability:** Primary packaging may also be shipping packaging
4. **Photography-friendly:** Package should photograph well on white backgrounds and in lifestyle shots
5. **Sustainability story:** E-commerce consumers index higher on sustainability expectations

### Regulatory Considerations
Every market has packaging regulations:
- **Food:** Nutrition facts panel, allergen declarations, net weight, ingredient lists
- **Cosmetics:** INCI ingredient listing, batch codes, PAO (period after opening) symbols
- **General:** Country of origin, barcode/UPC, manufacturer information, recycling symbols
- **Warning labels:** Vary by country (California Prop 65, EU CE marking)`
  },
  {
    topic: "Social Media Branding and Visual Content",
    content: `## Social Media Branding: Platform-Native Identity

### The Social Media Brand Consistency Challenge
Your brand must be instantly recognizable across platforms while respecting each platform's native culture. Consistent brands see 3.5× more visibility than inconsistent ones.

### Platform-Specific Visual Requirements

**Instagram (Visual-first):**
- Profile photo: 320×320px (displays at 110×110px) — use logo mark, not wordmark
- Feed posts: 1080×1080px (square), 1080×1350px (portrait, gets more screen space)
- Stories/Reels: 1080×1920px (9:16 vertical)
- Visual consistency: Use a cohesive color filter, consistent typography overlay, recognizable composition style
- Grid strategy: Plan 9-post grid views — checkerboard, row-by-row themes, or gradient color flows

**LinkedIn (Professional):**
- Banner: 1584×396px
- Profile photo: 400×400px
- Posts: 1200×627px (landscape) or 1080×1080px (square)
- Visual tone: More restrained, professional color palette. Data visualizations, quote cards, and clean photography perform best
- Avoid: Overly casual design, memes (unless brand-appropriate), heavy filters

**X/Twitter (Conversational):**
- Banner: 1500×500px
- Profile photo: 400×400px
- In-feed images: 1200×675px (16:9)
- Visual tone: Bold, punchy, text-heavy graphics. Memes and cultural references work when authentic

**TikTok (Entertainment-first):**
- Profile photo: 200×200px
- Video: 1080×1920px (9:16)
- Visual tone: Raw, authentic, trend-aware. Over-polished content underperforms
- Brand integration: Subtle — watermarks, brand colors in set design, product placement

**YouTube:**
- Channel banner: 2560×1440px (safe area: 1546×423px center)
- Thumbnails: 1280×720px — these are THE most important brand asset on YouTube
- Thumbnail formula: Face + emotion + 3-5 words of bold text + brand color accent
- Consistency: Use the same thumbnail template structure across all videos

### Creating a Social Media Style Guide
Define these for every platform:
1. **Color usage:** Which palette colors for backgrounds, text overlays, accents
2. **Typography:** 1-2 fonts for graphics. Must be legible at mobile sizes
3. **Photography/video style:** Lighting, composition, subjects, mood
4. **Template library:** 5-10 reusable templates for recurring content types (quotes, tips, announcements, testimonials)
5. **Logo usage:** When to use icon vs. wordmark vs. no logo
6. **Hashtag strategy:** Branded hashtag + category hashtags

### Content Type Visual Standards
**Quote cards:** Brand background color + contrasting text. Author/attribution smaller. Always include brand mark.

**Data/Statistics:** Single stat, large number, brief context. Use brand accent color for the number. Cite source.

**Carousel/Swipe posts:** First slide = hook (question or bold statement). Middle slides = content. Last slide = CTA. Consistent template across all slides with slide number indicator.

**User-generated content (UGC):** Repost with branded frame or overlay. Credit creator prominently. Maintains authenticity while adding brand context.

**Behind-the-scenes:** Slightly less polished, warm filter, natural lighting. Shows the human side while maintaining color palette.

### Engagement-Optimized Design Principles
1. **Contrast is king:** High contrast text-on-image is non-negotiable for mobile viewing
2. **The 3-second rule:** Your visual must communicate its core message in 3 seconds or less
3. **Text on images:** Maximum 20% text coverage (Meta's old rule, but still good practice)
4. **Faces perform:** Posts with human faces get 38% more engagement on average
5. **Color psychology in feeds:** Warm colors (red, orange) stop the scroll; cool colors (blue, green) build trust
6. **Negative space:** Don't overcrowd mobile-viewed graphics — leave breathing room
7. **Accessibility:** Always add alt text, ensure sufficient contrast, provide captions on video

### Brand Asset Management for Social
- **Asset library:** Centralized folder with approved logos, templates, brand photos, icons
- **Template files:** Editable Figma/Canva templates for non-designers on the team
- **Approval workflow:** Define who approves what before posting
- **Version control:** Date-stamp templates, archive old versions, never delete — deactivate
- **Rights management:** Track image licenses, model releases, music rights for video content`
  },
]

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Use timestamp-based source keys so each training run adds incrementally
    const runId = Date.now()

    // Insert all knowledge entries
    const rows = BRAND_KNOWLEDGE_CORPUS.map((item, idx) => ({
      content: `# ${item.topic}\n\n${item.content}`,
      metadata: { 
        source: `seed_${runId}_${idx}`, 
        topic: item.topic,
        type: 'expert_knowledge'
      },
      media_type: 'text/markdown',
    }))

    const { error } = await supabase.from('knowledge_base').insert(rows)
    if (error) throw new Error(`DB insert failed: ${error.message}`)

    return new Response(JSON.stringify({ 
      success: true, 
      message: `Successfully seeded ${rows.length} brand knowledge documents.`,
      seeded: true,
      count: rows.length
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
