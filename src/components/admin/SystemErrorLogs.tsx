import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Trash2, RefreshCw, AlertCircle, ChevronDown, ChevronUp, Search, Calendar, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ErrorLog {
  id: string;
  user_id: string | null;
  action: string;
  error_message: string;
  stack_trace: string | null;
  metadata: any;
  created_at: string;
  profiles?: {
    email?: string;
  } | null;
}

export function SystemErrorLogs() {
  const [logs, setLogs] = useState<ErrorLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [actionsList, setActionsList] = useState<string[]>([]);
  const { toast } = useToast();

  const fetchLogs = async () => {
    setLoading(true);
    try {
      // Fetch error logs with user profile email if available
      const { data, error } = await supabase
        .from('system_error_logs' as any)
        .select(`
          id,
          user_id,
          action,
          error_message,
          stack_trace,
          metadata,
          created_at
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const parsedLogs = ((data || []) as unknown) as ErrorLog[];
      setLogs(parsedLogs);

      // Extract unique actions for the filter dropdown
      const uniqueActions = Array.from(new Set(parsedLogs.map(l => l.action)));
      setActionsList(uniqueActions);
    } catch (err: any) {
      console.error('Failed to fetch logs:', err);
      toast({ title: 'Fetch Failed', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleClearLogs = async () => {
    if (!window.confirm('Are you sure you want to clear all error logs?')) return;
    try {
      const { error } = await supabase
        .from('system_error_logs' as any)
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // delete all

      if (error) throw error;
      toast({ title: 'Logs Cleared', description: 'All system error logs have been deleted.' });
      setLogs([]);
      setActionsList([]);
      setExpandedLogId(null);
    } catch (err: any) {
      toast({ title: 'Clear Failed', description: err.message, variant: 'destructive' });
    }
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.error_message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.stack_trace?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;

    return matchesSearch && matchesAction;
  });

  const toggleExpand = (id: string) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-lg font-black tracking-tight flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-destructive" />
            System Debug & Error Logs
          </CardTitle>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">
            Real-time diagnostic records from Edge Functions and UI
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchLogs} disabled={loading} className="h-8 gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="destructive" size="sm" onClick={handleClearLogs} disabled={loading || logs.length === 0} className="h-8 gap-1.5 text-xs">
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-6 space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search error messages, actions, stack traces..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 text-xs h-9"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="flex h-9 w-full sm:w-[200px] items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-xs ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="all">All Actions ({logs.length})</option>
            {actionsList.map(act => (
              <option key={act} value={act}>{act}</option>
            ))}
          </select>
        </div>

        {/* Logs Table / List */}
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-border rounded-md">
            <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-bold text-muted-foreground">No error logs found</p>
            <p className="text-xs text-muted-foreground/60">System is running cleanly without recorded failures.</p>
          </div>
        ) : (
          <div className="border border-border rounded-md overflow-hidden divide-y divide-border">
            {filteredLogs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              const hasStack = !!log.stack_trace;
              const hasMetadata = log.metadata && Object.keys(log.metadata).length > 0;
              const dateObj = new Date(log.created_at);

              return (
                <div key={log.id} className={`transition-colors ${isExpanded ? 'bg-muted/10' : 'hover:bg-muted/5'}`}>
                  {/* Row Summary */}
                  <div 
                    onClick={() => toggleExpand(log.id)}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 cursor-pointer gap-3 text-xs"
                  >
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-[9px] uppercase font-mono tracking-tight bg-background shrink-0">
                          {log.action}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {dateObj.toLocaleDateString()} {dateObj.toLocaleTimeString()}
                        </span>
                        {log.user_id && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <User className="h-3 w-3" />
                            UID: {log.user_id.slice(0, 8)}…
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-foreground break-all line-clamp-2 leading-relaxed">
                        {log.error_message}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center self-end sm:self-center">
                      {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </div>
                  </div>

                  {/* Expanded Detail Panel */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-1 border-t border-border/40 bg-muted/20 space-y-3">
                      {/* Metadata JSON */}
                      {hasMetadata && (
                        <div>
                          <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Context Metadata</p>
                          <pre className="text-[10px] font-mono p-3 bg-background border border-border rounded overflow-x-auto text-foreground max-h-40 leading-normal">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </div>
                      )}

                      {/* Stack Trace */}
                      {hasStack ? (
                        <div>
                          <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Stack Trace</p>
                          <pre className="text-[10px] font-mono p-3 bg-background border border-border rounded overflow-x-auto text-destructive max-h-60 leading-normal whitespace-pre">
                            {log.stack_trace}
                          </pre>
                        </div>
                      ) : (
                        <p className="text-[10px] text-muted-foreground italic">No stack trace available for this record.</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
