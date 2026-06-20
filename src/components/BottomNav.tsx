import { LayoutDashboard, Target, Settings, PenTool, Monitor, BookOpen, MessageSquareText } from "lucide-react";
import type { NavTab } from "@/types";
import { cn } from "@/lib/utils";

const tabs: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "strategy", label: "Strategy", icon: Target },
  { id: "studio", label: "Studio", icon: PenTool },
  { id: "uiux", label: "UI/UX", icon: Monitor },
  { id: "guide", label: "Guide", icon: BookOpen },
  { id: "content", label: "Content", icon: MessageSquareText },
  { id: "settings", label: "Settings", icon: Settings },
];

interface BottomNavProps {
  active: NavTab;
  onChange: (tab: NavTab) => void;
}

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 p-1.5 rounded-full border border-border/60 bg-background/80 backdrop-blur-md shadow-[0_12px_40px_-12px_rgba(0,0,0,0.3)] max-w-[95vw] transition-all duration-300 hover:border-border/80 hover:shadow-[0_16px_48px_-10px_rgba(0,0,0,0.4)]">
      {tabs.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={cn(
              "relative flex items-center justify-center transition-all duration-300 ease-out rounded-full select-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              isActive
                ? "bg-primary text-primary-foreground px-4 py-2 shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50 p-2.5 group"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 transition-transform duration-300",
                isActive ? "scale-110" : "scale-100 hover:scale-105"
              )}
            />
            {isActive ? (
              <span className="ml-2 text-xs font-semibold tracking-wider animate-in fade-in slide-in-from-left-2 duration-300">
                {label}
              </span>
            ) : (
              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 px-2.5 py-1 text-[10px] font-medium text-popover-foreground bg-popover border border-border rounded-md shadow-md opacity-0 translate-y-1 scale-95 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 transition-all duration-200 ease-out whitespace-nowrap z-50">
                {label}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

