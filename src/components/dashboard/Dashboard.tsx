import React from 'react';
import { FileText, Layers, FileImage, Sparkles, LayoutDashboard, Clock, ArrowRight, Wand2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface DashboardStats {
  docs: number;
  designs: number;
  guides: number;
  orgName: string;
  recentStrategy: { id: string; name: string; updated_at: string; projects?: { name?: string } } | null;
}

interface DashboardProps {
  onNavigate: (tab: string) => void;
  onEditStrategy?: (id: string) => void;
  stats: DashboardStats;
}

export function Dashboard({ onNavigate, onEditStrategy, stats }: DashboardProps) {
  return (
    <div className="space-y-12">
      {/* Personalized Greeting */}
      <header className="space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-muted/50 border border-border rounded-full">
          <LayoutDashboard className="h-3.5 w-3.5 text-muted-foreground" />
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {stats.orgName} Workspace
          </p>
        </div>
        <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
          Build a brand<br />that moves markets.
        </h1>
      </header>

      {/* Metrics Grid */}
      <section className="space-y-4 animate-fade-in-up animate-stagger-1" style={{ animationFillMode: 'forwards', opacity: 0 }}>
        <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">Workspace Overview</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <Card
            className="space-y-2 p-5 border border-border bg-background hover:bg-muted/30 cursor-pointer transition-colors"
            onClick={() => onNavigate('strategies-list')}
          >
            <FileText className="h-4 w-4 text-primary" strokeWidth={2} />
            <p className="text-3xl font-black">{stats.docs}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
              Strategies
            </p>
          </Card>
          <Card
            className="space-y-2 p-5 border border-border bg-background hover:bg-muted/30 cursor-pointer transition-colors"
            onClick={() => onNavigate('studio')}
          >
            <Layers className="h-4 w-4 text-primary" strokeWidth={2} />
            <p className="text-3xl font-black">{stats.designs}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
              Design Concepts
            </p>
          </Card>
          <Card
            className="space-y-2 p-5 border border-border bg-background hover:bg-muted/30 cursor-pointer transition-colors"
            onClick={() => onNavigate('guide')}
          >
            <FileImage className="h-4 w-4 text-primary" strokeWidth={2} />
            <p className="text-3xl font-black">{stats.guides}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
              Brand Guides
            </p>
          </Card>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="space-y-4 animate-fade-in-up animate-stagger-2" style={{ animationFillMode: 'forwards', opacity: 0 }}>
        <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Button 
            variant="outline" 
            className="h-24 flex-col gap-2 items-center justify-center border-border hover:border-primary/50 transition-all bg-background hover:bg-primary/5"
            onClick={() => onNavigate('strategy')}
          >
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-bold tracking-tight">New Strategy</span>
          </Button>
          <Button 
            variant="outline" 
            className="h-24 flex-col gap-2 items-center justify-center border-border hover:border-primary/50 transition-all bg-background hover:bg-primary/5"
            onClick={() => onNavigate('studio')}
          >
            <Wand2 className="h-5 w-5 text-primary" />
            <span className="font-bold tracking-tight">Design Studio</span>
          </Button>
          <Button 
            variant="outline" 
            className="h-24 flex-col gap-2 items-center justify-center border-border hover:border-primary/50 transition-all bg-background hover:bg-primary/5"
            onClick={() => onNavigate('uiux')}
          >
            <Layers className="h-5 w-5 text-primary" />
            <span className="font-bold tracking-tight">Generate UI/UX</span>
          </Button>
        </div>
      </section>

      {/* Recent Activity */}
      {stats.recentStrategy && (
        <section className="space-y-4 animate-fade-in-up animate-stagger-3" style={{ animationFillMode: 'forwards', opacity: 0 }}>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">Recent Activity</h2>
          <Card className="flex items-center justify-between p-4 border border-border bg-muted/10 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => {
            if (onEditStrategy) onEditStrategy(stats.recentStrategy!.id);
          }}>
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                <Clock className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="font-bold text-sm">
                  {stats.recentStrategy.name || stats.recentStrategy.projects?.name || 'Untitled Brand Strategy'}
                </p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">
                  Last updated {new Date(stats.recentStrategy.updated_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground mr-2" />
          </Card>
        </section>
      )}
    </div>
  );
}
