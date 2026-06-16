import { supabase } from "@/lib/supabase";

export const createNotification = async (
  userId: string,
  actorId: string,
  type: "follow" | "like" | "comment" | "message" | "follow_request",
  relatedPostId?: string,
  relatedCommentId?: string
) => {
  try {
    // Check if notification already exists (for unique constraint)
    const { data: existing } = await supabase
      .from("notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("actor_id", actorId)
      .eq("type", type)
      .eq("related_post_id", relatedPostId || null)
      .single();

    // If it already exists and is read, update it to unread
    if (existing) {
      await supabase
        .from("notifications")
        .update({ read: false })
        .eq("id", existing.id);
      return;
    }

    // Otherwise create new notification
    await supabase.from("notifications").insert({
      user_id: userId,
      actor_id: actorId,
      type,
      related_post_id: relatedPostId || null,
      related_comment_id: relatedCommentId || null,
    });
  } catch (error) {
    console.error("Error creating notification:", error);
  }
};

export const deleteNotification = async (
  userId: string,
  actorId: string,
  type: string,
  relatedPostId?: string
) => {
  try {
    await supabase
      .from("notifications")
      .delete()
      .eq("user_id", userId)
      .eq("actor_id", actorId)
      .eq("type", type)
      .eq("related_post_id", relatedPostId || null);
  } catch (error) {
    console.error("Error deleting notification:", error);
  }
};
