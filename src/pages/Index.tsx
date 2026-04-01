import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Loader2 } from 'lucide-react';
import { TriangleForm } from '@/components/strategy/TriangleForm';
import { BrandChat } from '@/components/strategy/BrandChat';
import { BrandBriefForm } from '@/components/strategy/BrandBriefForm';
import { BrandImageExtractor } from '@/components/strategy/BrandImageExtractor';
import { TrainingUpload } from '@/components/training/TrainingUpload';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { StrategiesList } from '@/components/dashboard/StrategiesList';
import { BrandScoreView } from '@/components/dashboard/BrandScoreView';
import { DesignStudio } from '@/components/studio/DesignStudio';
import { BottomNav } from '@/components/BottomNav';
import type { NavTab } from '@/types';

export default function Index() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [showStrategiesList, setShowStrategiesList] = useState(false);
  const [showBrandScore, setShowBrandScore] = useState(false);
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

  useEffect(() => {
    const fetchStats = async () => {
      const [strategiesRes, filesRes] = await Promise.all([
        supabase.from('strategies').select('id', { count: 'exact', head: true }),
        supabase.from('knowledge_base').select('id', { count: 'exact', head: true }),
      ]);

      let score = 0;
      if (projectId) {
        const { data: strategy } = await supabase
          .from('strategies')
          .select('*')
          .eq('project_id', projectId)
          .maybeSingle();

        if (strategy) {
          // Strategy completeness (12 fields)
          const textFields = [
            strategy.vision, strategy.mission, strategy.audience,
            strategy.archetype_primary, strategy.archetype_secondary,
            strategy.positioning_statement, strategy.tagline,
            strategy.brand_promise, strategy.elevator_pitch,
            strategy.brand_personality, strategy.competitors, strategy.differentiators,
          ];
          const filledText = textFields.filter(f => f && String(f).trim().length > 0).length;
          const hasValues = strategy.values && strategy.values.length > 0;
          const hasTone = strategy.tone_of_voice && strategy.tone_of_voice.length > 0;
          const strategyScore = (filledText + (hasValues ? 1 : 0) + (hasTone ? 1 : 0)) / 14;

          // Visual identity completeness (check if concepts exist)
          const { count: conceptCount } = await supabase
            .from('design_concepts')
            .select('id', { count: 'exact', head: true })
            .eq('project_id', projectId);

          const hasVisuals = (conceptCount || 0) > 0 ? 1 : 0;

          // Combined: 80% strategy, 20% visual
          score = Math.round((strategyScore * 0.8 + hasVisuals * 0.2) * 100);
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

  const handleNavigate = (tab: string) => {
    if (tab === 'strategies-list') {
      setShowStrategiesList(true);
      setShowBrandScore(false);
      return;
    }
    if (tab === 'brand-score') {
      setShowBrandScore(true);
      setShowStrategiesList(false);
      return;
    }
    setShowStrategiesList(false);
    setShowBrandScore(false);
    setActiveTab(tab as NavTab);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 pb-24 pt-8 sm:pt-12">
        {showStrategiesList && (
          <StrategiesList
            onBack={() => setShowStrategiesList(false)}
            onNavigateToStrategy={() => {
              setShowStrategiesList(false);
              setActiveTab('strategy');
            }}
          />
        )}

        {showBrandScore && projectId && (
          <BrandScoreView projectId={projectId} onBack={() => setShowBrandScore(false)} />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'dashboard' && (
          <Dashboard onNavigate={handleNavigate} stats={stats} />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'strategy' && projectId && (
          <div className="space-y-10">
            <BrandImageExtractor onApply={(fields) => {
              // Apply extracted fields via strategy sync - trigger save through TriangleForm's hook
              // For now we save directly
              supabase.from('strategies').select('id').eq('project_id', projectId).maybeSingle().then(({ data }) => {
                if (data) {
                  supabase.from('strategies').update(fields).eq('id', data.id).then(() => {
                    window.location.reload();
                  });
                }
              });
            }} />
            <TriangleForm projectId={projectId} />
            <div className="border-t border-border pt-8">
              <BrandBriefForm projectId={projectId} />
            </div>
            <div className="border-t border-border pt-8">
              <BrandChat projectId={projectId} />
            </div>
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'studio' && projectId && (
          <DesignStudio projectId={projectId} />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'settings' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-xl font-black tracking-tight">Training Center</h2>
              <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
                Feed the AI with brand strategy knowledge
              </p>
            </div>
            <TrainingUpload />
          </div>
        )}
      </div>

      <BottomNav active={activeTab} onChange={(tab) => { setShowStrategiesList(false); setShowBrandScore(false); setActiveTab(tab); }} />
    </div>
  );
}
