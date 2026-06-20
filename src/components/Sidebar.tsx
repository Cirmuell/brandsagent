import { useState } from "react";
import {
  LayoutDashboard,
  Target,
  Settings,
  PenTool,
  Monitor,
  BookOpen,
  MessageSquareText,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { NavTab } from "@/types";
import { cn } from "@/lib/utils";

interface TabDef {
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
  group: "main" | "brand" | "system";
  step?: number; // workflow step number
}

const tabs: TabDef[] = [
  { id: "dashboard",  label: "Dashboard",     icon: LayoutDashboard,    group: "main"   },
  { id: "strategy",   label: "Strategy",      icon: Target,             group: "brand", step: 1 },
  { id: "studio",     label: "Visual Identity", icon: PenTool,            group: "brand", step: 2 },
  { id: "guide",      label: "Brand Guide",   icon: BookOpen,           group: "brand", step: 3 },
  { id: "uiux",       label: "UI / UX",       icon: Monitor,            group: "brand", step: 4 },
  { id: "content",    label: "Content",       icon: MessageSquareText,  group: "brand", step: 5 },
  { id: "settings",   label: "Settings",      icon: Settings,           group: "system" },
];

interface SidebarProps {
  active: NavTab;
  onChange: (tab: NavTab) => void;
}

export function Sidebar({ active, onChange }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  const mainTabs   = tabs.filter((t) => t.group === "main");
  const brandTabs  = tabs.filter((t) => t.group === "brand");
  const systemTabs = tabs.filter((t) => t.group === "system");

  const NavItem = ({ id, label, icon: Icon, step }: TabDef) => {
    const isActive = active === id;
    return (
      <button
        onClick={() => onChange(id)}
        title={collapsed ? label : undefined}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group relative",
          isActive
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
        )}
      >
        {/* Step number badge — only in expanded mode */}
        {step && !collapsed && (
          <span
            className={cn(
              "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black flex-shrink-0 transition-all",
              isActive
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-muted text-muted-foreground/60 group-hover:bg-muted/80"
            )}
          >
            {step}
          </span>
        )}

        <Icon
          className={cn(
            "flex-shrink-0 transition-transform duration-200",
            collapsed ? "w-5 h-5" : "w-4 h-4",
            step && !collapsed ? "ml-6" : "",
            !isActive && "group-hover:scale-110"
          )}
        />

        {!collapsed && (
          <span className="truncate tracking-tight">{label}</span>
        )}

        {/* Active dot when collapsed */}
        {collapsed && isActive && (
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-primary-foreground" />
        )}

        {/* Tooltip on collapse */}
        {collapsed && (
          <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-popover border border-border text-popover-foreground text-xs font-medium rounded-md shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 whitespace-nowrap z-50">
            {step ? `${step}. ${label}` : label}
          </span>
        )}
      </button>
    );
  };

  const SectionLabel = ({ label }: { label: string }) =>
    !collapsed ? (
      <p className="px-3 mb-1.5 text-[10px] font-bold tracking-[0.15em] uppercase text-muted-foreground/60 select-none">
        {label}
      </p>
    ) : (
      <div className="my-1 mx-3 h-px bg-border/50" />
    );

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col fixed left-0 top-0 h-full z-40 bg-sidebar border-r border-sidebar-border transition-all duration-300 ease-in-out",
        collapsed ? "w-[64px]" : "w-[220px]"
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          "flex items-center h-16 px-4 border-b border-sidebar-border flex-shrink-0",
          collapsed ? "justify-center" : "gap-2.5"
        )}
      >
        <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-primary-foreground" />
        </div>
        {!collapsed && (
          <span className="font-black text-base tracking-tighter text-sidebar-foreground">
            Brands<span className="opacity-40">agent</span>
          </span>
        )}
      </div>

      {/* Nav groups */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-2 space-y-5">
        {/* Overview */}
        <div>
          <SectionLabel label="Overview" />
          <div className="space-y-0.5">
            {mainTabs.map((t) => <NavItem key={t.id} {...t} />)}
          </div>
        </div>

        {/* Brand Workflow */}
        <div>
          <SectionLabel label={collapsed ? "" : "Brand Workflow"} />
          {/* Subtle connecting flow line between steps (expanded only) */}
          {!collapsed && (
            <div className="relative">
              <div className="absolute left-[22px] top-5 bottom-5 w-px bg-gradient-to-b from-primary/20 via-primary/10 to-transparent pointer-events-none" />
              <div className="space-y-0.5">
                {brandTabs.map((t) => <NavItem key={t.id} {...t} />)}
              </div>
            </div>
          )}
          {collapsed && (
            <div className="space-y-0.5">
              {brandTabs.map((t) => <NavItem key={t.id} {...t} />)}
            </div>
          )}
        </div>

        {/* Account */}
        <div>
          <SectionLabel label="Account" />
          <div className="space-y-0.5">
            {systemTabs.map((t) => <NavItem key={t.id} {...t} />)}
          </div>
        </div>
      </div>

      {/* Collapse toggle */}
      <div className="flex-shrink-0 p-2 border-t border-sidebar-border">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all duration-200"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <div className="flex items-center gap-2 text-xs font-medium">
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse</span>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
}

/* ── Mobile bottom nav ── */
export function MobileBottomNav({ active, onChange }: SidebarProps) {
  const mobileTabs = tabs.filter((t) =>
    ["dashboard", "strategy", "studio", "guide", "settings"].includes(t.id)
  );

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-background/95 backdrop-blur-md border-t border-border flex items-center justify-around px-2 py-1.5">
      {mobileTabs.map(({ id, label, icon: Icon, step }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={cn(
              "flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-200 relative",
              isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {step && (
              <span className={cn(
                "absolute -top-0.5 right-1 text-[8px] font-black",
                isActive ? "text-primary" : "text-muted-foreground/40"
              )}>
                {step}
              </span>
            )}
            <Icon className={cn("w-5 h-5 transition-transform duration-200", isActive ? "scale-110" : "")} />
            <span className={cn("text-[10px] font-semibold tracking-wide", isActive ? "opacity-100" : "opacity-70")}>
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
