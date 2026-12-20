import { isOwnedEchoStoragePath } from "./echoes-media";

export type EchoToArchive = {
  id: string;
  author_id: string;
  status: string;
  moderation_status: string;
  title: string | null;
  caption: string | null;
  story: string | null;
  media: unknown;
  media_type: string;
  category: string | null;
  state: string | null;
  location: string | null;
  tags: string[] | null;
  created_at: string;
  likes_count: number;
  comments_count: number;
  saves_count: number;
  submitted_to_library: boolean;
  submitted_to_library_at: string | null;
};

export function archivePublishedEcho(post: EchoToArchive, ownerId: string) {
  if (post.status !== "published" || post.moderation_status !== "approved" || post.author_id !== ownerId) return null;
  const media = Array.isArray(post.media) ? post.media : [];
  const publicMedia = media.map((item: any) => ({
    type: item?.type === "video" ? "video" : "image",
    ...(Number.isFinite(item?.width) ? { width: item.width } : {}),
    ...(Number.isFinite(item?.height) ? { height: item.height } : {}),
  }));
  const mediaPaths = media.flatMap((item: any, index) =>
    typeof item?.path === "string" && isOwnedEchoStoragePath(item.path, ownerId) && /\.(jpe?g|png|webp|mp4|webm)$/i.test(item.path)
      ? [{ post_id: post.id, media_index: index, object_path: item.path, media_type: item.type === "video" ? "video" : "image" }]
      : [],
  );

  return {
    echo: {
      id: post.id,
      title: post.title,
      caption: post.caption,
      story: post.story,
      media: publicMedia,
      media_type: post.media_type,
      category: post.category,
      state: post.state,
      location: post.location,
      tags: post.tags ?? [],
      likes_count: post.likes_count,
      comments_count: post.comments_count,
      saves_count: post.saves_count,
      submitted_to_library: post.submitted_to_library,
      submitted_to_library_at: post.submitted_to_library_at,
      created_at: post.created_at,
    },
    mediaPaths,
  };
}