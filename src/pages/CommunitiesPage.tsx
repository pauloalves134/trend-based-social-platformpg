import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlusCircle, Users, Search, Flame, Star } from "lucide-react";

interface Community {
  id: string;
  title: string;
  description: string;
  category: string;
  image_url: string | null;
  status: "active" | "inactive" | "archived";
  creator_id: string;
  created_at: string;
  member_count?: number;
  is_member?: boolean;
}

const CATEGORIES = ["Todos", "Arte", "Música", "Tecnologia", "Esportes", "Jogos", "Culinária", "Moda", "Viagens", "Outros"];

export default function CommunitiesPage() {
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const navigate = useNavigate();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [myCommunities, setMyCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [searchQ, setSearchQ] = useState("");

  const fetchCommunities = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("communities")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (selectedCategory !== "Todos") query = query.eq("category", selectedCategory);
    if (searchQ) query = query.ilike("title", `%${searchQ}%`);

    const { data } = await query;

    if (data && user) {
      const { data: memberData } = await supabase
        .from("community_members")
        .select("community_id")
        .eq("user_id", user.id);

      const memberIds = memberData?.map((m) => m.community_id) || [];
      setCommunities(data.map((c) => ({ ...c, is_member: memberIds.includes(c.id) })) as Community[]);

      const { data: myData } = await supabase
        .from("communities")
        .select("*")
        .or(`creator_id.eq.${user.id},id.in.(${memberIds.join(",") || "null"})`)
        .order("created_at", { ascending: false });

      if (myData) setMyCommunities(myData as Community[]);
    }
    setLoading(false);
  }, [user, selectedCategory, searchQ]);

  useEffect(() => {
    fetchCommunities();
  }, [fetchCommunities]);

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className={`text-2xl font-black ${isDark ? "text-slate-100" : "text-slate-900"}`}>Comunidades</h1>
            <p className="text-slate-500 text-sm mt-1">Junte-se a comunidades e desafios criativos</p>
          </div>
          <Button onClick={() => navigate("/communities/create")}>
            <PlusCircle className="w-4 h-4 mr-2" /> Criar comunidade
          </Button>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className={`w-full h-10 pl-10 pr-4 rounded-xl border text-sm ${isDark ? "bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"} focus:outline-none focus:ring-2 focus:ring-cyan-500`}
            placeholder="Buscar comunidades..."
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
        </div>

        {/* Category Filter */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
                  : isDark ? "bg-slate-800 text-slate-400 hover:text-white" : "bg-slate-200 text-slate-600 hover:bg-slate-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <Tabs defaultValue="all">
          <TabsList className="mb-6">
            <TabsTrigger value="all"><Flame className="w-4 h-4 mr-2" />Todas</TabsTrigger>
            <TabsTrigger value="mine"><Star className="w-4 h-4 mr-2" />Minhas</TabsTrigger>
          </TabsList>

          <TabsContent value="all">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className={`rounded-xl border ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"} p-4 animate-pulse h-48`}>
                    <div className="w-12 h-12 rounded-lg bg-slate-700 mb-3" />
                    <div className="h-4 bg-slate-700 rounded w-3/4 mb-2" />
                    <div className="h-3 bg-slate-800 rounded w-full mb-1" />
                    <div className="h-3 bg-slate-800 rounded w-2/3" />
                  </div>
                ))}
              </div>
            ) : communities.length === 0 ? (
              <div className="text-center py-16">
                <Users className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                <h3 className={`font-bold text-lg mb-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                  Nenhuma comunidade encontrada
                </h3>
                <p className="text-slate-500 text-sm mb-6">Seja o primeiro a criar uma!</p>
                <Button onClick={() => navigate("/communities/create")}>
                  <PlusCircle className="w-4 h-4 mr-2" /> Criar comunidade
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {communities.map((community) => (
                  <CommunityCard key={community.id} community={community} isDark={isDark} user={user} onRefresh={fetchCommunities} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="mine">
            {myCommunities.length === 0 ? (
              <div className="text-center py-16">
                <Star className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                <h3 className={`font-bold text-lg mb-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                  Você ainda não entrou em nenhuma comunidade
                </h3>
                <p className="text-slate-500 text-sm mb-6">Explore e participe de comunidades!</p>
                <Button onClick={() => navigate("/communities")}>Explorar comunidades</Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {myCommunities.map((community) => (
                  <CommunityCard key={community.id} community={community} isDark={isDark} user={user} onRefresh={fetchCommunities} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function CommunityCard({ community, isDark, user, onRefresh }: {
  community: Community;
  isDark: boolean;
  user: { id: string } | null;
  onRefresh: () => void;
}) {
  const [joining, setJoining] = useState(false);

  const handleJoin = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) return;
    setJoining(true);
    if (community.is_member) {
      await supabase.from("community_members").delete()
        .eq("user_id", user.id).eq("community_id", community.id);
    } else {
      await supabase.from("community_members").insert({ user_id: user.id, community_id: community.id });
    }
    onRefresh();
    setJoining(false);
  };

  const statusVariant = (status: string): "active" | "inactive" | "archived" | "default" | "secondary" | "destructive" | "outline" | "violet" => {
    if (status === "active") return "active";
    if (status === "inactive") return "inactive";
    return "archived";
  };

  return (
    <Card className={`group hover:border-cyan-500/50 transition-all cursor-pointer overflow-hidden ${isDark ? "" : "bg-white border-slate-200"}`}>
      <div className="h-24 bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-violet-600/20 relative overflow-hidden">
        {community.image_url && (
          <img src={community.image_url} alt="" className="w-full h-full object-cover opacity-60" onError={(e) => (e.currentTarget.style.display = "none")} />
        )}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-4xl">
            {community.category === "Arte" ? "🎨" : community.category === "Música" ? "🎵" : community.category === "Tecnologia" ? "💻" : community.category === "Esportes" ? "⚽" : community.category === "Jogos" ? "🎮" : community.category === "Culinária" ? "🍳" : community.category === "Moda" ? "👗" : community.category === "Viagens" ? "✈️" : "🔥"}
          </span>
        </div>
      </div>

      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <Link to={`/communities/${community.id}`} className="flex-1">
            <h3 className={`font-bold text-sm group-hover:text-cyan-400 transition-colors line-clamp-1 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
              {community.title}
            </h3>
          </Link>
          <Badge variant={statusVariant(community.status)} className="text-xs ml-2 shrink-0">
            {community.status === "active" ? "Ativo" : community.status === "inactive" ? "Inativo" : "Arquivado"}
          </Badge>
        </div>

        <p className="text-xs text-slate-400 line-clamp-2 mb-3">{community.description}</p>

        <div className="flex items-center justify-between">
          <Badge className={`text-xs ${isDark ? "bg-slate-800 text-slate-200" : "bg-slate-200 text-slate-700"}`}>{community.category}</Badge>
          {user && community.creator_id !== user.id && (
            <Button
              size="sm"
              variant={community.is_member ? "outline" : "default"}
              className="h-7 text-xs"
              onClick={handleJoin}
              disabled={joining}
            >
              {community.is_member ? "Sair" : "Participar"}
            </Button>
          )}
          {user && community.creator_id === user.id && (
            <Link to={`/communities/${community.id}/edit`}>
              <Button size="sm" className={`h-7 text-xs ${isDark ? "bg-slate-800 hover:bg-slate-700 text-slate-100" : "bg-slate-200 hover:bg-slate-300 text-slate-900"}`}>Gerenciar</Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
