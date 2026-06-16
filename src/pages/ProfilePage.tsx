import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import PostCard from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, UserPlus, UserCheck, MessageCircle, Edit, Globe, Camera, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";

interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  website: string | null;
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

export default function ProfilePage() {
  const { id } = useParams();
  const { user, fetchProfile } = useAuthStore();
  const { isDark } = useThemeStore();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: "", bio: "", avatar_url: "", website: "" });
  const [editLoading, setEditLoading] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [allowMessages, setAllowMessages] = useState(true);

  const isOwnProfile = user?.id === id;

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const [profileRes, postsRes, followersRes, followingRes, isFollowingRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).single(),
      supabase.from("posts").select("*, profiles(username, full_name, avatar_url), communities(title)").eq("author_id", id).order("created_at", { ascending: false }),
      supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", id),
      supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", id),
      user && !isOwnProfile ? supabase.from("follows").select("*").eq("follower_id", user.id).eq("following_id", id).single() : Promise.resolve({ data: null }),
    ]);

    if (profileRes.data) {
      setProfile(profileRes.data as Profile);
      setEditForm({
        full_name: profileRes.data.full_name || "",
        bio: profileRes.data.bio || "",
        avatar_url: profileRes.data.avatar_url || "",
        website: profileRes.data.website || "",
      });
      setIsPrivate(profileRes.data.is_private || false);
      setAllowMessages(profileRes.data.allow_message_requests !== false);
    }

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

    setFollowersCount(followersRes.count || 0);
    setFollowingCount(followingRes.count || 0);
    setIsFollowing(!!isFollowingRes.data);
    setLoading(false);
  }, [id, user, isOwnProfile]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Realtime subscription for posts, follows
  useEffect(() => {
    if (!id) return;

    const channelPosts = supabase
      .channel(`posts:profile:${id}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "posts",
        filter: `author_id=eq.${id}`,
      }, () => {
        fetchData();
      })
      .subscribe();

    const channelFollows = supabase
      .channel(`follows:${id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "follows",
        filter: `following_id=eq.${id}`,
      }, () => {
        fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channelPosts);
      supabase.removeChannel(channelFollows);
    };
  }, [id, fetchData]);

  const handleFollow = async () => {
    if (!user || !id) return;
    if (isFollowing) {
      await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", id);
      setIsFollowing(false);
      setFollowersCount((c) => c - 1);
      toast.success("Deixou de seguir");
    } else {
      await supabase.from("follows").insert({ follower_id: user.id, following_id: id });
      setIsFollowing(true);
      setFollowersCount((c) => c + 1);
      toast.success("Seguindo!");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setEditLoading(true);
    const { error } = await supabase.from("profiles").update({
      full_name: editForm.full_name.trim() || null,
      bio: editForm.bio.trim() || null,
      avatar_url: editForm.avatar_url.trim() || null,
      website: editForm.website.trim() || null,
      is_private: isPrivate,
      allow_message_requests: allowMessages,
    }).eq("id", user.id);

    if (error) {
      toast.error("Erro ao atualizar perfil");
    } else {
      toast.success("Perfil atualizado!");
      setEditOpen(false);
      fetchData();
      if (user.id) fetchProfile(user.id);
    }
    setEditLoading(false);
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Deletar este post?")) return;
    await supabase.from("posts").delete().eq("id", postId);
    setPosts((p) => p.filter((post) => post.id !== postId));
    toast.success("Post deletado!");
  };

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : profile?.username?.slice(0, 2).toUpperCase() || "??";

  if (loading) {
    return (
      <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"} flex items-center justify-center`}>
        <div className="animate-pulse text-slate-500">Carregando perfil...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"} flex items-center justify-center`}>
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-slate-300 font-bold">Perfil não encontrado</h2>
          <Button className="mt-4" onClick={() => navigate(-1)}>Voltar</Button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      {/* Cover */}
      <div className="h-40 bg-gradient-to-r from-cyan-500/30 via-blue-600/30 to-violet-600/30 relative">
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 left-4 bg-black/30 hover:bg-black/50 text-white"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
      </div>

      <div className="max-w-4xl mx-auto px-4">
        {/* Profile Header */}
        <div className="relative flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 -mt-10 mb-6">
          <div className="flex items-end gap-4">
            <Avatar className="w-20 h-20 ring-4 ring-slate-950 shrink-0">
              <AvatarImage src={profile.avatar_url || ""} />
              <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
            </Avatar>
            <div className="pb-2">
              <h1 className={`text-xl font-black ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                {profile.full_name || profile.username}
              </h1>
              <p className="text-slate-500 text-sm">@{profile.username}</p>
            </div>
          </div>

          <div className="flex gap-2 pb-2">
            {isOwnProfile ? (
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Edit className="w-4 h-4 mr-2" /> Editar perfil
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Editar Perfil</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleEditSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Avatar URL</Label>
                      <Input
                        placeholder="https://exemplo.com/foto.jpg"
                        value={editForm.avatar_url}
                        onChange={(e) => setEditForm({ ...editForm, avatar_url: e.target.value })}
                      />
                      {editForm.avatar_url && (
                        <Avatar className="w-16 h-16 mt-2">
                          <AvatarImage src={editForm.avatar_url} />
                          <AvatarFallback>{initials}</AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Nome completo</Label>
                      <Input
                        placeholder="Seu nome"
                        value={editForm.full_name}
                        onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                        maxLength={100}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Bio</Label>
                      <Textarea
                        placeholder="Conte um pouco sobre você..."
                        value={editForm.bio}
                        onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                        rows={3}
                        maxLength={200}
                      />
                      <p className="text-xs text-slate-500 text-right">{editForm.bio.length}/200</p>
                    </div>
                    <div className="space-y-2">
                      <Label>Website</Label>
                      <Input
                        type="url"
                        placeholder="https://meusite.com"
                        value={editForm.website}
                        onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                      />
                    </div>
                    <div className="space-y-3 pt-2 border-t">
                      <Label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isPrivate}
                          onChange={(e) => setIsPrivate(e.target.checked)}
                          className="w-4 h-4"
                        />
                        <span>Conta privada (precisa aprovar seguidores)</span>
                      </Label>
                      <Label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowMessages}
                          onChange={(e) => setAllowMessages(e.target.checked)}
                          className="w-4 h-4"
                        />
                        <span>Permitir mensagens de qualquer um</span>
                      </Label>
                    </div>
                    <Button type="submit" className="w-full" disabled={editLoading}>
                      {editLoading ? "Salvando..." : "Salvar alterações"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            ) : (
              <>
                <Button
                  variant={isFollowing ? "outline" : "default"}
                  size="sm"
                  onClick={handleFollow}
                >
                  {isFollowing ? <><UserCheck className="w-4 h-4 mr-2" />Seguindo</> : <><UserPlus className="w-4 h-4 mr-2" />Seguir</>}
                </Button>
                <Link to={`/messages?user=${id}`}>
                  <Button variant="secondary" size="sm">
                    <MessageCircle className="w-4 h-4 mr-2" /> Mensagem
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left */}
          <div className="space-y-4">
            <Card className={isDark ? "" : "bg-white border-slate-200"}>
              <CardContent className="p-4">
                {profile.bio && (
                  <>
                    <p className={`text-sm ${isDark ? "text-slate-300" : "text-slate-800"} mb-4`}>{profile.bio}</p>
                    <Separator className="mb-4" />
                  </>
                )}
                {profile.website && (
                  <a href={profile.website} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2 text-cyan-400 text-sm hover:underline mb-4">
                    <Globe className="w-4 h-4" /> {profile.website}
                  </a>
                )}
                <div className="flex justify-around text-center">
                  <div>
                    <p className={`font-black text-xl ${isDark ? "text-slate-100" : "text-slate-900"}`}>{posts.length}</p>
                    <p className="text-xs text-slate-500">Posts</p>
                  </div>
                  <div>
                    <p className={`font-black text-xl ${isDark ? "text-slate-100" : "text-slate-900"}`}>{followersCount}</p>
                    <p className="text-xs text-slate-500">Seguidores</p>
                  </div>
                  <div>
                    <p className={`font-black text-xl ${isDark ? "text-slate-100" : "text-slate-900"}`}>{followingCount}</p>
                    <p className="text-xs text-slate-500">Seguindo</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Posts */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className={`font-bold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
              Posts ({posts.length})
            </h2>
            {posts.length === 0 ? (
              <Card className={isDark ? "" : "bg-white border-slate-200"}>
                <CardContent className="p-12 text-center">
                  <Camera className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                  <h3 className={`font-bold mb-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>Nenhum post ainda</h3>
                  {isOwnProfile && (
                    <Link to="/create-post">
                      <Button className="mt-2">Criar primeiro post</Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onDelete={isOwnProfile ? () => handleDeletePost(post.id) : undefined}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
