import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { AuthForm } from '@/components/auth/AuthForm';

export default function AuthPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in, redirect to app
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        navigate('/app', { replace: true });
      }
    };
    checkUser();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        navigate('/app', { replace: true });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      {/* Background radial gradient decoration matching Phase 1 style */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10" />
      
      <div className="w-full px-4 sm:px-6 z-10 animate-fade-in-up">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-black tracking-tighter mb-2">Brandsagent</h1>
          <p className="text-sm text-muted-foreground tracking-widest uppercase">Intelligent Brand Strategy & Creation</p>
        </div>
        <AuthForm />
      </div>
    </div>
  );
}
