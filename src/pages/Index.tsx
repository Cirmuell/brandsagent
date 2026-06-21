import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, LogOut, ShieldAlert, Menu, X, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { StrategyEditor } from '@/components/strategy/StrategyEditor';
import { BrandChat } from '@/components/strategy/BrandChat';
import { BrandImageExtractor } from '@/components/strategy/BrandImageExtractor';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { StrategiesList } from '@/components/dashboard/StrategiesList';
import { ConceptsList } from '@/components/dashboard/ConceptsList';
import { GuidesList } from '@/components/dashboard/GuidesList';
import { BrandScoreView } from '@/components/dashboard/BrandScoreView';
import { DesignStudio } from '@/components/studio/DesignStudio';
import { UIUXGenerator } from '@/components/uiux/UIUXGenerator';
import { BrandGuide } from '@/components/guide/BrandGuide';
import { UiUxList } from '@/components/dashboard/UiUxList';
import { BrandScoreAnalysis } from '@/components/dashboard/BrandScoreAnalysis';
import { ContentGenerator } from '@/components/content/ContentGenerator';
import { TeamSettings } from '@/components/settings/TeamSettings';
import { CustomFontsSettings } from '@/components/settings/CustomFontsSettings';
import { AIProviderSettings } from '@/components/settings/AIProviderSettings';
import { Sidebar, MobileBottomNav } from '@/components/Sidebar';
import { WorkflowBreadcrumb, NextStepPill } from '@/components/WorkflowBreadcrumb';
import { cn } from '@/lib/utils';
import type { NavTab } from '@/types';

const PAGE_TITLES: Record<string, string> = {
  dashboard:  'Dashboard',
  strategy:   'Brand Strategy',
  studio:     'Visual Identity',
  guide:      'Brand Guide',
  uiux:       'UI / UX',
  content:    'Content',
  settings:   'Settings',
};

const PAGE_SUBTITLES: Record<string, string> = {
  dashboard: 'Your brand command centre',
  strategy:  'Step 1 · The foundation of everything',
  studio:    'Step 2 · Visual identity generation',
  guide:     'Step 3 · Compile & export your brand guide',
  uiux:      'Step 4 · Product specs & blueprints',
  content:   'Step 5 · On-brand copy for every channel',
  settings:  'Account, team & custom fonts',
};

// Tabs that participate in the workflow next-step pill
const WORKFLOW_TABS: NavTab[] = ['strategy', 'studio', 'guide', 'uiux', 'content'];

