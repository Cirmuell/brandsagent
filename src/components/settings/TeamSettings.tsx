import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Users, UserPlus, Loader2, Mail, Copy, CheckCircle2, Clock } from 'lucide-react';

interface OrgMember {
  org_id: string;
  user_id: string;
  role: string;
  email?: string; // in a real app, we'd join auth.users to get the email, but we'll mock it for now
}

export function TeamSettings() {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchTeamData();
  }, []);

  const fetchTeamData = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch orgs the user belongs to
      const { data: myOrgs } = await supabase
        .from('organizations')
        .select('*, organization_members(role)')
        .order('created_at', { ascending: true });

      if (myOrgs && myOrgs.length > 0) {
        setOrgs(myOrgs);
        // Fetch members of the first org for simplicity
        const mainOrgId = myOrgs[0].id;
        const { data: mems } = await supabase
          .from('organization_members')
          .select('*')
          .eq('org_id', mainOrgId);
        
        if (mems) {
          // Mocking emails since auth.users isn't easily joinable without a security definer function
          const mockMems = mems.map(m => ({
            ...m,
            email: m.user_id === user.id ? user.email : `user_${m.user_id.substring(0,4)}@example.com`
          }));
          setMembers(mockMems);
        }

        // Fetch pending invites
        const { data: invs } = await supabase
          .from('team_invitations')
          .select('*')
          .eq('org_id', mainOrgId)
          .eq('status', 'pending');
        if (invs) setInvites(invs);

      } else {
        // If we reach here, the user somehow bypassed onboarding or was removed from all orgs.
        setOrgs([]);
        setMembers([]);
      }
    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Failed to load team data.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim() || !orgs[0]) return;
    setInviting(true);
    setGeneratedLink('');
    setCopied(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      // Insert invite
      const { data: inviteData, error: inviteErr } = await supabase
        .from('team_invitations')
        .insert({
          org_id: orgs[0].id,
          email: inviteEmail.trim(),
          invited_by: user.id
        })
        .select()
        .single();

      if (inviteErr) throw inviteErr;

      const inviteLink = `${window.location.origin}/invite?token=${inviteData.token}`;
      setGeneratedLink(inviteLink);
      setInvites([...invites, inviteData]);

      // Call Edge Function
      const { data: fnData, error: fnErr } = await supabase.functions.invoke('send-invite-email', {
        body: {
          email: inviteEmail.trim(),
          inviteLink: inviteLink,
          orgName: orgs[0].name,
          inviterName: user.user_metadata?.full_name || 'A team member'
        }
      });

      if (fnErr || (fnData && fnData.success === false)) {
        const reason = fnData?.error || fnErr?.message || 'Unknown error';
        console.warn("Invite email failed:", reason);
        toast({
          title: 'Invite Created — email not sent',
          description: reason + ' You can copy the link and share it manually.',
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Invite Sent', description: `An invitation has been emailed to ${inviteEmail}.` });
      }
      
      setInviteEmail('');
    } catch (e: any) {
      toast({ title: 'Invite Failed', description: e.message, variant: 'destructive' });
    } finally {
      setInviting(false);
    }
  };

  const copyLink = async () => {
    if (!generatedLink) return;
    await navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    toast({ title: 'Link Copied', description: 'Invite link copied to clipboard.' });
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const currentOrg = orgs[0];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Team & Agency</CardTitle>
        </div>
        <CardDescription>
          Manage your organization members and collaboration settings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {currentOrg ? (
          <>
            <div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Organization Name</Label>
              <p className="text-sm font-medium mt-1">{currentOrg.name}</p>
            </div>

            <div className="space-y-4">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Team Members</Label>
              <div className="border border-border rounded-md overflow-hidden">
                {members.map((m, i) => (
                  <div key={i} className="flex items-center justify-between p-3 border-b border-border last:border-0 bg-background text-sm">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center font-bold text-xs uppercase">
                        {m.email?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <p className="font-medium">{m.email}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{m.role}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-border">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Invite New Member</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    type="email" 
                    placeholder="colleague@agency.com" 
                    className="pl-9"
                    value={inviteEmail}
                    onChange={e => setInviteEmail(e.target.value)}
                  />
                </div>
                <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()} className="gap-2 shrink-0">
                  {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Invite
                </Button>
              </div>

              {generatedLink && (
                <div className="mt-4 p-4 bg-muted/50 rounded-lg border border-border animate-in fade-in zoom-in-95 duration-200">
                  <Label className="text-xs font-bold text-primary mb-2 block">Invite Link Generated</Label>
                  <div className="flex gap-2">
                    <Input readOnly value={generatedLink} className="bg-background text-xs font-mono" />
                    <Button variant="secondary" onClick={copyLink} className="shrink-0 gap-2">
                      {copied ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2">
                    An email was dispatched via Resend. If you haven't configured your Resend API Key yet, you can securely copy and share this link manually.
                  </p>
                </div>
              )}
            </div>

            {invites.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-border">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Pending Invites</Label>
                <div className="border border-border rounded-md overflow-hidden">
                  {invites.map((inv, i) => (
                    <div key={i} className="flex items-center justify-between p-3 border-b border-border last:border-0 bg-background text-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-muted/50 flex items-center justify-center font-bold text-xs uppercase border border-dashed border-muted-foreground/30">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium">{inv.email}</p>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Pending Acceptance</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No organization found.</p>
        )}
      </CardContent>
    </Card>
  );
}
