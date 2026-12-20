import { describe, expect, it } from "vitest";
import {
  checkEchoUpload,
  echoMediaMimeFromPath,
  isOwnedEchoStoragePath,
  storagePathFromSignedUrl,
} from "./echoes-media";

describe("Echo media safeguards", () => {
  it("allows supported images and short web videos only within their size caps", () => {
    expect(checkEchoUpload("image/jpeg", 1024)).toMatchObject({ ok: true, kind: "image", extension: "jpg" });
    expect(checkEchoUpload("video/mp4", 20 * 1024 * 1024)).toMatchObject({ ok: true, kind: "video", extension: "mp4" });
    expect(checkEchoUpload("image/jpeg", 8 * 1024 * 1024 + 1)).toEqual({ ok: false, reason: "too_large" });
    expect(checkEchoUpload("video/webm", 20 * 1024 * 1024 + 1)).toEqual({ ok: false, reason: "too_large" });
    expect(checkEchoUpload("image/svg+xml", 1000)).toEqual({ ok: false, reason: "unsupported_type" });
    expect(checkEchoUpload("video/mp4", 1000, false)).toEqual({ ok: false, reason: "unsupported_type" });
  });

  it("only accepts a simple storage object path inside its owner's folder", () => {
    expect(isOwnedEchoStoragePath("user-a/photo.jpg", "user-a")).toBe(true);
    expect(isOwnedEchoStoragePath("user-b/photo.jpg", "user-a")).toBe(false);
    expect(isOwnedEchoStoragePath("user-a/../user-b/photo.jpg", "user-a")).toBe(false);
    expect(isOwnedEchoStoragePath("user-a\\photo.jpg", "user-a")).toBe(false);
  });

  it("derives content types from the restricted file extensions", () => {
    expect(echoMediaMimeFromPath("member/video.webm")).toBe("video/webm");
    expect(echoMediaMimeFromPath("member/payload.html")).toBeNull();
  });

  it("extracts only paths from signed links for the matching private bucket", () => {
    expect(storagePathFromSignedUrl("https://storage.example/storage/v1/object/sign/captures/user-1/frame.jpg?token=hidden", "captures"))
      .toBe("user-1/frame.jpg");
    expect(storagePathFromSignedUrl("https://storage.example/storage/v1/object/sign/other/user-1/frame.jpg", "captures"))
      .toBeNull();
  });
});