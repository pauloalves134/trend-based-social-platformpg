import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Heart, MessageCircle, Share2, Trash2, Edit, Image, Play } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import toast from "react-hot-toast";

interface Post {
  id: string;
  content: string;
  media_url: string | null;
  media_type: "text" | "photo" | "video" | null;
  author_id: string;
  community_id: string | null;
  created_at: string;
  profiles: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  communities?: {
    title: string;
  } | null;
  likes_count?: number;
  comments_count?: number;
  user_liked?: boolean;
}

interface PostCardProps {
  post: Post;
  onDelete?: () => void;
  onEdit?: () => void;
  showComments?: boolean;
}

export default function PostCard({ post, onDelete, onEdit, showComments = false }: PostCardProps) {
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();
  const [liked, setLiked] = useState(post.user_liked || false);
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  const [showCommentBox, setShowCommentBox] = useState(showComments);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<Array<{
    id: string;
    content: string;
    created_at: string;
    author_id: string;
    profiles: { username: string; avatar_url: string | null };
  }>>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  const initials = post.profiles?.full_name
    ? post.profiles.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : post.profiles?.username?.slice(0, 2).toUpperCase() || "??";

  const handleLike = async () => {
    if (!user) return;
    if (liked) {
      setLiked(false);
      setLikesCount((c) => c - 1);
      await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", user.id);
    } else {
      setLiked(true);
      setLikesCount((c) => c + 1);
      await supabase.from("likes").insert({ post_id: post.id, user_id: user.id });
    }
  };

  const loadComments = async () => {
    if (commentsLoaded) return;
    const { data } = await supabase
      .from("comments")
      .select("*, profiles(username, avatar_url)")
      .eq("post_id", post.id)
      .order("created_at", { ascending: true });
    if (data) {
      setComments(data as typeof comments);
      setCommentsLoaded(true);
    }
  };

  const toggleComments = async () => {
    if (!showCommentBox) await loadComments();
    setShowCommentBox(!showCommentBox);
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !user) return;
    setSubmittingComment(true);
    const { data, error } = await supabase
      .from("comments")
      .insert({ content: commentText.trim(), post_id: post.id, author_id: user.id })
      .select("*, profiles(username, avatar_url)")
      .single();
    if (!error && data) {
      setComments((c) => [...c, data as typeof comments[0]]);
      setCommentText("");
      toast.success("Comentário adicionado!");
    }
    setSubmittingComment(false);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
    toast.success("Link copiado!");
  };

  const isOwner = user?.id === post.author_id;



  return (
    <div className={`rounded-xl border ${isDark ? "bg-slate-900/80 border-slate-700/50" : "bg-white border-slate-200"} shadow-sm hover:shadow-md transition-shadow`}>
      {/* Header */}
      <div className="p-4 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Link to={`/profile/${post.author_id}`}>
            <Avatar className="w-10 h-10 ring-2 ring-transparent hover:ring-cyan-500/50 transition-all">
              <AvatarImage src={post.profiles?.avatar_url || ""} />
              <AvatarFallback className="text-sm">{initials}</AvatarFallback>
            </Avatar>
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={`/profile/${post.author_id}`} className={`font-semibold text-sm hover:text-cyan-400 transition-colors ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                {post.profiles?.full_name || post.profiles?.username}
              </Link>
              <span className="text-slate-500 text-xs">@{post.profiles?.username}</span>
              {post.communities?.title && (
                <Badge variant="default" className="text-xs py-0">{post.communities.title}</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: ptBR })}
            </p>
          </div>
        </div>
        {isOwner && (
          <div className="flex gap-1">
            {onEdit && (
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit}>
                <Edit className="w-3.5 h-3.5 text-slate-400" />
              </Button>
            )}
            {onDelete && (
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDelete}>
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="px-4 pb-3">
        <p className={`text-sm leading-relaxed whitespace-pre-wrap ${isDark ? "text-slate-200" : "text-slate-700"}`}>{post.content}</p>
      </div>

      {/* Media */}
      {post.media_url && (
        <div className="px-4 pb-3">
          {post.media_type === "photo" ? (
            <img
              src={post.media_url}
              alt="Post media"
              className="rounded-lg w-full max-h-96 object-cover border border-slate-700/30"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          ) : post.media_type === "video" ? (
            <div className={`relative rounded-lg overflow-hidden border border-slate-700/30 ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
              <video
                src={post.media_url}
                controls
                className="w-full max-h-96"
                onError={(e) => {
                  const parent = e.currentTarget.parentElement;
                  if (parent) {
                    parent.innerHTML = `<a href="${post.media_url}" target="_blank" class="flex items-center gap-2 p-3 text-cyan-400 text-sm hover:underline"><span>▶ Ver vídeo</span></a>`;
                  }
                }}
              />
            </div>
          ) : null}
        </div>
      )}

      {/* Type badge */}
      {post.media_type && post.media_type !== "text" && (
        <div className="px-4 pb-3">
          <Badge className={`text-xs gap-1 ${isDark ? "bg-slate-800 text-slate-300" : "bg-slate-200 text-slate-700"}`}>
            {post.media_type === "photo" ? <Image className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {post.media_type === "photo" ? "Foto" : "Vídeo"}
          </Badge>
        </div>
      )}

      {/* Actions */}
      <div className={`px-4 py-3 border-t ${isDark ? "border-slate-700/50" : "border-slate-100"} flex items-center gap-4`}>
        <button
          onClick={handleLike}
          className={`flex items-center gap-1.5 text-sm transition-colors cursor-pointer ${
            liked ? "text-red-400" : isDark ? "text-slate-400 hover:text-red-400" : "text-slate-500 hover:text-red-400"
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-red-400" : ""}`} />
          <span>{likesCount}</span>
        </button>

        <button
          onClick={toggleComments}
          className={`flex items-center gap-1.5 text-sm transition-colors cursor-pointer ${isDark ? "text-slate-400 hover:text-cyan-400" : "text-slate-500 hover:text-cyan-500"}`}
        >
          <MessageCircle className="w-4 h-4" />
          <span>{post.comments_count || 0}</span>
        </button>

        <button
          onClick={handleShare}
          className={`flex items-center gap-1.5 text-sm transition-colors cursor-pointer ${isDark ? "text-slate-400 hover:text-blue-400" : "text-slate-500 hover:text-blue-500"} ml-auto`}
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* Comments */}
      {showCommentBox && (
        <div className={`px-4 pb-4 border-t ${isDark ? "border-slate-700/50" : "border-slate-100"}`}>
          <div className="space-y-3 pt-3">
            {comments.map((comment) => (
              <div key={comment.id} className="flex gap-2">
                <Avatar className="w-7 h-7 shrink-0">
                  <AvatarImage src={comment.profiles?.avatar_url || ""} />
                  <AvatarFallback className="text-xs">
                    {comment.profiles?.username?.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className={`flex-1 rounded-lg px-3 py-2 ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                  <span className="text-xs font-semibold text-cyan-400">@{comment.profiles?.username}</span>
                  <p className={`text-sm ${isDark ? "text-slate-200" : "text-slate-700"}`}>{comment.content}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true, locale: ptBR })}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleComment} className="flex gap-2 mt-3">
            <input
              className={`flex-1 rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 ${isDark ? "bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"}`}
              placeholder="Escreva um comentário..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <Button size="sm" type="submit" disabled={submittingComment || !commentText.trim()}>
              Enviar
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
