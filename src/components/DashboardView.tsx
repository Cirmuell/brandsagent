import { ArrowRight, Zap, FileText, TrendingUp } from "lucide-react";

const stats = [
  { label: "Strategy Docs", value: "0", icon: FileText },
  { label: "Brand Score", value: "—", icon: TrendingUp },
  { label: "Training Files", value: "0", icon: Zap },
];

export function DashboardView() {
  return (
    <div className="space-y-10">
      {/* Hero */}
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

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="space-y-2 border-t-2 border-foreground pt-3"
          >
            <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            <p className="text-2xl font-black">{value}</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {label}
            </p>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
          Quick Actions
        </h2>
        {[
          "Define Brand Positioning",
          "Generate Messaging Framework",
          "Upload Training Materials",
        ].map((action) => (
          <button
            key={action}
            className="group flex w-full items-center justify-between border-b border-border py-4 text-left transition-colors hover:border-foreground"
          >
            <span className="text-sm font-semibold tracking-wide">
              {action}
            </span>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
          </button>
        ))}
      </section>
    </div>
  );
}
