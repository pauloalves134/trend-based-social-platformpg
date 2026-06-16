import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Moon, Sun, Shield, Key, LogOut, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

export default function SettingsPage() {
  const { user, signOut } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const [passwordForm, setPasswordForm] = useState({ current: "", new: "", confirm: "" });
  const [loading, setLoading] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.new !== passwordForm.confirm) {
      toast.error("As senhas não coincidem");
      return;
    }
    if (passwordForm.new.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: passwordForm.new });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Senha alterada com sucesso!");
      setPasswordForm({ current: "", new: "", confirm: "" });
    }
    setLoading(false);
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Tem certeza? Esta ação é irreversível e deletará todos os seus dados.")) return;
    // In a real app, this would call a secure server-side function
    toast.error("Para deletar sua conta, entre em contato com o suporte.");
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
            <h1 className={`text-xl font-black ${isDark ? "text-slate-100" : "text-slate-900"}`}>Configurações</h1>
            <p className="text-sm text-slate-500">{user?.email}</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Appearance */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader>
              <CardTitle className={`text-base flex items-center gap-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                {isDark ? <Moon className="w-4 h-4 text-violet-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
                Aparência
              </CardTitle>
              <CardDescription>Personalize a aparência do aplicativo</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm font-medium ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                    Modo {isDark ? "Escuro" : "Claro"}
                  </p>
                  <p className="text-xs text-slate-500">Alterne entre os temas claro e escuro</p>
                </div>
                <button
                  onClick={toggleTheme}
                  className={`w-12 h-6 rounded-full transition-colors cursor-pointer ${isDark ? "bg-cyan-500" : "bg-slate-300"} relative`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${isDark ? "translate-x-7" : "translate-x-1"}`} />
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Security */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader>
              <CardTitle className={`text-base flex items-center gap-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                <Key className="w-4 h-4 text-blue-400" />
                Segurança
              </CardTitle>
              <CardDescription>Gerencie sua senha e segurança da conta</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-pass">Nova senha</Label>
                  <Input
                    id="new-pass"
                    type="password"
                    placeholder="Mínimo 6 caracteres"
                    value={passwordForm.new}
                    onChange={(e) => setPasswordForm({ ...passwordForm, new: e.target.value })}
                    minLength={6}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-pass">Confirmar nova senha</Label>
                  <Input
                    id="confirm-pass"
                    type="password"
                    placeholder="Repita a nova senha"
                    value={passwordForm.confirm}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                    minLength={6}
                    required
                  />
                </div>
                <Button type="submit" disabled={loading}>
                  {loading ? "Alterando..." : "Alterar senha"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Privacy */}
          <Card className={isDark ? "" : "bg-white border-slate-200"}>
            <CardHeader>
              <CardTitle className={`text-base flex items-center gap-2 ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                <Shield className="w-4 h-4 text-cyan-400" />
                Privacidade & Dados
              </CardTitle>
              <CardDescription>Gerencie seus dados e privacidade</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className={`rounded-lg p-3 ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                <p className={`text-sm font-medium ${isDark ? "text-slate-200" : "text-slate-800"}`}>E-mail</p>
                <p className="text-sm text-slate-500">{user?.email}</p>
              </div>
              <div className={`rounded-lg p-3 ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                <p className={`text-sm font-medium ${isDark ? "text-slate-200" : "text-slate-800"}`}>ID da conta</p>
                <p className="text-xs text-slate-500 font-mono">{user?.id}</p>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={signOut}>
              <LogOut className="w-4 h-4 mr-2" /> Sair da conta
            </Button>
            <Button variant="destructive" onClick={handleDeleteAccount}>
              <Trash2 className="w-4 h-4 mr-2" /> Deletar conta
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
