import { Palette } from "lucide-react";

interface VisualsManagerProps {
  projectId: string;
}

export function VisualsManager({ projectId }: VisualsManagerProps) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">Visuals</h2>
      <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-12 text-center">
        <Palette className="mb-4 h-10 w-10 text-muted-foreground" strokeWidth={1.5} />
        <h3 className="font-bold">Brand Identity</h3>
        <p className="text-sm text-muted-foreground">
          Color systems, typography, and visual guidelines coming soon.
        </p>
      </div>
    </div>
  );
}
