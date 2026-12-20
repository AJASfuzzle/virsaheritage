import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { echoCategories, echoSearchFilter } from "@/lib/echoes-search";
import { echoAvatarProxyUrl, echoMediaProxyUrl, isOwnedEchoStoragePath } from "@/lib/echoes-media";

const BUCKET = "echoes-media";
const SIGNED_URL_TTL = 5 * 60;

const mediaItem = z.object({
  path: z.string().min(1).max(500),
  type: z.enum(["image", "video"]),
  width: z.number().optional(),
  height: z.number().optional(),
});

function publicClient() {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
  return createClient<Database>(
    process.env['SUPABASE_URL']!,
    key,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } } }
  );
}

type Sb = ReturnType<typeof publicClient>;

function safeMedia(media: unknown) {
  return (Array.isArray(media) ? media : []).map((item: any) => ({
    type: item?.type === "video" ? "video" : "image",
    ...(Number.isFinite(item?.width) ? { width: item.width } : {}),
    ...(Number.isFinite(item?.height) ? { height: item.height } : {}),
  }));
}

async function signMedia(sb: Sb, postId: string, authorId: string | null, status: string, media: unknown, userId?: string, moderationStatus = "approved"): Promise<Array<{ url: string; type: string }>> {
  const items = Array.isArray(media) ? media : [];
  if (!items.length) return [];
  if (status === "published" && moderationStatus === "approved") return items.map((m: any, index) => ({ url: echoMediaProxyUrl(postId, index), type: m.type === "video" ? "video" : "image" }));
  if (!authorId || !userId || authorId !== userId) return [];
  const paths = items.map((m: any) => m.path).filter((path: unknown): path is string => typeof path === "string" && isOwnedEchoStoragePath(path, authorId));
  if (!paths.length) return [];
  void sb;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
  return items.flatMap((m: any) => {
    if (typeof m.path !== "string" || !isOwnedEchoStoragePath(m.path, authorId)) return [];
    const signed = data?.find((d) => d.path === m.path);
    return signed?.signedUrl ? [{ url: signed.signedUrl, type: m.type === "video" ? "video" : "image" }] : [];
  });
}

async function attachAuthors(sb: Sb, posts: any[]) {
  const ids = Array.from(new Set(posts.map((p) => p.author_id).filter((id): id is string => typeof id === "string")));
  if (ids.length === 0) return [];
  const { data: profiles } = await (sb as any).rpc("echo_member_cards", { _ids: ids });
  const map = new Map((profiles ?? []).map((p: any) => [p.id, p]));
  return posts.map((p) => ({ ...p, author: p.author_id ? map.get(p.author_id) ?? null : null }));
}

// ============ Profile ============
export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) =>
    z.object({ userId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: ownProfile, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    // Other members' full profiles are private; fall back to their public card.
    let profile: any = ownProfile;
    if (!profile) {
      const { data: cards } = await (supabase as any).rpc("echo_member_cards", { _ids: [data.userId] });
      profile = cards?.[0] ?? null;
    }

    const { count: postsCount } = await supabase
      .from("echo_posts")
      .select("id", { count: "exact", head: true })
      .eq("author_id", data.userId);

    const { data: counts } = await (supabase as any).rpc("echo_follow_counts", { _uid: data.userId });
    const followers = Number(counts?.[0]?.followers ?? 0);
    const following = Number(counts?.[0]?.following ?? 0);

    let bannerUrl: string | null = null;
    if (profile?.banner_url && data.userId === context.userId && isOwnedEchoStoragePath(profile.banner_url, context.userId)) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(profile.banner_url, SIGNED_URL_TTL);
      bannerUrl = signed?.signedUrl ?? null;
    }
    let avatarUrl: string | null = profile?.avatar_url ?? null;
    if (avatarUrl && !avatarUrl.startsWith("https://")) {
      avatarUrl = data.userId === context.userId && isOwnedEchoStoragePath(avatarUrl, context.userId)
        ? (await (await import("@/integrations/supabase/client.server")).supabaseAdmin.storage.from(BUCKET).createSignedUrl(avatarUrl, SIGNED_URL_TTL)).data?.signedUrl ?? null
        : (profile?.id ? echoAvatarProxyUrl(profile.id) : null);
    }

    return {
      profile: profile ? { ...profile, banner_signed_url: bannerUrl, avatar_signed_url: avatarUrl } : null,
      postsCount: postsCount ?? 0,
      followers: followers ?? 0,
      following: following ?? 0,
    };
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    full_name?: string;
    username?: string;
    bio?: string;
    interests?: string[];
    location?: string;
    heritage_origins?: string[];
    languages?: string[];
    social_links?: Record<string, string>;
    website?: string;
    banner_url?: string;
    avatar_url?: string;
  }) =>
    z.object({
      full_name: z.string().max(80).optional(),
      username: z.string().min(2).max(40).regex(/^[a-z0-9_.]+$/).optional(),
      bio: z.string().max(500).optional(),
      interests: z.array(z.string().max(40)).max(20).optional(),
      location: z.string().max(120).optional(),
      heritage_origins: z.array(z.string().max(60)).max(10).optional(),
      languages: z.array(z.string().max(40)).max(15).optional(),
      social_links: z.record(z.string(), z.string().max(200)).optional(),
      website: z.string().max(200).optional(),
      banner_url: z.string().max(500).optional(),
      avatar_url: z.string().max(500).optional(),
    }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    for (const path of [data.avatar_url, data.banner_url]) {
      if (path !== undefined && path !== null && !isOwnedEchoStoragePath(path, userId)) {
        throw new Error("Profile images must belong to your account.");
      }
    }
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: userId, ...data, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Posts ============
export const getEchoSubmissionPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (error) throw new Error("Echoes publishing permissions could not be checked.");
    const roles = new Set((data ?? []).map((row) => row.role));
    return { isAdmin: roles.has("admin"), isVerifiedArtisan: roles.has("verified_artisan") };
  });

