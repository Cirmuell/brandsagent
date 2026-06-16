import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Building } from 'lucide-react';

export default function AcceptInvite() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [details, setDetails] = useState<{ org_name: string; inviter_email: string } | null>(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!token) {
      setError("Invalid or missing invitation link.");
      setLoading(false);
      return;
    }

    const fetchDetails = async () => {
      try {
        const { data, error: rpcErr } = await supabase.rpc('get_invite_details', { invite_token: token });
        if (rpcErr) throw rpcErr;
        
        if (data && data.length > 0) {
          setDetails(data[0]);
        } else {
          setError("This invitation is invalid or has already been accepted.");
        }
      } catch (err: any) {
        console.error("Invite fetch error:", err);
        setError("Could not load invitation details.");
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [token]);

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        // Store token in local storage and redirect to auth
        localStorage.setItem('pending_invite_token', token);
        toast({ title: 'Sign in required', description: 'Please create an account or log in to accept the invitation.' });
        navigate('/auth');
        return;
      }

      // If logged in, accept immediately
      const { error: acceptErr } = await supabase.rpc('accept_team_invite', { invite_token: token });
      if (acceptErr) throw acceptErr;

      toast({ title: 'Invitation Accepted!', description: `You have successfully joined ${details?.org_name}.` });
      
      // Clear token if it existed in storage
      localStorage.removeItem('pending_invite_token');
      
      // Force reload to cleanly reset ProtectedRoute state
      window.location.href = '/';

    } catch (err: any) {
      toast({ title: 'Acceptance Failed', description: err.message, variant: 'destructive' });
      setAccepting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden p-4">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10" />
      
      <Card className="w-full max-w-md mx-auto border-border bg-background/50 backdrop-blur-sm shadow-xl">
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Building className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl font-black tracking-tight">
            Team Invitation
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-6">
          {error ? (
            <div className="space-y-4">
              <div className="p-4 bg-destructive/10 text-destructive rounded-md text-sm font-medium">
                {error}
              </div>
              <Button variant="outline" className="w-full" onClick={() => navigate('/')}>
                Go to Homepage
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              <CardDescription className="text-base text-foreground">
                <span className="font-bold">{details?.inviter_email || 'Someone'}</span> has invited you to collaborate on their workspace:
              </CardDescription>
              <div className="p-4 bg-muted/50 rounded-lg border border-border">
                <p className="text-lg font-black tracking-tighter">{details?.org_name}</p>
              </div>
              <Button className="w-full font-bold h-12 text-md" onClick={handleAccept} disabled={accepting}>
                {accepting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                Accept Invitation
              </Button>
              <p className="text-[10px] text-muted-foreground">
                By accepting, you will be added to this workspace. If you don't have an account, you'll be prompted to create one first.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
