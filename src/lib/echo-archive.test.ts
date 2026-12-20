import { describe, expect, it } from "vitest";
import { archivePublishedEcho, type EchoToArchive } from "./echo-archive";

const post: EchoToArchive = {
  id: "post-1", author_id: "member-1", status: "published", moderation_status: "approved", title: "A memory", caption: null,
  story: "A family story", media: [{ path: "member-1/one.jpg", type: "image" }, { path: "member-2/private.jpg", type: "image" }],
  media_type: "photo", category: null, state: null, location: null, tags: [], created_at: "2026-01-01T00:00:00Z",
  likes_count: 2, comments_count: 1, saves_count: 0, submitted_to_library: false, submitted_to_library_at: null,
};

describe("anonymous Echo archive", () => {
  it("retains a published story without exposing author or storage paths", () => {
    const archived = archivePublishedEcho(post, "member-1");
    expect(archived?.echo).not.toHaveProperty("author_id");
    expect(archived?.echo.media).toEqual([{ type: "image" }, { type: "image" }]);
    expect(archived?.mediaPaths).toEqual([{ post_id: "post-1", media_index: 0, object_path: "member-1/one.jpg", media_type: "image" }]);
  });

  it("does not archive drafts or another account's posts", () => {
    expect(archivePublishedEcho({ ...post, status: "draft" }, "member-1")).toBeNull();
    expect(archivePublishedEcho({ ...post, moderation_status: "pending" }, "member-1")).toBeNull();
    expect(archivePublishedEcho({ ...post, moderation_status: "rejected" }, "member-1")).toBeNull();
    expect(archivePublishedEcho(post, "other-member")).toBeNull();
  });
});