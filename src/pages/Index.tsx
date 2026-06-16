import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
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
import { ContentGenerator } from '@/components/content/ContentGenerator';
import { TeamSettings } from '@/components/settings/TeamSettings';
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
  const [stats, setStats] = useState<{ docs: number; designs: number; guides: number; orgName: string; recentStrategy: any | null }>({ docs: 0, designs: 0, guides: 0, orgName: 'Workspace', recentStrategy: null });
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const initProject = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const userId = user?.id;
        setUserEmail(user?.email || null);

        if (userId) {
          const { data: profile, error: profileErr } = await supabase.from('profiles').select('is_admin').eq('id', userId).maybeSingle();
          if (profileErr) console.error("Profile fetch error:", profileErr);
          
          if (profile?.is_admin || user?.email === 'sundaemore@gmail.com') {
            setIsAdmin(true);
          }
        }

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
      const [strats, designs, guides, orgs, recentStrat] = await Promise.all([
        supabase.from('strategies').select('id', { count: 'exact', head: true }),
        supabase.from('design_concepts').select('id', { count: 'exact', head: true }),
        supabase.from('brand_guides').select('id', { count: 'exact', head: true }),
        supabase.from('organizations').select('name').limit(1).maybeSingle(),
        supabase.from('strategies').select('id, name, updated_at, projects(name)').order('updated_at', { ascending: false }).limit(1).maybeSingle()
      ]);

      setStats({
        docs: strats.count || 0,
        designs: designs.count || 0,
        guides: guides.count || 0,
        orgName: orgs.data?.name || 'Workspace',
        recentStrategy: recentStrat.data as any,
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
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <StrategiesList
              onBack={() => setShowStrategiesList(false)}
              onNavigateToStrategy={(strategyId) => {
                setShowStrategiesList(false);
                setEditingStrategyId(strategyId ?? null);
                setActiveTab('strategy');
              }}
            />
          </div>
        )}

        {showBrandScore && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <BrandScoreView
              onBack={() => setShowBrandScore(false)}
              onNavigateToStrategy={() => {
                setShowBrandScore(false);
                setActiveTab('strategy');
              }}
            />
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'dashboard' && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <Dashboard onNavigate={handleNavigate} stats={stats} onEditStrategy={(id) => {
              setShowStrategiesList(false);
              setEditingStrategyId(id);
              setActiveTab('strategy');
            }} />
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'strategy' && projectId && (
          <div className="space-y-10 animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <div className="animate-fade-in-up animate-stagger-1 opacity-0" style={{ animationFillMode: 'forwards' }}>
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
            </div>
            <div className="animate-fade-in-up animate-stagger-2 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <TriangleForm projectId={projectId} loadStrategyId={editingStrategyId} />
            </div>
            <div className="border-t border-border pt-8 animate-fade-in-up animate-stagger-3 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <BrandBriefForm projectId={projectId} />
            </div>
            <div className="border-t border-border pt-8 animate-fade-in-up animate-stagger-4 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <BrandChat projectId={projectId} />
            </div>
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'studio' && projectId && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <DesignStudio projectId={projectId} />
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'uiux' && projectId && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <UIUXGenerator projectId={projectId} />
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'guide' && projectId && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <BrandGuide projectId={projectId} />
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'content' && projectId && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <ContentGenerator projectId={projectId} />
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'settings' && (
          <div className="space-y-8 animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <div>
              <h2 className="text-xl font-black tracking-tight">Profile & Team</h2>
              <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
                Manage your account and collaboration
              </p>
            </div>

            <div className="flex items-center justify-between p-4 border border-border rounded-lg bg-muted/20 animate-fade-in-up animate-stagger-1 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <div>
                <p className="text-sm font-bold">Logged in as</p>
                <p className="text-xs text-muted-foreground">{userEmail}</p>
              </div>
              <div className="flex gap-2">
                {isAdmin && (
                  <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>
                    <ShieldAlert className="h-4 w-4 mr-2" /> Admin Dashboard
                  </Button>
                )}
                <Button variant="destructive" size="sm" onClick={async () => {
                  await supabase.auth.signOut();
                  navigate('/auth');
                }}>
                  <LogOut className="h-4 w-4 mr-2" /> Sign Out
                </Button>
              </div>
            </div>

            <div className="animate-fade-in-up animate-stagger-2 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <TeamSettings />
            </div>
          </div>
        )}
      </div>

      <BottomNav active={activeTab} onChange={(tab) => { setShowStrategiesList(false); setShowBrandScore(false); setEditingStrategyId(null); setActiveTab(tab); }} />
    </div>
  );
}