export const createPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    title?: string;
    caption?: string;
    story?: string;
    media: Array<{ path: string; type: "image" | "video" }>;
    category?: string;
    state?: string;
    location?: string;
    tags?: string[];
    submitToLibrary?: boolean;
    status?: "draft" | "published";
    postType?: "artisan_story" | "traveller_post";
  }) =>
    z.object({
      title: z.string().max(140).optional(),
      caption: z.string().max(2200).optional(),
      story: z.string().max(20000).optional(),
      media: z.array(mediaItem).max(10).default([]),
      category: z.string().max(60).optional(),
      state: z.string().max(60).optional(),
      location: z.string().max(160).optional(),
      tags: z.array(z.string().max(40)).max(15).optional(),
      submitToLibrary: z.boolean().optional(),
      status: z.enum(["draft", "published"]).default("published"),
      postType: z.enum(["artisan_story", "traveller_post"]).default("traveller_post"),
    }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.media.some((item) => !isOwnedEchoStoragePath(item.path, userId))) {
      throw new Error("Each uploaded item must belong to your account.");
    }
    const mediaType =
      data.media.length === 0 ? "text"
      : data.media.length > 1 && data.media.some((m) => m.type !== data.media[0].type) ? "mixed"
      : data.media[0].type === "video" ? "video" : "photo";

    const { data: post, error } = await supabase
      .from("echo_posts")
      .insert({
        author_id: userId,
        status: data.status,
        post_type: data.postType,
        title: data.title ?? null,
        caption: data.caption ?? null,
        story: data.story ?? null,
        media: data.media,
        media_type: mediaType,
        category: data.category ?? null,
        state: data.state ?? null,
        location: data.location ?? null,
        tags: data.tags ?? [],
        submitted_to_library: !!data.submitToLibrary,
        submitted_to_library_at: data.submitToLibrary ? new Date().toISOString() : null,
      })
      .select("id, moderation_status, post_type")
      .single();
    if (error) throw new Error(error.message);
    return { id: post.id, moderationStatus: post.moderation_status, postType: post.post_type };
  });

export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string }) =>
    z.object({ postId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { data: post } = await context.supabase.from("echo_posts").select("author_id,media").eq("id", data.postId).eq("author_id", context.userId).maybeSingle();
    if (!post) throw new Error("Echo not found.");
    const { error } = await context.supabase.from("echo_posts").delete().eq("id", data.postId).eq("author_id", context.userId);
    if (error) throw new Error(error.message);
    const paths = (Array.isArray(post.media) ? post.media : []).map((item: any) => item?.path).filter((path: unknown): path is string => typeof path === "string" && isOwnedEchoStoragePath(path, context.userId));
    if (paths.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.storage.from(BUCKET).remove(paths);
    }
    return { ok: true };
  });

