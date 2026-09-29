import React, { useState, useEffect } from 'react';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Palette, Type, Loader2, Target, ChevronDown, ChevronUp, ArrowLeft, Trash2, Upload, Eye, ImagePlus, Grid3X3, CheckCircle, Lightbulb } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GenerationLoader } from './GenerationLoader';
import { StyleGuideExport } from './StyleGuideExport';
import { ProposalGenerator } from './ProposalGenerator';
import { LogoAnalysisView } from './LogoAnalysisView';
import type { GeneratedVisuals, LoadingPhase } from './types';
import { EmptyState } from '@/components/EmptyState';
import { NextStepPill } from '@/components/WorkflowBreadcrumb';
import { CustomFontsSettings } from '@/components/settings/CustomFontsSettings';
import { loadFontInBrowser } from '@/utils/fontLoader';
import { syncBrandGuideUsageInDb } from '@/utils/brandGuideUsageRules';

interface ConceptGenerationProps {
  projectId: string;
  onNavigate?: (tab: string) => void;
}

interface SavedConcept {
  id: string;
  title: string;
  description: string;
  rationale: string;
  status: string;
  project_id: string;
  colors?: any;
  typography?: any;
  vector_data?: any;
  image_url?: string | null;
  type: string;
  created_at: string;
}

interface StrategyOption {
  id: string;
  name: string | null;
  archetype_primary: string | null;
  archetype_secondary: string | null;
  vision: string | null;
  mission: string | null;
  audience: string | null;
}

interface BatchGroup {
  batchKey: string;
  batchLabel: string;
  concepts: SavedConcept[];
}

