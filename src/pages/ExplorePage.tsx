import { useState, useEffect, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import PostCard from "@/components/posts/PostCard";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Search, TrendingUp, UserPlus, UserCheck } from "lucide-react";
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

interface UserResult {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  is_following?: boolean;
}

interface Community {
  id: string;
  title: string;
  description: string;
  category: string;
  image_url: string | null;
  status: string;
}

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const [query, setQuery] = useState(searchParams.get("q") || "");

  const [posts, setPosts] = useState<Post[]>([]);
  const [users, setUsers] = useState<UserResult[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTrending = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("posts")
      .select("*, profiles(username, full_name, avatar_url), communities(title)")
      .order("created_at", { ascending: false })
      .limit(20);

    if (data && user) {
      const postIds = data.map((p) => p.id);
      const { data: likesData } = await supabase.from("likes").select("post_id, user_id").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select("post_id").in("post_id", postIds);

      setPosts(data.map((post) => ({
        ...post,
        likes_count: likesData?.filter((l) => l.post_id === post.id).length || 0,
        comments_count: commentsData?.filter((c) => c.post_id === post.id).length || 0,
        user_liked: likesData?.some((l) => l.post_id === post.id && l.user_id === user.id) || false,
      })) as Post[]);
    }
    setLoading(false);
  }, [user]);

  const handleSearch = useCallback(async (q: string) => {
    if (!q.trim()) return fetchTrending();
    setLoading(true);
    setSearchParams({ q });

    const [postsRes, usersRes, communitiesRes] = await Promise.all([
      supabase.from("posts").select("*, profiles(username, full_name, avatar_url), communities(title)")
        .ilike("content", `%${q}%`).limit(10),
      supabase.from("profiles").select("*").or(`username.ilike.%${q}%,full_name.ilike.%${q}%`).limit(10),
      supabase.from("communities").select("*").or(`title.ilike.%${q}%,description.ilike.%${q}%`).limit(10),
    ]);

    if (postsRes.data && user) {
      const postIds = postsRes.data.map((p) => p.id);
      const { data: likesData } = await supabase.from("likes").select("post_id, user_id").in("post_id", postIds);
      const { data: commentsData } = await supabase.from("comments").select("post_id").in("post_id", postIds);
      setPosts(postsRes.data.map((post) => ({
        ...post,
        likes_count: likesData?.filter((l) => l.post_id === post.id).length || 0,
        comments_count: commentsData?.filter((c) => c.post_id === post.id).length || 0,
        user_liked: likesData?.some((l) => l.post_id === post.id && l.user_id === user.id) || false,
      })) as Post[]);
    }

    if (usersRes.data && user) {
      const { data: followData } = await supabase.from("follows").select("following_id").eq("follower_id", user.id);
      const followingIds = followData?.map((f) => f.following_id) || [];
      setUsers(usersRes.data.map((u) => ({ ...u, is_following: followingIds.includes(u.id) })).filter((u) => u.id !== user.id) as UserResult[]);
    }

    if (communitiesRes.data) setCommunities(communitiesRes.data as Community[]);
    setLoading(false);
  }, [fetchTrending, setSearchParams, user]);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) {
      setQuery(q);
      handleSearch(q);
    } else {
      fetchTrending();
    }
  }, [searchParams, fetchTrending, handleSearch]);

  const handleFollow = async (targetId: string, isFollowing: boolean) => {
    if (!user) return;
    if (isFollowing) {
      await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", targetId);
      setUsers((u) => u.map((usr) => usr.id === targetId ? { ...usr, is_following: false } : usr));
      toast.success("Deixou de seguir");
    } else {
      await supabase.from("follows").insert({ follower_id: user.id, following_id: targetId });
      setUsers((u) => u.map((usr) => usr.id === targetId ? { ...usr, is_following: true } : usr));
      toast.success("Seguindo!");
    }
  };

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              className={`w-full h-12 pl-12 pr-4 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500 ${isDark ? "bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-400" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-500"}`}
              placeholder="Buscar posts, usuários, comunidades..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch(query)}
            />
            <Button
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8"
              size="sm"
              onClick={() => handleSearch(query)}
            >
              Buscar
            </Button>
          </div>
        </div>

        {/* Trending Header */}
        <div className="flex items-center gap-2 mb-6">
          <TrendingUp className="w-5 h-5 text-cyan-400" />
          <h1 className={`text-xl font-black ${isDark ? "text-slate-100" : "text-slate-900"}`}>
            {query ? `Resultados para "${query}"` : "Explorar & Trending"}
          </h1>
        </div>

        {query ? (
          <Tabs defaultValue="posts">
            <TabsList className="mb-4">
              <TabsTrigger value="posts">Posts ({posts.length})</TabsTrigger>
              <TabsTrigger value="users">Usuários ({users.length})</TabsTrigger>
              <TabsTrigger value="communities">Comunidades ({communities.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="posts">
              {loading ? (
                <div className="text-center py-12 text-slate-500">Buscando...</div>
              ) : posts.length === 0 ? (
                <div className="text-center py-12 text-slate-500">Nenhum post encontrado</div>
              ) : (
                <div className="space-y-4">
                  {posts.map((post) => <PostCard key={post.id} post={post} />)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="users">
              <div className="space-y-3">
                {users.map((u) => (
                  <Card key={u.id} className={isDark ? "" : "bg-white border-slate-200"}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Link to={`/profile/${u.id}`}>
                          <Avatar className="w-10 h-10">
                            <AvatarImage src={u.avatar_url || ""} />
                            <AvatarFallback>{u.username?.slice(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                        </Link>
                        <div>
                          <Link to={`/profile/${u.id}`} className={`font-semibold text-sm hover:text-cyan-400 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                            {u.full_name || u.username}
                          </Link>
                          <p className="text-xs text-slate-500">@{u.username}</p>
                          {u.bio && <p className="text-xs text-slate-400 mt-0.5">{u.bio}</p>}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={u.is_following ? "outline" : "default"}
                        onClick={() => handleFollow(u.id, u.is_following || false)}
                      >
                        {u.is_following ? <><UserCheck className="w-3 h-3 mr-1" />Seguindo</> : <><UserPlus className="w-3 h-3 mr-1" />Seguir</>}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
                {users.length === 0 && <div className="text-center py-12 text-slate-500">Nenhum usuário encontrado</div>}
              </div>
            </TabsContent>

            <TabsContent value="communities">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {communities.map((c) => (
                  <Link key={c.id} to={`/communities/${c.id}`}>
                    <Card className={`h-full hover:border-cyan-500/50 transition-colors cursor-pointer ${isDark ? "" : "bg-white border-slate-200"}`}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-600/20 border border-slate-700/50 flex items-center justify-center overflow-hidden">
                            {c.image_url ? <img src={c.image_url} alt="" className="w-full h-full object-contain" /> : <span className="text-2xl">🔥</span>}
                          </div>
                          <div>
                            <h3 className={`font-bold text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>{c.title}</h3>
                            <Badge className={`text-xs mt-1 ${isDark ? "bg-slate-800 text-slate-200" : "bg-slate-200 text-slate-700"}`}>{c.category}</Badge>
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2">{c.description}</p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
                {communities.length === 0 && <div className="col-span-2 text-center py-12 text-slate-500">Nenhuma comunidade encontrada</div>}
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <div className="space-y-4">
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
                    <div className="h-3 bg-slate-700 rounded" />
                  </div>
                ))}
              </div>
            ) : posts.length === 0 ? (
              <Card className={isDark ? "" : "bg-white border-slate-200"}>
                <CardContent className="p-12 text-center">
                  <TrendingUp className="w-12 h-12 text-cyan-400 mx-auto mb-4" />
                  <h3 className={`font-bold text-lg mb-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>Nada ainda</h3>
                  <p className="text-slate-500 text-sm">Seja o primeiro a postar!</p>
                </CardContent>
              </Card>
            ) : (
              posts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
