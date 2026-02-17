import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, LayoutDashboard, Target, Palette, Settings, Sparkles, PenTool } from 'lucide-react';
import { TriangleForm } from '@/components/strategy/TriangleForm';
import { BrandChat } from '@/components/strategy/BrandChat';
import { BrandBriefForm } from '@/components/strategy/BrandBriefForm';
import { TrainingUpload } from '@/components/training/TrainingUpload';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { VisualsManager } from '@/components/visuals/VisualsManager';
import { DesignStudio } from '@/components/studio/DesignStudio';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function Index() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [stats, setStats] = useState({ docs: 0, score: 0, files: 0 });

  useEffect(() => {
    const initProject = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const userId = user?.id;

        const { data: existing } = await supabase
          .from('projects')
          .select('id')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existing) {
          setProjectId(existing.id);
        } else {
          const { data: newProject } = await supabase
            .from('projects')
            .insert({ name: 'My First Brand', user_id: userId || null })
            .select()
            .single();
          if (newProject) setProjectId(newProject.id);
        }
      } catch (e) {
        console.error("Init Error:", e);
      } finally {
        setLoading(false);
      }
    };
    initProject();
  }, []);

  // Fetch live stats including brand score
  useEffect(() => {
    const fetchStats = async () => {
      const [strategiesRes, filesRes] = await Promise.all([
        supabase.from('strategies').select('id', { count: 'exact', head: true }),
        supabase.from('knowledge_base').select('id', { count: 'exact', head: true }),
      ]);

      // Compute brand score from strategy completeness
      let score = 0;
      if (projectId) {
        const { data: strategy } = await supabase
          .from('strategies')
          .select('*')
          .eq('project_id', projectId)
          .maybeSingle();

        if (strategy) {
          const fields = [
            strategy.vision,
            strategy.mission,
            strategy.audience,
            strategy.archetype_primary,
            strategy.archetype_secondary,
          ];
          const filledFields = fields.filter(f => f && f.trim().length > 0).length;
          const hasValues = strategy.values && strategy.values.length > 0;
          score = Math.round(((filledFields + (hasValues ? 1 : 0)) / 6) * 100);
        }
      }

      setStats({
        docs: strategiesRes.count || 0,
        score,
        files: filesRes.count || 0,
      });
    };
    fetchStats();
  }, [activeTab, projectId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-lg px-6 pb-24 pt-12">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsContent value="dashboard">
            <Dashboard onNavigate={setActiveTab} stats={stats} />
          </TabsContent>

          <TabsContent value="strategy">
            {projectId && (
              <div className="space-y-10">
                <TriangleForm projectId={projectId} />
                <div className="border-t border-border pt-8">
                  <BrandBriefForm projectId={projectId} />
                </div>
                <div className="border-t border-border pt-8">
                  <BrandChat projectId={projectId} />
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="studio">
            {projectId && <DesignStudio projectId={projectId} />}
          </TabsContent>

          <TabsContent value="visuals">
            {projectId && <VisualsManager projectId={projectId} />}
          </TabsContent>

          <TabsContent value="settings">
            <div className="space-y-8">
              <div>
                <h2 className="text-xl font-black tracking-tight">Training Center</h2>
                <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
                  Feed the AI with brand strategy knowledge
                </p>
              </div>
              <TrainingUpload />
            </div>
          </TabsContent>

          <TabsList className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex h-16 max-w-lg items-center justify-around rounded-none border-t border-border bg-background/95 backdrop-blur-sm">
            <TabsTrigger value="dashboard" className="flex flex-col items-center gap-0.5">
              <LayoutDashboard className="h-5 w-5" strokeWidth={1.5} />
              <span className="text-[10px] uppercase tracking-widest">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="strategy" className="flex flex-col items-center gap-0.5">
              <Target className="h-5 w-5" strokeWidth={1.5} />
              <span className="text-[10px] uppercase tracking-widest">Strategy</span>
            </TabsTrigger>
            <TabsTrigger value="studio" className="flex flex-col items-center gap-0.5">
              <PenTool className="h-5 w-5" strokeWidth={1.5} />
              <span className="text-[10px] uppercase tracking-widest">Studio</span>
            </TabsTrigger>
            <TabsTrigger value="visuals" className="flex flex-col items-center gap-0.5">
              <Palette className="h-5 w-5" strokeWidth={1.5} />
              <span className="text-[10px] uppercase tracking-widest">Visuals</span>
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex flex-col items-center gap-0.5">
              <Settings className="h-5 w-5" strokeWidth={1.5} />
              <span className="text-[10px] uppercase tracking-widest">Settings</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </div>
  );
}
