import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";

import Navbar from "@/components/layout/Navbar";
import AuthPage from "@/pages/AuthPage";
import FeedPage from "@/pages/FeedPage";
import ExplorePage from "@/pages/ExplorePage";
import CommunitiesPage from "@/pages/CommunitiesPage";
import CommunityDetailPage from "@/pages/CommunityDetailPage";
import CommunityFormPage from "@/pages/CommunityFormPage";
import ProfilePage from "@/pages/ProfilePage";
import CreatePostPage from "@/pages/CreatePostPage";
import MessagesPage from "@/pages/MessagesPage";
import SettingsPage from "@/pages/SettingsPage";

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { isDark } = useThemeStore();
  return (
    <div className={`${isDark ? "dark bg-slate-950" : "bg-slate-50"} min-h-screen`}>
      <Navbar />
      <main>{children}</main>
    </div>
  );
}

function App() {
  const { setUser, setSession, setLoading, fetchProfile } = useAuthStore();
  const { isDark } = useThemeStore();

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      }
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user.id);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [setUser, setSession, setLoading, fetchProfile]);

  const { user, loading } = useAuthStore();

  if (loading) {
    return (
      <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-white"} flex items-center justify-center`}>
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center mx-auto mb-4 animate-pulse">
            <span className="text-white text-2xl">⚡</span>
          </div>
          <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: isDark ? "#1e293b" : "#ffffff",
            color: isDark ? "#f1f5f9" : "#0f172a",
            border: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`,
            borderRadius: "12px",
          },
          success: { iconTheme: { primary: "#06b6d4", secondary: "#0f172a" } },
          error: { iconTheme: { primary: "#ef4444", secondary: "#ffffff" } },
        }}
      />

      <Routes>
        {!user ? (
          <>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="*" element={<Navigate to="/auth" replace />} />
          </>
        ) : (
          <>
            <Route path="/" element={
              <ProtectedLayout><FeedPage /></ProtectedLayout>
            } />
            <Route path="/explore" element={
              <ProtectedLayout><ExplorePage /></ProtectedLayout>
            } />
            <Route path="/communities" element={
              <ProtectedLayout><CommunitiesPage /></ProtectedLayout>
            } />
            <Route path="/communities/create" element={
              <ProtectedLayout><CommunityFormPage /></ProtectedLayout>
            } />
            <Route path="/communities/:id" element={
              <ProtectedLayout><CommunityDetailPage /></ProtectedLayout>
            } />
            <Route path="/communities/:id/edit" element={
              <ProtectedLayout><CommunityFormPage /></ProtectedLayout>
            } />
            <Route path="/profile/:id" element={
              <ProtectedLayout><ProfilePage /></ProtectedLayout>
            } />
            <Route path="/create-post" element={
              <ProtectedLayout><CreatePostPage /></ProtectedLayout>
            } />
            <Route path="/messages" element={
              <ProtectedLayout><MessagesPage /></ProtectedLayout>
            } />
            <Route path="/settings" element={
              <ProtectedLayout><SettingsPage /></ProtectedLayout>
            } />
            <Route path="/auth" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  );
}

export default App;