export default function Index() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showStrategiesList, setShowStrategiesList] = useState(false);
  const [showConceptsList, setShowConceptsList] = useState(false);
  const [showGuidesList, setShowGuidesList] = useState(false);
  const [showUiUxList, setShowUiUxList] = useState(false);
  const [showBrandScore, setShowBrandScore] = useState(false);
  const [editingStrategyId, setEditingStrategyId] = useState<string | null>(null);
  const [stats, setStats] = useState<{ docs: number; designs: number; guides: number; uiux: number; orgName: string; recentStrategy: any | null }>({ docs: 0, designs: 0, guides: 0, uiux: 0, orgName: 'Workspace', recentStrategy: null });
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
          if (roleErr) console.error('Role check error:', roleErr);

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
        console.error('Init Error:', e);
      } finally {
        setLoading(false);
      }
    };
    initProject();
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      const [strats, designs, guides, uiux, orgs, recentStrat] = await Promise.all([
        supabase.from('strategies').select('id', { count: 'exact', head: true }),
        supabase.from('design_concepts').select('id', { count: 'exact', head: true }).eq('type', 'logo'),
        supabase.from('brand_guides').select('id', { count: 'exact', head: true }),
        supabase.from('uiux_documents').select('id', { count: 'exact', head: true }),
        supabase.from('organizations').select('name').limit(1).maybeSingle(),
        supabase.from('strategies').select('id, name, updated_at, projects(name)').order('updated_at', { ascending: false }).limit(1).maybeSingle()
      ]);

      setStats({
        docs: strats.count || 0,
        designs: designs.count || 0,
        guides: guides.count || 0,
        uiux: uiux.count || 0,
        orgName: orgs.data?.name || 'Workspace',
        recentStrategy: recentStrat.data as any,
      });
    };
    fetchStats();
  }, [activeTab, projectId]);

  const handleNavigate = (tab: string) => {
    if (tab === 'strategies-list') {
      setShowStrategiesList(true);
      setShowConceptsList(false);
      setShowGuidesList(false);
      setShowUiUxList(false);
      setShowBrandScore(false);
      return;
    }
    if (tab === 'concepts-list') {
      setShowConceptsList(true);
      setShowStrategiesList(false);
      setShowGuidesList(false);
      setShowUiUxList(false);
      setShowBrandScore(false);
      return;
    }
    if (tab === 'guides-list') {
      setShowGuidesList(true);
      setShowConceptsList(false);
      setShowStrategiesList(false);
      setShowUiUxList(false);
      setShowBrandScore(false);
      return;
    }
    if (tab === 'uiux-list') {
      setShowUiUxList(true);
      setShowGuidesList(false);
      setShowConceptsList(false);
      setShowStrategiesList(false);
      setShowBrandScore(false);
      return;
    }
    if (tab === 'brand-score') {
      setShowBrandScore(true);
      setShowUiUxList(false);
      setShowStrategiesList(false);
      setShowConceptsList(false);
      setShowGuidesList(false);
      return;
    }
    setShowStrategiesList(false);
    setShowConceptsList(false);
    setShowGuidesList(false);
    setShowUiUxList(false);
    setShowBrandScore(false);
    setActiveTab(tab as NavTab);
  };

  const handleTabChange = (tab: NavTab) => {
    setShowStrategiesList(false);
    setShowConceptsList(false);
    setShowGuidesList(false);
    setShowUiUxList(false);
    setShowBrandScore(false);
    setEditingStrategyId(null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const currentTitle = showStrategiesList
    ? 'All Strategies'
    : showConceptsList
    ? 'All Concepts'
    : showGuidesList
    ? 'All Guides'
    : showUiUxList
    ? 'All UI/UX Specs'
    : showBrandScore
    ? 'Brand Score'
    : PAGE_TITLES[activeTab] || 'Dashboard';

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* ── Desktop Sidebar ── */}
      <Sidebar active={activeTab} onChange={handleTabChange} />

      {/* ── Mobile overlay menu ── */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        >
      <div
          className="absolute left-0 top-0 bottom-0 w-64 bg-sidebar border-r border-sidebar-border flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mobile menu header */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-sidebar-border flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-primary-foreground" />
              </div>
              <span className="font-black text-base tracking-tighter">
                Brands<span className="opacity-40">agent</span>
              </span>
            </div>
            <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 rounded-lg hover:bg-muted/60">
              <X className="w-5 h-5" />
            </button>
          </div>
          {/* Mobile nav items */}
          <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
            {(
              [
                { id: 'dashboard', label: 'Dashboard', Icon: 'LayoutDashboard' },
                { id: 'strategy', label: 'Strategy', Icon: 'Target' },
                { id: 'studio', label: 'Visual Identity', Icon: 'PenTool' },
                { id: 'guide', label: 'Brand Guide', Icon: 'BookOpen' },
                { id: 'uiux', label: 'UI / UX', Icon: 'Monitor' },
                { id: 'content', label: 'Content', Icon: 'MessageSquareText' },
                { id: 'settings', label: 'Settings', Icon: 'Settings' },
              ] as { id: NavTab; label: string; Icon: string }[]
            ).map(({ id, label }) => (
              <button
                key={id}
                onClick={() => handleTabChange(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                }`}
              >
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: activeTab === id ? 'currentColor' : 'transparent', border: activeTab === id ? 'none' : '1.5px solid currentColor' }} />
                {label}
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-sidebar-border">
            <button
              onClick={async () => { await supabase.auth.signOut(); navigate('/auth'); }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
        </div>
      )}

      {/* ── Main content area ── */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-[220px] transition-all duration-300">
        {/* ── Top header bar ── */}
        <header className="flex-shrink-0 flex items-center justify-between h-16 px-5 sm:px-8 border-b border-border bg-background/95 backdrop-blur-sm sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2 rounded-lg hover:bg-muted/60 transition-colors -ml-1 flex-shrink-0"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-black tracking-tight whitespace-nowrap">{currentTitle}</h1>
              </div>
              <p className="text-[11px] text-muted-foreground hidden sm:block truncate">
                {showStrategiesList ? 'All saved brand strategies' : showBrandScore ? 'Your brand strength score' : PAGE_SUBTITLES[activeTab]}
              </p>
            </div>
          </div>

          {/* Header right actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {isAdmin && (
              <Button variant="outline" size="sm" onClick={() => navigate('/admin')} className="hidden sm:flex">
                <ShieldAlert className="h-4 w-4 mr-2" /> Admin
              </Button>
            )}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/40 border border-border">
              <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-[10px] font-bold flex-shrink-0">
                {userEmail?.[0]?.toUpperCase() || 'U'}
              </div>
              <span className="text-xs text-muted-foreground max-w-[120px] truncate">{userEmail}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await supabase.auth.signOut();
                navigate('/auth');
              }}
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              <span className="sr-only">Sign out</span>
            </Button>
          </div>
        </header>

        {/* ── Scrollable page content ── */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-8">
          <div className={cn(
            'mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8',
            activeTab === 'settings' ? 'max-w-3xl' : showUiUxList ? 'max-w-full' : (activeTab === 'dashboard' && !showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore) ? 'max-w-5xl' :
            'max-w-full'
          )}>

            {/* Strategies List */}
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

            {/* Concepts List */}
            {showConceptsList && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <ConceptsList
                  onBack={() => setShowConceptsList(false)}
                  onNavigateToStudio={() => {
                    setShowConceptsList(false);
                    setActiveTab('studio');
                  }}
                />
              </div>
            )}

            {/* Guides List */}
            {showGuidesList && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <GuidesList
                  onBack={() => setShowGuidesList(false)}
                  onNavigateToGuide={() => {
                    setShowGuidesList(false);
                    setActiveTab('guide');
                  }}
                />
              </div>
            )}

            {/* UI/UX Specs List */}
            {showUiUxList && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <UiUxList
                  onBack={() => setShowUiUxList(false)}
                  onNavigateToUiUx={() => {
                    setShowUiUxList(false);
                    setActiveTab('uiux');
                  }}
                />
              </div>
            )}

            {/* Brand Score */}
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

            {/* Dashboard */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && !showUiUxList && activeTab === 'dashboard' && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <Dashboard onNavigate={handleNavigate} stats={stats} onEditStrategy={(id) => {
                  setShowStrategiesList(false);
                  setEditingStrategyId(id);
                  setActiveTab('strategy');
                }} />
              </div>
            )}

            {/* Strategy */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && activeTab === 'strategy' && projectId && (
              <div className="space-y-6 animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <div className="mb-2">
                  <WorkflowBreadcrumb current="strategy" onNavigate={handleNavigate} />
                </div>
                <div className="animate-fade-in-up animate-stagger-1 opacity-0" style={{ animationFillMode: 'forwards' }}>
                  <BrandImageExtractor onApply={(fields: any) => {
                    strategyEditorRef.current?.applyData(fields);
                  }} />
                </div>
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                  <div className="xl:col-span-2 space-y-6 animate-fade-in-up animate-stagger-2 opacity-0" style={{ animationFillMode: 'forwards' }}>
                    <StrategyEditor
                      ref={strategyEditorRef}
                      projectId={projectId}
                      loadStrategyId={editingStrategyId}
                      onCreated={(id) => setEditingStrategyId(id)}
                      onNavigate={handleNavigate}
                    />
                  </div>
                  <div className="xl:col-span-1 xl:sticky xl:top-24 space-y-6 animate-fade-in-up animate-stagger-3 opacity-0" style={{ animationFillMode: 'forwards' }}>
                    <BrandChat projectId={projectId} strategyId={editingStrategyId} />
                  </div>
                </div>
              </div>
            )}

            {/* Design Studio */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && activeTab === 'studio' && projectId && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <DesignStudio projectId={projectId} onNavigate={handleNavigate} />
              </div>
            )}

            {/* UI/UX */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && activeTab === 'uiux' && projectId && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <UIUXGenerator projectId={projectId} onNavigate={handleNavigate} />
              </div>
            )}

            {/* Brand Guide */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && activeTab === 'guide' && projectId && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <BrandGuide projectId={projectId} onNavigate={handleNavigate} />
              </div>
            )}

            {/* Content */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && activeTab === 'content' && projectId && (
              <div className="animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
                <ContentGenerator projectId={projectId} onNavigate={handleNavigate} />
              </div>
            )}

            {/* Settings */}
            {!showStrategiesList && !showConceptsList && !showGuidesList && !showBrandScore && activeTab === 'settings' && (
              <div className="space-y-6 animate-fade-in-up opacity-0" style={{ animationFillMode: 'forwards' }}>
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
        </main>
      </div>

      {/* ── Mobile bottom nav ── */}
      <MobileBottomNav active={activeTab} onChange={handleTabChange} />
    </div>
  );
}
