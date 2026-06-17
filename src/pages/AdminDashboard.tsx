import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AIProviderSettings } from '@/components/settings/AIProviderSettings';
import { TrainingUpload } from '@/components/training/TrainingUpload';
import { SampleTrainer } from '@/components/guide/SampleTrainer';
import { LogoTrainingUpload } from '@/components/training/LogoTrainingUpload';
import { SystemErrorLogs } from '@/components/admin/SystemErrorLogs';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate('/auth', { replace: true });
          return;
        }

        const { data: hasAdminRole, error: roleErr } = await supabase
          .rpc('has_role', { _user_id: user.id, _role: 'admin' });

        if (roleErr) console.error("Role check error:", roleErr);

        if (hasAdminRole || user.email === 'sundaemore@gmail.com') {
          setIsAdmin(true);
        } else {
          // Redirect non-admins back to app
          navigate('/', { replace: true });
        }
      } catch (e) {
        console.error(e);
        navigate('/', { replace: true });
      } finally {
        setLoading(false);
      }
    };
    checkAdmin();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAdmin) return null; // Component unmounts via redirect

  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            <span className="font-bold tracking-tight">SaaS Admin Dashboard</span>
          </div>
        </div>
      </header>

      <main className="container max-w-4xl py-10 space-y-12">
        <div className="animate-fade-in-up">
          <h1 className="text-3xl font-black tracking-tighter mb-2">System Configuration</h1>
          <p className="text-sm text-muted-foreground tracking-widest uppercase">
            Manage global AI providers & Knowledge Base
          </p>
        </div>

        <div className="animate-fade-in-up animate-stagger-1" style={{ animationFillMode: 'forwards' }}>
          <AIProviderSettings />
        </div>

        <div className="border-t border-border pt-12 animate-fade-in-up animate-stagger-2" style={{ animationFillMode: 'forwards' }}>
          <div className="mb-6">
            <h3 className="text-xl font-bold tracking-tight mb-1">Global Training Center</h3>
            <p className="text-sm text-muted-foreground">
              Feed the AI with sample brand guides to improve default generation quality for all users.
            </p>
          </div>
          <SampleTrainer />
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h4 className="text-sm font-bold tracking-tight mb-4 uppercase text-muted-foreground">Studio Logo AI Training Brain</h4>
              <LogoTrainingUpload />
            </div>
            <div>
              <h4 className="text-sm font-bold tracking-tight mb-4 uppercase text-muted-foreground">General Brand Strategy Knowledge</h4>
              <TrainingUpload />
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-12 animate-fade-in-up animate-stagger-3" style={{ animationFillMode: 'forwards' }}>
          <SystemErrorLogs />
        </div>
      </main>
    </div>
  );
}
