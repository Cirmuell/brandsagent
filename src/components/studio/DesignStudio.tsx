import React, { useState } from 'react';
import { ConceptGeneration } from './ConceptGeneration';
import { VectorEditor } from './VectorEditor';
import type { DesignConcept } from './types';

interface DesignStudioProps {
  projectId: string;
}

export function DesignStudio({ projectId }: DesignStudioProps) {
  const [mode, setMode] = useState<'generate' | 'edit'>('generate');
  const [selectedConcept, setSelectedConcept] = useState<DesignConcept | null>(null);

  const handleSelectConcept = (concept: DesignConcept) => {
    setSelectedConcept(concept);
    setMode('edit');
  };

  const handleBackToGenerate = () => {
    setMode('generate');
    setSelectedConcept(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black tracking-tight">Design Studio</h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          AI-powered visual identity generation
        </p>
      </div>

      {mode === 'generate' ? (
        <ConceptGeneration
          projectId={projectId}
          onSelectConcept={handleSelectConcept}
        />
      ) : (
        <VectorEditor
          concept={selectedConcept!}
          onBack={handleBackToGenerate}
        />
      )}
    </div>
  );
}
