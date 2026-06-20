import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { StrategyEditor } from '@/components/strategy/StrategyEditor';
import { BrandChat } from '@/components/strategy/BrandChat';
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
import { CustomFontsSettings } from '@/components/settings/CustomFontsSettings';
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
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const strategyEditorRef = useRef<any>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const initProject = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const userId = user?.id;
        setUserEmail(user?.email || null);

        if (userId) {
          const { data: hasAdminRole, error: roleErr } = await supabase
            .rpc('has_role', { _user_id: userId, _role: 'admin' });
          if (roleErr) console.error("Role check error:", roleErr);

          if (hasAdminRole || user?.email === 'sundaemore@gmail.com') {
            setIsAdmin(true);
          }
        }

        let activeOrgId = null;
        if (userId) {
          const { data: orgMember } = await supabase
            .from('organization_members')
            .select('org_id')
            .eq('user_id', userId)
            .limit(1)
            .maybeSingle();
          
          if (orgMember?.org_id) {
            activeOrgId = orgMember.org_id;
          } else {
            // Auto-create workspace if none exists
            const { data: newOrg } = await supabase
              .from('organizations')
              .insert({ name: 'My Workspace' })
              .select()
              .single();
            if (newOrg) {
              activeOrgId = newOrg.id;
              await supabase.from('organization_members').insert({ org_id: activeOrgId, user_id: userId, role: 'owner' });
            }
          }
        }

        let existing = null;
        if (userId) {
          const { data } = await supabase
            .from('projects')
            .select('id, org_id')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          
          if (data) {
            if (!data.org_id && activeOrgId) {
              await supabase.from('projects').update({ org_id: activeOrgId }).eq('id', data.id);
            }
            existing = data;
          }
        } else {
          // Fallback if no user is logged in (though RLS might block this anyway)
          const { data } = await supabase
            .from('projects')
            .select('id, org_id')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          existing = data;
        }

        if (existing) {
          setProjectId(existing.id);
        } else {
          const { data: newProject } = await supabase
            .from('projects')
            .insert({ name: 'My First Brand', user_id: userId || null, org_id: activeOrgId })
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
      <div className={`mx-auto px-4 sm:px-6 pb-24 pt-8 sm:pt-12 transition-all duration-300 ${
        activeTab === 'settings' ? 'max-w-3xl' : 
        (activeTab === 'dashboard' && !showStrategiesList && !showBrandScore) ? 'max-w-4xl' : 'max-w-7xl'
      }`}>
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
          <div className="space-y-8 animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <div className="animate-fade-in-up animate-stagger-1 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <BrandImageExtractor onApply={(fields: any) => {
                // Apply directly to the current editor via ref
                strategyEditorRef.current?.applyData(fields);
              }} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              <div className="lg:col-span-2 space-y-8 animate-fade-in-up animate-stagger-2 opacity-0" style={{ animationFillMode: 'forwards' }}>
                <StrategyEditor 
                  ref={strategyEditorRef} 
                  projectId={projectId} 
                  loadStrategyId={editingStrategyId} 
                  onCreated={(id) => setEditingStrategyId(id)}
                />
              </div>
              <div className="lg:col-span-1 lg:sticky lg:top-8 space-y-8 animate-fade-in-up animate-stagger-3 opacity-0" style={{ animationFillMode: 'forwards' }}>
                <BrandChat projectId={projectId} strategyId={editingStrategyId} />
              </div>
            </div>
          </div>
        )}

        {!showStrategiesList && !showBrandScore && activeTab === 'studio' && projectId && (
          <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
            <DesignStudio projectId={projectId} onNavigate={handleNavigate} />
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

            <div className="animate-fade-in-up animate-stagger-3 opacity-0" style={{ animationFillMode: 'forwards' }}>
              <CustomFontsSettings />
            </div>

          </div>
        )}
      </div>

      <BottomNav active={activeTab} onChange={(tab) => { setShowStrategiesList(false); setShowBrandScore(false); setEditingStrategyId(null); setActiveTab(tab); }} />
    </div>
  );
}
