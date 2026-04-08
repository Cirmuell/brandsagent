import { FileText, Layers } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface DashboardProps {
  onNavigate: (tab: string) => void;
  stats: { docs: number; score: number };
}

export function Dashboard({ onNavigate, stats }: DashboardProps) {
  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
          Brand Strategy Agent
        </p>
        <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
          Build a brand
          <br />
          that moves
          <br />
          markets.
        </h1>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <Card
          className="space-y-2 p-4 cursor-pointer hover:border-foreground/50 transition-colors"
          onClick={() => onNavigate('strategies-list')}
        >
          <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-2xl font-black">{stats.docs}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Strategy Docs
          </p>
        </Card>
        <Card
          className="space-y-2 p-4 cursor-pointer hover:border-foreground/50 transition-colors"
          onClick={() => onNavigate('brand-score')}
        >
          <Layers className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-2xl font-black">{stats.score > 0 ? `${stats.score}%` : '—'}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Brand Score
          </p>
        </Card>
      </div>
    </div>
  );
}
