import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

export default function Onboarding() {
  const [fullName, setFullName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const checkStatus = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/auth');
        return;
      }

      // Check if they already have an organization
      const { data: members, error } = await supabase
        .from('organization_members')
        .select('org_id')
        .eq('user_id', session.user.id);

      if (members && members.length > 0) {
        // Already onboarded
        navigate('/app');
        return;
      }
      setInitLoading(false);
    };
    checkStatus();
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !workspaceName.trim()) {
      toast({ title: 'Error', description: 'Please fill in all fields.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      // 1. Update Profile Full Name
      const { error: profileErr } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim() })
        .eq('id', user.id);
      
      if (profileErr) throw profileErr;

      // 2. Create Organization (generate ID client-side to avoid RLS SELECT trap)
      const newOrgId = crypto.randomUUID();
      const { error: orgErr } = await supabase
        .from('organizations')
        .insert({ id: newOrgId, name: workspaceName.trim() });

      if (orgErr) {
        // 23505 is the PostgreSQL error code for unique violation
        if (orgErr.code === '23505') {
          throw new Error('This Workspace / Agency Name is already taken. Please choose another one.');
        }
        throw orgErr;
      }

      // 3. Add user as Owner
      const { error: memErr } = await supabase
        .from('organization_members')
        .insert({
          org_id: newOrgId,
          user_id: user.id,
          role: 'owner'
        });
      
      if (memErr) throw memErr;

      toast({ title: 'Welcome aboard!', description: 'Your account has been set up successfully.' });
      // Force a hard reload to reset the ProtectedRoute state cleanly
      window.location.href = '/app';
      
    } catch (err: any) {
      console.error(err);
      toast({ title: 'Setup Failed', description: err.message || 'An error occurred during setup.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  if (initLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10" />
      
      <div className="w-full px-4 sm:px-6 z-10 animate-fade-in-up">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-black tracking-tighter mb-2">Welcome to Brandsagent</h1>
          <p className="text-sm text-muted-foreground tracking-widest uppercase">Let's set up your account</p>
        </div>

        <Card className="w-full max-w-md mx-auto border-border bg-background/50 backdrop-blur-sm shadow-xl">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-xl font-bold tracking-tight">
              Create your Workspace
            </CardTitle>
            <CardDescription>
              We just need a couple details to get you started.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2 text-left">
                <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your Full Name</Label>
                <Input 
                  id="fullName" 
                  placeholder="Jane Doe" 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={loading}
                  required 
                />
              </div>
              <div className="space-y-2 text-left">
                <Label htmlFor="workspaceName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Workspace / Agency Name</Label>
                <Input 
                  id="workspaceName" 
                  placeholder="Acme Agency" 
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  disabled={loading}
                  required 
                />
                <p className="text-[10px] text-muted-foreground mt-1">This will be the name of your team's primary environment.</p>
              </div>
              <Button className="w-full font-bold" type="submit" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Complete Setup
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
