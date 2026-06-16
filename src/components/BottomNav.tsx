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
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-lg items-center justify-around">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={cn(
              "flex flex-col items-center gap-0.5 px-3 py-1.5 transition-colors",
              active === id
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon
              className={cn(
                "h-5 w-5 transition-all",
                active === id && "scale-110"
              )}
              strokeWidth={active === id ? 2.5 : 1.5}
            />
            <span
              className={cn(
                "text-[10px] uppercase tracking-widest",
                active === id ? "font-bold" : "font-medium"
              )}
            >
              {label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
