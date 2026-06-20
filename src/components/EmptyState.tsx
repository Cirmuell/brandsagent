import React from 'react';
import { cn } from '@/lib/utils';
import { ArrowRight, LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Primary CTA */
  action?: {
    label: string;
    onClick: () => void;
  };
  /** Optional secondary/subtle note */
  note?: string;
  className?: string;
  iconClassName?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  note,
  className,
  iconClassName,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-16 px-6',
        'rounded-xl border border-dashed border-border/60 bg-muted/20',
        className
      )}
    >
      <div
        className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center mb-4',
          'bg-muted/60 border border-border',
          iconClassName
        )}
      >
        <Icon className="w-6 h-6 text-muted-foreground" />
      </div>

      <h3 className="text-base font-bold tracking-tight text-foreground mb-1.5">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm leading-relaxed mb-6">{description}</p>

      {action && (
        <button
          onClick={action.onClick}
          className={cn(
            'inline-flex items-center gap-2 px-5 py-2.5 rounded-lg',
            'bg-primary text-primary-foreground text-sm font-semibold',
            'hover:opacity-90 active:scale-95 transition-all duration-150 shadow-sm'
          )}
        >
          {action.label}
          <ArrowRight className="w-4 h-4" />
        </button>
      )}

      {note && (
        <p className="mt-4 text-xs text-muted-foreground/60 max-w-xs">{note}</p>
      )}
    </div>
  );
}
