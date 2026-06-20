import React from 'react';
import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react';
import type { NavTab } from '@/types';

const STEPS: { id: NavTab; label: string; short: string }[] = [
  { id: 'strategy', label: 'Brand Strategy', short: 'Strategy' },
  { id: 'studio',   label: 'Visual Identity',  short: 'Visuals'   },
  { id: 'guide',    label: 'Brand Guide',     short: 'Guide'    },
  { id: 'uiux',     label: 'UI / UX Specs',  short: 'UI/UX'    },
  { id: 'content',  label: 'Content',         short: 'Content'  },
];

interface WorkflowBreadcrumbProps {
  /** The currently active step */
  current: NavTab;
  /** Stats to determine which steps are "done" */
  done?: Partial<Record<NavTab, boolean>>;
  /** Navigate handler */
  onNavigate?: (tab: NavTab) => void;
  className?: string;
}

export function WorkflowBreadcrumb({ current, done = {}, onNavigate, className }: WorkflowBreadcrumbProps) {
  const currentIdx = STEPS.findIndex((s) => s.id === current);

  return (
    <nav
      aria-label="Brand workflow"
      className={cn(
        'flex items-center gap-0 overflow-x-auto scrollbar-none',
        className
      )}
    >
      {STEPS.map((step, i) => {
        const isDone = done[step.id] ?? i < currentIdx;
        const isCurrent = step.id === current;
        const isClickable = !!onNavigate && (isDone || isCurrent);

        return (
          <React.Fragment key={step.id}>
            <button
              onClick={() => isClickable && onNavigate?.(step.id)}
              disabled={!isClickable}
              className={cn(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide transition-all duration-200 whitespace-nowrap flex-shrink-0',
                isCurrent
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : isDone
                  ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer'
                  : 'text-muted-foreground/50 cursor-default'
              )}
            >
              {isDone && !isCurrent && (
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                  <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 12 12">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
              {isCurrent && (
                <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground flex-shrink-0" />
              )}
              {!isDone && !isCurrent && (
                <span className="w-1.5 h-1.5 rounded-full border border-muted-foreground/30 flex-shrink-0" />
              )}
              <span className="hidden sm:inline">{step.short}</span>
              <span className="sm:hidden">{step.short}</span>
            </button>

            {i < STEPS.length - 1 && (
              <ArrowRight
                className={cn(
                  'w-3 h-3 flex-shrink-0 mx-0.5',
                  i < currentIdx ? 'text-emerald-400' : 'text-muted-foreground/25'
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

/** Small "Next Step" pill — shows the next tab in the workflow */
export function NextStepPill({
  current,
  onNavigate,
  className,
}: {
  current: NavTab;
  onNavigate: (tab: NavTab) => void;
  className?: string;
}) {
  const currentIdx = STEPS.findIndex((s) => s.id === current);
  const next = STEPS[currentIdx + 1];
  if (!next) return null;

  return (
    <button
      onClick={() => onNavigate(next.id)}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold',
        'bg-muted hover:bg-primary hover:text-primary-foreground border border-border hover:border-primary',
        'transition-all duration-200 group',
        className
      )}
    >
      <span className="text-muted-foreground group-hover:text-primary-foreground transition-colors">
        Next:
      </span>
      <span>{next.label}</span>
      <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
    </button>
  );
}
