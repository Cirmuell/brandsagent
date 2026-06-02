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
import { UIUXGenerator } from '@/components/uiux/UIUXGenerator';
import { BrandGuide } from '@/components/guide/BrandGuide';
import { BottomNav } from '@/components/BottomNav';
import { AIProviderSettings } from '@/components/settings/AIProviderSettings';
import type { NavTab } from '@/types';

export default function Index() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [showStrategiesList, setShowStrategiesList] = useState(false);
  const [showBrandScore, setShowBrandScore] = useState(false);
  const [editingStrategyId, setEditingStrategyId] = useState<string | null>(null);
  const [stats, setStats] = useState({ docs: 0, score: 0 });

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
      const strategiesRes = await supabase.from('strategies').select('id', { count: 'exact', head: true });
      setStats({
        docs: strategiesRes.count || 0,
        score: 0,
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
            onNavigateToStrategy={(strategyId) => {
              setShowStrategiesList(false);
              setEditingStrategyId(strategyId ?? null);
              setActiveTab('strategy');
            }}
          />
        )}

        {showBrandScore && (
          <BrandScoreView
            onBack={() => setShowBrandScore(false)}
            onNavigateToStrategy={() => {
              setShowBrandScore(false);
              setActiveTab('strategy');
            }}
          />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'dashboard' && (
          <Dashboard onNavigate={handleNavigate} stats={stats} />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'strategy' && projectId && (
          <div className="space-y-10">
            <BrandImageExtractor onApply={async (fields: any) => {
              // Always create a NEW Strategy Document — never overwrite an existing one.
              const { insertStrategyDoc } = await import('@/lib/strategyAutoSave');
              const { id, error } = await insertStrategyDoc(
                projectId,
                {
                  brand_name: fields?.name,
                  target_audience: fields?.audience,
                  competitors: fields?.competitors,
                  differentiator: fields?.differentiators,
                  tone: fields?.tone_of_voice,
                },
                {},
                fields,
              );
              if (error) {
                console.error('[extract-brand] save failed', error);
                return;
              }
              setEditingStrategyId(id);
              setStats((s) => ({ ...s, docs: s.docs + 1 }));
            }} />
            <TriangleForm projectId={projectId} loadStrategyId={editingStrategyId} />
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

        {!showStrategiesList && !showBrandScore && activeTab === 'uiux' && projectId && (
          <UIUXGenerator projectId={projectId} />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'guide' && projectId && (
          <BrandGuide projectId={projectId} />
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'settings' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-xl font-black tracking-tight">Settings</h2>
              <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
                Configuration & preferences
              </p>
            </div>
            <AIProviderSettings />
            <div className="border-t border-border pt-8">
              <h3 className="text-base font-bold mb-4">Training Center</h3>
              <p className="text-xs text-muted-foreground mb-4">Feed the AI with brand strategy knowledge</p>
              <TrainingUpload />
            </div>
          </div>
        )}
      </div>

      <BottomNav active={activeTab} onChange={(tab) => { setShowStrategiesList(false); setShowBrandScore(false); setEditingStrategyId(null); setActiveTab(tab); }} />
    </div>
  );
}
