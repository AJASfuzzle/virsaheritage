import { createFileRoute } from "@tanstack/react-router";
import { echoMediaMimeFromPath, isOwnedEchoStoragePath } from "@/lib/echoes-media";

const failure = (status: number) => new Response(null, {
  status,
  headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});

export const Route = createFileRoute("/api/echo-media")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const postId = url.searchParams.get("postId");
        const rawIndex = url.searchParams.get("index");
        const index = rawIndex === null ? -1 : Number(rawIndex);
        if (!postId || !/^[0-9a-f-]{36}$/i.test(postId) || !Number.isInteger(index) || index < 0 || index > 9) return failure(400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let objectPath: string | null = null;
        let mediaKind: string | null = null;
        const { data: original } = await supabaseAdmin.from("echo_posts").select("author_id,media,status,moderation_status").eq("id", postId).eq("status", "published").eq("moderation_status", "approved").maybeSingle();
        if (original) {
          const item = Array.isArray(original.media) ? (original.media as any[])[index] : null;
          if (item && original.author_id && typeof item.path === "string" && isOwnedEchoStoragePath(item.path, original.author_id)) {
            objectPath = item.path;
            mediaKind = item.type;
          }
        } else {
          const [{ data: archived }, { data: archivedMedia }] = await Promise.all([
            supabaseAdmin.from("anonymous_echoes").select("media").eq("id", postId).maybeSingle(),
            supabaseAdmin.from("anonymous_echo_media").select("object_path,media_type").eq("post_id", postId).eq("media_index", index).maybeSingle(),
          ]);
          const item = Array.isArray(archived?.media) ? (archived.media as any[])[index] : null;
          const path = archivedMedia?.object_path;
          const ownerFolder = typeof path === "string" ? path.split("/")[0] : "";
          if (item && archivedMedia && isOwnedEchoStoragePath(path!, ownerFolder)) {
            objectPath = path!;
            mediaKind = archivedMedia.media_type;
          }
        }

        if (!objectPath) return failure(404);
        const mime = echoMediaMimeFromPath(objectPath);
        if (!mime || (mediaKind === "video" ? !mime.startsWith("video/") : !mime.startsWith("image/"))) return failure(415);
        const { data: file, error } = await supabaseAdmin.storage.from("echoes-media").download(objectPath);
        if (error || !file) return failure(404);
        return new Response(file, {
          status: 200,
          headers: {
            "Content-Type": mime,
            "Content-Length": String(file.size),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": "inline",
          },
        });
      },
    },
  },
});