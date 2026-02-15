import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Palette, Type, Image } from 'lucide-react';

const LOGO_CLASSES = [
  'Monogram', 'Wordmark', 'Pictorial', 'Abstract', 'Mascot', 'Combo', 'Emblem'
];

const LOGO_HINTS: Record<string, string> = {
  Monogram: 'Best for long names or luxury brands (e.g., LV, IBM, HP).',
  Wordmark: 'Best for distinct, short names (e.g., Google, Coca-Cola, FedEx).',
  Pictorial: 'Best for universally recognizable symbols (e.g., Apple, Twitter).',
  Abstract: 'Best for unique conceptual marks (e.g., Pepsi, Adidas, Nike swoosh).',
  Mascot: 'Best for family-friendly or approachable brands (e.g., KFC, Mailchimp).',
  Combo: 'Combines text + symbol for versatility (e.g., Burger King, Doritos).',
  Emblem: 'Best for heritage or institutional brands (e.g., Starbucks, Harley-Davidson).',
};

const TYPOGRAPHY_CATEGORIES = [
  { name: 'Serif', description: 'Traditional, trustworthy, elegant', examples: 'Playfair Display, Merriweather' },
  { name: 'Sans-Serif', description: 'Modern, clean, approachable', examples: 'Helvetica, Inter, DM Sans' },
  { name: 'Slab Serif', description: 'Bold, confident, editorial', examples: 'Roboto Slab, Zilla Slab' },
  { name: 'Display', description: 'Unique, expressive, memorable', examples: 'Lobster, Righteous, Abril Fatface' },
  { name: 'Monospace', description: 'Technical, precise, developer-focused', examples: 'JetBrains Mono, Fira Code' },
];

export function VisualsManager({ projectId }: { projectId: string }) {
  const [selectedLogo, setSelectedLogo] = React.useState<string | null>(null);
  const [selectedTypography, setSelectedTypography] = React.useState<string | null>(null);
  const [customColors, setCustomColors] = React.useState<string[]>(['#000000', '#FFFFFF', '#888888', '#CCCCCC', '#F5F5F5']);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black tracking-tight">Visual Identity</h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          Define the visual core of the brand
        </p>
      </div>

      {/* Logo Classification */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
            <Image className="h-4 w-4" strokeWidth={1.5} />
            Logo Classification
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {LOGO_CLASSES.map((cls) => (
              <Badge
                key={cls}
                variant={selectedLogo === cls ? 'default' : 'outline'}
                className="cursor-pointer"
                onClick={() => setSelectedLogo(cls)}
              >
                {cls}
              </Badge>
            ))}
          </div>
          {selectedLogo && (
            <p className="text-xs text-muted-foreground border-t border-border pt-3">
              <strong>{selectedLogo}:</strong> {LOGO_HINTS[selectedLogo]}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Color Palette */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
            <Palette className="h-4 w-4" strokeWidth={1.5} />
            Color Palette
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            {customColors.map((color, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <label className="cursor-pointer">
                  <div
                    className="w-12 h-12 border-2 border-border"
                    style={{ backgroundColor: color }}
                  />
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => {
                      const newColors = [...customColors];
                      newColors[i] = e.target.value;
                      setCustomColors(newColors);
                    }}
                    className="sr-only"
                  />
                </label>
                <span className="text-[9px] font-mono text-muted-foreground uppercase">{color}</span>
              </div>
            ))}
          </div>
          <div className="text-[10px] text-muted-foreground space-y-1">
            <p>Click a swatch to change its color. Recommended order:</p>
            <p className="font-semibold">Primary · Secondary · Accent · Neutral · Background</p>
          </div>
        </CardContent>
      </Card>

      {/* Typography */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
            <Type className="h-4 w-4" strokeWidth={1.5} />
            Typography Direction
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {TYPOGRAPHY_CATEGORIES.map((cat) => (
            <div
              key={cat.name}
              onClick={() => setSelectedTypography(cat.name)}
              className={`cursor-pointer border p-3 transition-colors ${
                selectedTypography === cat.name
                  ? 'border-foreground bg-muted'
                  : 'border-border hover:border-foreground/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{cat.name}</span>
                {selectedTypography === cat.name && (
                  <Badge variant="default" className="text-[9px]">Selected</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{cat.description}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">e.g., {cat.examples}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
