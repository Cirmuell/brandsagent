import React from 'react';
import { ConceptGeneration } from './ConceptGeneration';
import { WorkflowBreadcrumb } from '@/components/WorkflowBreadcrumb';

interface DesignStudioProps {
  projectId: string;
  onNavigate?: (tab: string) => void;
}

export function DesignStudio({ projectId, onNavigate }: DesignStudioProps) {
  return (
    <div className="space-y-6">
      {onNavigate && (
        <div className="mb-2">
          <WorkflowBreadcrumb current="studio" onNavigate={onNavigate} />
        </div>
      )}
      <div>
        <h2 className="text-xl font-black tracking-tight">Visual Identity</h2>
        <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
          AI-powered visual identity generation
        </p>
      </div>
      <ConceptGeneration projectId={projectId} onNavigate={onNavigate} />
    </div>
  );
}
