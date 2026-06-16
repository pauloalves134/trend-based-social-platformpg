import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

import { MessageCircle, Send, Search, ArrowLeft } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import toast from "react-hot-toast";

interface Conversation {
  user_id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  last_message: string;
  last_at: string;
  unread: number;
}

interface Message {
  id: string;
  content: string;
  sender_id: string;
  receiver_id: string;
  read: boolean;
  created_at: string;
}

interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
}

export default function MessagesPage() {
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUserId = searchParams.get("user");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Helper function to format message timestamps
  const formatMessageTime = (createdAt: string) => {
    try {
      const date = new Date(createdAt);
      const now = new Date();
      const diffMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
      
      // If less than 1 minute ago, show "Agora"
      if (diffMinutes < 1) return "Agora";
      
      // If today, show just the time
      if (date.toDateString() === now.toDateString()) {
        return format(date, "HH:mm", { locale: ptBR });
      }
      
      // Otherwise show relative time
      return formatDistanceToNow(date, { addSuffix: true, locale: ptBR });
    } catch (e) {
      return createdAt;
    }
  };

  const fetchConversations = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    if (!data) return;

    const convMap = new Map<string, Conversation>();
    for (const msg of data) {
      const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
      if (!convMap.has(otherId)) {
        convMap.set(otherId, {
          user_id: otherId,
          username: "",
          full_name: null,
          avatar_url: null,
          last_message: msg.content,
          last_at: msg.created_at,
          unread: 0,
        });
      }
      const conv = convMap.get(otherId)!;
      if (msg.receiver_id === user.id && !msg.read) conv.unread++;
    }

    const uniqueIds = Array.from(convMap.keys());
    if (uniqueIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url")
        .in("id", uniqueIds);

      if (profiles) {
        for (const p of profiles) {
          const conv = convMap.get(p.id);
          if (conv) {
            conv.username = p.username;
            conv.full_name = p.full_name;
            conv.avatar_url = p.avatar_url;
          }
        }
      }
    }

    setConversations(Array.from(convMap.values()));
  }, [user]);

  const fetchMessages = useCallback(async (targetId: string) => {
    if (!user) return;
    const { data } = await supabase
      .from("messages")
      .select("*")
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${user.id})`)
      .order("created_at", { ascending: true });

    if (data) {
      setMessages(data as Message[]);
      // Mark as read
      await supabase
        .from("messages")
        .update({ read: true })
        .eq("receiver_id", user.id)
        .eq("sender_id", targetId)
        .eq("read", false);
    }
  }, [user]);

  const fetchProfile = useCallback(async (targetId: string) => {
    const { data } = await supabase.from("profiles").select("*").eq("id", targetId).single();
    if (data) setSelectedProfile(data as Profile);
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (selectedUserId) {
      fetchProfile(selectedUserId);
      fetchMessages(selectedUserId);
    }
  }, [selectedUserId, fetchProfile, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Realtime subscription
  useEffect(() => {
    if (!user || !selectedUserId) return;
    
    const channel = supabase
      .channel(`messages:${user.id}:${selectedUserId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `or(and(sender_id=eq.${user.id},receiver_id=eq.${selectedUserId}),and(sender_id=eq.${selectedUserId},receiver_id=eq.${user.id}))`,
      }, (payload) => {
        setMessages((m) => [...m, payload.new as Message]);
        if (payload.new.receiver_id === user.id) {
          supabase.from("messages").update({ read: true }).eq("id", payload.new.id).catch(() => {});
        }
        fetchConversations();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, selectedUserId, fetchConversations]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !selectedUserId) return;
    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({ content: newMessage.trim(), sender_id: user.id, receiver_id: selectedUserId, read: false })
      .select()
      .single();
    if (!error && data) {
      setMessages((m) => [...m, data as Message]);
      setNewMessage("");
      fetchConversations();
    } else {
      toast.error("Erro ao enviar mensagem");
    }
    setSending(false);
  };

  const handleSearch = async (q: string) => {
    if (!q.trim()) { setSearchResults([]); return; }
    setSearching(true);
    const { data } = await supabase.from("profiles").select("id, username, full_name, avatar_url")
      .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`).neq("id", user?.id || "").limit(10);
    if (data) setSearchResults(data as Profile[]);
    setSearching(false);
  };

  const selectConversation = (targetId: string) => {
    setSearchParams({ user: targetId });
    setShowSearch(false);
    setSearchQ("");
    setSearchResults([]);
  };

  const initials = (p: { full_name: string | null; username: string }) =>
    p.full_name ? p.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : p.username?.slice(0, 2).toUpperCase();

  return (
    <div className={`h-[calc(100vh-64px)] flex ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
      {/* Conversations List */}
      <div className={`w-full sm:w-80 flex-shrink-0 border-r ${isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"} ${selectedUserId ? "hidden sm:flex" : "flex"} flex-col`}>
        {/* Header */}
        <div className={`p-4 border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className={`font-bold ${isDark ? "text-slate-100" : "text-slate-900"}`}>Mensagens</h2>
            <Button size="sm" variant="ghost" onClick={() => setShowSearch(!showSearch)}>
              <Search className="w-4 h-4" />
            </Button>
          </div>
          {showSearch && (
            <div className="space-y-2">
              <Input
                placeholder="Buscar usuário..."
                value={searchQ}
                onChange={(e) => { setSearchQ(e.target.value); handleSearch(e.target.value); }}
                autoFocus
              />
              {searchResults.length > 0 && (
                <div className={`rounded-lg border ${isDark ? "border-slate-700 bg-slate-800" : "border-slate-300 bg-white"} overflow-hidden`}>
                  {searchResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => selectConversation(p.id)}
                      className={`w-full flex items-center gap-3 p-3 text-left transition-colors ${isDark ? "hover:bg-slate-700" : "hover:bg-slate-100"}`}
                    >
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={p.avatar_url || ""} />
                        <AvatarFallback className="text-xs">{initials(p)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className={`text-sm font-medium ${isDark ? "text-slate-100" : "text-slate-900"}`}>{p.full_name || p.username}</p>
                        <p className="text-xs text-slate-500">@{p.username}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {searching && <p className="text-xs text-slate-500 text-center">Buscando...</p>}
            </div>
          )}
        </div>

        {/* List */}
        <ScrollArea className="flex-1">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3">
              <MessageCircle className="w-10 h-10 text-slate-500" />
              <p className="text-slate-500 text-sm text-center px-4">Nenhuma conversa ainda. Busque um usuário para começar!</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.user_id}
                onClick={() => selectConversation(conv.user_id)}
                className={`w-full flex items-center gap-3 p-4 text-left transition-colors border-b ${
                  isDark ? "border-slate-800 hover:bg-slate-800" : "border-slate-100 hover:bg-slate-50"
                } ${selectedUserId === conv.user_id ? isDark ? "bg-slate-800" : "bg-slate-100" : ""}`}
              >
                <div className="relative">
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={conv.avatar_url || ""} />
                    <AvatarFallback className="text-xs">{initials(conv)}</AvatarFallback>
                  </Avatar>
                  {conv.unread > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-500 rounded-full text-xs text-white flex items-center justify-center">
                      {conv.unread}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold text-sm truncate ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                    {conv.full_name || conv.username}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{conv.last_message}</p>
                </div>
                <p className="text-xs text-slate-500 shrink-0">
                  {formatMessageTime(conv.last_at)}
                </p>
              </button>
            ))
          )}
        </ScrollArea>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedUserId && selectedProfile ? (
          <>
            {/* Chat Header */}
            <div className={`p-4 border-b ${isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"} flex items-center gap-3`}>
              <Button
                variant="ghost"
                size="icon"
                className="sm:hidden"
                onClick={() => setSearchParams({})}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <Link to={`/profile/${selectedProfile.id}`}>
                <Avatar className="w-10 h-10">
                  <AvatarImage src={selectedProfile.avatar_url || ""} />
                  <AvatarFallback>{initials(selectedProfile)}</AvatarFallback>
                </Avatar>
              </Link>
              <div>
                <Link to={`/profile/${selectedProfile.id}`} className={`font-semibold hover:text-cyan-400 transition-colors ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                  {selectedProfile.full_name || selectedProfile.username}
                </Link>
                <p className="text-xs text-slate-500">@{selectedProfile.username}</p>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className={`flex-1 p-4 ${isDark ? "bg-slate-950" : "bg-slate-50"}`}>
              <div className="space-y-3 max-w-3xl mx-auto">
                {messages.length === 0 && (
                  <div className="text-center py-8">
                    <MessageCircle className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm">Comece a conversa!</p>
                  </div>
                )}
                {messages.map((msg) => {
                  const isMe = msg.sender_id === user?.id;
                  return (
                    <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                          isMe
                            ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-br-sm"
                            : isDark ? "bg-slate-800 text-slate-100 rounded-bl-sm" : "bg-white text-slate-900 rounded-bl-sm border border-slate-200"
                        }`}
                      >
                        <p className="text-sm break-words">{msg.content}</p>
                        <p className={`text-xs mt-1 ${isMe ? "text-white/70" : "text-slate-500"}`}>
                          {formatMessageTime(msg.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input */}
            <div className={`p-4 border-t ${isDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"}`}>
              <form onSubmit={handleSend} className="flex gap-2 max-w-3xl mx-auto">
                <Input
                  placeholder="Escreva uma mensagem..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="flex-1"
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend(e)}
                />
                <Button type="submit" size="icon" disabled={sending || !newMessage.trim()}>
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className={`flex-1 flex flex-col items-center justify-center ${isDark ? "bg-slate-950" : "bg-slate-50"} hidden sm:flex`}>
            <MessageCircle className="w-16 h-16 text-slate-600 mb-4" />
            <h3 className={`font-bold text-lg mb-2 ${isDark ? "text-slate-300" : "text-slate-700"}`}>Selecione uma conversa</h3>
            <p className="text-slate-500 text-sm">Ou busque um usuário para iniciar uma nova conversa</p>
          </div>
        )}
      </div>
    </div>
  );
}
