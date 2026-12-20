import { createFileRoute } from "@tanstack/react-router";
import { echoMediaMimeFromPath, isOwnedEchoStoragePath } from "@/lib/echoes-media";

export const Route = createFileRoute("/api/echo-avatar")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const authorId = new URL(request.url).searchParams.get("authorId");
        if (!authorId || !/^[0-9a-f-]{36}$/i.test(authorId)) return new Response(null, { status: 400, headers: { "Cache-Control": "no-store" } });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: authors } = await supabaseAdmin.rpc("echo_public_authors");
        const author = (authors ?? []).find((row) => row.id === authorId);
        const path = author?.avatar_url;
        if (!path || path.startsWith("https://") || !isOwnedEchoStoragePath(path, authorId)) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
        const mime = echoMediaMimeFromPath(path);
        if (!mime?.startsWith("image/")) return new Response(null, { status: 415, headers: { "Cache-Control": "no-store" } });
        const { data: file, error } = await supabaseAdmin.storage.from("echoes-media").download(path);
        if (error || !file) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
        return new Response(file, {
          headers: { "Content-Type": mime, "Content-Length": String(file.size), "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" },
        });
      },
    },
  },
});