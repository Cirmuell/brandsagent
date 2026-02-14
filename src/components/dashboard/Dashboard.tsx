import { ArrowRight, Zap, FileText, TrendingUp } from "lucide-react";

interface DashboardProps {
  onNavigate: (tab: string) => void;
  stats: { docs: number; score: number; files: number };
}

export function Dashboard({ onNavigate, stats }: DashboardProps) {
  const statItems = [
    { label: "Strategy Docs", value: String(stats.docs || "0"), icon: FileText },
    { label: "Brand Score", value: stats.score ? String(stats.score) : "—", icon: TrendingUp },
    { label: "Training Files", value: String(stats.files || "0"), icon: Zap },
  ];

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

      <div className="grid grid-cols-3 gap-4">
        {statItems.map(({ label, value, icon: Icon }) => (
          <div key={label} className="space-y-2 border-t-2 border-foreground pt-3">
            <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            <p className="text-2xl font-black">{value}</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {label}
            </p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
          Quick Actions
        </h2>
        {[
          { label: "Define Brand Positioning", tab: "strategy" },
          { label: "Generate Messaging Framework", tab: "strategy" },
          { label: "Upload Training Materials", tab: "settings" },
        ].map(({ label, tab }) => (
          <button
            key={label}
            onClick={() => onNavigate(tab)}
            className="group flex w-full items-center justify-between border-b border-border py-4 text-left transition-colors hover:border-foreground"
          >
            <span className="text-sm font-semibold tracking-wide">{label}</span>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
          </button>
        ))}
      </section>
    </div>
  );
}
