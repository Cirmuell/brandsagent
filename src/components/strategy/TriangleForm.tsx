import React from 'react';
import { useStrategySync } from '@/hooks/useStrategySync';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';

const ARCHETYPES = [
  'Innocent', 'Sage', 'Explorer', 'Outlaw', 'Magician', 'Hero',
  'Lover', 'Jester', 'Everyman', 'Caregiver', 'Ruler', 'Creator'
];

const ARCHETYPE_HINTS: Record<string, string> = {
  Innocent: 'Optimism, simplicity, purity. (e.g., Dove, Coca-Cola)',
  Sage: 'Wisdom, knowledge, truth. (e.g., Google, BBC)',
  Explorer: 'Freedom, discovery, adventure. (e.g., Jeep, Patagonia)',
  Outlaw: 'Rebellion, disruption, liberation. (e.g., Harley-Davidson, Diesel)',
  Magician: 'Transformation, vision, innovation. (e.g., Apple, Disney)',
  Hero: 'Courage, mastery, achievement. (e.g., Nike, FedEx)',
  Lover: 'Passion, intimacy, sensuality. (e.g., Chanel, Victoria\'s Secret)',
  Jester: 'Fun, humor, living in the moment. (e.g., M&M\'s, Old Spice)',
  Everyman: 'Belonging, equality, authenticity. (e.g., IKEA, Target)',
  Caregiver: 'Service, compassion, generosity. (e.g., Johnson & Johnson, UNICEF)',
  Ruler: 'Control, stability, power. (e.g., Rolex, Mercedes-Benz)',
  Creator: 'Innovation, self-expression, artistry. (e.g., Lego, Adobe)',
};

const TONE_OPTIONS = [
  'Professional', 'Playful', 'Bold', 'Elegant', 'Minimal',
  'Warm', 'Edgy', 'Sophisticated', 'Friendly', 'Authoritative',
  'Inspirational', 'Witty'
];