export const listFeed = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { limit?: number; category?: string; state?: string; authorId?: string; libraryOnly?: boolean; search?: string }) =>
    z.object({
      limit: z.number().int().min(1).max(50).default(20),
      category: z.string().optional(),
      state: z.string().optional(),
      authorId: z.string().uuid().optional(),
      libraryOnly: z.boolean().optional(),
      search: z.string().trim().max(500).optional(),
    }).parse(input ?? {})
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase
      .from("echo_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.category) q = q.eq("category", data.category);
    if (data.state) q = q.eq("state", data.state);
    if (data.authorId) q = q.eq("author_id", data.authorId);
    if (data.libraryOnly) q = q.eq("submitted_to_library", true);
    if (data.search) {
      // Both author lookup and post search use the caller's client, preserving RLS.
      const { data: authors, error: authorError } = await (supabase as any).rpc("echo_public_authors");
      if (authorError) throw new Error(authorError.message);
      const needle = data.search.toLowerCase();
      const matched = ((authors ?? []) as any[]).filter((a) => (a.full_name ?? "").toLowerCase().includes(needle));
      q = q.or(echoSearchFilter(data.search, matched.map((author) => author.id)));
    }
    const { data: posts, error } = await q;
    if (error) throw new Error(error.message);

    const ids = (posts ?? []).map((p) => p.id);
    const [likes, saves] = await Promise.all([
      ids.length ? supabase.from("echo_likes").select("post_id").eq("user_id", userId).in("post_id", ids) : Promise.resolve({ data: [] as any[] }),
      ids.length ? supabase.from("echo_saves").select("post_id").eq("user_id", userId).in("post_id", ids) : Promise.resolve({ data: [] as any[] }),
    ]);
    const likedSet = new Set((likes.data ?? []).map((r: any) => r.post_id));
    const savedSet = new Set((saves.data ?? []).map((r: any) => r.post_id));

    const withAuthors = await attachAuthors(supabase as unknown as Sb, posts ?? []);
    const enriched = await Promise.all(
      withAuthors.map(async (p: any) => ({
        ...p,
        media: safeMedia(p.media),
        media_signed: await signMedia(supabase as unknown as Sb, p.id, p.author_id, p.status, p.media, userId, p.moderation_status),
        liked_by_me: likedSet.has(p.id),
        saved_by_me: savedSet.has(p.id),
      }))
    );
    return enriched;
  });

export const getPost = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string }) =>
    z.object({ postId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: post, error } = await supabase.from("echo_posts").select("*").eq("id", data.postId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!post) {
      const { data: published, error: publishedError } = await supabase.from("echo_published_feed").select("*").eq("id", data.postId).maybeSingle();
      if (publishedError) throw new Error(publishedError.message);
      return published ? (await publicAuthors(supabase as unknown as Sb, [published]))[0] : null;
    }
    const [authors, liked, saved] = await Promise.all([
      attachAuthors(supabase as unknown as Sb, [post]),
      supabase.from("echo_likes").select("post_id").eq("user_id", userId).eq("post_id", post.id).maybeSingle(),
      supabase.from("echo_saves").select("post_id").eq("user_id", userId).eq("post_id", post.id).maybeSingle(),
    ]);
    return {
      ...authors[0],
      media: safeMedia(post.media),
      media_signed: await signMedia(supabase as unknown as Sb, post.id, post.author_id, post.status, post.media, userId, post.moderation_status),
      liked_by_me: !!liked.data,
      saved_by_me: !!saved.data,
    };
  });

// ============ Likes / Saves ============
export const toggleLike = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string }) =>
    z.object({ postId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase.from("echo_likes").select("post_id").eq("user_id", userId).eq("post_id", data.postId).maybeSingle();
    if (existing) {
      await supabase.from("echo_likes").delete().eq("user_id", userId).eq("post_id", data.postId);
      return { liked: false };
    }
    await supabase.from("echo_likes").insert({ user_id: userId, post_id: data.postId });
    return { liked: true };
  });

export const toggleSave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string }) =>
    z.object({ postId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase.from("echo_saves").select("post_id").eq("user_id", userId).eq("post_id", data.postId).maybeSingle();
    if (existing) {
      await supabase.from("echo_saves").delete().eq("user_id", userId).eq("post_id", data.postId);
      return { saved: false };
    }
    await supabase.from("echo_saves").insert({ user_id: userId, post_id: data.postId });
    return { saved: true };
  });

