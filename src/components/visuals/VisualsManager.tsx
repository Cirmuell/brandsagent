import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const LOGO_CLASSES = [
  'Monogram', 'Wordmark', 'Pictorial', 'Abstract', 'Mascot', 'Combo', 'Emblem'
];

export function VisualsManager({ projectId }: { projectId: string }) {
  const [selectedClass, setSelectedClass] = React.useState<string | null>(null);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h2 className="text-xl font-bold">Visual Identity</h2>
        <p className="text-sm text-muted-foreground">Define the visual core of the brand.</p>
      </div>

      {/* Logo Class Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Logo Classification</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {LOGO_CLASSES.map((cls) => (
              <Badge
                key={cls}
                variant={selectedClass === cls ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedClass(cls)}
              >
                {cls}
              </Badge>
            ))}
          </div>

          {selectedClass && (
            <p className="mt-4 text-sm text-muted-foreground">
              <strong>Selected: {selectedClass}.</strong>{' '}
              {selectedClass === 'Monogram' && "Good for long names or luxury brands (e.g., LV, IBM)."}
              {selectedClass === 'Wordmark' && "Good for distinct names (e.g., Google, Coca-Cola)."}
              {selectedClass === 'Pictorial' && "Good for universally recognizable symbols (e.g., Apple, Twitter)."}
              {selectedClass === 'Abstract' && "Good for unique, conceptual brand marks (e.g., Pepsi, Adidas)."}
              {selectedClass === 'Mascot' && "Good for family-friendly or approachable brands (e.g., KFC, Mailchimp)."}
              {selectedClass === 'Combo' && "Combines text and symbol for versatility (e.g., Doritos, Burger King)."}
              {selectedClass === 'Emblem' && "Good for heritage or institutional brands (e.g., Starbucks, Harley-Davidson)."}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Placeholder for Color Palette */}
      <Card>
        <CardHeader>
          <CardTitle>Color Palette (Coming Soon)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Palette Generator Module</p>
        </CardContent>
      </Card>
    </div>
  );
}
