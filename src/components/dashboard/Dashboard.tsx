import React from 'react';
import {
  FileText, Layers, FileImage, Sparkles, Clock,
  ArrowRight, Target, PenTool, Monitor, BookOpen,
  MessageSquareText, CheckCircle2, Circle,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { MonitorPlay } from 'lucide-react';

interface DashboardStats {
  docs: number;
  designs: number;
  guides: number;
  uiux: number;
  orgName: string;
  recentStrategy: { id: string; name: string; updated_at: string; projects?: { name?: string } } | null;
}

interface DashboardProps {
  onNavigate: (tab: string) => void;
  onEditStrategy?: (id: string) => void;
  stats: DashboardStats;
}

const WORKFLOW_STEPS = [
  {
    num: 1,
    id: 'strategy',
    icon: Target,
    title: 'Create Brand Strategy',
    desc: 'Define your brand voice, values, positioning, and audience.',
    cta: 'Start Strategy',
  },
  {
    num: 2,
    id: 'studio',
    icon: PenTool,
    title: 'Generate Visual Identity',
    desc: 'AI-generate typography, colour palettes, and logo concepts.',
    cta: 'Open Studio',
  },
  {
    num: 3,
    id: 'uiux',
    icon: Monitor,
    title: 'Build UI/UX Specs',
    desc: 'Generate product briefs, PRDs, and UI blueprints for your product.',
    cta: 'Generate Specs',
  },
  {
    num: 4,
    id: 'guide',
    icon: BookOpen,
    title: 'Export Brand Guide',
    desc: 'Compile everything into a shareable PDF brand guideline.',
    cta: 'Build Guide',
  },
  {
    num: 5,
    id: 'content',
    icon: MessageSquareText,
    title: 'Create Content',
    desc: 'Generate on-brand copy for social, ads, email, and web.',
    cta: 'Write Content',
  },
];

function getWorkflowProgress(stats: DashboardStats) {
  return {
    strategy: stats.docs > 0,
    studio: stats.designs > 0,
    uiux: stats.uiux > 0,
    guide: stats.guides > 0,
    content: false,
  };
}

export function Dashboard({ onNavigate, onEditStrategy, stats }: DashboardProps) {
  const isFirstTime = stats.docs === 0 && stats.designs === 0 && stats.guides === 0;
  const progress = getWorkflowProgress(stats);

  // Find the first incomplete step
  const firstIncompleteStep = WORKFLOW_STEPS.find(
    (s) => !progress[s.id as keyof typeof progress]
  );

  return (
    <div className="space-y-10">

      {/* ─── Header ─────────────────────────────────────────────── */}
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-muted/50 border border-border rounded-full mb-3">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {stats.orgName}
          </p>
        </div>
        <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
          {isFirstTime ? (
            <>Welcome.<br /><span className="text-muted-foreground font-medium text-3xl sm:text-4xl">Let's build your first brand.</span></>
          ) : (
            <>Your brand<br />workspace.</>
          )}
        </h1>
        {!isFirstTime && (
          <p className="text-sm text-muted-foreground">
            Pick up where you left off or start a new brand workflow.
          </p>
        )}
      </header>

      {/* ─── First-time: "Start here" journey card ──────────────── */}
      {isFirstTime && (
        <section className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 space-y-5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-primary-foreground" />
              </div>
              <p className="text-sm font-bold">Start here — your 5-step brand journey</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {WORKFLOW_STEPS.map((step, i) => {
                const Icon = step.icon;
                const isFirst = i === 0;
                return (
                  <button
                    key={step.id}
                    onClick={() => onNavigate(step.id)}
                    className={`group flex flex-col items-start gap-2 p-4 rounded-lg border text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                      isFirst
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background border-border hover:border-primary/40 hover:bg-primary/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 w-full">
                      <span className={`text-[10px] font-black ${isFirst ? 'text-primary-foreground/60' : 'text-muted-foreground'}`}>
                        {String(step.num).padStart(2, '0')}
                      </span>
                      <Icon className={`w-4 h-4 ml-auto ${isFirst ? 'text-primary-foreground' : 'text-primary'}`} />
                    </div>
                    <p className={`text-xs font-bold tracking-tight ${isFirst ? 'text-primary-foreground' : 'text-foreground'}`}>
                      {step.title}
                    </p>
                    <p className={`text-[11px] leading-relaxed hidden sm:block ${isFirst ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                      {step.desc}
                    </p>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold mt-auto pt-1 ${isFirst ? 'text-primary-foreground' : 'text-primary'}`}>
                      {step.cta} <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ─── Returning user: stats + continue ───────────────────── */}
      {!isFirstTime && (
        <>
          {/* Stats */}
          <section className="space-y-3 animate-fade-in-up animate-stagger-1 opacity-0" style={{ animationFillMode: 'forwards' }}>
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
              Workspace Overview
            </h2>
            <div className="grid grid-cols-3 gap-3">
              {[
                { icon: FileText, count: stats.docs, label: 'Strategies', tab: 'strategies-list' },
                { icon: Layers,   count: stats.designs, label: 'Concepts',   tab: 'concepts-list' },
                { icon: FileImage,count: stats.guides, label: 'Guides',     tab: 'guides-list'   },
                { icon: MonitorPlay, count: stats.uiux, label: 'UI/UX Specs', tab: 'uiux-list' }
              ].map(({ icon: Icon, count, label, tab }) => (
                <Card
                  key={label}
                  onClick={() => onNavigate(tab)}
                  className="flex flex-col gap-1.5 p-5 border border-border bg-background hover:bg-muted/30 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <Icon className="h-4 w-4 text-primary" strokeWidth={2} />
                  <p className="text-3xl font-black">{count}</p>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
                </Card>
              ))}
            </div>
          </section>

          {/* Recent Activity */}
          {stats.recentStrategy && (
            <section className="space-y-3 animate-fade-in-up animate-stagger-2 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
                Continue Where You Left Off
              </h2>
              <Card
                className="flex items-center justify-between p-4 border border-border bg-muted/10 hover:bg-muted/30 transition-all cursor-pointer hover:-translate-y-0.5 hover:shadow-sm"
                onClick={() => onEditStrategy?.(stats.recentStrategy!.id)}
              >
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
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-muted-foreground hidden sm:inline">Open Strategy</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Card>
            </section>
          )}

          {/* Brand Workflow Progress */}
          <section className="space-y-3 animate-fade-in-up animate-stagger-3 opacity-0" style={{ animationFillMode: 'forwards' }}>
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
              Brand Workflow
            </h2>
            <div className="space-y-2">
              {WORKFLOW_STEPS.map((step) => {
                const Icon = step.icon;
                const isDone = progress[step.id as keyof typeof progress];
                const isNext = firstIncompleteStep?.id === step.id;
                return (
                  <button
                    key={step.id}
                    onClick={() => onNavigate(step.id)}
                    className={`w-full flex items-center gap-4 p-3.5 rounded-lg border text-left transition-all duration-200 hover:shadow-sm ${
                      isNext
                        ? 'border-primary/30 bg-primary/5 hover:bg-primary/10'
                        : 'border-border bg-background hover:bg-muted/30'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      isDone ? 'bg-emerald-100 dark:bg-emerald-950/40' : isNext ? 'bg-primary/10' : 'bg-muted/50'
                    }`}>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Icon className={`w-4 h-4 ${isNext ? 'text-primary' : 'text-muted-foreground'}`} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`text-sm font-bold ${isDone ? 'text-foreground' : isNext ? 'text-foreground' : 'text-muted-foreground'}`}>
                          {step.title}
                        </p>
                        {isNext && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
                            Next up
                          </span>
                        )}
                        {isDone && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                            Done
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{step.desc}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
