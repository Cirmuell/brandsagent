import { BottomNav } from "@/components/BottomNav";
import { DashboardView } from "@/components/DashboardView";
import { PlaceholderView } from "@/components/PlaceholderView";
import { useNavigation } from "@/hooks/useNavigation";

const views = {
  dashboard: <DashboardView />,
  strategy: (
    <PlaceholderView
      title="Strategy"
      description="Brand positioning, messaging frameworks, and competitive analysis."
    />
  ),
  visuals: (
    <PlaceholderView
      title="Visuals"
      description="Brand identity, color systems, and visual guidelines."
    />
  ),
  settings: (
    <PlaceholderView
      title="Settings"
      description="Configure your brand profile and agent preferences."
    />
  ),
};

const Index = () => {
  const { activeTab, setActiveTab } = useNavigation();

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-lg px-6 pb-24 pt-12">
        {views[activeTab]}
      </main>
      <BottomNav active={activeTab} onChange={setActiveTab} />
    </div>
  );
};

export default Index;
