import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Eye, EyeOff, Check, Trash2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

const STORAGE_KEY = 'brand_ai_provider_config';

interface ProviderConfig {
  enabled: boolean;
  provider: string;
  apiKey: string;
  model: string;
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
      { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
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
};

const PROVIDER_ENDPOINTS: Record<string, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  google: 'https://generativelanguage.googleapis.com/v1beta/models',
  anthropic: 'https://api.anthropic.com/v1/messages',
};

function getDefaultConfig(): ProviderConfig {
  return { enabled: false, provider: 'openai', apiKey: '', model: '' };
}

function loadConfig(): ProviderConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return getDefaultConfig();
}

function saveConfig(config: ProviderConfig) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function getAIProviderConfig(): ProviderConfig | null {
  const config = loadConfig();
  if (!config.enabled || !config.apiKey || !config.model) return null;
  return config;
}

export function getProviderEndpoint(provider: string): string {
  return PROVIDER_ENDPOINTS[provider] || '';
}

export function AIProviderSettings() {
  const [config, setConfig] = useState<ProviderConfig>(getDefaultConfig);
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);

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
    toast.success(config.enabled ? 'Custom AI provider saved' : 'Using default Lovable AI');
    setTimeout(() => setSaved(false), 2000);
  };

  const handleClear = () => {
    const cleared = getDefaultConfig();
    setConfig(cleared);
    saveConfig(cleared);
    toast.success('Custom provider cleared, using Lovable AI');
  };

  const handleProviderChange = (provider: string) => {
    setConfig(prev => ({ ...prev, provider, model: '' }));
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
            onCheckedChange={(enabled) => setConfig(prev => ({ ...prev, enabled }))}
          />
        </div>

        {config.enabled && (
          <>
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
                  onChange={(e) => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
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
              <Select value={config.model} onValueChange={(model) => setConfig(prev => ({ ...prev, model }))}>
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
              <div className="rounded-md bg-muted/50 p-3 text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px]">{PROVIDERS[config.provider]?.label}</Badge>
                  <Badge variant="outline" className="text-[10px]">{config.model}</Badge>
                </div>
                <p className="text-muted-foreground">Key: {maskedKey}</p>
              </div>
            )}
          </>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <Button onClick={handleSave} size="sm" className="gap-1.5">
            {saved ? <Check className="h-3.5 w-3.5" /> : null}
            {saved ? 'Saved' : 'Save'}
          </Button>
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
