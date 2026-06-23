import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Eye, EyeOff, Check, Trash2, ShieldCheck, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

const STORAGE_KEY = 'brand_ai_provider_config';

export interface ProviderConfig {
  enabled: boolean;
  provider: string;
  apiKey: string;
  model: string;
  /** When true, custom provider is only used if Lovable AI fails (credits/rate limit). */
  fallbackOnly?: boolean;
}

const PROVIDERS: Record<string, { label: string; models: { value: string; label: string }[] }> = {
  openai: {
    label: 'OpenAI',
    models: [
      { value: 'gpt-4o', label: 'GPT-4o' },
      { value: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
      { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' },
    ],
  },
  google: {
    label: 'Google (Gemini)',
    models: [
      { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
      { value: 'gemini-3.1-flash-tts', label: 'Gemini 3.1 Flash TTS' },
      { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite' },
      { value: 'gemini-3-flash', label: 'Gemini 3 Flash' },
      { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { value: 'gemini-2.5-flash-preview-tts', label: 'Gemini 2.5 Flash Preview TTS' },
      { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
      { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
    ],
  },
  anthropic: {
    label: 'Anthropic (Claude)',
    models: [
      { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
      { value: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
      { value: 'claude-3-haiku-20240307', label: 'Claude 3 Haiku' },
    ],
  },
  alibaba: {
    label: 'Alibaba (Qwen)',
    models: [
      { value: 'qwen-max', label: 'Qwen Max' },
      { value: 'qwen3-max', label: 'Qwen3 Max' },
      { value: 'qwen3.7-plus', label: 'Qwen3.7 Plus' },
      { value: 'qwen3.5-plus-2026-02-15', label: 'Qwen3.5 Plus (2026-02-15)' },
      { value: 'qwen-plus-2025-07-28', label: 'Qwen Plus (2025-07-28)' },
      { value: 'qwen3-vl-235b-a22b-thinking', label: 'Qwen3 VL Thinking (235B)' },
      { value: 'qwen-vl-ocr-2025-11-20', label: 'Qwen VL OCR (2025-11-20)' },
      { value: 'qwen3.5-122b-a10b', label: 'Qwen3.5 122B' },
      { value: 'qwen-mt-flash', label: 'Qwen MT Flash' },
      { value: 'qwen-plus', label: 'Qwen Plus (Standard)' },
      { value: 'qwen-turbo', label: 'Qwen Turbo' },
      { value: 'qwen-vl-max', label: 'Qwen VL Max' },
    ],
  },
};

function getDefaultConfig(): ProviderConfig {
  return { enabled: false, provider: 'openai', apiKey: '', model: '', fallbackOnly: false };
}

function loadConfig(): ProviderConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return { ...getDefaultConfig(), ...JSON.parse(stored) };
  } catch {}
  return getDefaultConfig();
}

function saveConfig(config: ProviderConfig) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

/** Returns the custom provider config if enabled (regardless of fallback mode). */
export function getAIProviderConfig(): ProviderConfig | null {
  const config = loadConfig();
  if (!config.enabled || !config.apiKey || !config.model) return null;
  return config;
}

/**
 * Returns the customProvider body params to pass to edge functions on the FIRST attempt.
 * Returns null when:
 *  - custom provider is disabled, OR
 *  - custom provider is set to "fallback only" (caller should retry with getFallbackProviderParams).
 */
export function getCustomProviderParams(): Record<string, any> | null {
  const config = getAIProviderConfig();
  if (!config) return null;
  if (config.fallbackOnly) return null;
  return {
    customProvider: {
      provider: config.provider,
      apiKey: config.apiKey,
      model: config.model,
    },
  };
}

/**
 * Returns the customProvider body params to use as a FALLBACK after Lovable AI fails.
 * Returns null when no usable custom provider is configured.
 */
export function getFallbackProviderParams(): Record<string, any> | null {
  const config = getAIProviderConfig();
  if (!config) return null;
  return {
    customProvider: {
      provider: config.provider,
      apiKey: config.apiKey,
      model: config.model,
    },
  };
}

export function AIProviderSettings() {
  const [config, setConfig] = useState<ProviderConfig>(getDefaultConfig);
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'fail' | null>(null);

  useEffect(() => {
    setConfig(loadConfig());
  }, []);

  const providerModels = PROVIDERS[config.provider]?.models || [];

  const handleSave = () => {
    if (config.enabled && !config.apiKey) {
      toast.error('Please enter an API key');
      return;
    }
    if (config.enabled && !config.model) {
      toast.error('Please select a model');
      return;
    }
    saveConfig(config);
    setSaved(true);
    setTestResult(null);
    toast.success(config.enabled ? 'Custom AI provider saved' : 'Using default Lovable AI');
    setTimeout(() => setSaved(false), 2000);
  };

  const handleClear = () => {
    const cleared = getDefaultConfig();
    setConfig(cleared);
    saveConfig(cleared);
    setTestResult(null);
    toast.success('Custom provider cleared, using Lovable AI');
  };

  const handleProviderChange = (provider: string) => {
    setConfig(prev => ({ ...prev, provider, model: '' }));
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    if (!config.apiKey || !config.model) {
      toast.error('Please enter an API key and select a model first');
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('test-ai-connection', {
        body: { provider: config.provider, apiKey: config.apiKey, model: config.model },
      });
      if (error) throw error;
      if (data?.success) {
        setTestResult('success');
        toast.success('Connection successful! Your API key is valid.');
      } else {
        setTestResult('fail');
        toast.error(data?.error || 'Connection failed. Check your API key.');
      }
    } catch (err: any) {
      setTestResult('fail');
      toast.error(err.message || 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const maskedKey = config.apiKey
    ? config.apiKey.slice(0, 4) + '•'.repeat(Math.max(0, config.apiKey.length - 8)) + config.apiKey.slice(-4)
    : '';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">AI Provider</CardTitle>
        </div>
        <CardDescription>
          Optionally use your own API key instead of Lovable AI. Keys are stored locally in your browser only — never sent to our servers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Toggle */}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">Use custom AI provider</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              {config.enabled ? 'Using your own API key' : 'Using Lovable AI (default)'}
            </p>
          </div>
          <Switch
            checked={config.enabled}
            onCheckedChange={(enabled) => { setConfig(prev => ({ ...prev, enabled })); setTestResult(null); }}
          />
        </div>

        {config.enabled && (
          <>
            {/* Fallback-only toggle */}
            <div className="flex items-center justify-between rounded-md border border-border p-3">
              <div className="pr-4">
                <Label className="text-sm font-medium">Use only as fallback</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Try Lovable AI first. Switch to your key only if Lovable AI fails (credits exhausted or rate-limited).
                </p>
              </div>
              <Switch
                checked={!!config.fallbackOnly}
                onCheckedChange={(fallbackOnly) => { setConfig(prev => ({ ...prev, fallbackOnly })); setTestResult(null); }}
              />
            </div>

            {/* Provider */}
            <div className="space-y-2">
              <Label>Provider</Label>
              <Select value={config.provider} onValueChange={handleProviderChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PROVIDERS).map(([key, { label }]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>


            {/* API Key */}
            <div className="space-y-2">
              <Label>API Key</Label>
              <div className="relative">
                <Input
                  type={showKey ? 'text' : 'password'}
                  value={config.apiKey}
                  onChange={(e) => { setConfig(prev => ({ ...prev, apiKey: e.target.value })); setTestResult(null); }}
                  placeholder={`Enter your ${PROVIDERS[config.provider]?.label} API key`}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                Stored in browser localStorage only — never leaves your device
              </p>
            </div>

            {/* Model */}
            <div className="space-y-2">
              <Label>Model</Label>
              <Select value={config.model} onValueChange={(model) => { setConfig(prev => ({ ...prev, model })); setTestResult(null); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {providerModels.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Current status */}
            {config.apiKey && config.model && (
              <div className="rounded-md bg-muted/50 p-3 text-xs space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px]">{PROVIDERS[config.provider]?.label}</Badge>
                  <Badge variant="outline" className="text-[10px]">{config.model}</Badge>
                  {testResult === 'success' && <Badge className="text-[10px] bg-green-600">✓ Connected</Badge>}
                  {testResult === 'fail' && <Badge variant="destructive" className="text-[10px]">✗ Failed</Badge>}
                </div>
                <p className="text-muted-foreground">Key: {maskedKey}</p>
              </div>
            )}
          </>
        )}

        {/* Actions */}
        <div className="flex gap-2 flex-wrap">
          <Button onClick={handleSave} size="sm" className="gap-1.5">
            {saved ? <Check className="h-3.5 w-3.5" /> : null}
            {saved ? 'Saved' : 'Save'}
          </Button>
          {config.enabled && config.apiKey && config.model && (
            <Button onClick={handleTestConnection} size="sm" variant="outline" className="gap-1.5" disabled={testing}>
              {testing ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Testing...</>
              ) : testResult === 'success' ? (
                <><Wifi className="h-3.5 w-3.5" /> Connected</>
              ) : testResult === 'fail' ? (
                <><WifiOff className="h-3.5 w-3.5" /> Retry</>
              ) : (
                <><Wifi className="h-3.5 w-3.5" /> Test Connection</>
              )}
            </Button>
          )}
          {config.enabled && config.apiKey && (
            <Button onClick={handleClear} size="sm" variant="outline" className="gap-1.5">
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
