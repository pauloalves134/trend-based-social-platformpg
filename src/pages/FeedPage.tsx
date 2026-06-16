import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import PostCard from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { PlusCircle, TrendingUp, Users, Zap, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";

interface Post {
  id: string;
  content: string;
  media_url: string | null;
  media_type: "text" | "photo" | "video" | null;
  author_id: string;
  community_id: string | null;
  created_at: string;
  profiles: { username: string; full_name: string | null; avatar_url: string | null };
  communities?: { title: string } | null;
  likes_count?: number;
  comments_count?: number;
  user_liked?: boolean;
}

interface TrendingCommunity {
  id: string;
  title: string;
  category: string;
  image_url: string | null;
  member_count?: number;
}

export default function FeedPage() {
  const { user, profile } = useAuthStore();
  const { isDark } = useThemeStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [trending, setTrending] = useState<TrendingCommunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPosts = useCallback(async () => {
    if (!user) return;
    try {
      // Get posts from followed users and joined communities
      const { data: followedData } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", user.id);

      const { data: memberData } = await supabase
        .from("community_members")
        .select("community_id")
        .eq("user_id", user.id);

      const followedIds = followedData?.map((f) => f.following_id) || [];
      const communityIds = memberData?.map((m) => m.community_id) || [];

      // Include own posts
      followedIds.push(user.id);

      let query = supabase
        .from("posts")
        .select("*, profiles(username, full_name, avatar_url), communities(title)")
        .order("created_at", { ascending: false })
        .limit(30);

      if (followedIds.length > 0 || communityIds.length > 0) {
        const orConditions: string[] = [];
        if (followedIds.length > 0) orConditions.push(`author_id.in.(${followedIds.join(",")})`);
        if (communityIds.length > 0) orConditions.push(`community_id.in.(${communityIds.join(",")})`);
        query = query.or(orConditions.join(","));
      } else {
        query = query.eq("author_id", user.id);
      }

      const { data: postsData, error } = await query;

      if (error) throw error;

      if (postsData) {
        // Get likes and comments counts
        const postIds = postsData.map((p) => p.id);
        
        const { data: likesData } = await supabase
          .from("likes")
          .select("post_id, user_id")
          .in("post_id", postIds);

        const { data: commentsData } = await supabase
          .from("comments")
          .select("post_id")
          .in("post_id", postIds);

        const postsWithCounts = postsData.map((post) => ({
          ...post,
          likes_count: likesData?.filter((l) => l.post_id === post.id).length || 0,
          comments_count: commentsData?.filter((c) => c.post_id === post.id).length || 0,
          user_liked: likesData?.some((l) => l.post_id === post.id && l.user_id === user.id) || false,
        }));

        setPosts(postsWithCounts as Post[]);
      }
    } catch (err) {
      console.error("Error fetching posts:", err);
    }
  }, [user]);

  const fetchTrending = useCallback(async () => {
    const { data } = await supabase
      .from("communities")
      .select("id, title, category, image_url")
      .eq("status", "active")
      .limit(5);
    if (data) setTrending(data as TrendingCommunity[]);
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchPosts(), fetchTrending()]);
      setLoading(false);
    };
    load();
  }, [fetchPosts, fetchTrending]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchPosts();
    setRefreshing(false);
    toast.success("Feed atualizado!");
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Tem certeza que deseja deletar este post?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", postId).eq("author_id", user?.id || "");
    if (!error) {
      setPosts((p) => p.filter((post) => post.id !== postId));
      toast.success("Post deletado!");
    }
  };

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : profile?.username?.slice(0, 2).toUpperCase() || "??";

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Sidebar - Profile Quick */}
        <div className="hidden lg:block space-y-4">
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 mb-4">
                <Link to={`/profile/${user?.id}`}>
                  <Avatar className="w-12 h-12 ring-2 ring-cyan-500/50">
                    <AvatarImage src={profile?.avatar_url || ""} />
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                </Link>
                <div>
                  <Link to={`/profile/${user?.id}`} className={`font-semibold text-sm hover:text-cyan-400 transition-colors ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                    {profile?.full_name || profile?.username}
                  </Link>
                  <p className="text-xs text-slate-500">@{profile?.username}</p>
                </div>
              </div>
              {profile?.bio && (
                <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-600"} mb-3`}>{profile.bio}</p>
              )}
              <Separator className="my-3" />
              <div className="flex justify-between text-center">
                <div>
                  <p className={`font-bold text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>{posts.filter(p => p.author_id === user?.id).length}</p>
                  <p className="text-xs text-slate-500">Posts</p>
                </div>
                <div>
                  <p className={`font-bold text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>—</p>
                  <p className="text-xs text-slate-500">Seguidores</p>
                </div>
                <div>
                  <p className={`font-bold text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>—</p>
                  <p className="text-xs text-slate-500">Seguindo</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Links */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4 space-y-1">
              <Link to="/explore" className={`flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition-colors ${isDark ? "text-slate-300 hover:bg-slate-800 hover:text-cyan-400" : "text-slate-700 hover:bg-slate-100 hover:text-cyan-600"}`}>
                <TrendingUp className="w-4 h-4 text-cyan-400" /> Explorar Trends
              </Link>
              <Link to="/communities" className={`flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition-colors ${isDark ? "text-slate-300 hover:bg-slate-800 hover:text-cyan-400" : "text-slate-700 hover:bg-slate-100 hover:text-cyan-600"}`}>
                <Users className="w-4 h-4 text-blue-400" /> Comunidades
              </Link>
              <Link to="/create-post" className={`flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition-colors ${isDark ? "text-slate-300 hover:bg-slate-800 hover:text-cyan-400" : "text-slate-700 hover:bg-slate-100 hover:text-cyan-600"}`}>
                <PlusCircle className="w-4 h-4 text-violet-400" /> Criar Post
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Main Feed */}
        <div className="lg:col-span-1 space-y-4">
          {/* Create Post Quick */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Avatar className="w-9 h-9">
                  <AvatarImage src={profile?.avatar_url || ""} />
                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                </Avatar>
                <Link to="/create-post" className="flex-1">
                  <div className={`rounded-lg border px-4 py-2.5 text-sm cursor-pointer transition-colors ${isDark ? "border-slate-700 bg-slate-800 text-slate-500 hover:border-cyan-500/50 hover:text-slate-400" : "border-slate-300 bg-slate-100 text-slate-400 hover:border-cyan-400"}`}>
                    No que você está pensando?
                  </div>
                </Link>
                <Link to="/create-post">
                  <Button size="sm" variant="violet">
                    <PlusCircle className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Feed Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-cyan-400" />
              <h2 className={`font-bold ${isDark ? "text-slate-100" : "text-slate-900"}`}>Seu Feed</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className={`rounded-xl border ${isDark ? "bg-slate-900/80 border-slate-700/50" : "bg-white border-slate-200"} p-4 animate-pulse`}>
                  <div className="flex gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-slate-700" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-700 rounded w-32" />
                      <div className="h-2 bg-slate-800 rounded w-24" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 bg-slate-700 rounded" />
                    <div className="h-3 bg-slate-700 rounded w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <Card className={isDark ? "" : "bg-white border-slate-200"}>
              <CardContent className="p-12 text-center">
                <Zap className="w-12 h-12 text-cyan-400 mx-auto mb-4" />
                <h3 className={`font-bold text-lg mb-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                  Seu feed está vazio
                </h3>
                <p className="text-slate-500 text-sm mb-6">
                  Siga usuários e entre em comunidades para ver posts aqui
                </p>
                <div className="flex gap-3 justify-center flex-wrap">
                  <Link to="/explore">
                    <Button>Explorar</Button>
                  </Link>
                  <Link to="/create-post">
                    <Button variant="outline">Criar post</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={post.author_id === user?.id ? () => handleDeletePost(post.id) : undefined}
              />
            ))
          )}
        </div>

        {/* Right Sidebar - Trending */}
        <div className="hidden lg:block space-y-4">
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <h3 className={`font-bold text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>Trending Comunidades</h3>
              </div>
              <div className="space-y-3">
                {trending.length === 0 ? (
                  <p className="text-slate-500 text-xs">Nenhuma comunidade ainda</p>
                ) : (
                  trending.map((community) => (
                    <Link key={community.id} to={`/communities/${community.id}`} className="flex items-center gap-3 group">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-600/20 border border-slate-700/50 flex items-center justify-center overflow-hidden shrink-0">
                        {community.image_url ? (
                          <img src={community.image_url} alt="" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
                        ) : (
                          <span className="text-lg">🔥</span>
                        )}
                      </div>
                      <div>
                        <p className={`text-sm font-medium group-hover:text-cyan-400 transition-colors ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                          {community.title}
                        </p>
                        <p className="text-xs text-slate-500">{community.category}</p>
                      </div>
                    </Link>
                  ))
                )}
              </div>
              <Separator className="my-3" />
              <Link to="/communities">
                <Button variant="ghost" size="sm" className="w-full text-xs text-slate-400 hover:text-cyan-400">
                  Ver todas as comunidades →
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Create Community CTA */}
          <Card className="border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 to-violet-600/10">
            <CardContent className="p-4 text-center">
              <Users className="w-8 h-8 text-cyan-400 mx-auto mb-2" />
              <h3 className={`font-bold text-sm mb-1 ${isDark ? "text-slate-100" : "text-slate-900"}`}>Crie sua comunidade</h3>
              <p className="text-xs text-slate-500 mb-3">Reúna pessoas em torno dos seus interesses</p>
              <Link to="/communities/create">
                <Button size="sm" className="w-full">Criar agora</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
