import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Users, Save, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

const CATEGORIES = ["Arte", "Música", "Tecnologia", "Esportes", "Jogos", "Culinária", "Moda", "Viagens", "Outros"];
const STATUS_OPTIONS = [
  { value: "active", label: "Ativo", color: "active" },
  { value: "inactive", label: "Inativo", color: "inactive" },
  { value: "archived", label: "Arquivado", color: "archived" },
] as const;

export default function CommunityFormPage() {
  const { id } = useParams();
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const navigate = useNavigate();
  const isEditing = !!id;

  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Outros",
    status: "active" as "active" | "inactive" | "archived",
    rules: "",
  });

  useEffect(() => {
    if (isEditing && id) {
      const fetchCommunity = async () => {
        const { data, error } = await supabase.from("communities").select("*").eq("id", id).single();
        if (error || !data) {
          toast.error("Comunidade não encontrada");
          navigate("/communities");
          return;
        }
        if (data.creator_id !== user?.id) {
          toast.error("Você não tem permissão para editar esta comunidade");
          navigate("/communities");
          return;
        }
        setForm({
          title: data.title,
          description: data.description,
          category: data.category,
          status: data.status,
          rules: data.rules || "",
        });
      };
      fetchCommunity();
    }
  }, [id, isEditing, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.title.trim() || !form.description.trim()) {
      toast.error("Título e descrição são obrigatórios");
      return;
    }

    setLoading(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      status: form.status,
      rules: form.rules.trim() || null,
      creator_id: user.id,
    };

    if (isEditing && id) {
      const { error } = await supabase.from("communities").update(payload).eq("id", id).eq("creator_id", user.id);
      if (error) {
        toast.error("Erro ao atualizar comunidade");
      } else {
        toast.success("Comunidade atualizada!");
        navigate(`/communities/${id}`);
      }
    } else {
      const { data, error } = await supabase.from("communities").insert(payload).select().single();
      if (error) {
        toast.error("Erro ao criar comunidade");
      } else {
        // Auto join as member
        await supabase.from("community_members").insert({ user_id: user.id, community_id: data.id });
        toast.success("Comunidade criada!");
        navigate(`/communities/${data.id}`);
      }
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    if (!id || !user || !confirm("Tem certeza que deseja deletar esta comunidade? Esta ação não pode ser desfeita.")) return;
    const { error } = await supabase.from("communities").delete().eq("id", id).eq("creator_id", user.id);
    if (error) {
      toast.error("Erro ao deletar comunidade");
    } else {
      toast.success("Comunidade deletada");
      navigate("/communities");
    }
  };

  return (
    <div className={`min-h-screen ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className={`text-xl font-black ${isDark ? "text-slate-100" : "text-slate-900"}`}>
              {isEditing ? "Editar Comunidade" : "Criar Comunidade"}
            </h1>
            <p className="text-sm text-slate-500">
              {isEditing ? "Atualize as informações da sua comunidade" : "Crie um espaço para sua comunidade"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader>
              <CardTitle className={`text-base ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                <Users className="w-4 h-4 inline mr-2 text-cyan-400" />
                Informações básicas *
              </CardTitle>
              <CardDescription>Campos obrigatórios para criar a comunidade</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Título *</Label>
                <Input
                  id="title"
                  placeholder="Nome da comunidade ou desafio"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  maxLength={80}
                />
                <p className="text-xs text-slate-500 text-right">{form.title.length}/80</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descrição *</Label>
                <Textarea
                  id="description"
                  placeholder="Descreva o propósito e objetivo da comunidade..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                  rows={4}
                  maxLength={500}
                />
                <p className="text-xs text-slate-500 text-right">{form.description.length}/500</p>
              </div>

              <div className="space-y-2">
                <Label>Categoria *</Label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setForm({ ...form, category: cat })}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                        form.category === cat
                          ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
                          : isDark ? "bg-slate-800 text-slate-400 hover:text-white border border-slate-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader>
              <CardTitle className={`text-base ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                Status da Comunidade
              </CardTitle>
              <CardDescription>Controle a visibilidade e estado da sua comunidade</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Status *</Label>
                <div className="flex gap-2">
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm({ ...form, status: opt.value })}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border cursor-pointer ${
                        form.status === opt.value
                          ? "border-cyan-500 bg-cyan-500/10 text-cyan-400"
                          : isDark ? "border-slate-700 bg-slate-800 text-slate-400 hover:text-white" : "border-slate-300 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader>
              <CardTitle className={`text-base ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                Regras da Comunidade
              </CardTitle>
              <CardDescription>Defina as diretrizes para os membros</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Ex: Seja respeitoso com todos os membros. Não spam. Conteúdo relacionado ao tema..."
                value={form.rules}
                onChange={(e) => setForm({ ...form, rules: e.target.value })}
                rows={4}
                maxLength={1000}
              />
              <p className="text-xs text-slate-500 text-right mt-1">{form.rules.length}/1000</p>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-3">
            <Button type="submit" className="flex-1" disabled={loading}>
              <Save className="w-4 h-4 mr-2" />
              {loading ? "Salvando..." : isEditing ? "Salvar alterações" : "Criar comunidade"}
            </Button>
            {isEditing && (
              <Button type="button" variant="destructive" onClick={handleDelete} disabled={loading}>
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
