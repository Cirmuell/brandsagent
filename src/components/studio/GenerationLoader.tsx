import React from 'react';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import type { LoadingPhase } from './types';

const PHASES: Record<string, { label: string; sub: string; progress: number }> = {
  'fetching-strategy': {
    label: 'Analyzing Brand Strategy',
    sub: 'Reading vision, mission, and archetypes…',
    progress: 15,
  },
  'consulting-knowledge': {
    label: 'Consulting Expert Knowledge',
    sub: 'Cross-referencing training data with industry best practices…',
    progress: 40,
  },
  'sketching-concepts': {
    label: 'Sketching Concepts',
    sub: 'Generating 5 distinct logo directions with strategic rationale…',
    progress: 70,
  },
  'refining-palette': {
    label: 'Refining Visual Direction',
    sub: 'Finalizing color palette and typography pairings…',
    progress: 90,
  },
};

interface GenerationLoaderProps {
  phase: LoadingPhase;
}

export function GenerationLoader({ phase }: GenerationLoaderProps) {
  const current = PHASES[phase] || PHASES['fetching-strategy'];

  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-16 space-y-6">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <div className="text-center space-y-2 max-w-[300px]">
          <p className="text-sm font-black tracking-tight">{current.label}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{current.sub}</p>
        </div>
        <div className="w-full max-w-[240px]">
          <Progress value={current.progress} className="h-1" />
        </div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-bold">
          {current.progress}% Complete
        </p>
      </CardContent>
    </Card>
  );
}
