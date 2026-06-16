import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import PostCard from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Users, Edit, PlusCircle, Shield, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";

interface Community {
  id: string;
  title: string;
  description: string;
  category: string;
  image_url: string | null;
  status: "active" | "inactive" | "archived";
  rules: string | null;
  creator_id: string;
  created_at: string;
  profiles?: { username: string; full_name: string | null; avatar_url: string | null };
}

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

export default function CommunityDetailPage() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const navigate = useNavigate();
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [isMember, setIsMember] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const [communityRes, postsRes, memberRes, myMemberRes] = await Promise.all([
      supabase.from("communities").select("*, profiles(username, full_name, avatar_url)").eq("id", id).single(),
      supabase.from("posts").select("*, profiles(username, full_name, avatar_url), communities(title)").eq("community_id", id).order("created_at", { ascending: false }),
      supabase.from("community_members").select("*", { count: "exact", head: true }).eq("community_id", id),
      user ? supabase.from("community_members").select("*").eq("community_id", id).eq("user_id", user.id).single() : Promise.resolve({ data: null }),
    ]);

    if (communityRes.data) setCommunity(communityRes.data as Community);
    
    if (postsRes.data && user) {
      const postIds = postsRes.data.map((p) => p.id);
      if (postIds.length > 0) {
        const { data: likesData } = await supabase.from("likes").select("post_id, user_id").in("post_id", postIds);
        const { data: commentsData } = await supabase.from("comments").select("post_id").in("post_id", postIds);
        setPosts(postsRes.data.map((post) => ({
          ...post,
          likes_count: likesData?.filter((l) => l.post_id === post.id).length || 0,
          comments_count: commentsData?.filter((c) => c.post_id === post.id).length || 0,
          user_liked: likesData?.some((l) => l.post_id === post.id && l.user_id === user.id) || false,
        })) as Post[]);
      }
    }
    
    setMemberCount(memberRes.count || 0);
    setIsMember(!!myMemberRes.data);
    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleJoin = async () => {
    if (!user || !id) return;
    setJoining(true);
    if (isMember) {
      await supabase.from("community_members").delete().eq("user_id", user.id).eq("community_id", id);
      setIsMember(false);
      setMemberCount((c) => c - 1);
      toast.success("Você saiu da comunidade");
    } else {
      await supabase.from("community_members").insert({ user_id: user.id, community_id: id });
      setIsMember(true);
      setMemberCount((c) => c + 1);
      toast.success("Você entrou na comunidade!");
    }
    setJoining(false);
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Deletar este post?")) return;
    await supabase.from("posts").delete().eq("id", postId);
    setPosts((p) => p.filter((post) => post.id !== postId));
    toast.success("Post deletado!");
  };

  const isOwner = user?.id === community?.creator_id;

  const statusVariant = (status: string): "active" | "inactive" | "archived" => {
    if (status === "active") return "active";
    if (status === "inactive") return "inactive";
    return "archived";
  };

  if (loading) {
    return (
      <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"} flex items-center justify-center`}>
        <div className="animate-pulse text-slate-500">Carregando...</div>
      </div>
    );
  }

  if (!community) {
    return (
      <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"} flex items-center justify-center`}>
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-slate-300 text-lg font-bold">Comunidade não encontrada</h2>
          <Button className="mt-4" onClick={() => navigate("/communities")}>Voltar</Button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      {/* Hero */}
      <div className="relative h-48 sm:h-64 bg-gradient-to-br from-cyan-500/30 via-blue-600/20 to-violet-600/30 overflow-hidden">
        {community.image_url && (
          <img src={community.image_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" onError={(e) => (e.currentTarget.style.display = "none")} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <div className="max-w-6xl mx-auto flex items-end gap-4">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center text-3xl border-2 border-slate-700">
              {community.category === "Arte" ? "🎨" : community.category === "Música" ? "🎵" : community.category === "Tecnologia" ? "💻" : community.category === "Esportes" ? "⚽" : community.category === "Jogos" ? "🎮" : community.category === "Culinária" ? "🍳" : community.category === "Moda" ? "👗" : community.category === "Viagens" ? "✈️" : "🔥"}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white">{community.title}</h1>
                <Badge variant={statusVariant(community.status)}>
                  {community.status === "active" ? "Ativo" : community.status === "inactive" ? "Inativo" : "Arquivado"}
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-slate-300 text-sm mt-1">
                <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{memberCount} membros</span>
                <span>{community.category}</span>
              </div>
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 left-4 bg-black/30 hover:bg-black/50 text-white"
          onClick={() => navigate("/communities")}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-4">
          {/* Action Bar */}
          <div className="flex items-center gap-3 flex-wrap">
            {user && community.creator_id !== user.id && (
              <Button
                variant={isMember ? "outline" : "default"}
                onClick={handleJoin}
                disabled={joining}
              >
                {joining ? "..." : isMember ? "Sair da comunidade" : "Participar"}
              </Button>
            )}
            {isOwner && (
              <Link to={`/communities/${id}/edit`}>
                <Button variant="secondary">
                  <Edit className="w-4 h-4 mr-2" /> Editar
                </Button>
              </Link>
            )}
            {(isMember || isOwner) && (
              <Link to={`/create-post?community=${id}`}>
                <Button variant="violet">
                  <PlusCircle className="w-4 h-4 mr-2" /> Postar aqui
                </Button>
              </Link>
            )}
          </div>

          {/* Posts */}
          <div className="flex items-center gap-2">
            <h2 className={`font-bold ${isDark ? "text-slate-100" : "text-slate-900"}`}>Posts da comunidade</h2>
            <span className="text-slate-500 text-sm">({posts.length})</span>
          </div>

          {posts.length === 0 ? (
            <Card className={isDark ? "" : "bg-white border-slate-200"}>
              <CardContent className="p-12 text-center">
                <PlusCircle className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                <h3 className={`font-bold mb-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>Nenhum post ainda</h3>
                <p className="text-slate-500 text-sm">Seja o primeiro a postar nesta comunidade!</p>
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

        {/* Sidebar */}
        <div className="space-y-4">
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4">
              <h3 className={`font-bold text-sm mb-3 ${isDark ? "text-slate-100" : "text-slate-900"}`}>Sobre a comunidade</h3>
              <p className={`text-sm ${isDark ? "text-slate-300" : "text-slate-700"} mb-4`}>{community.description}</p>
              
              {community.profiles && (
                <>
                  <Separator className="my-3" />
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs text-slate-500">Criado por</span>
                  </div>
                  <Link to={`/profile/${community.creator_id}`} className="flex items-center gap-2 mt-2 group">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={community.profiles.avatar_url || ""} />
                      <AvatarFallback className="text-xs">
                        {community.profiles.username?.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className={`text-sm font-medium group-hover:text-cyan-400 transition-colors ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                        {community.profiles.full_name || community.profiles.username}
                      </p>
                      <p className="text-xs text-slate-500">@{community.profiles.username}</p>
                    </div>
                  </Link>
                </>
              )}
            </CardContent>
          </Card>

          {community.rules && (
            <Card className={`border-amber-500/30 ${isDark ? "bg-amber-500/5" : "bg-amber-50"}`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Shield className="w-4 h-4 text-amber-400" />
                  <h3 className={`font-bold text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>Regras da comunidade</h3>
                </div>
                <p className={`text-sm ${isDark ? "text-slate-300" : "text-slate-700"} whitespace-pre-wrap`}>{community.rules}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
