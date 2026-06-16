import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Notification, useNotifications } from "@/hooks/useNotifications";
import { useState } from "react";
import { useThemeStore } from "@/store/themeStore";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function NotificationsDropdown() {
  const { isDark } = useThemeStore();
  const navigate = useNavigate();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);

  const getNotificationMessage = (notification: Notification) => {
    switch (notification.type) {
      case "follow":
        return `${notification.actor?.full_name || notification.actor?.username} começou a seguir você`;
      case "follow_request":
        return `${notification.actor?.full_name || notification.actor?.username} solicitou para seguir você`;
      case "like":
        return `${notification.actor?.full_name || notification.actor?.username} curtiu seu post`;
      case "comment":
        return `${notification.actor?.full_name || notification.actor?.username} comentou no seu post`;
      case "message":
        return `Mensagem de ${notification.actor?.full_name || notification.actor?.username}`;
      default:
        return "Nova notificação";
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    await markAsRead(notification.id);

    switch (notification.type) {
      case "follow":
      case "follow_request":
        navigate(`/profile/${notification.actor_id}`);
        break;
      case "like":
      case "comment":
        if (notification.related_post_id) {
          // Could navigate to post if available
          navigate(`/`);
        }
        break;
      case "message":
        navigate(`/messages?user=${notification.actor_id}`);
        break;
    }
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(!isOpen)}
        className="relative"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className={`absolute -top-1 -right-1 w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center ${
            isDark ? "bg-cyan-500 text-white" : "bg-cyan-600 text-white"
          }`}>
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <div className={`absolute right-0 top-full mt-2 w-80 rounded-lg shadow-lg border ${
          isDark
            ? "bg-slate-900 border-slate-700"
            : "bg-white border-slate-200"
        } z-50`}>
          <div className={`p-4 border-b flex justify-between items-center ${
            isDark ? "border-slate-700" : "border-slate-200"
          }`}>
            <h3 className={`font-bold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
              Notificações
            </h3>
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => markAllAsRead()}
                className="text-xs"
              >
                Marcar todas como lidas
              </Button>
            )}
          </div>

          <ScrollArea className="h-96">
            {notifications.length === 0 ? (
              <div className={`p-8 text-center ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhuma notificação</p>
              </div>
            ) : (
              <div>
                {notifications.map((notification) => (
                  <button
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={`w-full text-left p-4 border-b transition-colors ${
                      isDark
                        ? `border-slate-700 hover:bg-slate-800 ${
                            !notification.read ? "bg-slate-800/50" : ""
                          }`
                        : `border-slate-100 hover:bg-slate-50 ${
                            !notification.read ? "bg-blue-50" : ""
                          }`
                    }`}
                  >
                    <div className="flex gap-3">
                      {notification.actor?.avatar_url ? (
                        <img
                          src={notification.actor.avatar_url}
                          alt={notification.actor?.username}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          isDark ? "bg-slate-700" : "bg-slate-200"
                        }`}>
                          {notification.actor?.username?.[0]?.toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm ${isDark ? "text-slate-200" : "text-slate-900"}`}>
                          {getNotificationMessage(notification)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDistanceToNow(new Date(notification.created_at), {
                            addSuffix: true,
                            locale: ptBR,
                          })}
                        </p>
                      </div>
                      {!notification.read && (
                        <div className="w-2 h-2 rounded-full bg-cyan-500 flex-shrink-0 mt-2" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