export const submitToLibrary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string }) =>
    z.object({ postId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("echo_posts")
      .update({ submitted_to_library: true, submitted_to_library_at: new Date().toISOString() })
      .eq("id", data.postId)
      .eq("author_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listSaved = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: saves } = await supabase
      .from("echo_saves")
      .select("post_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    const ids = (saves ?? []).map((s) => s.post_id);
    if (!ids.length) return [];
    const { data: posts } = await supabase.from("echo_posts").select("*").in("id", ids);
    const withAuthors = await attachAuthors(supabase as unknown as Sb, posts ?? []);
    const enriched = await Promise.all(
      withAuthors.map(async (p: any) => ({
        ...p,
        media: safeMedia(p.media),
        media_signed: await signMedia(supabase as unknown as Sb, p.id, p.author_id, p.status, p.media, userId, p.moderation_status),
        liked_by_me: false,
        saved_by_me: true,
      }))
    );
    // Re-order to saves order
    const order = new Map(ids.map((id, i) => [id, i]));
    enriched.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return enriched;
  });

// ============ Comments ============
export const listComments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string }) =>
    z.object({ postId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: comments, error } = await supabase
      .from("echo_comments")
      .select("*")
      .eq("post_id", data.postId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((comments ?? []).map((c) => c.author_id)));
    const { data: profiles } = ids.length
      ? await (supabase as any).rpc("echo_member_cards", { _ids: ids })
      : { data: [] as any[] };
    const map = new Map((profiles ?? []).map((p: any) => [p.id, p]));
    return (comments ?? []).map((c: any) => ({ ...c, author: map.get(c.author_id) ?? null }));
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; content: string; parentCommentId?: string }) =>
    z.object({
      postId: z.string().uuid(),
      content: z.string().min(1).max(1000).trim(),
      parentCommentId: z.string().uuid().optional(),
    }).parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("echo_comments")
      .insert({
        post_id: data.postId,
        author_id: userId,
        content: data.content,
        parent_comment_id: data.parentCommentId ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

// ============ Library bridge (public, no auth required) ============
export const listLibraryEchoes = createServerFn({ method: "GET" })
  .inputValidator((input: { limit?: number }) =>
    z.object({ limit: z.number().int().min(1).max(30).default(12) }).parse(input ?? {})
  )
  .handler(async ({ data }) => {
    // Only library-submitted posts and limited author fields are exposed here.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as unknown as Sb;
    const { data: posts, error } = await sb
      .from("echo_published_feed")
      .select("id, title, caption, media, category, state, created_at, author_id, likes_count")
      .eq("submitted_to_library", true)
      .order("submitted_to_library_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);

    return await publicAuthors(sb, posts ?? []);
  });

const publicFeedInput = z.object({
  search: z.string().trim().max(500).default(""),
  category: z.string().optional(), authorId: z.string().uuid().optional(),
  offset: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(50).default(24),
});

async function publicAuthors(sb: Sb, posts: any[]) {
  const { data, error } = await sb.rpc("echo_public_authors");
  if (error) throw new Error(error.message);
  const authors = new Map((data ?? []).map((a) => [a.id, a]));
  return Promise.all(posts.map(async (post) => {
    const author = post.author_id ? authors.get(post.author_id) : null;
    let avatar = author?.avatar_url ?? null;
    if (avatar && !avatar.startsWith("https://")) {
      avatar = post.author_id && isOwnedEchoStoragePath(avatar, post.author_id) ? echoAvatarProxyUrl(post.author_id) : null;
    }
    return { ...post, is_anonymous_archive: !post.author_id, media: safeMedia(post.media), author: author ? { ...author, avatar_url: avatar } : null,
      media_signed: await signMedia(sb, post.id, post.author_id, "published", post.media, undefined, "approved"), liked_by_me: false, saved_by_me: false };
  }));
}

export const listPublishedEchoes = createServerFn({ method: "GET" })
  .inputValidator((input: z.input<typeof publicFeedInput>) => publicFeedInput.parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient();
    let query = sb.from("echo_published_feed").select("*", { count: "exact" })
      .order("featured", { ascending: false }).order("created_at", { ascending: false }).order("id");
    if (data.authorId) query = query.eq("author_id", data.authorId);
    if (data.category && data.category !== "All") query = query.in("category", echoCategories(data.category));
    if (data.search) {
      const { data: authors, error } = await sb.rpc("echo_public_authors");
      if (error) throw new Error(error.message);
      const ids = (authors ?? []).filter((a) => a.full_name?.toLowerCase().includes(data.search.toLowerCase())).map((a) => a.id);
      query = query.or(echoSearchFilter(data.search, ids));
    }
    const { data: posts, count, error } = await query.range(data.offset, data.offset + data.limit - 1);
    if (error) throw new Error(error.message);
    return { posts: await publicAuthors(sb, posts ?? []), total: count ?? 0 };
  });

export const getPublishedEcho = createServerFn({ method: "GET" })
  .inputValidator((input: { postId: string }) => z.object({ postId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: post, error } = await sb.from("echo_published_feed").select("*").eq("id", data.postId).maybeSingle();
    if (error) throw new Error(error.message);
    return post ? (await publicAuthors(sb, [post]))[0] : null;
  });

export const getEchoAuthor = createServerFn({ method: "GET" })
  .inputValidator((input: { authorId: string }) => z.object({ authorId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { data: authors, error } = await publicClient().rpc("echo_public_authors");
    if (error) throw new Error(error.message);
    return (authors ?? []).find((a) => a.id === data.authorId) ?? null;
  });

export const getEchoReviewQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roleRows, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError) throw new Error("Review permissions could not be checked.");
    if (!(roleRows ?? []).some((row) => row.role === "admin")) return { authorized: false, posts: [] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: posts, error } = await supabaseAdmin.from("echo_posts").select("id, author_id, title, caption, story, media, media_type, category, state, location, tags, created_at, post_type, moderation_status, featured")
      .in("moderation_status", ["pending", "approved"]).order("moderation_status", { ascending: false }).order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Pending Echoes could not be loaded.");
    const signedPaths = (posts ?? []).flatMap((post) => (Array.isArray(post.media) ? post.media : []).flatMap((item: any, mediaIndex: number) =>
      typeof item?.path === "string" && isOwnedEchoStoragePath(item.path, post.author_id)
        ? [{ postId: post.id, mediaIndex, path: item.path, type: item.type === "video" ? "video" : "image" }]
        : []));
    const { data: signed } = signedPaths.length
      ? await supabaseAdmin.storage.from(BUCKET).createSignedUrls(signedPaths.map((item) => item.path), SIGNED_URL_TTL)
      : { data: [] };
    return {
      authorized: true,
      posts: (posts ?? []).map((post) => ({
        ...post,
        media: safeMedia(post.media),
        media_signed: signedPaths.flatMap((item) => {
          if (item.postId !== post.id) return [];
          const result = signed?.find((entry) => entry.path === item.path);
          return result?.signedUrl ? [{ url: result.signedUrl, type: item.type }] : [];
        }),
      })),
    };
  });