export function ConceptGeneration({ projectId, onNavigate }: ConceptGenerationProps) {
  const [phase, setPhase] = useState<LoadingPhase>('idle');
  const [visuals, setVisuals] = useState<GeneratedVisuals | null>(null);
  const [savedConcepts, setSavedConcepts] = useState<SavedConcept[]>([]);
  const [batchGroups, setBatchGroups] = useState<BatchGroup[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [selectedConcept, setSelectedConcept] = useState<SavedConcept | null>(null);
  const [strategies, setStrategies] = useState<StrategyOption[]>([]);
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('');
  const [brandStrategy, setBrandStrategy] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [uploadingVariant, setUploadingVariant] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [analyzingLogo, setAnalyzingLogo] = useState(false);
  const [generatingLogoFor, setGeneratingLogoFor] = useState<string | null>(null);
  const { toast } = useToast();

  // Color palette edit/completion states
  const [isEditingPalette, setIsEditingPalette] = useState(false);
  const [editingColors, setEditingColors] = useState<any[]>([]);
  const [isCompletingPalette, setIsCompletingPalette] = useState(false);
  const [namingIndexes, setNamingIndexes] = useState<Record<number, boolean>>({});

  const [isEditingTypography, setIsEditingTypography] = useState(false);
  const [editingTypography, setEditingTypography] = useState<any>({});
  const [isNamingTypography, setIsNamingTypography] = useState(false);

  // Reset editing states when selected concept changes
  useEffect(() => {
    setIsEditingPalette(false);
    setIsEditingTypography(false);
  }, [selectedConcept]);

  const hexToRgb = (hex: string): string => {
    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    const fullHex = hex.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
    return result
      ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
      : '0, 0, 0';
  };

  const hexToCmyk = (hex: string): string => {
    let r = 0, g = 0, b = 0;
    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    const fullHex = hex.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
    if (result) {
      r = parseInt(result[1], 16) / 255;
      g = parseInt(result[2], 16) / 255;
      b = parseInt(result[3], 16) / 255;
    } else {
      return '0, 0, 0, 0';
    }

    const k = 1 - Math.max(r, g, b);
    if (k === 1) return '0, 0, 0, 100';
    const c = Math.round(((1 - r - k) / (1 - k)) * 100);
    const m = Math.round(((1 - g - k) / (1 - k)) * 100);
    const y = Math.round(((1 - b - k) / (1 - k)) * 100);
    const roundedK = Math.round(k * 100);
    return `${c}, ${m}, ${y}, ${roundedK}`;
  };

  const detectGoogleFonts = (text: string): { display?: string; body?: string } => {
    if (!text) return {};
    const popularFonts = [
      'Playfair Display', 'Merriweather', 'Lora', 'Cinzel', 'Bodoni Moda', 'Fraunces', 'Cormorant Garamond',
      'Space Grotesk', 'Syne', 'Plus Jakarta Sans', 'Cabinet Grotesk', 'Clash Display', 'Outfit', 'Urbanist',
      'Montserrat', 'Poppins', 'Inter', 'Roboto', 'Open Sans', 'Lato', 'Oswald', 'Raleway', 'DM Sans',
      'Work Sans', 'Manrope', 'Archivo', 'Barlow', 'Bebas Neue'
    ];

    const matches: string[] = [];
    for (const font of popularFonts) {
      const regex = new RegExp(`\\b${font}\\b`, 'i');
      if (regex.test(text)) {
        matches.push(font);
      }
    }

    let display = matches[0];
    let body = matches[1];

    if (!display) {
      if (/geometric sans/i.test(text)) display = 'Space Grotesk';
      else if (/humanist sans/i.test(text)) display = 'Plus Jakarta Sans';
      else if (/neo-grotesque|modern sans/i.test(text)) display = 'Inter';
      else if (/high-contrast serif|modern serif|didone/i.test(text)) display = 'Playfair Display';
      else if (/editorial serif|classic serif/i.test(text)) display = 'Lora';
      else if (/display|bold|impactful/i.test(text)) display = 'Montserrat';
    }

    if (!body) {
      if (display === 'Playfair Display' || display === 'Lora' || display === 'Cinzel') {
        body = 'Plus Jakarta Sans';
      } else if (display === 'Space Grotesk' || display === 'Syne') {
        body = 'Inter';
      } else {
        body = 'Inter';
      }
    }

    return { display, body };
  };

  const handleColorChange = (index: number, key: string, value: string) => {
    setEditingColors(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [key]: value };
      
      // If we changed hex, auto-update rgb and cmyk
      if (key === 'hex') {
        const cleanHex = value.startsWith('#') ? value : `#${value}`;
        if (/^#[0-9A-F]{6}$/i.test(cleanHex)) {
          updated[index].rgb = hexToRgb(cleanHex);
          updated[index].cmyk = hexToCmyk(cleanHex);
        }
      }
      return updated;
    });
  };

  const handleAddColor = () => {
    setEditingColors(prev => [
      ...prev,
      {
        hex: '#000000',
        name: 'New Color',
        role: 'Primary',
        psychology: 'Custom added color',
        rgb: '0, 0, 0',
        cmyk: '0, 0, 0, 100'
      }
    ]);
  };

  const handleRemoveColor = (index: number) => {
    setEditingColors(prev => prev.filter((_, i) => i !== index));
  };

  const handleCompletePalette = async () => {
    setIsCompletingPalette(true);
    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-visuals', {
        body: {
          projectId,
          strategyId: selectedStrategyId || undefined,
          task: 'complete-palette',
          inputColors: editingColors.map(c => ({
            hex: c.hex,
            name: c.name,
            role: c.role,
            psychology: c.psychology
          })),
          ...(customProvider || {})
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      if (Array.isArray(data?.palette)) {
        const completed = data.palette.map((c: any) => ({
          hex: c.hex || '#000000',
          name: c.name || 'Completed Color',
          role: c.role || 'Secondary',
          psychology: c.psychology || '',
          rgb: c.rgb || hexToRgb(c.hex || '#000000'),
          cmyk: c.cmyk || hexToCmyk(c.hex || '#000000')
        }));
        setEditingColors(completed);
        toast({ title: 'Palette Completed', description: 'The AI completed your palette matching your inputs!' });
      } else {
        throw new Error('AI response did not include a valid palette array.');
      }
    } catch (e: any) {
      console.error('Palette completion error:', e);
      toast({ title: 'Completion Failed', description: e.message, variant: 'destructive' });
    } finally {
      setIsCompletingPalette(false);
    }
  };

  const handleSavePalette = async () => {
    if (!selectedConcept) return;
    try {
      const now = new Date().toISOString();
      // Demote other concepts for this project to draft
      await supabase
        .from('design_concepts')
        .update({ status: 'draft' })
        .eq('project_id', projectId)
        .neq('id', selectedConcept.id);

      const { error } = await supabase
        .from('design_concepts')
        .update({ colors: editingColors, status: 'selected', updated_at: now })
        .eq('id', selectedConcept.id);

      if (error) throw error;

      // Update local state
      const updatedConcept = { ...selectedConcept, colors: editingColors, status: 'selected', updated_at: now };
      setSelectedConcept(updatedConcept);
      setSavedConcepts(prev => prev.map(c => c.id === selectedConcept.id ? updatedConcept : { ...c, status: 'draft' }));
      setIsEditingPalette(false);
      
      // Refresh list to keep everything synced
      await loadConcepts();

      // Synchronize brand guide's palette and color application usage rules
      await syncBrandGuideUsageInDb(supabase, projectId, editingColors);
      
      toast({ title: 'Palette Saved', description: 'The color palette has been updated as preferred.' });
    } catch (e: any) {
      console.error('Save palette error:', e);
      toast({ title: 'Save Failed', description: e.message, variant: 'destructive' });
    }
  };

  const handleSaveTypography = async () => {
    if (!selectedConcept) return;
    setIsNamingTypography(true);
    try {
      const origTypo = selectedConcept.typography as any || {};
      const displayChanged = editingTypography.display !== origTypo.display;
      const bodyChanged = editingTypography.body !== origTypo.body;
      const displayWeightChanged = editingTypography.display_weight !== origTypo.display_weight;
      const bodyWeightChanged = editingTypography.body_weight !== origTypo.body_weight;
      const trackingChanged = editingTypography.tracking !== origTypo.tracking;
      const typographyChanged = displayChanged || bodyChanged || displayWeightChanged || bodyWeightChanged || trackingChanged;
      const rationaleUnchanged = !editingTypography.rationale?.trim() || editingTypography.rationale === origTypo.rationale;

      let finalTypography = { ...editingTypography };

      if (typographyChanged && rationaleUnchanged && editingTypography.display && editingTypography.body) {
        // Typography changed but rationale was not manually customized, regenerate it
        const customProvider = getCustomProviderParams();
        const { data, error } = await supabase.functions.invoke('generate-visuals', {
          body: {
            projectId,
            strategyId: selectedStrategyId || undefined,
            task: 'explain-typography',
            typography: {
              display: editingTypography.display,
              display_weight: editingTypography.display_weight,
              body: editingTypography.body,
              body_weight: editingTypography.body_weight,
              tracking: editingTypography.tracking
            },
            ...(customProvider || {})
          },
        });
        if (error) throw error;
        if (data?.rationale) {
          finalTypography.rationale = data.rationale;
        }
      }

      const now = new Date().toISOString();
      // Demote other concepts for this project to draft
      await supabase
        .from('design_concepts')
        .update({ status: 'draft' })
        .eq('project_id', projectId)
        .neq('id', selectedConcept.id);

      const { error: saveError } = await supabase
        .from('design_concepts')
        .update({ typography: finalTypography, status: 'selected', updated_at: now })
        .eq('id', selectedConcept.id);

      if (saveError) throw saveError;

      // Update local state
      const updatedConcept = { ...selectedConcept, typography: finalTypography, status: 'selected', updated_at: now };
      setSelectedConcept(updatedConcept);
      setSavedConcepts(prev => prev.map(c => c.id === selectedConcept.id ? updatedConcept : { ...c, status: 'draft' }));
      setIsEditingTypography(false);
      
      // Load saved fonts into browser immediately
      if (finalTypography.display) {
        loadFontInBrowser(finalTypography.display, finalTypography.display_url || finalTypography.custom_fonts?.[finalTypography.display]);
      }
      if (finalTypography.body) {
        loadFontInBrowser(finalTypography.body, finalTypography.body_url || finalTypography.custom_fonts?.[finalTypography.body]);
      }

      // Refresh list to keep everything synced
      await loadConcepts();

      // Synchronize brand guide's typography and typography usage rules
      await syncBrandGuideUsageInDb(supabase, projectId, undefined, finalTypography);
      
      toast({ title: 'Typography Saved', description: 'The typography direction has been updated.' });
    } catch (e: any) {
      console.error('Save typography error:', e);
      toast({ title: 'Save Failed', description: e.message, variant: 'destructive' });
    } finally {
      setIsNamingTypography(false);
    }
  };

  const autoExplainTypography = async (updatedTypography: any) => {
    if (!updatedTypography.display || !updatedTypography.body) return;

    setIsNamingTypography(true);
    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-visuals', {
        body: {
          projectId,
          strategyId: selectedStrategyId || undefined,
          task: 'explain-typography',
          typography: {
            display: updatedTypography.display,
            display_weight: updatedTypography.display_weight,
            body: updatedTypography.body,
            body_weight: updatedTypography.body_weight,
            tracking: updatedTypography.tracking
          },
          ...(customProvider || {})
        },
      });

      if (error) throw error;
      if (data?.rationale) {
        setEditingTypography(prev => ({
          ...prev,
          rationale: data.rationale
        }));
      }
    } catch (e) {
      console.error('Error auto-explaining typography:', e);
    } finally {
      setIsNamingTypography(false);
    }
  };

  const handleSelectFromFresh = (title: string) => {
    const matched = savedConcepts.find(c => c.title === title);
    if (matched) {
      setSelectedConcept(matched);
      setVisuals(null); // Exit fresh view to see the selected concept detail
    }
  };

  const autoNameColor = async (index: number, hex: string) => {
    const cleanHex = hex.startsWith('#') ? hex : `#${hex}`;
    if (!/^#[0-9A-F]{6}$/i.test(cleanHex)) return;

    setNamingIndexes(prev => ({ ...prev, [index]: true }));
    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-visuals', {
        body: {
          projectId,
          strategyId: selectedStrategyId || undefined,
          task: 'name-color',
          hex: cleanHex,
          ...(customProvider || {})
        },
      });

      if (error) throw error;
      if (data?.name && data?.psychology) {
        setEditingColors(prev => {
          const updated = [...prev];
          if (updated[index]) {
            updated[index].name = data.name;
            updated[index].psychology = data.psychology;
          }
          return updated;
        });
      }
    } catch (e) {
      console.error('Error auto-naming color:', e);
    } finally {
      setNamingIndexes(prev => ({ ...prev, [index]: false }));
    }
  };

  // Load existing concepts
  useEffect(() => {
    loadConcepts();
  }, [projectId]);

  const loadConcepts = async () => {
    const { data: concepts } = await supabase
      .from('design_concepts')
      .select('*')
      .eq('type', 'logo')
      .order('created_at', { ascending: false });

    if (!concepts || concepts.length === 0) {
      setSavedConcepts([]);
      return;
    }
    setSavedConcepts(concepts as SavedConcept[]);
  };

  // Group concepts into batches reactively based on savedConcepts and strategies
  useEffect(() => {
    if (savedConcepts.length === 0) {
      setBatchGroups([]);
      return;
    }

    const sorted = [...savedConcepts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const groups: Record<string, SavedConcept[]> = {};

    for (const c of sorted) {
      const timeMs = new Date(c.created_at).getTime();
      const timeMin = Math.floor(timeMs / 60000); // Group by minute
      const sId = c.vector_data?.strategy_id;
      const sName = c.vector_data?.strategy_name;
      
      if (sId || sName) {
        const key = `batch_${sId || sName}_${timeMin}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(c);
      } else {
        const key = `unassigned_${timeMin}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(c);
      }
    }

    const batches: BatchGroup[] = [];

    for (const [key, concepts] of Object.entries(groups)) {
      const firstConcept = concepts[0];
      const sId = firstConcept.vector_data?.strategy_id;
      let sName = 'Brand Strategy';
      if (sId) {
        const matched = strategies.find(s => s.id === sId);
        if (matched) {
          sName = strategyLabel(matched);
        } else {
          sName = firstConcept.vector_data?.strategy_name || 'Brand Strategy';
        }
      } else if (firstConcept.vector_data?.strategy_name) {
        sName = firstConcept.vector_data?.strategy_name;
      } else if (key.startsWith('unassigned_')) {
        sName = strategies.length === 1 ? strategyLabel(strategies[0]) : 'Standalone Concepts';
      }

      const date = new Date(firstConcept.created_at);
      const dateStr = date.toLocaleDateString();
      const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const batchLabel = `Batch ${dateStr} ${timeStr} — ${sName}`;

      batches.push({
        batchKey: key,
        batchLabel: batchLabel,
        concepts: concepts,
      });
    }

    // Sort batches by newest concept inside the batch
    batches.sort((a, b) => {
       const aLatest = new Date(a.concepts[0].created_at).getTime();
       const bLatest = new Date(b.concepts[0].created_at).getTime();
       return bLatest - aLatest;
    });

    setBatchGroups(batches);

    const newExpanded: Record<string, boolean> = {};
    batches.forEach((b, i) => {
      newExpanded[b.batchKey] = i === 0;
    });
    setExpandedGroups(newExpanded);
  }, [savedConcepts, strategies]);

  // Load strategies
  useEffect(() => {
    const loadStrategies = async () => {
      const { data } = await supabase
        .from('strategies')
        .select('id, name, archetype_primary, archetype_secondary, vision, mission, audience')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false });
      if (data && data.length > 0) {
        setStrategies(data);
        setSelectedStrategyId(data[0].id);
        setBrandStrategy(data[0]);
      }
    };
    loadStrategies();
  }, [projectId]);

  const handleStrategyChange = async (id: string) => {
    setSelectedStrategyId(id);
    const { data } = await supabase.from('strategies').select('*').eq('id', id).maybeSingle();
    if (data) setBrandStrategy(data);
  };

  const generate = async () => {
    if (strategies.length === 0 || !selectedStrategyId) {
      toast({
        title: 'Strategy Required',
        description: 'You need to create a Brand Strategy first before generating design concepts.',
        variant: 'destructive',
      });
      onNavigate?.('strategy');
      return;
    }
    setPhase('fetching-strategy');
    try {
      await delay(800);
      setPhase('consulting-knowledge');
      await delay(1000);
      setPhase('sketching-concepts');

      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('generate-visuals', {
        body: { projectId, strategyId: selectedStrategyId || undefined, ...(customProvider || {}) },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setPhase('refining-palette');
      await delay(600);

      setVisuals(data as GeneratedVisuals);
      setPhase('complete');

      // Save concepts with full metadata
      if (data?.concepts) {
        const currentStrategy = strategies.find(s => s.id === selectedStrategyId);
        const rows = data.concepts.map((c: any) => ({
          project_id: projectId,
          type: 'logo',
          title: c.title,
          description: c.description,
          rationale: c.rationale,
          status: 'draft',
          colors: data.palette || [],
          typography: data.typography || {},
          vector_data: {
            logo_type: c.logo_type,
            shape_psychology: c.shape_psychology,
            visual_elements: c.visual_elements,
            psychological_impact: c.psychological_impact,
            use_cases: c.use_cases,
            strategy_id: selectedStrategyId,
            strategy_name: currentStrategy?.name || 'Unknown Strategy',
          },
        }));
        await supabase.from('design_concepts').insert(rows);
        await loadConcepts();
      }
    } catch (e: any) {
      console.error('Generation error:', e);
      setPhase('error');
      toast({ title: 'Generation Failed', description: e.message, variant: 'destructive' });
    }
  };

  const deleteBatch = async (batchKey: string, concepts: SavedConcept[], e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(batchKey);
    const ids = concepts.map(c => c.id);

    const { error } = await supabase.from('design_concepts').delete().in('id', ids);
    if (error) {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Batch Deleted', description: `${ids.length} concepts removed.` });
      if (selectedConcept && ids.includes(selectedConcept.id)) setSelectedConcept(null);
      await loadConcepts();
    }
    setDeletingId(null);
  };

  const handleSelectPreferred = async (conceptId: string) => {
    try {
      const concept = savedConcepts.find(c => c.id === conceptId);
      if (!concept) return;
      const strategyId = concept.vector_data?.strategy_id;

      // Update all other concepts for this strategy to draft status
      if (strategyId) {
        const otherConcepts = savedConcepts.filter(
          c => c.vector_data?.strategy_id === strategyId && c.id !== conceptId
        );
        if (otherConcepts.length > 0) {
          const otherIds = otherConcepts.map(c => c.id);
          await supabase.from('design_concepts').update({ status: 'draft' }).in('id', otherIds);
        }
      } else {
        const otherConcepts = savedConcepts.filter(c => c.id !== conceptId);
        if (otherConcepts.length > 0) {
          const otherIds = otherConcepts.map(c => c.id);
          await supabase.from('design_concepts').update({ status: 'draft' }).in('id', otherIds);
        }
      }

      // Set current concept to selected
      const { error } = await supabase
        .from('design_concepts')
        .update({ status: 'selected' })
        .eq('id', conceptId);

      if (error) throw error;

      toast({ title: 'Preferred Concept Set', description: `"${concept.title}" is now the preferred visual identity.` });
      await loadConcepts();

      // Update selected detail view if open
      const { data: updated } = await supabase.from('design_concepts').select('*').eq('id', conceptId).maybeSingle();
      if (updated) setSelectedConcept(updated as SavedConcept);

      // Synchronize brand guide with newly preferred concept's palette, typography, and usage rules
      await syncBrandGuideUsageInDb(supabase, projectId, concept.colors, concept.typography);
    } catch (err: any) {
      console.error(err);
      toast({ title: 'Selection Failed', description: err.message, variant: 'destructive' });
    }
  };


  const handleUploadNewLogo = async (file: File) => {
    try {
      setAnalyzingLogo(true);
      const currentStrategy = strategies.find(s => s.id === selectedStrategyId);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ') || 'Uploaded Brand Identity';

      const { data: newConcept, error: insertError } = await supabase
        .from('design_concepts')
        .insert({
          project_id: projectId,
          type: 'logo',
          title: cleanTitle,
          description: 'Analyzing uploaded logo...',
          status: 'selected',
          vector_data: {
            strategy_id: selectedStrategyId,
            strategy_name: currentStrategy?.name || 'Brand Strategy',
          },
        })
        .select()
        .single();

      if (insertError) throw insertError;
      setSelectedConcept(newConcept as SavedConcept);
      await handleLogoUpload(newConcept.id, file);
    } catch (err: any) {
      console.error('New logo upload error:', err);
      toast({ title: 'Upload Failed', description: err.message, variant: 'destructive' });
      setAnalyzingLogo(false);
    }
  };

  const handleLogoUpload = async (conceptId: string, file: File) => {
    setUploadingFor(conceptId);
    try {
      const filePath = `logos/${conceptId}/${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage.from('training_files').upload(filePath, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filePath);

      // Update concept with image
      await supabase.from('design_concepts').update({ image_url: publicUrl }).eq('id', conceptId);

      // Trigger analysis
      setAnalyzingLogo(true);
      const { data: analysis, error } = await supabase.functions.invoke('analyze-logo', {
        body: { conceptId, imageUrl: publicUrl, projectId },
      });

      if (error) throw error;
      if (analysis?.error) throw new Error(analysis.error);

      setAnalysisResult(analysis);
      
      // Refresh concept data
      const { data: updated } = await supabase.from('design_concepts').select('*').eq('id', conceptId).maybeSingle();
      if (updated) setSelectedConcept(updated as SavedConcept);
      await loadConcepts();

      toast({ title: 'Logo Analyzed', description: 'AI analysis complete.' });
    } catch (err: any) {
      console.error('Upload/analysis error:', err);
      toast({ title: 'Analysis Failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploadingFor(null);
      setAnalyzingLogo(false);
    }
  };

  const handleVariantUpload = async (conceptId: string, variantKey: string, file: File) => {
    setUploadingVariant(`${conceptId}-${variantKey}`);
    try {
      const filePath = `logos/${conceptId}/variants/${variantKey}-${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage.from('training_files').upload(filePath, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filePath);

      const currentConcept = savedConcepts.find(c => c.id === conceptId);
      if (!currentConcept) throw new Error('Concept not found');
      
      const currentVectorData = currentConcept.vector_data || {};
      const currentVariants = currentVectorData.variants || {};
      const newVariants = { ...currentVariants, [variantKey]: publicUrl };
      const newVectorData = { ...currentVectorData, variants: newVariants };

      const { error: dbError } = await supabase.from('design_concepts').update({ vector_data: newVectorData }).eq('id', conceptId);
      if (dbError) throw dbError;

      if (selectedConcept && selectedConcept.id === conceptId) {
        setSelectedConcept({ ...selectedConcept, vector_data: newVectorData } as SavedConcept);
      }
      
      // toast({ title: 'Variant Uploaded', description: `${variantKey} has been successfully added.` });
    } catch (err: any) {
      console.error('Variant upload error:', err);
      // toast({ title: 'Upload Failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploadingVariant(null);
      await loadConcepts();
    }
  };


  const generateLogoImage = async (concept: SavedConcept) => {
    setGeneratingLogoFor(concept.id);
    try {
      const colors = Array.isArray(concept.colors) ? concept.colors : [];
      const { data, error } = await supabase.functions.invoke('generate-logo-image', {
        body: {
          concept: {
            title: concept.title,
            description: concept.description,
            rationale: concept.rationale,
            logo_type: concept.vector_data?.logo_type,
          },
          palette: colors,
          strategy: brandStrategy,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.image_url) {
        await supabase.from('design_concepts').update({ image_url: data.image_url }).eq('id', concept.id);
        const { data: updated } = await supabase.from('design_concepts').select('*').eq('id', concept.id).maybeSingle();
        if (updated && selectedConcept?.id === concept.id) setSelectedConcept(updated as SavedConcept);
        await loadConcepts();
        toast({ title: 'Logo Generated', description: `Logo image created for "${concept.title}".` });
      }
    } catch (err: any) {
      toast({ title: 'Generation Failed', description: err.message, variant: 'destructive' });
    } finally {
      setGeneratingLogoFor(null);
    }
  };


  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Dynamically load custom or Google fonts for the selected concept
  useEffect(() => {
    if (selectedConcept && selectedConcept.typography) {
      const typo = selectedConcept.typography as any;
      if (typo.display) {
        const displayUrl = typo.display_url || typo.custom_fonts?.[typo.display];
        loadFontInBrowser(typo.display, displayUrl);
      }
      if (typo.body) {
        const bodyUrl = typo.body_url || typo.custom_fonts?.[typo.body];
        loadFontInBrowser(typo.body, bodyUrl);
      }
    }
  }, [selectedConcept]);

  if (phase !== 'idle' && phase !== 'complete' && phase !== 'error') {
    return <GenerationLoader phase={phase} />;
  }

  // Logo analysis view
  if (analysisResult && selectedConcept) {
    const handleSaveAnalysisToConcept = async (customAnalysis?: any) => {
      const activeAnalysis = customAnalysis || analysisResult;
      try {
        // 1. Color Palette: map all colors from analysis with RGB and CMYK
        const updatedColors = (activeAnalysis.color_analysis || []).map((c: any) => {
          const cleanHex = c.hex?.startsWith('#') ? c.hex : `#${c.hex || '000000'}`;
          return {
            hex: cleanHex,
            name: c.name || 'Brand Color',
            role: c.role || 'Primary',
            psychology: c.psychology || '',
            rgb: hexToRgb(cleanHex),
            cmyk: hexToCmyk(cleanHex),
          };
        });

        // 2. Typography: structured font pairing + typography rationale
        const currentTypo = (selectedConcept.typography as any) || {};
        const detected = detectGoogleFonts(activeAnalysis.typography_analysis || '');
        const updatedTypography = {
          display: activeAnalysis.typography?.display || detected.display || currentTypo.display || 'Montserrat',
          display_weight: activeAnalysis.typography?.display_weight || currentTypo.display_weight || '700',
          body: activeAnalysis.typography?.body || detected.body || currentTypo.body || 'Inter',
          body_weight: activeAnalysis.typography?.body_weight || currentTypo.body_weight || '400',
          tracking: activeAnalysis.typography?.tracking || currentTypo.tracking || 'Normal (0%)',
          hierarchy_example: activeAnalysis.typography?.hierarchy_example || currentTypo.hierarchy_example || `${selectedConcept.title || 'Brand'} — Visual Identity System`,
          rationale: activeAnalysis.typography_analysis || currentTypo.rationale || '',
        };

        // 3. Strategic Rationale & Visual Deconstruction
        const updatedRationale = activeAnalysis.strategic_rationale || selectedConcept.rationale;
        const updatedDeconstruction = activeAnalysis.deconstruction || selectedConcept.description;

        // 4. Vector Data & Meta attributes
        const currentVectorData = selectedConcept.vector_data || {};
        const updatedVectorData = {
          ...currentVectorData,
          analysis: activeAnalysis,
          logo_analysis: activeAnalysis,
          deconstruction: activeAnalysis.deconstruction || currentVectorData.deconstruction || '',
          visual_elements: activeAnalysis.deconstruction || currentVectorData.visual_elements || '',
          use_cases: activeAnalysis.use_cases || currentVectorData.use_cases || '',
          strengths: activeAnalysis.strengths || currentVectorData.strengths || '',
          psychological_impact: activeAnalysis.psychological_impact || currentVectorData.psychological_impact || '',
          strategic_rationale: activeAnalysis.strategic_rationale || currentVectorData.strategic_rationale || '',
          rationale: activeAnalysis.strategic_rationale || currentVectorData.rationale || '',
          refinement_suggestions: activeAnalysis.refinement_suggestions || currentVectorData.refinement_suggestions || '',
          overall_score: typeof activeAnalysis.overall_score === 'number' ? activeAnalysis.overall_score : currentVectorData.overall_score,
        };

        // 5. Demote any other concepts for this strategy/project to 'draft'
        await supabase
          .from('design_concepts')
          .update({ status: 'draft' })
          .eq('project_id', projectId)
          .neq('id', selectedConcept.id);

        // 6. Update the concept with the analysis as the new source of truth and set as preferred
        const updatePayload = {
          colors: updatedColors.length > 0 ? updatedColors : selectedConcept.colors,
          typography: updatedTypography,
          rationale: updatedRationale,
          description: updatedDeconstruction,
          vector_data: updatedVectorData,
          status: 'selected',
        };

        const { error } = await supabase
          .from('design_concepts')
          .update(updatePayload)
          .eq('id', selectedConcept.id);

        if (error) throw error;
        
        // 7. Update local state and return to concept detail view
        const updatedConcept: SavedConcept = {
          ...selectedConcept,
          ...updatePayload,
        };
        setSelectedConcept(updatedConcept);
        setSavedConcepts(prev => prev.map(c => c.id === selectedConcept.id ? updatedConcept : { ...c, status: 'draft' }));
        setAnalysisResult(null); // Immediately return to the updated Concept Detail view!

        await loadConcepts();

        // Synchronize brand guide with newly analyzed concept's palette, typography, and usage rules
        await syncBrandGuideUsageInDb(supabase, projectId, updatedColors, updatedTypography);

        toast({
          title: 'Preferred Concept Updated',
          description: 'Brand specification is now the source of truth for colors, typography, strategic narrative, use cases, and guidelines.',
        });
      } catch (error: any) {
        console.error('Save to concept error:', error);
        toast({ title: 'Save Failed', description: error.message, variant: 'destructive' });
      }
    };

    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setAnalysisResult(null)} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Concept
        </Button>
        <LogoAnalysisView
          analysis={analysisResult}
          concept={selectedConcept}
          projectId={projectId}
          onSaveToConcept={handleSaveAnalysisToConcept}
          onAnalysisUpdated={(updated) => setAnalysisResult(updated)}
        />
      </div>
    );
  }

  // Concept Detail view
  if (selectedConcept) {
    const meta = selectedConcept.vector_data || {};
    const colors = Array.isArray(selectedConcept.colors) ? selectedConcept.colors : [];
    const singleVisuals = {
      concepts: [{
        title: selectedConcept.title,
        description: selectedConcept.description,
        rationale: selectedConcept.rationale,
        logo_type: meta.logo_type || 'Unknown',
        visual_elements: meta.deconstruction || meta.visual_elements || '',
        psychological_impact: meta.psychological_impact || '',
        use_cases: meta.use_cases || '',
        strengths: meta.strengths || ''
      }],
      palette: colors.map((c: any) => ({
        hex: c.hex,
        name: c.name || '',
        role: c.role || '',
        rgb: c.rgb || ''
      })),
      typography: selectedConcept.typography as any || {}
    };
    const typo = selectedConcept.typography as any || {};
    const existingAnalysis = selectedConcept.vector_data?.analysis || selectedConcept.vector_data?.logo_analysis || null;

    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedConcept(null)} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Concepts
        </Button>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {meta.logo_type && <Badge variant="outline" className="text-[9px]">{meta.logo_type}</Badge>}
                      <h3 className="text-lg font-black tracking-tight">{selectedConcept.title}</h3>
                    </div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Concept Detail</p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <Button
                      size="sm"
                      variant={selectedConcept.status === 'selected' ? 'secondary' : 'default'}
                      onClick={() => handleSelectPreferred(selectedConcept.id)}
                      className="text-xs gap-1 h-7 px-2"
                    >
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      {selectedConcept.status === 'selected' ? 'Preferred Visual' : 'Set as Preferred'}
                    </Button>
                    <Badge variant={selectedConcept.status === 'selected' ? 'default' : 'outline'}>
                      {selectedConcept.status}
                    </Badge>
                    <StyleGuideExport 
                      visuals={singleVisuals} 
                      conceptImages={selectedConcept.image_url ? { 0: selectedConcept.image_url } : {}} 
                      projectName={brandStrategy ? strategyLabel(brandStrategy) : 'Brand'} 
                    />
                    <ProposalGenerator
                      brandName={brandStrategy ? strategyLabel(brandStrategy) : selectedConcept.title}
                      palette={Array.isArray(selectedConcept.colors) ? selectedConcept.colors : []}
                      typography={(selectedConcept.typography as any) || {}}
                      logoUrl={selectedConcept.image_url || undefined}
                    />
                  </div>
                </div>

                {/* Uploaded Logo Image */}
                {selectedConcept.image_url && (
                  <div className="border border-border rounded-sm p-4 flex justify-center bg-muted/20">
                    <img src={selectedConcept.image_url} alt={selectedConcept.title || 'Logo'} className="max-h-40 object-contain" />
                  </div>
                )}

                {/* Description */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Description</p>
                  <p className="text-sm leading-relaxed">{selectedConcept.description}</p>
                </div>

                {/* Strategic Brand Narrative */}
                <div className="border-t border-border pt-3">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Strategic Brand Narrative</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{selectedConcept.rationale}</p>
                </div>

                {/* Brand Mark Architecture & Geometry */}
                {(meta.deconstruction || meta.visual_elements) && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1 flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} /> Brand Mark Architecture & Geometry
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.deconstruction || meta.visual_elements}</p>
                  </div>
                )}

                {/* Brand Equities & Hallmarks */}
                {meta.strengths && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1 flex items-center gap-1.5">
                      <CheckCircle className="h-3.5 w-3.5 text-green-500" strokeWidth={1.5} /> Brand Equities & Hallmarks
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.strengths}</p>
                  </div>
                )}

                {/* Shape Psychology */}
                {meta.shape_psychology && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Shape Psychology</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.shape_psychology}</p>
                  </div>
                )}

                {meta.psychological_impact && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Perceptual & Audience Impact</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.psychological_impact}</p>
                  </div>
                )}

                {/* Application Ecosystem & Touchpoints */}
                {meta.use_cases && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Application Ecosystem & Touchpoints</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.use_cases}</p>
                  </div>
                )}

                {/* Brand Execution & Reproduction Standards */}
                {meta.refinement_suggestions && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1 flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5 text-amber-500" strokeWidth={1.5} /> Brand Execution & Reproduction Standards
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.refinement_suggestions}</p>
                  </div>
                )}

                {/* Recommended Palette */}
                {Array.isArray(colors) && colors.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-1.5">
                        <Palette className="h-3.5 w-3.5" /> Recommended Palette
                      </p>
                      {!isEditingPalette && (
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2 gap-1" onClick={() => {
                          setIsEditingPalette(true);
                          setEditingColors(colors.map(c => ({
                            hex: c.hex || '#000000',
                            name: c.name || 'Color Name',
                            role: c.role || 'Primary',
                            psychology: c.psychology || '',
                            rgb: c.rgb || hexToRgb(c.hex || '#000000'),
                            cmyk: c.cmyk || hexToCmyk(c.hex || '#000000')
                          })));
                        }}>
                          Edit Palette
                        </Button>
                      )}
                    </div>

                    {isEditingPalette ? (
                      <div className="space-y-4 border border-border p-4 rounded-md bg-muted/20">
                        <div className="space-y-3">
                          {editingColors.map((color, i) => (
                            <div key={i} className="flex flex-col sm:flex-row gap-3 items-start sm:items-center p-3 rounded-md border border-border bg-card">
                              {/* Color Picker & Hex Code */}
                              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                                <input
                                  type="color"
                                  value={color.hex}
                                  onChange={(e) => handleColorChange(i, 'hex', e.target.value)}
                                  onBlur={(e) => autoNameColor(i, e.target.value)}
                                  className="w-8 h-8 rounded-sm cursor-pointer border border-border p-0 bg-transparent shrink-0"
                                />
                                <input
                                  type="text"
                                  value={color.hex}
                                  onChange={(e) => handleColorChange(i, 'hex', e.target.value)}
                                  onBlur={(e) => autoNameColor(i, e.target.value)}
                                  placeholder="#000000"
                                  className="h-8 w-20 rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm font-mono uppercase"
                                />
                              </div>

                              {/* Name & Role */}
                              <div className="grid grid-cols-2 gap-2 flex-1 w-full sm:w-auto">
                                <input
                                  type="text"
                                  value={namingIndexes[i] ? 'AI Naming...' : color.name}
                                  onChange={(e) => handleColorChange(i, 'name', e.target.value)}
                                  placeholder={namingIndexes[i] ? 'AI Naming...' : 'Color Name'}
                                  disabled={namingIndexes[i]}
                                  className="h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm disabled:opacity-70"
                                />
                                <Select
                                  value={color.role}
                                  onValueChange={(val) => handleColorChange(i, 'role', val)}
                                  disabled={namingIndexes[i]}
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Role" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Primary">Primary</SelectItem>
                                    <SelectItem value="Secondary">Secondary</SelectItem>
                                    <SelectItem value="Accent">Accent</SelectItem>
                                    <SelectItem value="Neutral">Neutral</SelectItem>
                                    <SelectItem value="Background">Background</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Psychology/Rationale */}
                              <div className="w-full sm:flex-1">
                                <input
                                  type="text"
                                  value={namingIndexes[i] ? 'Generating brand rationale...' : (color.psychology || '')}
                                  onChange={(e) => handleColorChange(i, 'psychology', e.target.value)}
                                  placeholder={namingIndexes[i] ? 'Generating brand rationale...' : 'Psychological association...'}
                                  disabled={namingIndexes[i]}
                                  className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm disabled:opacity-70"
                                />
                              </div>

                              {/* Delete Button */}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0 self-end sm:self-center p-0"
                                onClick={() => handleRemoveColor(i)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ))}
                        </div>

                        {/* Add Color & Info Alert */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleAddColor}
                              disabled={isCompletingPalette}
                              className="text-xs h-8"
                            >
                              Add Custom Color
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={handleCompletePalette}
                              disabled={isCompletingPalette || editingColors.length < 2 || editingColors.length > 3}
                              className="text-xs gap-1 h-8"
                            >
                              {isCompletingPalette ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              Complete Palette ({editingColors.length}/3 colors)
                            </Button>
                          </div>
                          {editingColors.length >= 2 && editingColors.length <= 3 ? (
                            <span className="text-[10px] text-muted-foreground">
                              Ready to auto-complete the rest of your 5-color palette!
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">
                              Add/remove colors. Enter exactly 2 or 3 colors to enable AI completion.
                            </span>
                          )}
                        </div>

                        {/* Actions: Save / Cancel */}
                        <div className="flex gap-2 justify-end pt-3 border-t border-border mt-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsEditingPalette(false)}
                            disabled={isCompletingPalette}
                            className="text-xs h-8"
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={handleSavePalette}
                            disabled={isCompletingPalette || editingColors.length === 0}
                            className="text-xs h-8"
                          >
                            Save Palette
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
                          {colors.map((color: any, i: number) => (
                            <div key={i} className="flex flex-col gap-1.5 p-2 rounded-md border border-border bg-card hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => {
                              navigator.clipboard.writeText(color.hex);
                              toast({ title: 'Copied', description: `${color.hex} copied to clipboard.` });
                            }}>
                              <div className="w-full aspect-square rounded-sm shadow-sm" style={{ backgroundColor: color.hex }} />
                              <div className="flex flex-col">
                                <span className="text-[10px] font-bold truncate" title={color.name}>{color.name}</span>
                                <span className="text-[9px] text-muted-foreground uppercase">{color.role}</span>
                                <span className="text-[10px] font-mono mt-1">{color.hex}</span>
                                {color.rgb && <span className="text-[8px] font-mono text-muted-foreground">{color.rgb}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="space-y-1.5">
                          {colors.map((color: any, i: number) => (
                            <div key={i} className="flex gap-2 items-start">
                              <div className="w-3 h-3 shrink-0 mt-0.5 border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                              <div>
                                <span className="text-[9px] font-bold">{color.name}</span>
                                <p className="text-[9px] text-muted-foreground leading-relaxed">{color.psychology || `${color.role} color`}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Typography Direction */}
                {typo.display && (
                  <div className="border-t border-border pt-3">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-1.5">
                        <Type className="h-3.5 w-3.5" /> Typography Direction
                      </p>
                      {!isEditingTypography && (
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2 gap-1" onClick={() => {
                          setIsEditingTypography(true);
                          setEditingTypography({
                            display: typo.display || '',
                            display_weight: typo.display_weight || '',
                            body: typo.body || '',
                            body_weight: typo.body_weight || '',
                            tracking: typo.tracking || '',
                            hierarchy_example: typo.hierarchy_example || '',
                            rationale: typo.rationale || '',
                            display_url: typo.display_url || typo.custom_fonts?.[typo.display] || '',
                            body_url: typo.body_url || typo.custom_fonts?.[typo.body] || '',
                            custom_fonts: typo.custom_fonts || {},
                          });
                        }}>
                          Edit Typography
                        </Button>
                      )}
                    </div>

                    {isEditingTypography ? (
                      <div className="space-y-4 border border-border p-4 rounded-md bg-muted/20">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Display/Heading Font */}
                          <div className="space-y-2 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Display / Headings</p>
                            <div className="space-y-1.5">
                              <label className="text-[9px] text-muted-foreground block">Font Name (Google Fonts)</label>
                              <input
                                type="text"
                                value={editingTypography.display || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, display: e.target.value, rationale: '' })}
                                placeholder="e.g. Playfair Display"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                            <div className="space-y-1.5 mt-2">
                              <label className="text-[9px] text-muted-foreground block">Font Weight</label>
                              <input
                                type="text"
                                value={editingTypography.display_weight || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, display_weight: e.target.value, rationale: '' })}
                                placeholder="e.g. 800 or Black"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                          </div>

                          {/* Body/Reading Font */}
                          <div className="space-y-2 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Body / Reading</p>
                            <div className="space-y-1.5">
                              <label className="text-[9px] text-muted-foreground block">Font Name (Google Fonts)</label>
                              <input
                                type="text"
                                value={editingTypography.body || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, body: e.target.value, rationale: '' })}
                                placeholder="e.g. Inter"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                            <div className="space-y-1.5 mt-2">
                              <label className="text-[9px] text-muted-foreground block">Font Weight</label>
                              <input
                                type="text"
                                value={editingTypography.body_weight || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, body_weight: e.target.value, rationale: '' })}
                                placeholder="e.g. 400 or Regular"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Tracking & Hierarchy Example */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest block">Recommended Tracking</label>
                            <input
                              type="text"
                              value={editingTypography.tracking || ''}
                              onChange={(e) => setEditingTypography({ ...editingTypography, tracking: e.target.value, rationale: '' })}
                              placeholder="e.g. Tightly kerned (-2%)"
                              className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest block">Hierarchy Example Text</label>
                            <input
                              type="text"
                              value={editingTypography.hierarchy_example || ''}
                              onChange={(e) => setEditingTypography({ ...editingTypography, hierarchy_example: e.target.value })}
                              placeholder="e.g. Bold headings and clean reading copy."
                              className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                            />
                          </div>
                        </div>

                        {/* Rationale */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest block">Typography Rationale</label>
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              className="h-5 text-[9px] px-1 text-primary hover:bg-transparent hover:underline"
                              onClick={() => autoExplainTypography(editingTypography)}
                              disabled={isNamingTypography || !editingTypography.display || !editingTypography.body}
                            >
                              Auto-generate Rationale
                            </Button>
                          </div>
                          <textarea
                            value={isNamingTypography ? 'Generating brand typography rationale...' : (editingTypography.rationale || '')}
                            onChange={(e) => setEditingTypography({ ...editingTypography, rationale: e.target.value })}
                            placeholder={isNamingTypography ? 'Generating brand typography rationale...' : 'Why this pairing works for the brand...'}
                            disabled={isNamingTypography}
                            rows={3}
                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm disabled:opacity-70"
                          />
                        </div>

                        <CustomFontsSettings 
                          onSelectFont={(fontName, target, fontUrl) => {
                            setEditingTypography((prev: any) => ({
                              ...prev,
                              [target]: fontName,
                              [`${target}_url`]: fontUrl || prev?.[`${target}_url`],
                              custom_fonts: {
                                ...(prev?.custom_fonts || {}),
                                ...(fontUrl ? { [fontName]: fontUrl } : {}),
                              },
                              rationale: '',
                            }));
                            if (fontUrl) {
                              localStorage.setItem(`custom_font_${fontName}`, fontUrl);
                              loadFontInBrowser(fontName, fontUrl);
                            }
                            toast({ title: 'Font Applied', description: `Set "${fontName}" as ${target === 'display' ? 'Display / Headings' : 'Body / Reading'} font.` });
                          }}
                        />

                        {/* Actions: Save / Cancel */}
                        <div className="flex gap-2 justify-end pt-3 border-t border-border mt-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsEditingTypography(false)}
                            disabled={isNamingTypography}
                            className="text-xs h-8"
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={handleSaveTypography}
                            disabled={isNamingTypography}
                            className="text-xs h-8"
                          >
                            Save Typography
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                          <div className="space-y-1 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Display / Headings</p>
                            <p className="text-xl font-bold truncate" style={{ fontFamily: `"${typo.display}", sans-serif`, fontWeight: typo.display_weight ? parseInt(typo.display_weight) || 800 : 800 }}>{typo.display}</p>
                            <p className="text-[10px] text-muted-foreground">Weight: {typo.display_weight || 'Bold'}</p>
                          </div>
                          <div className="space-y-1 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Body / Reading</p>
                            <p className="text-lg truncate" style={{ fontFamily: `"${typo.body}", sans-serif`, fontWeight: typo.body_weight ? parseInt(typo.body_weight) || 400 : 400 }}>{typo.body}</p>
                            <p className="text-[10px] text-muted-foreground">Weight: {typo.body_weight || 'Regular'}</p>
                          </div>
                        </div>
                        {typo.tracking && (
                          <p className="text-[10px] text-muted-foreground mb-2"><strong className="text-foreground">Recommended Tracking:</strong> {typo.tracking}</p>
                        )}
                        {typo.hierarchy_example && (
                          <div className="p-4 rounded-md border border-border bg-muted/20 mb-3">
                            <h1 style={{ fontFamily: `"${typo.display}", sans-serif`, fontSize: '24px', margin: '0 0 8px', fontWeight: typo.display_weight ? parseInt(typo.display_weight) || 800 : 800 }}>{typo.hierarchy_example}</h1>
                            <p style={{ fontFamily: `"${typo.body}", sans-serif`, fontSize: '13px', margin: 0, lineHeight: 1.6, color: 'hsl(var(--foreground))' }}>This paragraph demonstrates how the body copy flows beneath the main heading. It shows the balance and contrast between the chosen typefaces.</p>
                          </div>
                        )}
                        {typo.rationale && (
                          <p className="text-[11px] text-muted-foreground leading-relaxed">{typo.rationale}</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardContent className="p-5 space-y-4">
                {meta.overall_score && (
                  <div className="flex items-center justify-between p-3 rounded-md border border-green-500/20 bg-green-500/5">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest font-bold text-green-600 dark:text-green-400">Logo Analysis Score</p>
                      <p className="text-[10px] text-muted-foreground">Source of truth applied</p>
                    </div>
                    <p className="text-2xl font-black text-green-600 dark:text-green-400">{meta.overall_score}</p>
                  </div>
                )}
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Generation & Analysis</p>
                <div className="flex flex-col gap-3">
                  {/* Generate Logo Image */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 w-full justify-start"
                    onClick={() => generateLogoImage(selectedConcept)}
                    disabled={generatingLogoFor === selectedConcept.id}
                  >
                    {generatingLogoFor === selectedConcept.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                    {generatingLogoFor === selectedConcept.id ? 'Generating...' : 'Generate Logo Image'}
                  </Button>

                  {/* Upload for Analysis */}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleLogoUpload(selectedConcept.id, file);
                      }}
                    />
                    <Button variant="outline" size="sm" className="gap-1.5 w-full justify-start pointer-events-none" asChild>
                      <span>
                        {uploadingFor === selectedConcept.id || analyzingLogo ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        {analyzingLogo ? 'Analyzing...' : 'Upload for Analysis'}
                      </span>
                    </Button>
                  </label>

                  {existingAnalysis && (
                    <Button variant="outline" size="sm" className="gap-1.5 w-full justify-start" onClick={() => setAnalysisResult(existingAnalysis)}>
                      <Eye className="h-4 w-4" /> View Analysis
                    </Button>
                  )}
                </div>

                {/* Generated Icons */}
                {meta.icons_url && (
                  <div className="pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2 flex items-center gap-1.5">
                      <Grid3X3 className="h-3.5 w-3.5" /> Brand Iconography
                    </p>
                    <div className="border border-border rounded-sm p-3 bg-muted/20">
                      <img
                        src={meta.icons_url}
                        alt="Brand icons"
                        className="w-full object-contain"
                      />
                    </div>
                  </div>
                )}
                
                <div className="pt-2">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Created</p>
                  <p className="text-xs text-muted-foreground">{new Date(selectedConcept.created_at).toLocaleDateString()}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Logo Systems & Variants</p>
                  <p className="text-[10px] text-muted-foreground">Upload variants to be included in brand guide generations.</p>
                </div>
                
                <div className="space-y-3">
                  {[
                    { key: 'primary', label: 'Primary', desc: 'Main logo with full design and tagline.' },
                    { key: 'secondary', label: 'Secondary', desc: 'Alternate layout for flexible usage.' },
                    { key: 'submark', label: 'Submarks', desc: 'Simplified symbol for smaller spaces.' },
                    { key: 'wordmark', label: 'Wordmark', desc: 'Text-only logo using brand font.' },
                    { key: 'stacked', label: 'Stacked', desc: 'Vertical version for tighter spaces.' },
                    { key: 'favicon', label: 'Favicon', desc: 'Tiny icon for browser tabs.' },
                  ].map(variant => (
                    <div key={variant.key} className="border border-border rounded-md p-3 space-y-2 bg-muted/10">
                      <div>
                        <p className="text-xs font-bold text-foreground">{variant.label}</p>
                        <p className="text-[10px] text-muted-foreground">{variant.desc}</p>
                      </div>
                      
                      {meta.variants?.[variant.key] ? (
                        <div className="flex items-center gap-2">
                          <div className="w-10 h-10 border border-border rounded-sm bg-white overflow-hidden flex items-center justify-center shrink-0">
                            <img src={meta.variants[variant.key]} alt={variant.label} className="w-full h-full object-contain p-1" />
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-7 text-[10px] px-2 text-destructive hover:bg-destructive/10"
                            onClick={async () => {
                              try {
                                const newVariants = { ...meta.variants };
                                delete newVariants[variant.key];
                                const newVectorData = { ...meta, variants: newVariants };
                                await supabase.from('design_concepts').update({ vector_data: newVectorData }).eq('id', selectedConcept.id);
                                setSelectedConcept({ ...selectedConcept, vector_data: newVectorData } as SavedConcept);
                                toast({ title: 'Variant Removed' });
                                await loadConcepts();
                              } catch (err: any) {
                                toast({ title: 'Error', description: err.message, variant: 'destructive' });
                              }
                            }}
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <label className="cursor-pointer w-full flex">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleVariantUpload(selectedConcept.id, variant.key, file);
                            }}
                          />
                          <Button variant="outline" size="sm" className="h-7 w-full text-[10px] pointer-events-none" asChild>
                            <span>
                              {uploadingVariant === `${selectedConcept.id}-${variant.key}` ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Upload className="h-3 w-3 mr-1" />
                              )}
                              Upload {variant.label}
                            </span>
                          </Button>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  function strategyLabel(s: StrategyOption) {
    if (s.name) return s.name;
    const parts: string[] = [];
    if (s.archetype_primary) parts.push(s.archetype_primary);
    if (s.archetype_secondary) parts.push(s.archetype_secondary);
    const archLabel = parts.length > 0 ? parts.join(' × ') : '';
    const visionSnippet = s.vision?.substring(0, 50) || '';
    if (archLabel && visionSnippet) return `${archLabel} — ${visionSnippet}`;
    return archLabel || visionSnippet || 'Untitled Strategy';
  };

  return (
    <div className="space-y-6">

      {/* Strategy Selector */}
      {strategies.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Target className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
              <div className="flex-1">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">
                  Generate concepts for strategy
                </p>
                <Select value={selectedStrategyId} onValueChange={handleStrategyChange}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select brand strategy..." />
                  </SelectTrigger>
                  <SelectContent>
                    {strategies.map(s => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">
                        {strategyLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {brandStrategy && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {brandStrategy.archetype_primary && (
                  <Badge variant="secondary" className="text-[9px]">{brandStrategy.archetype_primary}</Badge>
                )}
                {brandStrategy.archetype_secondary && (
                  <Badge variant="outline" className="text-[9px]">{brandStrategy.archetype_secondary}</Badge>
                )}
                {brandStrategy.audience && (
                  <span className="text-[9px] text-muted-foreground">→ {brandStrategy.audience?.substring(0, 50)}</span>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* When no strategy exists — proper empty state */}
      {strategies.length === 0 && (
        <EmptyState
          icon={Target}
          title="No brand strategy found"
          description="Design concepts are built on top of your brand strategy. Create your strategy first, then come back to generate your visual identity."
          action={{ label: 'Create Brand Strategy', onClick: () => onNavigate?.('strategy') }}
          note="Strategy → Visual Identity → Brand Guide → UI/UX"
        />
      )}

      {/* Generate Button — strategy exists, no concepts yet */}
      {!visuals && strategies.length > 0 && savedConcepts.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-4">
            <Sparkles className="h-10 w-10 text-muted-foreground" strokeWidth={1} />
            <div className="text-center space-y-1">
              <p className="text-sm font-bold">Ready to generate your visual identity?</p>
              <p className="text-xs text-muted-foreground max-w-[280px]">
                The AI will analyze your brand strategy to create logo concepts, a colour palette, and typography direction.
              </p>
            </div>
            <div className="flex gap-2 items-center flex-wrap justify-center">
              <Button onClick={generate} className="gap-2">
                <Sparkles className="h-4 w-4" />
                Generate Concepts
              </Button>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadNewLogo(file);
                  }}
                />
                <Button variant="outline" className="gap-2 pointer-events-none" asChild>
                  <span>
                    {analyzingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {analyzingLogo ? 'Analyzing...' : 'Upload Existing Logo'}
                  </span>
                </Button>
              </label>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generated Concepts (fresh generation) */}
      {visuals && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Logo Concepts
            </h3>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={generate} className="gap-1.5 text-xs">
                <Sparkles className="h-3 w-3" />
                Regenerate
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setVisuals(null)} className="text-xs">
                Close
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            {visuals.concepts.map((concept, idx) => (
              <Card 
                key={idx} 
                className="hover:border-foreground/50 transition-all cursor-pointer group"
                onClick={() => handleSelectFromFresh(concept.title)}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[9px]">{concept.logo_type}</Badge>
                      <span className="text-sm font-bold group-hover:text-primary transition-colors">{concept.title}</span>
                      <span className="text-[9px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity ml-auto">
                        Click to customize & edit colors
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{concept.description}</p>
                  </div>
                  <div className="border-t border-border pt-2 space-y-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Strategic Rationale</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{concept.rationale}</p>
                    </div>
                    {concept.visual_elements && (
                      <div>
                        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Visual Elements</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{concept.visual_elements}</p>
                      </div>
                    )}
                    {concept.psychological_impact && (
                      <div>
                        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Psychological Impact</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{concept.psychological_impact}</p>
                      </div>
                    )}
                    {concept.use_cases && (
                      <div>
                        <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Best Use Cases</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{concept.use_cases}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Color Palette */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <Palette className="h-4 w-4" strokeWidth={1.5} />
                Recommended Palette
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-5 gap-2">
                {visuals.palette.map((color, i) => (
                  <div key={i} className="flex flex-col items-center gap-1.5">
                    <div className="w-full aspect-square border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                    <span className="text-[8px] font-mono text-muted-foreground uppercase">{color.hex}</span>
                    <span className="text-[8px] text-muted-foreground text-center leading-tight">{color.role}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2 pt-2 border-t border-border">
                {visuals.palette.map((color, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <div className="w-3 h-3 shrink-0 mt-0.5 border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                    <div>
                      <span className="text-[9px] font-bold">{color.name}</span>
                      <p className="text-[9px] text-muted-foreground leading-relaxed">{(color as any).psychology || `${color.role} color`}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Typography */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <Type className="h-4 w-4" strokeWidth={1.5} />
                Typography Direction
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Display</p>
                  <p className="text-lg font-bold">{visuals.typography.display}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Body</p>
                  <p className="text-lg">{visuals.typography.body}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground border-t border-border pt-2">
                {visuals.typography.rationale}
              </p>
            </CardContent>
          </Card>
        </>
      )}

      {/* Saved Concepts grouped by batch */}
      {!visuals && batchGroups.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Saved Concepts
            </h3>
            <Button variant="outline" size="sm" onClick={generate} className="gap-1.5 text-xs">
              <Sparkles className="h-3 w-3" />
              Generate New
            </Button>
          </div>

          <div className="space-y-2">
            {batchGroups.map((group) => (
              <Card key={group.batchKey}>
                <CardContent className="p-0">
                   <button
                    onClick={() => toggleGroup(group.batchKey)}
                    className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors overflow-hidden"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="text-xs font-bold">{group.batchLabel}</span>
                      <Badge variant="secondary" className="text-[9px]">{group.concepts.length}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-muted-foreground hover:text-destructive mr-1"
                      onClick={(e) => deleteBatch(group.batchKey, group.concepts, e)}
                      disabled={deletingId === group.batchKey}
                    >
                      {deletingId === group.batchKey ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </Button>
                    {expandedGroups[group.batchKey] ? (
                      <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </button>
                  {expandedGroups[group.batchKey] && (
                    <div className="border-t border-border">
                      {group.concepts.map((c) => (
                         <div
                           key={c.id}
                           className="flex items-center px-3 py-2 hover:bg-muted/30 transition-colors border-b border-border last:border-0"
                         >
                           <button
                             onClick={() => setSelectedConcept(c)}
                             className="flex-1 min-w-0 text-left"
                           >
                             <div className="flex items-center gap-1.5 min-w-0">
                               {c.vector_data?.logo_type && (
                                 <Badge variant="outline" className="text-[8px] px-1 py-0 shrink-0">{c.vector_data.logo_type}</Badge>
                               )}
                               <p className="text-xs font-semibold truncate">{c.title}</p>
                               {c.image_url && <Badge variant="secondary" className="text-[7px] px-1 py-0 shrink-0">IMG</Badge>}
                               {c.status === 'selected' && (
                                 <Badge variant="secondary" className="bg-amber-500/10 text-amber-600 border border-amber-500/20 text-[7px] px-1 py-0 shrink-0 font-bold">
                                   PREFERRED
                                 </Badge>
                               )}
                             </div>
                             <p className="text-[10px] text-muted-foreground truncate">{c.description}</p>
                           </button>
                           <Button
                             variant="ghost"
                             size="sm"
                             className="h-7 px-1.5 shrink-0 ml-1"
                             onClick={(e) => { e.stopPropagation(); generateLogoImage(c); }}
                             disabled={generatingLogoFor === c.id}
                             title="Generate logo image"
                           >
                             {generatingLogoFor === c.id ? (
                               <Loader2 className="h-3 w-3 animate-spin" />
                             ) : (
                               <ImagePlus className="h-3 w-3" />
                             )}
                           </Button>
                           <label className="cursor-pointer ml-0.5" onClick={(e) => e.stopPropagation()}>
                             <input
                               type="file"
                               accept="image/*"
                               className="hidden"
                               onChange={(e) => {
                                 const file = e.target.files?.[0];
                                 if (file) {
                                   setSelectedConcept(c);
                                   handleLogoUpload(c.id, file);
                                 }
                               }}
                             />
                             <Button
                               variant="ghost"
                               size="sm"
                               className="h-7 px-1.5 shrink-0 pointer-events-none"
                               title="Upload logo for analysis"
                               asChild
                             >
                               <span>
                                 {uploadingFor === c.id || (analyzingLogo && selectedConcept?.id === c.id) ? (
                                   <Loader2 className="h-3 w-3 animate-spin" />
                                 ) : (
                                   <Upload className="h-3 w-3" />
                                 )}
                               </span>
                             </Button>
                           </label>
                         </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Next Step pill — when concepts exist */}
      {savedConcepts.length > 0 && onNavigate && (
        <div className="flex justify-end pt-2">
          <NextStepPill current="studio" onNavigate={onNavigate} />
        </div>
      )}
    </div>
  );
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