export function TriangleForm({ projectId, loadStrategyId }: { projectId: string; loadStrategyId?: string | null }) {
  const { data, save, status } = useStrategySync(projectId, loadStrategyId);

  if (!data) return (
    <div className="flex items-center justify-center py-20">
      <p className="text-sm text-muted-foreground">Loading strategy...</p>
    </div>
  );

  const handleValueAdd = (value: string) => {
    if (!value.trim() || (data.values || []).includes(value.trim())) return;
    save({ values: [...(data.values || []), value.trim()] });
  };

  const handleValueRemove = (value: string) => {
    save({ values: (data.values || []).filter(v => v !== value) });
  };

  const handleToneToggle = (tone: string) => {
    const current = data.tone_of_voice || [];
    if (current.includes(tone)) {
      save({ tone_of_voice: current.filter(t => t !== tone) });
    } else {
      save({ tone_of_voice: [...current, tone] });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black tracking-tight">Brand Strategy</h2>
          <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">Define the strategic core</p>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest bg-muted text-muted-foreground px-2 py-1">
          {status}
        </span>
      </div>

      {/* Brand Name */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Name</CardTitle></CardHeader>
        <CardContent>
          <Input
            value={data.name || ''}
            onChange={(e) => save({ name: e.target.value })}
            placeholder="Enter your brand name..."
          />
          <p className="text-[10px] text-muted-foreground mt-1">This name is used to identify this strategy.</p>
        </CardContent>
      </Card>

      {/* Vision & Mission */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">The WHAT — Vision</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.vision || ''}
            onChange={(e) => save({ vision: e.target.value })}
            placeholder="The future state your brand is building toward..."
            className="min-h-[80px]"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">The HOW — Mission</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.mission || ''}
            onChange={(e) => save({ mission: e.target.value })}
            placeholder="The daily actions and commitments that drive your vision..."
            className="min-h-[80px]"
          />
        </CardContent>
      </Card>

      {/* Brand Promise */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Promise</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            value={data.brand_promise || ''}
            onChange={(e) => save({ brand_promise: e.target.value })}
            placeholder="The one commitment your brand makes to every customer..."
            className="min-h-[60px]"
          />
          <p className="text-[10px] text-muted-foreground">The core benefit or experience customers can always expect.</p>
        </CardContent>
      </Card>

      {/* Positioning Statement */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Positioning Statement</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            value={data.positioning_statement || ''}
            onChange={(e) => save({ positioning_statement: e.target.value })}
            placeholder="For [target audience], [brand] is the [category] that [key benefit] because [reason to believe]..."
            className="min-h-[80px]"
          />
          <p className="text-[10px] text-muted-foreground">A concise statement defining your unique market position.</p>
        </CardContent>
      </Card>

      {/* Tagline / Elevator Pitch */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Tagline & Elevator Pitch</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Tagline</Label>
            <Input
              value={data.tagline || ''}
              onChange={(e) => save({ tagline: e.target.value })}
              placeholder='e.g., "Just Do It", "Think Different"'
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Elevator Pitch (30 seconds)</Label>
            <Textarea
              value={data.elevator_pitch || ''}
              onChange={(e) => save({ elevator_pitch: e.target.value })}
              placeholder="A brief, compelling description of what your brand does and why it matters..."
              className="min-h-[60px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Audience */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Target Audience</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.audience || ''}
            onChange={(e) => save({ audience: e.target.value })}
            placeholder="Who is your ideal customer? Demographics, psychographics, pain points..."
            className="min-h-[80px]"
          />
        </CardContent>
      </Card>

      {/* Competitive Landscape */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Competitive Landscape</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Key Competitors</Label>
            <Textarea
              value={data.competitors || ''}
              onChange={(e) => save({ competitors: e.target.value })}
              placeholder="List main competitors and what they're known for..."
              className="min-h-[60px]"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Key Differentiators</Label>
            <Textarea
              value={data.differentiators || ''}
              onChange={(e) => save({ differentiators: e.target.value })}
              placeholder="What makes your brand uniquely different from competitors?"
              className="min-h-[60px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Brand Values */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Values</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(data.values || []).map((v) => (
              <Badge
                key={v}
                variant="default"
                className="cursor-pointer"
                onClick={() => handleValueRemove(v)}
              >
                {v} ×
              </Badge>
            ))}
          </div>
          <Input
            placeholder="Type a value and press Enter..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleValueAdd(e.currentTarget.value);
                e.currentTarget.value = '';
              }
            }}
          />
          <p className="text-[10px] text-muted-foreground">Click a value to remove it</p>
        </CardContent>
      </Card>

      {/* Brand Personality & Tone */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Personality & Voice</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Brand Personality</Label>
            <Textarea
              value={data.brand_personality || ''}
              onChange={(e) => save({ brand_personality: e.target.value })}
              placeholder="If your brand were a person, how would you describe their personality? (e.g., confident but approachable, innovative yet grounded)"
              className="min-h-[60px]"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Tone of Voice</Label>
            <div className="flex flex-wrap gap-2">
              {TONE_OPTIONS.map(tone => (
                <Badge
                  key={tone}
                  variant={(data.tone_of_voice || []).includes(tone) ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => handleToneToggle(tone)}
                >
                  {tone}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Brand Archetypes */}
      <Card>
        <CardHeader><CardTitle className="text-sm font-bold uppercase tracking-widest">Brand Archetype</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Primary Archetype</Label>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPES.map((a) => (
                <Badge
                  key={a}
                  variant={data.archetype_primary === a ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => save({ archetype_primary: a })}
                >
                  {a}
                </Badge>
              ))}
            </div>
            {data.archetype_primary && (
              <p className="mt-2 text-xs text-muted-foreground">
                {ARCHETYPE_HINTS[data.archetype_primary]}
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Secondary Archetype</Label>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPES.filter(a => a !== data.archetype_primary).map((a) => (
                <Badge
                  key={a}
                  variant={data.archetype_secondary === a ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => save({ archetype_secondary: a })}
                >
                  {a}
                </Badge>
              ))}
            </div>
            {data.archetype_secondary && (
              <p className="mt-2 text-xs text-muted-foreground">
                {ARCHETYPE_HINTS[data.archetype_secondary]}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