export const reviewEchoSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ postId: z.string().uuid(), decision: z.enum(["approved", "rejected"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: roleRows, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError || !(roleRows ?? []).some((row) => row.role === "admin")) throw new Error("Only administrators can review Echoes.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: post, error } = await supabaseAdmin.from("echo_posts").update({ moderation_status: data.decision })
      .eq("id", data.postId).eq("moderation_status", "pending").select("id").maybeSingle();
    if (error || !post) throw new Error("This Echo is no longer waiting for review.");
    return { ok: true };
  });

export const setEchoFeatured = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ postId: z.string().uuid(), featured: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: roleRows, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (roleError || !(roleRows ?? []).some((row) => row.role === "admin")) throw new Error("Only administrators can feature Echoes.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("echo_posts").update({ featured: data.featured }).eq("id", data.postId);
    if (error) throw new Error("This Echo could not be updated.");
    return { ok: true };
  });

export const listMyEchoes = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("echo_posts").select("*").eq("author_id", context.userId).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return await Promise.all((data ?? []).map(async (post) => ({ ...post, media: safeMedia(post.media), media_signed: await signMedia(context.supabase as unknown as Sb, post.id, post.author_id, post.status, post.media, context.userId, post.moderation_status) })));
  });

export const editEcho = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; title: string; caption: string; story: string; status: "draft" | "published" }) =>
    z.object({ id: z.string().uuid(), title: z.string().max(140), caption: z.string().max(2200), story: z.string().max(20000), status: z.enum(["draft", "published"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { id, ...fields } = data;
    const { data: updated, error } = await context.supabase.from("echo_posts").update(fields).eq("id", id).eq("author_id", context.userId).select("id").single();
    if (error) throw new Error(error.message);
    return updated;
  });
