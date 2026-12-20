import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { archivePublishedEcho, type EchoToArchive } from "@/lib/echo-archive";
import { isOwnedEchoStoragePath } from "@/lib/echoes-media";

async function archiveUserEchoes(admin: any, userId: string, keptPaths: Set<string>) {
  const pageSize = 400;
  for (let offset = 0; ; offset += pageSize) {
    const { data: posts, error } = await admin.from("echo_posts").select("id,author_id,status,moderation_status,title,caption,story,media,media_type,category,state,location,tags,created_at,likes_count,comments_count,saves_count,submitted_to_library,submitted_to_library_at")
      .eq("author_id", userId).order("id").range(offset, offset + pageSize - 1);
    if (error) throw new Error("Could not prepare public Echoes for account removal.");
    const prepared = (posts ?? []).map((post: EchoToArchive) => archivePublishedEcho(post, userId)).filter(Boolean);
    if (prepared.length) {
      const { error: archiveError } = await admin.from("anonymous_echoes").upsert(prepared.map((item: any) => item.echo), { onConflict: "id" });
      if (archiveError) throw new Error("Could not preserve published Echoes before account removal.");
      const postIds = prepared.map((item: any) => item.echo.id);
      await admin.from("anonymous_echo_media").delete().in("post_id", postIds);
      const mediaRows = prepared.flatMap((item: any) => item.mediaPaths);
      if (mediaRows.length) {
        const { error: mediaError } = await admin.from("anonymous_echo_media").insert(mediaRows);
        if (mediaError) throw new Error("Could not preserve published Echo media before account removal.");
      }
      for (const item of prepared) for (const media of item.mediaPaths) keptPaths.add(media.object_path);
    }
    if ((posts ?? []).length < pageSize) break;
  }
}

async function removeUserFiles(admin: any, bucket: string, userId: string, keep = new Set<string>()) {
  const allPaths: string[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data: entries, error } = await admin.storage.from(bucket).list(userId, { limit: 500, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    allPaths.push(...(entries ?? []).filter((entry: any) => entry.id && entry.name).map((entry: any) => `${userId}/${entry.name}`));
    if ((entries ?? []).length < 500) break;
  }
  const paths = allPaths.filter((path) => !keep.has(path));
  for (let start = 0; start < paths.length; start += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(start, start + 100));
    if (error) throw error;
  }
}

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ confirmation: z.literal("DELETE MY ACCOUNT") }).parse(input))
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const keepEchoMedia = new Set<string>();
    await archiveUserEchoes(supabaseAdmin, userId, keepEchoMedia);

    const { data: ownedDevice } = await supabaseAdmin.from("camera_devices").select("id").eq("owner_user_id", userId).maybeSingle();
    if (ownedDevice) await supabaseAdmin.from("camera_status").update({ preview_until: null, preview_jpeg: null }).eq("id", 1);
    await supabaseAdmin.from("trail_stop_reviews").delete().eq("user_id", userId);
    await supabaseAdmin.from("camera_requests").delete().eq("user_id", userId);
    await supabaseAdmin.from("capture_messages").delete().eq("user_id", userId);
    await supabaseAdmin.from("captures").delete().eq("user_id", userId);
    await supabaseAdmin.from("camera_devices").update({ owner_user_id: null, paired_at: null }).eq("owner_user_id", userId);
    await supabaseAdmin.from("camera_status").update({ preview_until: null, preview_jpeg: null }).eq("id", 1);

    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw new Error("Account removal could not be completed. Your account is still active; try again later.");

    const cleanupErrors: string[] = [];
    try { await removeUserFiles(supabaseAdmin, "echoes-media", userId, keepEchoMedia); }
    catch (error) { console.error("[account-delete] Echo media cleanup failed", error); cleanupErrors.push("some private Echo uploads"); }
    try { await removeUserFiles(supabaseAdmin, "captures", userId); }
    catch (error) { console.error("[account-delete] camera media cleanup failed", error); cleanupErrors.push("some private camera captures"); }

    return { ok: true, cleanupPending: cleanupErrors };
  });