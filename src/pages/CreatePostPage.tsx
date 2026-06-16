import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Image, Video, Type, Users } from "lucide-react";
import toast from "react-hot-toast";

type MediaType = "text" | "photo" | "video";

interface Community {
  id: string;
  title: string;
}

export default function CreatePostPage() {
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const communityParam = searchParams.get("community");

  const [content, setContent] = useState("");
  const [mediaType, setMediaType] = useState<MediaType>("text");
  const [mediaUrl, setMediaUrl] = useState("");
  const [communityId, setCommunityId] = useState(communityParam || "");
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCommunities = async () => {
      if (!user) return;
      const { data: memberData } = await supabase
        .from("community_members")
        .select("community_id")
        .eq("user_id", user.id);

      const communityIds = memberData?.map((m) => m.community_id) || [];
      
      if (communityIds.length > 0) {
        const { data } = await supabase
          .from("communities")
          .select("id, title")
          .in("id", communityIds)
          .eq("status", "active");
        if (data) setCommunities(data as Community[]);
      }
    };
    fetchCommunities();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !content.trim()) {
      toast.error("Conteúdo é obrigatório");
      return;
    }
    setLoading(true);

    const { error } = await supabase.from("posts").insert({
      content: content.trim(),
      media_url: mediaUrl.trim() || null,
      media_type: mediaType,
      author_id: user.id,
      community_id: communityId || null,
    });

    if (error) {
      console.error("Erro ao criar post:", error);
      toast.error("Erro ao criar post: " + (error.message || "Tente novamente"));
    } else {
      toast.success("Post publicado!");
      navigate(communityId ? `/communities/${communityId}` : "/");
    }
    setLoading(false);
  };

  const mediaTypes: { type: MediaType; icon: React.ElementType; label: string }[] = [
    { type: "text", icon: Type, label: "Texto" },
    { type: "photo", icon: Image, label: "Foto" },
    { type: "video", icon: Video, label: "Vídeo" },
  ];

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className={`text-xl font-black ${isDark ? "text-slate-100" : "text-slate-900"}`}>Criar Post</h1>
            <p className="text-sm text-slate-500">Compartilhe algo com a comunidade</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Media Type */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4">
              <Label className="mb-3 block">Tipo de conteúdo</Label>
              <div className="flex gap-2">
                {mediaTypes.map(({ type, icon: Icon, label }) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => { setMediaType(type); setMediaUrl(""); }}
                    className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border transition-all cursor-pointer ${
                      mediaType === type
                        ? "border-cyan-500 bg-gradient-to-br from-cyan-500/10 to-blue-600/10 text-cyan-400"
                        : isDark ? "border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-600 hover:bg-slate-700" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-400"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-medium">{label}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Content */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader className="pb-3">
              <CardTitle className={`text-sm ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                Conteúdo *
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-4">
              <Textarea
                placeholder="O que você quer compartilhar? Use #hashtags e @menções..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={5}
                maxLength={1000}
                required
              />
              <div className="flex justify-between items-center">
                <p className={`text-xs ${isDark ? "text-slate-500" : "text-slate-400"}`}>
                  {content.length}/1000 caracteres
                </p>
                <div className="flex gap-1">
                  {["🔥", "💡", "🎯", "✨", "🚀"].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setContent((c) => c + emoji)}
                      className="text-xl hover:scale-125 transition-transform cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {mediaType !== "text" && (
                <div className="space-y-2">
                  <Label>URL da {mediaType === "photo" ? "Imagem" : "Vídeo"}</Label>
                  <Input
                    type="url"
                    placeholder={mediaType === "photo" ? "https://exemplo.com/imagem.jpg" : "https://exemplo.com/video.mp4"}
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                  />
                  {mediaUrl && mediaType === "photo" && (
                    <div className={`mt-2 rounded-lg overflow-hidden ${isDark ? "border-slate-700" : "border-slate-300"} border max-h-48`}>
                      <img src={mediaUrl} alt="Preview" className="w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
                    </div>
                  )}
                  {mediaUrl && mediaType === "video" && (
                    <div className={`mt-2 rounded-lg overflow-hidden ${isDark ? "border-slate-700" : "border-slate-300"} border`}>
                      <video src={mediaUrl} controls className="w-full max-h-48" />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Community */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Users className="w-4 h-4 text-cyan-400" />
                <Label>Publicar em uma comunidade (opcional)</Label>
              </div>
              <select
                className={`w-full rounded-lg border px-3 py-2 text-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500 ${isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                value={communityId}
                onChange={(e) => setCommunityId(e.target.value)}
              >
                <option value="">Sem comunidade (publicar no feed geral)</option>
                {communities.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
              {communities.length === 0 && (
                <p className="text-xs text-slate-500 mt-2">
                  Entre em comunidades para poder postar nelas
                </p>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <Button type="submit" className="w-full" size="lg" disabled={loading || !content.trim()}>
            {loading ? "Publicando..." : "Publicar Post"}
          </Button>
        </form>
      </div>
    </div>
  );
}
