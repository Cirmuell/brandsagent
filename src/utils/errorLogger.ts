import { supabase } from '@/integrations/supabase/client';

export async function logSystemError(action: string, error: any, metadata: Record<string, any> = {}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const errorMessage = error?.message || String(error);
    const stackTrace = error?.stack || null;
    
    const { error: insertErr } = await supabase.from('system_error_logs' as any).insert({
      user_id: user?.id || null,
      action,
      error_message: errorMessage,
      stack_trace: stackTrace,
      metadata: {
        ...metadata,
        url: typeof window !== 'undefined' ? window.location.href : 'unknown',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      },
    });
    
    if (insertErr) {
      console.error('Failed to insert error log to Supabase:', insertErr);
    }
  } catch (err) {
    console.error('Failed to log system error:', err);
  }
}
