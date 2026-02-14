import React from 'react';
import { ArrowRight, FileText, Zap, Layers } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface DashboardProps {
  onNavigate: (tab: string) => void;
  stats: { docs: number; score: number; files: number };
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

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="space-y-2 p-4">
          <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-2xl font-black">{stats.docs}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Strategy Docs
          </p>
        </Card>
        <Card className="space-y-2 p-4">
          <Layers className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-2xl font-black">—</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Brand Score
          </p>
        </Card>
        <Card className="space-y-2 p-4">
          <Zap className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-2xl font-black">{stats.files}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Training Files
          </p>
        </Card>
      </div>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
          Quick Actions
        </h2>

        <div
          onClick={() => onNavigate('strategy')}
          className="group flex items-center justify-between cursor-pointer border-b border-border pb-4 hover:opacity-70 transition-opacity"
        >
          <span className="text-sm font-semibold tracking-wide">Define Brand Positioning</span>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
        </div>

        <div
          onClick={() => onNavigate('visuals')}
          className="group flex items-center justify-between cursor-pointer border-b border-border pb-4 hover:opacity-70 transition-opacity"
        >
          <span className="text-sm font-semibold tracking-wide">Design Visual Identity</span>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
        </div>

        <div
          onClick={() => onNavigate('settings')}
          className="group flex items-center justify-between cursor-pointer border-b border-border pb-4 hover:opacity-70 transition-opacity"
        >
          <span className="text-sm font-semibold tracking-wide">Upload Training Materials</span>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
        </div>
      </section>
    </div>
  );
}
