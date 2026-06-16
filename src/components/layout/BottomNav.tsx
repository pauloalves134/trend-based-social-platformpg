import { Link, useLocation } from "react-router-dom";
import { Home, TrendingUp, Users, MessageCircle, PlusCircle } from "lucide-react";
import { useThemeStore } from "@/store/themeStore";

export default function BottomNav() {
  const { isDark } = useThemeStore();
  const location = useLocation();

  const links = [
    { to: "/", icon: Home, label: "Feed" },
    { to: "/explore", icon: TrendingUp, label: "Explorar" },
    { to: "/create-post", icon: PlusCircle, label: "Post", special: true },
    { to: "/communities", icon: Users, label: "Comunidades" },
    { to: "/messages", icon: MessageCircle, label: "Msgs" },
  ];

  return (
    <nav className={`fixed bottom-0 left-0 right-0 z-50 md:hidden border-t ${isDark ? "bg-slate-950/95 border-slate-800" : "bg-white/95 border-slate-200"} backdrop-blur-md pb-safe`}>
      <div className="flex items-center justify-around h-14">
        {links.map(({ to, icon: Icon, label, special }) => {
          const isActive = location.pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center gap-0.5 px-4 py-2 transition-colors ${
                special
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl p-2 text-white"
                  : isActive
                  ? "text-cyan-400"
                  : isDark ? "text-slate-500" : "text-slate-400"
              }`}
            >
              <Icon className={`${special ? "w-5 h-5" : "w-5 h-5"}`} />
              {!special && <span className="text-[10px] font-medium">{label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
