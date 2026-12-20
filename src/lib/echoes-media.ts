export type EchoMediaKind = "image" | "video";

const UPLOADS: Record<string, { extension: string; kind: EchoMediaKind; maxBytes: number }> = {
  "image/jpeg": { extension: "jpg", kind: "image", maxBytes: 8 * 1024 * 1024 },
  "image/png": { extension: "png", kind: "image", maxBytes: 8 * 1024 * 1024 },
  "image/webp": { extension: "webp", kind: "image", maxBytes: 8 * 1024 * 1024 },
  "video/mp4": { extension: "mp4", kind: "video", maxBytes: 20 * 1024 * 1024 },
  "video/webm": { extension: "webm", kind: "video", maxBytes: 20 * 1024 * 1024 },
};

export type EchoUploadCheck =
  | { ok: true; kind: EchoMediaKind; extension: string }
  | { ok: false; reason: "unsupported_type" | "too_large" };

export function checkEchoUpload(type: string, size: number, allowVideo = true): EchoUploadCheck {
  const config = UPLOADS[type.toLowerCase()];
  if (!config || (!allowVideo && config.kind !== "image")) return { ok: false, reason: "unsupported_type" };
  if (!Number.isFinite(size) || size <= 0 || size > config.maxBytes) return { ok: false, reason: "too_large" };
  return { ok: true, kind: config.kind, extension: config.extension };
}

export function isOwnedEchoStoragePath(path: string, ownerId: string): boolean {
  if (!path || !ownerId || path.includes("\\") || path.startsWith("/")) return false;
  const parts = path.split("/");
  if (parts.length !== 2 || parts[0] !== ownerId) return false;
  return !!parts[1] && parts[1] !== "." && parts[1] !== "..";
}

export function echoMediaMimeFromPath(path: string): string | null {
  const extension = path.split(".").pop()?.toLowerCase();
  switch (extension) {
    case "jpg":
    case "jpeg": return "image/jpeg";
    case "png": return "image/png";
    case "webp": return "image/webp";
    case "mp4": return "video/mp4";
    case "webm": return "video/webm";
    default: return null;
  }
}

export function echoMediaProxyUrl(postId: string, index: number): string {
  return `/api/echo-media?postId=${encodeURIComponent(postId)}&index=${index}`;
}

export function echoAvatarProxyUrl(authorId: string): string {
  return `/api/echo-avatar?authorId=${encodeURIComponent(authorId)}`;
}

export function storagePathFromSignedUrl(value: string, bucket: string): string | null {
  try {
    const url = new URL(value);
    const prefix = `/storage/v1/object/sign/${bucket}/`;
    const index = url.pathname.indexOf(prefix);
    if (index < 0) return null;
    return decodeURIComponent(url.pathname.slice(index + prefix.length));
  } catch {
    return null;
  }
}