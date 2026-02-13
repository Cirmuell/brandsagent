import React from 'react';
import { useStrategySync } from '@/hooks/useStrategySync';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

export function TriangleForm({ projectId }: { projectId: string }) {
  const { data, save, status } = useStrategySync(projectId);

  if (!data) return <div>Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <h2 className="text-xl font-bold">Strategy Triangle</h2>
        <span className="text-xs uppercase bg-muted text-muted-foreground p-1 rounded">{status}</span>
      </div>
      <Card>
        <CardHeader><CardTitle>The WHAT (Vision)</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.vision || ''}
            onChange={(e) => save({ vision: e.target.value })}
            placeholder="Future State..."
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>The HOW (Mission)</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            value={data.mission || ''}
            onChange={(e) => save({ mission: e.target.value })}
            placeholder="Daily Actions..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
