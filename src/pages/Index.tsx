import { BottomNav } from "@/components/BottomNav";
import { DashboardView } from "@/components/DashboardView";
import { PlaceholderView } from "@/components/PlaceholderView";
import { TriangleForm } from "@/components/strategy/TriangleForm";
import { TrainingUpload } from "@/components/training/TrainingUpload";
import { useNavigation } from "@/hooks/useNavigation";

const views = {
  dashboard: <DashboardView />,
  strategy: (
    <div className="space-y-8">
      <TriangleForm projectId="default" />
    </div>
  ),
  visuals: (
    <PlaceholderView
      title="Visuals"
      description="Brand identity, color systems, and visual guidelines."
    />
  ),
  settings: (
    <div className="space-y-8">
      <TrainingUpload />
    </div>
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
