import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

function detectPlatform(url: string): string {
  const lower = url.toLowerCase()
  if (lower.includes('facebook.com') || lower.includes('fb.com')) return 'Facebook'
  if (lower.includes('instagram.com')) return 'Instagram'
  if (lower.includes('tiktok.com')) return 'TikTok'
  if (lower.includes('linkedin.com')) return 'LinkedIn'
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'X/Twitter'
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube'
  if (lower.includes('pinterest.com')) return 'Pinterest'
  if (lower.includes('threads.net')) return 'Threads'
  return 'Website'
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const { websiteUrl } = await req.json()
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured')
    if (!websiteUrl) throw new Error('websiteUrl is required')

    let url = websiteUrl.trim()
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `https://${url}`
    }

    const platform = detectPlatform(url)
    console.log(`Fetching ${platform} page:`, url)

    const siteResponse = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    })

    if (!siteResponse.ok) {
      throw new Error(`Failed to fetch page: ${siteResponse.status}`)
    }

    const html = await siteResponse.text()

    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 15000)

    // Extract meta tags and structured data
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i)
    const ogTitleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i)
    const ogDescMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i)
    const ogSiteMatch = html.match(/<meta[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i)

    // Extract JSON-LD structured data if available
    const jsonLdMatches = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
    let jsonLdData = ''
    if (jsonLdMatches) {
      jsonLdData = jsonLdMatches.slice(0, 3).map(m => {
        const content = m.replace(/<script[^>]*>|<\/script>/gi, '').trim()
        try { JSON.parse(content); return content } catch { return '' }
      }).filter(Boolean).join('\n')
    }

    const metaInfo = [
      titleMatch?.[1] ? `Page Title: ${titleMatch[1].trim()}` : '',
      descMatch?.[1] ? `Meta Description: ${descMatch[1]}` : '',
      ogTitleMatch?.[1] ? `OG Title: ${ogTitleMatch[1]}` : '',
      ogDescMatch?.[1] ? `OG Description: ${ogDescMatch[1]}` : '',
      ogSiteMatch?.[1] ? `Site Name: ${ogSiteMatch[1]}` : '',
      jsonLdData ? `Structured Data:\n${jsonLdData}` : '',
    ].filter(Boolean).join('\n')

    const platformContext = platform !== 'Website'
      ? `\nIMPORTANT: This is a ${platform} page. Social media pages often contain bios, about sections, post content, and follower engagement signals. Extract brand strategy information from whatever content is available — even partial signals (bio text, posting themes, hashtags, tone) are valuable for inferring brand positioning.\n`
      : ''

    const prompt = `You are a senior brand strategist. Analyze this ${platform} page content and extract all brand strategy information you can identify. Use established frameworks (Aaker's Brand Identity Model, Jungian archetypes, color psychology by Labrecque & Milne).
${platformContext}
Source URL: ${url}
Source Type: ${platform}
${metaInfo ? `\nMeta Information:\n${metaInfo}` : ''}

Page Content:
${cleaned}

Return a JSON object with these fields (use null for fields you cannot determine):
{
  "brand_name": "detected brand name",
  "industry": "detected or inferred industry",
  "vision": "inferred brand vision based on messaging and positioning cues",
  "mission": "inferred brand mission from content",
  "brand_promise": "the core promise communicated to customers",
  "positioning_statement": "inferred positioning statement",
  "tagline": "any visible tagline or slogan",
  "audience": "inferred target audience from tone, language, and offerings",
  "brand_personality": "personality traits evident in copy and tone",
  "archetype_primary": "one of: Innocent, Sage, Explorer, Outlaw, Magician, Hero, Lover, Jester, Everyman, Caregiver, Ruler, Creator",
  "archetype_secondary": "secondary archetype",
  "values": ["inferred brand values from messaging"],
  "tone_of_voice": ["tone descriptors from writing style"],
  "competitors": "inferred competitors in this space",
  "differentiators": "what makes this brand unique based on their messaging",
  "elevator_pitch": "a concise elevator pitch synthesized from the content"
}

Be thorough but only include what you can reasonably infer. Return ONLY the JSON object.`

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error('Lovable AI error:', response.status, errText)
      if (response.status === 429) throw Object.assign(new Error('Rate limit exceeded. Please try again shortly.'), { status: 429 })
      if (response.status === 402) throw Object.assign(new Error('AI credits exhausted. Please add funds.'), { status: 402 })
      throw new Error(`AI gateway error: ${response.status}`)
    }

    const data = await response.json()
    const text = data?.choices?.[0]?.message?.content
    if (!text) throw new Error('No response from AI')

    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('Failed to extract brand information from source')

    const result = JSON.parse(jsonMatch[0])

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('extract-brand-from-url error:', error)
    const status = error.status || 500
    return new Response(JSON.stringify({ error: error.message }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
