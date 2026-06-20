import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { Send, Loader2, Bot, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getCustomProviderParams } from '@/components/settings/AIProviderSettings';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface BrandChatProps {
  projectId: string;
  strategyId?: string | null;
}

/** Minimal markdown renderer: bold, italic, bullet lists, numbered lists, headers */
function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n');

  const parseLine = (text: string, key: number) => {
    // Convert **bold**, *italic*, and `code` inline
    const parts: React.ReactNode[] = [];
    const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
    let last = 0;
    let match;
    let i = 0;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > last) parts.push(text.slice(last, match.index));
      if (match[2]) parts.push(<strong key={i++}>{match[2]}</strong>);
      else if (match[3]) parts.push(<em key={i++}>{match[3]}</em>);
      else if (match[4]) parts.push(<code key={i++} className="bg-muted px-0.5 rounded text-[10px] font-mono">{match[4]}</code>);
      last = match.index + match[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return <span key={key}>{parts}</span>;
  };

  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // H3
    if (line.startsWith('### ')) {
      nodes.push(<p key={i} className="text-xs font-bold mt-2 mb-0.5">{line.slice(4)}</p>);
    }
    // H2
    else if (line.startsWith('## ')) {
      nodes.push(<p key={i} className="text-xs font-extrabold mt-2 mb-0.5 uppercase tracking-wide">{line.slice(3)}</p>);
    }
    // Bullet list item
    else if (/^[-*•]\s/.test(line)) {
      nodes.push(
        <div key={i} className="flex gap-1.5 my-0.5">
          <span className="mt-0.5 text-muted-foreground">•</span>
          <span>{parseLine(line.slice(2).trim(), i)}</span>
        </div>
      );
    }
    // Numbered list item
    else if (/^\d+\.\s/.test(line)) {
      const numMatch = line.match(/^(\d+)\.\s/);
      const num = numMatch?.[1] || '';
      nodes.push(
        <div key={i} className="flex gap-1.5 my-0.5">
          <span className="text-muted-foreground shrink-0">{num}.</span>
          <span>{parseLine(line.replace(/^\d+\.\s/, ''), i)}</span>
        </div>
      );
    }
    // Empty line → small gap
    else if (line.trim() === '') {
      nodes.push(<div key={i} className="h-1" />);
    }
    // Normal paragraph line
    else {
      nodes.push(<p key={i} className="my-0.5">{parseLine(line, i)}</p>);
    }
    i++;
  }

  return <div className="text-xs leading-relaxed space-y-0">{nodes}</div>;
}

export function BrandChat({ projectId, strategyId }: BrandChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { role: 'user', content: text };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput('');
    setLoading(true);

    try {
      const customProvider = getCustomProviderParams();
      const { data, error } = await supabase.functions.invoke('refine-brand', {
        body: { projectId, strategyId, messages: updated, ...(customProvider || {}) },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (e: any) {
      console.error('Chat error:', e);
      toast({ title: 'Chat Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Brand Refinement Chat
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          Discuss and iterate on your brand identity with AI
        </p>
      </div>

      <Card className="overflow-hidden">
        <div ref={scrollRef} className="h-[320px] md:h-[400px] lg:h-[480px] overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-2">
              <Bot className="h-8 w-8 text-muted-foreground" strokeWidth={1} />
              <p className="text-xs text-muted-foreground max-w-[240px]">
                Ask questions about your brand strategy, request changes to positioning, or explore new directions.
              </p>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted mt-0.5">
                  <Bot className="h-3 w-3" />
                </div>
              )}
              <div className={`max-w-[85%] rounded-lg px-3 py-2 ${
                msg.role === 'user'
                  ? 'bg-foreground text-background text-xs leading-relaxed'
                  : 'bg-muted text-foreground'
              }`}>
                {msg.role === 'assistant'
                  ? <MarkdownContent content={msg.content} />
                  : msg.content
                }
              </div>
              {msg.role === 'user' && (
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground mt-0.5">
                  <User className="h-3 w-3 text-background" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-2 items-center">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                <Bot className="h-3 w-3" />
              </div>
              <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
        <CardContent className="border-t border-border p-3">
          <div className="flex items-end gap-2">
            <Textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your brand strategy..."
              className="flex-1 min-h-[40px] max-h-[80px] text-xs resize-none"
              rows={1}
            />
            <Button size="icon" onClick={send} disabled={loading || !input.trim()} className="shrink-0 h-9 w-9">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
