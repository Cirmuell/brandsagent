import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

import Index from "./pages/Index";
import AuthPage from "./pages/Auth";
import LandingPage from "./pages/Landing";
import AdminDashboard from "./pages/AdminDashboard";
import Onboarding from "./pages/Onboarding";
import AcceptInvite from "./pages/AcceptInvite";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// A simple wrapper to protect routes
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    let isMounted = true;
    
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session && isMounted) {
        setSession(session);
        // First, check if there's a pending invite in local storage
        const pendingInvite = localStorage.getItem('pending_invite_token');
        if (pendingInvite) {
          try {
            await supabase.rpc('accept_team_invite', { invite_token: pendingInvite });
            localStorage.removeItem('pending_invite_token');
            // If accepted, force a short delay before checking members
            await new Promise(r => setTimeout(r, 500));
          } catch (err) {
            console.error("Auto-accept invite failed:", err);
            localStorage.removeItem('pending_invite_token');
          }
        }

        // Check onboarding status
        const { data: members, error } = await supabase
          .from('organization_members')
          .select('org_id')
          .eq('user_id', session.user.id)
          .limit(1);
          
        if (error) {
          console.error("Onboarding check error:", error);
          setOnboarded(false); // Force onboarding or at least don't silently bypass
        } else {
          setOnboarded(members !== null && members.length > 0);
        }
      } else if (isMounted) {
        setOnboarded(false);
      }
      if (isMounted) setLoading(false);
    };
    
    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        setSession(session);
        if (!session) {
           setOnboarded(false);
           setLoading(false);
        } else {
           checkAuth();
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/auth" replace />;
  }

  if (onboarded === false) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/welcome" replace />} />
          <Route path="/welcome" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/invite" element={<AcceptInvite />} />
          <Route path="/app" element={
            <ProtectedRoute>
              <Index />
            </ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
