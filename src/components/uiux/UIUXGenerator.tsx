import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Sparkles, Copy, Check, Palette, Type, Sliders, Eye, Code, Sun, Moon, Info, Settings, FileText, Terminal, CheckSquare, ListTodo, RefreshCw, Target } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';
import { EmptyState } from '@/components/EmptyState';
import { WorkflowBreadcrumb, NextStepPill } from '@/components/WorkflowBreadcrumb';
import { cn } from '@/lib/utils';

interface StrategyOption {
  id: string;
  project_id: string;
  name: string | null;
  archetype_primary: string | null;
  [key: string]: any;
}


export function UIUXGenerator({ projectId, onNavigate }: { projectId: string; onNavigate?: (tab: string) => void }) {
  const [strategies, setStrategies] = useState<StrategyOption[]>([]);
  const [selectedStrategyId, setSelectedStrategyId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  
  // Custom Overrides & Design Token States
  const [primaryColor, setPrimaryColor] = useState('#0f172a');
  const [secondaryColor, setSecondaryColor] = useState('#f1f5f9');
  const [accentColor, setAccentColor] = useState('#3b82f6');
  const [borderRadius, setBorderRadius] = useState('8px');
  const [shadowStyle, setShadowStyle] = useState('0 4px 6px -1px rgba(0,0,0,0.1)');
  const [headerFont, setHeaderFont] = useState('Outfit');
  const [bodyFont, setBodyFont] = useState('Inter');
  const [baseSize, setBaseSize] = useState('16px');
  const [scaleRatio, setScaleRatio] = useState('1.25');
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');

  // Preferred concept states
  const [preferredConcept, setPreferredConcept] = useState<any | null>(null);
  const [loadingConcept, setLoadingConcept] = useState(false);

  const { toast } = useToast();

  const loadPreferredConcept = async (stratId: string) => {
    if (!stratId) {
      setPreferredConcept(null);
      return;
    }
    setLoadingConcept(true);
    try {
      const { data } = await supabase
        .from('design_concepts')
        .select('*')
        .eq('project_id', projectId)
        .eq('type', 'logo');
      
      const found = data?.find(c => c.status === 'selected' && (c.vector_data as any)?.strategy_id === stratId);
      setPreferredConcept(found || null);
    } catch (err) {
      console.error("Error loading preferred concept:", err);
    } finally {
      setLoadingConcept(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('*')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false });
      if (data && data.length > 0) {
        setStrategies(data);
        setSelectedStrategyId(data[0].id);
      }
    };
    load();
  }, [projectId]);


  useEffect(() => {
    if (selectedStrategyId) {
      loadPreferredConcept(selectedStrategyId);
    } else {
      setPreferredConcept(null);
    }
  }, [selectedStrategyId, projectId]);

  const applyVisualsFromConcept = () => {
    if (!preferredConcept) return;
    
    const colors = Array.isArray(preferredConcept.colors) ? preferredConcept.colors : [];
    const typo = preferredConcept.typography || {};
    
    // Find colors by role
    const primaryObj = colors.find(c => c?.role?.toLowerCase() === 'primary' || c?.role?.toLowerCase() === 'dominant');
    const secondaryObj = colors.find(c => c?.role?.toLowerCase() === 'secondary' || c?.role?.toLowerCase() === 'subdominant');
    const accentObj = colors.find(c => c?.role?.toLowerCase() === 'accent');
    
    const newPrimary = primaryObj?.hex || colors[0]?.hex || primaryColor;
    const newSecondary = secondaryObj?.hex || colors[1]?.hex || secondaryColor;
    const newAccent = accentObj?.hex || colors[2]?.hex || accentColor;

    
    setPrimaryColor(newPrimary);
    setSecondaryColor(newSecondary);
    setAccentColor(newAccent);
    
    if (typo.display) {
      setHeaderFont(typo.display);
    }
    if (typo.body) {
      setBodyFont(typo.body);
    }
    
    toast({
      title: 'Visuals Extracted!',
      description: 'Successfully applied colors and typography from your preferred visual concept.',
    });
  };

  // Product Specs States
  const [activeDocType, setActiveDocType] = useState('prd');
  const [docContents, setDocContents] = useState<Record<string, string>>({});
  const [generatingDoc, setGeneratingDoc] = useState(false);

  const DOC_TYPES = [
    { id: 'prd', label: 'PRD', desc: 'Product Requirements', icon: FileText },
    { id: 'apispec', label: 'API Spec', desc: 'Interface Specifications', icon: Terminal },
    { id: 'swr', label: 'Software Requirements', desc: 'Tech Stack & NFRs', icon: Settings },
    { id: 'userstories', label: 'User Stories', desc: 'Agile User Scenarios', icon: CheckSquare },
    { id: 'backlog', label: 'MVP Backlog', desc: 'MoSCoW Prioritized Backlog', icon: ListTodo },
  ];

  // Load from localStorage when strategyId changes
  useEffect(() => {
    if (selectedStrategyId) {
      const loaded: Record<string, string> = {};
      DOC_TYPES.forEach(doc => {
        const cached = localStorage.getItem(`spec_${selectedStrategyId}_${doc.id}`);
        if (cached) {
          loaded[doc.id] = cached;
        }
      });
      setDocContents(loaded);
    } else {
      setDocContents({});
    }
  }, [selectedStrategyId]);

  const handleGenerateDoc = async (docId: string) => {
    if (!selectedStrategyId) return;
    const strategy = strategies.find(s => s.id === selectedStrategyId);
    const strategyName = strategy?.name || 'Chosen Strategy';
    const strategyProjectId = strategy?.project_id || projectId;

    setGeneratingDoc(true);
    try {
      const { data: latestConcept } = await supabase
        .from('design_concepts')
        .select('*')
        .eq('project_id', strategyProjectId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const colors = latestConcept?.colors as any[];
      const typography = latestConcept?.typography as any;

      const visualContext = latestConcept ? `
Visual Identity Reference:
- Colors: ${colors?.map((c: any) => c.name + ' (' + c.hex + ')').join(', ') || 'N/A'}
- Typography: Display - ${typography?.display || 'N/A'}, Body - ${typography?.body || 'N/A'}
- Visual Theme: ${latestConcept.title || ''} - ${latestConcept.description || ''}
` : 'Visual Identity Reference: Not yet defined.';

      const strategyContext = `
Strategy Reference:
- Archetype: ${strategy?.archetype_primary || 'N/A'}
- Vision: ${strategy?.vision || 'N/A'}
- Audience: ${strategy?.audience || 'N/A'}
`;

      let docPrompt = '';
      const docLabel = DOC_TYPES.find(d => d.id === docId)?.label || docId;
      
      switch(docId) {
        case 'prd':
          docPrompt = `Act as a Principal Product Manager. Write a comprehensive Product Requirements Document (PRD) for the brand's core digital product (website, webapp, or mobile app) aligned with the brand strategy "${strategyName}".
The goal is to translate the brand archetype, voice, and visual assets (colors, fonts, logo concepts) directly into the product experience, layouts, and style definitions so the developer or AI knows what to do exactly.

${strategyContext}
${visualContext}

Include the following sections in clean Markdown format:
# Product Requirements Document (PRD): [App/Website Name]
## 1. Executive Summary & Brand Alignment
- Product Vision: How the product brings the brand vision to life.
- Target Persona & Brand Interaction: Who the user is, and how the product voice/language engages them.
- Visual Theme & Identity Mapping: Explicitly define how the brand's custom design tokens (primary color, secondary color, accent color, typography fonts, border radiuses, shadows) are mapped to key UI regions (headers, buttons, background states, interactive states).
## 2. Key Features & Visual Layout
- Core MVP Features: Functional capabilities of the website/webapp.
- Out of Scope Items.
- Layout and Component Styling Guide: Define how the primary logo mark, primary/secondary fonts, and custom styling rules are applied to the core pages (e.g. Landing Page, Dashboard, Forms).
## 3. User Flows & Brand Touchpoints
- Walk through the core user registration or navigation flow, detailing how the brand's tone of voice and aesthetics are reinforced at each step.
## 4. Key Performance Indicators (KPIs)
- User experience and engagement metrics.`;
          break;
        case 'apispec':
          docPrompt = `Act as a Lead Systems Architect. Write an API Specification document for the core features of the website/webapp/app aligned with the brand strategy "${strategyName}".
The API must support fetching and delivering brand assets, custom themes, and content matching the brand voice.

${strategyContext}
${visualContext}

Include the following sections in clean Markdown format:
# API Specification: [App/Website Name]
## 1. Authentication & Security
- Standard Auth mechanism (JWT/OAuth) aligned with security guidelines.
## 2. Brand Asset & Theme Delivery Endpoint
- Specify a GET /api/v1/theme endpoint that returns the brand's custom design tokens (HEX colors, typography families, border radius, shadow styling, logo URL) so the client UI can render dynamically. Provide full JSON request/response schema.
## 3. Core Functional Endpoints
- List at least 3 core REST endpoints (Method, Path, Description, Request Headers/Body, Response format JSON) representing the main app features.
## 4. Error Handling & Brand Messaging
- Standard error response schemas, ensuring error messages use friendly, helpful language consistent with the brand's tone of voice.`;
          break;
        case 'swr':
          docPrompt = `Act as a Senior Technical Product Manager. Write a Software Requirements Specification (SWR/SRS) document detailing the technology stack and system architecture for the brand's website/webapp/app, aligned with the brand strategy "${strategyName}".

${strategyContext}
${visualContext}

Include the following sections in clean Markdown format:
# Software Requirements Specification (SWR)
## 1. System Architecture Overview
- High-level client-server structure, hosting recommendations, and database architecture.
## 2. Design System & Frontend Implementation Spec
- Technical requirements for implementing the exact brand styles (e.g., configuring Tailwind CSS v3/v4 extend variables, CSS custom properties, or styled-components using the brand's primary/secondary/accent colors, font family names, border radiuses, and shadows).
- Font loading strategy for custom TrueType font (.ttf) uploads and Google Web Fonts.
## 3. Non-Functional Requirements
- Performance (Core Web Vitals, page speed targets suitable for the brand's premium perception).
- Security, privacy, and compliance guidelines.
## 4. Technology Stack Recommendation
- Detailed recommendation (Frontend framework like Next.js/Vite, Backend services like Supabase/Node.js, Databases, Deployment platforms) that supports the brand's scale and archetype goals.`;
          break;
        case 'userstories':
          docPrompt = `Act as an Agile Scrum Master and Product Owner. Generate a list of Agile User Stories for the core user flows of the website/webapp/app aligned with the brand strategy "${strategyName}".
Each scenario must reflect how a user interacts with a brand-tailored, cohesive UI.

${strategyContext}
${visualContext}

Include the following in clean Markdown format:
# Agile User Stories: [App/Website Name]
## 1. User Story Backlog
Provide at least 8 user stories formatted strictly as: "As a [user persona], I want to [action] so that [benefit/value]."
Ensure the stories cover:
- Brand onboarding & initial aesthetic impression.
- Accessing core app functionalities.
- Viewing brand-aligned content.
## 2. Acceptance Criteria
Add detailed Acceptance Criteria (Given/When/Then format) for at least 3 major stories, specifying how the UI styling (colors, buttons, fonts) and copy tone must match the brand guidelines to pass verification.`;
          break;
        case 'backlog':
          docPrompt = `Act as a Product Manager. Write a prioritized MVP Product Backlog for building the website/webapp/app aligned with the brand strategy "${strategyName}".
The backlog must prioritize initial visual token setup and launching a fully branded experience.

${strategyContext}
${visualContext}

Include the following sections in clean Markdown format:
# MVP Product Backlog: [App/Website Name]
## 1. Prioritization Framework
- Explain the MoSCoW prioritization logic for launching a brand-aligned MVP.
## 2. Prioritized Product Backlog
List prioritized items in a detailed Markdown table with columns:
- Task ID
- Feature / Task Name (e.g., "Implement Tailwind Theme Config with Brand Colors", "Setup Logo Asset Storage", "Create Branded Landing Page Hero")
- Priority (Must Have, Should Have, Could Have, Won't Have)
- Effort (Low/Med/High)
- Value (Low/Med/High)
- Description & Brand Criteria (how this task ensures brand alignment)`;
          break;
      }

      const customProvider = getCustomProviderParams() || {};
      
      const { data, error } = await supabase.functions.invoke('refine-brand', {
        body: { 
          projectId: strategyProjectId, 
          strategyId: selectedStrategyId,
          task: 'generate-spec',
          designTokens: {
            primaryColor,
            secondaryColor,
            accentColor,
            borderRadius,
            shadowStyle,
            headerFont,
            bodyFont,
            baseSize,
            scaleRatio
          },
          messages: [{ role: 'user', content: docPrompt }], 
          ...customProvider 
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const generatedText = data.reply;
      
      setDocContents(prev => {
        const next = { ...prev, [docId]: generatedText };
        localStorage.setItem(`spec_${selectedStrategyId}_${docId}`, generatedText);
        return next;
      });

      toast({ title: `${docLabel} Generated`, description: 'Spec successfully compiled!' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Generation Failed', description: e.message || 'Unknown error', variant: 'destructive' });
    } finally {
      setGeneratingDoc(false);
    }
  };



  // Load Google Fonts into the DOM dynamically when result changes
  useEffect(() => {
    if (headerFont || bodyFont) {
      const fonts = Array.from(new Set([headerFont, bodyFont])).filter(Boolean);
      if (fonts.length > 0) {
        const linkId = 'dynamic-google-fonts-uiux';
        let link = document.getElementById(linkId) as HTMLLinkElement;
        if (!link) {
          link = document.createElement('link');
          link.id = linkId;
          link.rel = 'stylesheet';
          document.head.appendChild(link);
        }
        const fontQuery = fonts.map(f => f.replace(/\s+/g, '+')).join('|');
        link.href = `https://fonts.googleapis.com/css?family=${fontQuery}:300,400,500,600,700,800&display=swap`;
      }
    }
  }, [headerFont, bodyFont]);

  const handleGenerate = async () => {
    if (!selectedStrategyId) {
      toast({ title: 'Select a Strategy', description: 'Choose a brand strategy to generate UI config from.', variant: 'destructive' });
      return;
    }
    setGenerating(true);
    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-ui-config', {
        body: { strategyId: selectedStrategyId, ...(customProvider || {}) },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      setResult(data);
      
      // Seed the design token customizer
      setPrimaryColor(data?.color_tokens?.primary || '#0f172a');
      setSecondaryColor(data?.color_tokens?.secondary || '#f1f5f9');
      setAccentColor(data?.color_tokens?.accent || '#3b82f6');
      setBorderRadius(data?.border_radius || '8px');
      setShadowStyle(data?.shadow_style || '0 4px 6px -1px rgba(0,0,0,0.1)');
      setHeaderFont(data?.typography_tokens?.header_font || 'Outfit');
      setBodyFont(data?.typography_tokens?.body_font || 'Inter');
      setBaseSize(data?.typography_tokens?.base_size || '16px');
      setScaleRatio(data?.typography_tokens?.scale_ratio || '1.25');

      toast({ title: 'UI Config Generated', description: 'Design tokens successfully parsed.' });
    } catch (err: any) {
      toast({ title: 'Generation Failed', description: err.message, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
    toast({ title: 'Copied!', description: `${field} copied to clipboard.` });
  };

  // Re-generate configs dynamically based on user overrides
  const generateDynamicTailwindConfig = () => {
    return `/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        background: '${previewTheme === 'light' ? '#ffffff' : '#09090b'}',
        foreground: '${previewTheme === 'light' ? '#09090b' : '#ffffff'}',
        primary: {
          DEFAULT: '${primaryColor}',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '${secondaryColor}',
          foreground: '#0f172a',
        },
        accent: {
          DEFAULT: '${accentColor}',
          foreground: '#ffffff',
        },
      },
      borderRadius: {
        brand: '${borderRadius}',
      },
      boxShadow: {
        brand: '${shadowStyle}',
      },
      fontFamily: {
        header: ['${headerFont}', 'sans-serif'],
        body: ['${bodyFont}', 'sans-serif'],
      },
    },
  },
};`;
  };

  const generateDynamicThemeCss = () => {
    return `@theme {
  --color-background: ${previewTheme === 'light' ? '#ffffff' : '#09090b'};
  --color-foreground: ${previewTheme === 'light' ? '#09090b' : '#ffffff'};
  --color-primary: ${primaryColor};
  --color-secondary: ${secondaryColor};
  --color-accent: ${accentColor};
  
  --radius-brand: ${borderRadius};
  --shadow-brand: ${shadowStyle};
  
  --font-header: "${headerFont}", sans-serif;
  --font-body: "${bodyFont}", sans-serif;
}`;
  };

  // Custom preview variables
  const previewStyles = {
    '--preview-primary': primaryColor,
    '--preview-secondary': secondaryColor,
    '--preview-accent': accentColor,
    '--preview-radius': borderRadius,
    '--preview-shadow': shadowStyle,
  } as React.CSSProperties;

  return (
    <div className="space-y-6">
      {onNavigate && (
        <div className="mb-2">
          <WorkflowBreadcrumb current="uiux" onNavigate={onNavigate} />
        </div>
      )}

      {strategies.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No brand strategy found"
          description="UI/UX Specs require a brand strategy to define your design system variables. Create your strategy first."
          action={{ label: 'Create Brand Strategy', onClick: () => onNavigate?.('strategy') }}
        />
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
                <Palette className="h-6 w-6 text-primary" />
                UI/UX Design System Workspace
              </h2>
              <p className="text-xs text-muted-foreground uppercase tracking-[0.2em] mt-1">
                Convert brand strategy to dynamic components and production code
              </p>
            </div>

        <div className="flex items-center gap-2 self-start md:self-auto min-w-[240px]">
          <Label htmlFor="strategy-select" className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground whitespace-nowrap">Strategy Context:</Label>
          <Select value={selectedStrategyId} onValueChange={setSelectedStrategyId}>
            <SelectTrigger id="strategy-select" className="w-full bg-background border-border/80">
              <SelectValue placeholder="Choose strategy" />
            </SelectTrigger>
            <SelectContent>
              {strategies.map(s => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name || 'Unnamed'} {s.archetype_primary ? `— ${s.archetype_primary}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Selectors, Customizers & Token Editors */}
        <div className="lg:col-span-5 space-y-6">
          {/* Strategy Load Action */}
          <Card className="border border-border shadow-sm">
            <CardHeader className="bg-muted/30 border-b border-border py-4">
              <CardTitle className="text-xs font-bold uppercase tracking-wider">Initialize Workspace</CardTitle>
              <CardDescription className="text-[11px]">Load archetype styling from the selected strategy</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <Button className="w-full gap-2 shadow-sm text-xs font-bold" onClick={handleGenerate} disabled={generating || !selectedStrategyId}>
                {generating ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Synthesizing Tokens...</>
                ) : (
                  <><Sparkles className="h-4 w-4" /> Load Strategy & Build System</>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Preferred Visual Identity Card */}
          {selectedStrategyId && (
            <Card className="border border-border shadow-sm animate-fade-in-up">
              <CardHeader className="bg-muted/30 border-b border-border py-4">
                <CardTitle className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-amber-500 animate-pulse" />
                  Preferred Visual Identity
                </CardTitle>
                <CardDescription className="text-[10px]">
                  Extract colors and typography from preferred concept
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3.5">
                {loadingConcept ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : preferredConcept ? (
                  <div className="space-y-3">
                    <div className="flex gap-3 items-start">
                      {preferredConcept.image_url ? (
                        <div className="h-14 w-14 shrink-0 rounded border border-border bg-white p-1 flex items-center justify-center shadow-inner">
                          <img 
                            src={preferredConcept.image_url} 
                            alt={preferredConcept.title} 
                            className="max-h-full max-w-full object-contain" 
                          />
                        </div>
                      ) : (
                        <div className="h-14 w-14 shrink-0 rounded border border-dashed border-border bg-muted/30 flex items-center justify-center">
                          <Palette className="h-5 w-5 text-muted-foreground/40" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-foreground truncate">{preferredConcept.title}</h4>
                        <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed mt-0.5">{preferredConcept.description}</p>
                      </div>
                    </div>

                    {/* Colors & Fonts specs from the concept */}
                    <div className="bg-muted/20 border border-border/40 rounded-lg p-2.5 space-y-2.5">
                      {/* Typography spec */}
                      {preferredConcept.typography && (
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div>
                            <span className="text-[8px] text-muted-foreground uppercase font-bold tracking-wider block mb-0.5">Display Font</span>
                            <p className="font-semibold truncate">{preferredConcept.typography.display || 'Default'}</p>
                          </div>
                          <div>
                            <span className="text-[8px] text-muted-foreground uppercase font-bold tracking-wider block mb-0.5">Body Font</span>
                            <p className="font-semibold truncate">{preferredConcept.typography.body || 'Default'}</p>
                          </div>
                        </div>
                      )}
                      
                      {/* Colors spec */}
                      {Array.isArray(preferredConcept.colors) && preferredConcept.colors.length > 0 && (
                        <div className="space-y-1 border-t border-border/30 pt-2">
                          <span className="text-[8px] text-muted-foreground uppercase font-bold tracking-wider block mb-1">Color Palette</span>
                          <div className="flex flex-wrap gap-1">
                            {preferredConcept.colors.slice(0, 5).map((col: any, idx: number) => (
                              <div 
                                key={idx} 
                                className="h-5 w-7 rounded border border-border/40 relative group cursor-help transition-transform hover:scale-105"
                                style={{ backgroundColor: col.hex }}
                                title={`${col.name || col.role || 'Color'}: ${col.hex}`}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <Button 
                      onClick={applyVisualsFromConcept} 
                      className="w-full gap-1.5 h-8 text-[11px] font-bold"
                    >
                      <Sparkles className="h-3 w-3" /> Apply Concept Visuals
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-2 space-y-2">
                    <p className="text-xs text-muted-foreground leading-normal">
                      No preferred concept set for this strategy yet.
                    </p>
                    <p className="text-[10px] text-muted-foreground/75 leading-relaxed bg-muted/20 border border-border/30 rounded p-2.5 italic">
                      Generate logo concepts in the <strong>Studio</strong> tab and click <strong>"Set as Preferred"</strong> to load them here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}


          {result && (
            <Card className="border border-border shadow-sm animate-fade-in-up">
              <CardHeader className="bg-muted/30 border-b border-border py-4">
                <CardTitle className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-primary" /> Token Customizer
                </CardTitle>
                <CardDescription className="text-[10px]">Customize tokens to instantly update previews and code</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                {/* Colors */}
                <div className="space-y-2.5">
                  <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Color Palette (60-30-10 Rule)</Label>
                  <div className="space-y-2">
                    {/* Primary */}
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-semibold">Primary (60%):</span>
                      <div className="flex items-center gap-1.5">
                        <input 
                          type="color" 
                          value={primaryColor} 
                          onChange={e => setPrimaryColor(e.target.value)} 
                          className="h-7 w-7 rounded border border-border cursor-pointer bg-transparent" 
                        />
                        <Input 
                          type="text" 
                          value={primaryColor} 
                          onChange={e => setPrimaryColor(e.target.value)} 
                          className="h-7 text-[11px] font-mono w-20 px-1.5 py-0" 
                        />
                      </div>
                    </div>
                    {/* Secondary */}
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-semibold">Secondary (30%):</span>
                      <div className="flex items-center gap-1.5">
                        <input 
                          type="color" 
                          value={secondaryColor} 
                          onChange={e => setSecondaryColor(e.target.value)} 
                          className="h-7 w-7 rounded border border-border cursor-pointer bg-transparent" 
                        />
                        <Input 
                          type="text" 
                          value={secondaryColor} 
                          onChange={e => setSecondaryColor(e.target.value)} 
                          className="h-7 text-[11px] font-mono w-20 px-1.5 py-0" 
                        />
                      </div>
                    </div>
                    {/* Accent */}
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-semibold">Accent (10%):</span>
                      <div className="flex items-center gap-1.5">
                        <input 
                          type="color" 
                          value={accentColor} 
                          onChange={e => setAccentColor(e.target.value)} 
                          className="h-7 w-7 rounded border border-border cursor-pointer bg-transparent" 
                        />
                        <Input 
                          type="text" 
                          value={accentColor} 
                          onChange={e => setAccentColor(e.target.value)} 
                          className="h-7 text-[11px] font-mono w-20 px-1.5 py-0" 
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <hr className="border-border/60" />

                {/* Typography */}
                <div className="space-y-2.5">
                  <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Typography Scale</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="header-font" className="text-[10px] text-muted-foreground">Header Font</Label>
                      <Input id="header-font" value={headerFont} onChange={e => setHeaderFont(e.target.value)} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="body-font" className="text-[10px] text-muted-foreground">Body Font</Label>
                      <Input id="body-font" value={bodyFont} onChange={e => setBodyFont(e.target.value)} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="base-size" className="text-[10px] text-muted-foreground">Base Size</Label>
                      <Input id="base-size" value={baseSize} onChange={e => setBaseSize(e.target.value)} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="scale-ratio" className="text-[10px] text-muted-foreground">Scale Ratio</Label>
                      <Input id="scale-ratio" value={scaleRatio} onChange={e => setScaleRatio(e.target.value)} className="h-8 text-xs" />
                    </div>
                  </div>
                </div>

                <hr className="border-border/60" />

                {/* Layout Attributes */}
                <div className="space-y-2.5">
                  <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Layout & Borders</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="radius-select" className="text-[10px] text-muted-foreground">Border Radius</Label>
                      <Select value={borderRadius} onValueChange={setBorderRadius}>
                        <SelectTrigger id="radius-select" className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0px">0px (Sharp)</SelectItem>
                          <SelectItem value="4px">4px (Subtle)</SelectItem>
                          <SelectItem value="8px">8px (Standard)</SelectItem>
                          <SelectItem value="16px">16px (Soft)</SelectItem>
                          <SelectItem value="9999px">Pill (Circular)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="shadow-select" className="text-[10px] text-muted-foreground">Shadow Style</Label>
                      <Select value={shadowStyle} onValueChange={setShadowStyle}>
                        <SelectTrigger id="shadow-select" className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="0 1px 2px 0 rgba(0,0,0,0.05)">Subtle (SM)</SelectItem>
                          <SelectItem value="0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)">Modern (MD)</SelectItem>
                          <SelectItem value="0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)">Soft (LG)</SelectItem>
                          <SelectItem value="0 20px 25px -5px rgba(0,0,0,0.15), 0 10px 10px -5px rgba(0,0,0,0.05)">Bold (XL)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Component Sandbox or Code Output */}
        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <Card className="border border-dashed border-border/80 h-[500px] flex flex-col items-center justify-center text-center p-6 bg-muted/5 rounded-xl shadow-none">
              <div className="p-4 bg-muted/40 rounded-full border border-border/60 mb-4 animate-pulse">
                <Palette className="h-8 w-8 text-muted-foreground/60" />
              </div>
              <h3 className="text-sm font-bold tracking-tight mb-1 text-foreground/80">Design System Playground</h3>
              <p className="text-xs text-muted-foreground max-w-xs mb-6">
                Please click **"Load Strategy & Build System"** on the left to start compiling your visual design system.
              </p>
              <div className="max-w-xs text-left bg-muted/20 border border-border/50 rounded-lg p-3 text-[11px] text-muted-foreground space-y-2">
                <p className="font-bold text-foreground/70 flex items-center gap-1">
                  <Info className="h-3 w-3 text-primary" /> Visual Harmony
                </p>
                <p className="italic">"We translate archetypes (like 'Hero', 'Creator', or 'Sage') into tangible design variables: rounded borders for friendly brands, and sharp, flat styles for brutalist or corporate brands."</p>
              </div>
            </Card>
          ) : (
            <Tabs defaultValue="sandbox" className="w-full">
              <TabsList className="grid grid-cols-4 w-full h-10 border border-border/60">
                <TabsTrigger value="sandbox" className="text-xs font-bold gap-1 md:gap-1.5 px-1"><Eye className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Playground</span></TabsTrigger>
                <TabsTrigger value="specs" className="text-xs font-bold gap-1 md:gap-1.5 px-1"><FileText className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Specs</span></TabsTrigger>
                <TabsTrigger value="v3" className="text-xs font-bold gap-1 md:gap-1.5 px-1"><Code className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Tailwind v3</span></TabsTrigger>
                <TabsTrigger value="v4" className="text-xs font-bold gap-1 md:gap-1.5 px-1"><Settings className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Tailwind v4</span></TabsTrigger>
              </TabsList>


              {/* Tab 1: Live Interactive Component Playground */}
              <TabsContent value="sandbox" className="mt-4 space-y-6">
                <Card className="border border-border shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between border-b border-border py-3 bg-muted/20">
                    <div>
                      <CardTitle className="text-xs font-bold uppercase tracking-wider">Live Preview Workspace</CardTitle>
                      <CardDescription className="text-[10px]">Observe how elements respond in light or dark contexts</CardDescription>
                    </div>
                    {/* Theme Toggle */}
                    <div className="flex border border-border rounded-full p-0.5 bg-background">
                      <Button 
                        variant={previewTheme === 'light' ? 'secondary' : 'ghost'} 
                        size="icon" 
                        onClick={() => setPreviewTheme('light')} 
                        className="h-6 w-6 rounded-full p-0"
                      >
                        <Sun className="h-3 w-3" />
                      </Button>
                      <Button 
                        variant={previewTheme === 'dark' ? 'secondary' : 'ghost'} 
                        size="icon" 
                        onClick={() => setPreviewTheme('dark')} 
                        className="h-6 w-6 rounded-full p-0"
                      >
                        <Moon className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="p-0">
                    {/* Inject styles dynamically into sandbox */}
                    <div 
                      style={previewStyles} 
                      className={`p-6 transition-colors duration-300 ${
                        previewTheme === 'light' 
                          ? 'bg-white text-slate-900' 
                          : 'bg-slate-950 text-slate-50'
                      }`}
                    >
                      <style>{`
                        .font-custom-header { font-family: '${headerFont}', sans-serif; }
                        .font-custom-body { font-family: '${bodyFont}', sans-serif; }
                      `}</style>

                      <div className="space-y-6 font-custom-body">
                        {/* Typography Specimen */}
                        <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
                          <span className="text-[9px] font-mono tracking-widest text-slate-400 block mb-2 uppercase">Typography Specimen</span>
                          <h1 className="font-custom-header text-3xl font-black leading-tight tracking-tight mb-2" style={{ color: 'var(--preview-primary)' }}>
                            The quick brown fox jumps over the lazy dog
                          </h1>
                          <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                            Body text is rendered in **{bodyFont}** at base size {baseSize} with a typography scale ratio of {scaleRatio}. It ensures text remains legible, balanced, and visually matching the brand guideline's core voice.
                          </p>
                        </div>

                        {/* Interactive Widgets */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Widget 1: Mock Hero Card */}
                          <div 
                            className="p-5 border border-slate-100 dark:border-slate-800 flex flex-col justify-between"
                            style={{ 
                              borderRadius: 'var(--preview-radius)', 
                              boxShadow: 'var(--preview-shadow)',
                              backgroundColor: previewTheme === 'light' ? '#fafafa' : '#0e0e11'
                            }}
                          >
                            <div>
                              <Badge className="mb-3 text-[9px] uppercase tracking-wider font-bold" style={{ backgroundColor: 'var(--preview-accent)', color: '#ffffff' }}>
                                Featured Banner
                              </Badge>
                              <h3 className="font-custom-header text-lg font-bold mb-1" style={{ color: 'var(--preview-primary)' }}>
                                Build Faster Brands
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                                Experience client-side vector synthesis, token overrides, and live prototyping.
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                size="sm" 
                                className="text-xs font-bold h-8 transition-transform active:scale-95" 
                                style={{ 
                                  backgroundColor: 'var(--preview-primary)', 
                                  color: '#ffffff',
                                  borderRadius: 'var(--preview-radius)' 
                                }}
                              >
                                Primary Action
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="text-xs font-bold h-8 border-slate-300 dark:border-slate-700 bg-transparent"
                                style={{ 
                                  borderRadius: 'var(--preview-radius)'
                                }}
                              >
                                Secondary
                              </Button>
                            </div>
                          </div>

                          {/* Widget 2: Form/Sign In Card */}
                          <div 
                            className="p-5 border border-slate-100 dark:border-slate-800 space-y-3.5"
                            style={{ 
                              borderRadius: 'var(--preview-radius)', 
                              boxShadow: 'var(--preview-shadow)',
                              backgroundColor: previewTheme === 'light' ? '#fafafa' : '#0e0e11'
                            }}
                          >
                            <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase">Input & Interactive Controls</span>
                            <div className="space-y-2">
                              <Label className="text-[10px] font-bold uppercase tracking-wider block">Campaign Name</Label>
                              <input 
                                type="text"
                                placeholder="Enter campaign theme..." 
                                className="w-full text-xs p-2 bg-background border border-slate-300 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-500"
                                style={{ borderRadius: 'var(--preview-radius)' }}
                              />
                            </div>
                            <Button 
                              size="sm" 
                              className="w-full text-xs font-bold h-8 text-white transition-transform active:scale-95" 
                              style={{ 
                                backgroundColor: 'var(--preview-accent)', 
                                borderRadius: 'var(--preview-radius)' 
                              }}
                            >
                              Launch Concept
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Strategy Handoff Note */}
                {result.handoff_note && (
                  <Card className="border border-border shadow-sm">
                    <CardHeader className="py-3 bg-muted/20 border-b border-border">
                      <CardTitle className="text-xs font-bold uppercase tracking-wider">Handoff Instructions</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <p className="text-xs leading-relaxed text-muted-foreground">{result.handoff_note}</p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Tab: Product & Technical Specifications */}
              <TabsContent value="specs" className="mt-4 animate-fade-in-up">
                <Card className="border border-border shadow-sm">
                  <CardHeader className="bg-muted/20 border-b border-border py-3">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider">Product & Engineering Specifications</CardTitle>
                    <CardDescription className="text-[10px]">
                      Generate agile, technical, and product specifications matching this brand's strategy context
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border">
                      {/* Document Selector Column */}
                      <div className="md:col-span-4 p-3 flex flex-row md:flex-col gap-1.5 md:gap-1 bg-muted/5 overflow-x-auto md:overflow-x-visible scrollbar-none snap-x border-b md:border-b-0 md:border-r border-border shrink-0">
                        {DOC_TYPES.map(doc => {
                          const Icon = doc.icon;
                          const isSelected = activeDocType === doc.id;
                          const hasContent = !!docContents[doc.id];
                          
                          return (
                            <button
                              key={doc.id}
                              onClick={() => setActiveDocType(doc.id)}
                              className={cn(
                                "flex items-center justify-between p-2 md:p-2.5 rounded-full md:rounded-lg text-left transition-all text-xs shrink-0 snap-align-start min-w-[85px] md:min-w-0 md:w-full gap-1.5",
                                isSelected
                                  ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                                  : "hover:bg-muted/50 text-muted-foreground hover:text-foreground bg-muted/20 md:bg-transparent"
                              )}
                            >
                              <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                                <Icon className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" />
                                <div className="min-w-0">
                                  <p className="font-semibold text-xs leading-none">{doc.label}</p>
                                  <p className={cn("text-[9px] truncate hidden md:block mt-0.5", isSelected ? "text-primary-foreground/75" : "text-muted-foreground")}>
                                    {doc.desc}
                                  </p>
                                </div>
                              </div>
                              {hasContent && (
                                <Badge 
                                  variant="secondary" 
                                  className={cn("text-[7px] md:text-[8px] font-bold py-0 px-1 md:px-1.5 rounded-full shrink-0", 
                                    isSelected 
                                      ? "bg-primary-foreground/20 text-primary-foreground border-transparent" 
                                      : "bg-green-500/10 text-green-600 border border-green-500/20"
                                  )}
                                >
                                  Ready
                                </Badge>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      
                      {/* Document Viewer Column */}
                      <div className="md:col-span-8 p-5 min-h-[400px] flex flex-col justify-between">
                        {generatingDoc ? (
                          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <h4 className="text-xs font-bold text-foreground/80">Compiling Brand Alignment...</h4>
                            <p className="text-[10px] text-muted-foreground max-w-xs">
                              Our AI model is structuring your requirements and architecting the specification.
                            </p>
                          </div>
                        ) : docContents[activeDocType] ? (
                          <div className="flex-1 flex flex-col justify-between space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                                {DOC_TYPES.find(d => d.id === activeDocType)?.label || 'Document'} Draft Spec
                              </h4>
                              <div className="flex gap-2">
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={() => copyToClipboard(docContents[activeDocType], activeDocType)}
                                  className="h-7 text-[10px] gap-1 px-2.5 font-bold"
                                >
                                  {copiedField === activeDocType ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                                  {copiedField === activeDocType ? 'Copied' : 'Copy Spec'}
                                </Button>
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={() => handleGenerateDoc(activeDocType)}
                                  className="h-7 text-[10px] gap-1 px-2.5 font-bold hover:text-primary"
                                >
                                  <RefreshCw className="h-3 w-3" /> Regenerate
                                </Button>
                              </div>
                            </div>
                            
                            {/* Scrollable spec content with pre-wrap formatting */}
                            <div className="flex-1 max-h-[350px] overflow-y-auto pr-1">
                              <pre className="text-[11px] font-medium leading-relaxed font-sans whitespace-pre-wrap break-words text-foreground/90 bg-muted/10 p-3 rounded-lg border border-border/40">
                                {docContents[activeDocType]}
                              </pre>
                            </div>
                          </div>
                        ) : (
                          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-muted/5 rounded-xl border border-dashed border-border/50">
                            <div className="p-3 bg-muted/30 rounded-full border border-border/40 mb-3">
                              {(() => {
                                const Icon = DOC_TYPES.find(d => d.id === activeDocType)?.icon || FileText;
                                return <Icon className="h-6 w-6 text-muted-foreground/60" />;
                              })()}
                            </div>
                            <h4 className="text-xs font-bold text-foreground/80 mb-1">
                              Generate {DOC_TYPES.find(d => d.id === activeDocType)?.label || 'Document'} Spec
                            </h4>
                            <p className="text-[10px] text-muted-foreground max-w-xs mb-5">
                              Build a tailored {DOC_TYPES.find(d => d.id === activeDocType)?.desc?.toLowerCase() || 'document'} spec aligned to this strategy's tone and archetypes.
                            </p>
                            <Button 
                              onClick={() => handleGenerateDoc(activeDocType)} 
                              size="sm" 
                              className="gap-1.5 text-xs font-bold"
                            >
                              <Sparkles className="h-3.5 w-3.5" /> Compile Spec Document
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab 2: tailwind.config.js Export */}
              <TabsContent value="v3" className="mt-4">

                <Card className="border border-border shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between border-b border-border py-3 bg-muted/20">
                    <div>
                      <CardTitle className="text-xs font-bold uppercase tracking-wider">tailwind.config.js</CardTitle>
                      <CardDescription className="text-[10px]">Add this extend section inside your Tailwind v3 project configuration</CardDescription>
                    </div>
                    <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs font-bold" onClick={() => copyToClipboard(generateDynamicTailwindConfig(), 'tailwind.config.js')}>
                      {copiedField === 'tailwind.config.js' ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                      {copiedField === 'tailwind.config.js' ? 'Copied' : 'Copy'}
                    </Button>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <pre className="bg-muted/50 p-4 rounded-lg text-xs font-mono overflow-x-auto max-h-96 overflow-y-auto whitespace-pre-wrap break-words border border-border/40 select-all">{generateDynamicTailwindConfig()}</pre>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab 3: Tailwind v4 @theme CSS Export */}
              <TabsContent value="v4" className="mt-4">
                <Card className="border border-border shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between border-b border-border py-3 bg-muted/20">
                    <div>
                      <CardTitle className="text-xs font-bold uppercase tracking-wider">@theme CSS (Tailwind v4)</CardTitle>
                      <CardDescription className="text-[10px]">Insert this @theme block inside your main global CSS stylesheet</CardDescription>
                    </div>
                    <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs font-bold" onClick={() => copyToClipboard(generateDynamicThemeCss(), '@theme CSS')}>
                      {copiedField === '@theme CSS' ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                      {copiedField === '@theme CSS' ? 'Copied' : 'Copy'}
                    </Button>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <pre className="bg-muted/50 p-4 rounded-lg text-xs font-mono overflow-x-auto max-h-96 overflow-y-auto whitespace-pre-wrap break-words border border-border/40 select-all">{generateDynamicThemeCss()}</pre>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
          {/* Next Step pill — when UIUX config exists */}
          {result && onNavigate && (
            <div className="flex justify-end pt-4">
              <NextStepPill current="uiux" onNavigate={onNavigate} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

