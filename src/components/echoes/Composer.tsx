import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import { Upload, X, Image as ImageIcon, Film, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { createPost, getEchoSubmissionPermissions } from "@/lib/echoes.functions";
import { checkEchoUpload } from "@/lib/echoes-media";
import { echoTripTags } from "@/lib/echo-trip-tags";

const CATEGORIES = [
  "Festivals", "Cuisine", "Crafts", "Music", "Dance", "Architecture",
  "Oral histories", "Languages", "Traditions", "Photographs", "Recipes", "Family stories",
];

const STATES = [
  "Andhra Pradesh", "Assam", "Bihar", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jammu & Kashmir", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Ladakh", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Tripura", "Arunachal Pradesh",
];

type PickedMedia = { file: File; preview: string; type: "image" | "video"; path?: string };
export type EchoTripContext = { trailId: string; trailTitle: string; stopId: string; stopName: string; place: string; state: string | null };

async function compressEchoImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap === "undefined") return file;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    if (file.size <= 1_000_000 && Math.max(bitmap.width, bitmap.height) <= 1920) return file;
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
    if (!blob || !blob.type.startsWith("image/")) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${blob.type === "image/webp" ? "webp" : "png"}`, { type: blob.type, lastModified: file.lastModified });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

export function Composer({ onPosted, tripContext }: { onPosted?: (result: { id: string; moderationStatus: string; postType: string }) => void; tripContext?: EchoTripContext | null }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const create = useServerFn(createPost);
  const permissions = useServerFn(getEchoSubmissionPermissions);
  const { data: publishPermissions } = useQuery({ queryKey: ["echo-submission-permissions", user?.id], queryFn: () => permissions(), enabled: !!user, staleTime: 60_000 });

  const [files, setFiles] = useState<PickedMedia[]>([]);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [story, setStory] = useState("");
  const [category, setCategory] = useState<string>("");
  const [state, setState] = useState<string>("");
  const [location, setLocation] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [submitToLib, setSubmitToLib] = useState(false);
  const [postType, setPostType] = useState<"artisan_story" | "traveller_post">("traveller_post");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextStatus = useRef<"draft" | "published">("published");

  useEffect(() => {
    if (!tripContext) return;
    setTitle((current) => current || `A moment at ${tripContext.stopName}`);
    setLocation((current) => current || tripContext.place);
  }, [tripContext]);

  const reset = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview));
    setFiles([]);
    setTitle(""); setCaption(""); setStory("");
    setCategory(""); setState(""); setLocation(""); setTagsInput("");
    setSubmitToLib(false); setPostType("traveller_post");
  };

  const pick = (list: FileList | null) => {
    if (!list) return;
    const picked: PickedMedia[] = [];
    for (const f of Array.from(list)) {
      if (files.length + picked.length >= 10) break;
      const checked = checkEchoUpload(f.type, f.size);
      if (!checked.ok) {
        toast.error(checked.reason === "too_large"
          ? "Images must be 8 MB or less; videos must be 20 MB or less."
          : "Choose a JPEG, PNG, WebP, MP4 or WebM file.");
        continue;
      }
      picked.push({ file: f, preview: URL.createObjectURL(f), type: checked.kind });
    }
    setFiles((prev) => [...prev, ...picked].slice(0, 10));
  };

  const removeAt = (i: number) => {
    URL.revokeObjectURL(files[i].preview);
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Please sign in");
      if (!files.length && !caption.trim() && !story.trim()) throw new Error("Add media or words");

      // Upload files to bucket
      setUploading(true);
      const uploaded: Array<{ path: string; type: "image" | "video" }> = [];
      try {
        for (const f of files) {
          const compressed = f.type === "image" ? await compressEchoImage(f.file) : f.file;
          const checked = checkEchoUpload(compressed.type, compressed.size);
          if (!checked.ok) throw new Error("One of the selected files is no longer valid.");
          const path = `${user.id}/${crypto.randomUUID()}.${checked.extension}`;
          const { error } = await supabase.storage.from("echoes-media").upload(path, compressed, {
            cacheControl: "3600",
            upsert: false,
            contentType: compressed.type,
          });
          if (error) throw error;
          uploaded.push({ path, type: checked.kind });
        }
        setUploading(false);

        const contextTags = tripContext ? echoTripTags(tripContext.trailTitle, tripContext.stopName) : [];
        const tags = [...new Set([...contextTags, ...tagsInput.split(/[,\s]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean)])].slice(0, 15);
        return await create({
          data: {
            title: title.trim() || undefined,
            caption: caption.trim() || undefined,
            story: story.trim() || undefined,
            media: uploaded,
            category: category || undefined,
            state: state || undefined,
            location: location.trim() || undefined,
            tags,
            submitToLibrary: submitToLib,
            status: nextStatus.current,
            postType,
          },
        });
      } catch (error) {
        setUploading(false);
        if (uploaded.length) {
          await supabase.storage.from("echoes-media").remove(uploaded.map((item) => item.path));
        }
        throw error;
      }
    },
    onSuccess: (res: { id: string; moderationStatus: string; postType: string }) => {
      if (nextStatus.current === "draft") toast.success("Draft saved");
      else if (res.moderationStatus === "pending") toast.success("Submitted for review", { description: "Your traveller story will appear on Echoes after moderation." });
      else toast.success("Echo published");
      qc.invalidateQueries({ queryKey: ["echoes-feed"] });
      qc.invalidateQueries({ queryKey: ["library-echoes"] });
      reset();
      onPosted?.(res);
    },
    onError: (err: any) => {
      setUploading(false);
      toast.error(err?.message ?? "Couldn't publish");
    },
  });

  if (!user) {
    return (
      <div className="rounded-3xl border border-[var(--glass-border)] bg-[var(--card)] p-8 text-center shadow-[var(--shadow-soft)]">
        <Sparkles className="mx-auto h-6 w-6 text-primary" />
        <p className="mt-3 font-display text-xl">Sign in to share your echo</p>
        <p className="mt-1 text-sm text-muted-foreground">Your stories become part of a living archive.</p>
        <a href="/auth?mode=signin" className="mt-4 inline-flex rounded-full gradient-ember px-5 py-2.5 text-sm font-medium text-primary-foreground">Sign in</a>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-[var(--glass-border)] bg-[var(--card)] p-6 shadow-[var(--shadow-soft)] sm:p-8"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.28em] text-primary/85">Share an echo</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl">A memory worth carrying forward</h2>
        </div>
      </div>
      {tripContext && <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground"><p>From your trail <strong className="text-foreground">{tripContext.trailTitle}</strong> · {tripContext.stopName}. The trail and stop will be added as tags.</p><div className="mt-2 flex flex-wrap gap-1.5"><span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] text-primary">trail:{tripContext.trailTitle}</span><span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] text-primary">stop:{tripContext.stopName}</span></div></div>}
      {publishPermissions?.isAdmin || publishPermissions?.isVerifiedArtisan ? <fieldset className="mt-5 grid gap-2 sm:grid-cols-2"><legend className="mb-2 text-sm font-medium">What are you sharing?</legend><label className={`cursor-pointer rounded-xl border p-3 text-sm ${postType === "traveller_post" ? "border-primary/50 bg-primary/8" : "border-border bg-background/30"}`}><input className="mr-2 accent-primary" type="radio" name="echo-post-type" value="traveller_post" checked={postType === "traveller_post"} onChange={() => setPostType("traveller_post")} />Traveller moment<span className="mt-1 block pl-6 text-xs text-muted-foreground">Sent for review before it appears publicly.</span></label><label className={`cursor-pointer rounded-xl border p-3 text-sm ${postType === "artisan_story" ? "border-primary/50 bg-primary/8" : "border-border bg-background/30"}`}><input className="mr-2 accent-primary" type="radio" name="echo-post-type" value="artisan_story" checked={postType === "artisan_story"} onChange={() => setPostType("artisan_story")} />Artisan story<span className="mt-1 block pl-6 text-xs text-muted-foreground">For verified artisans and administrators.</span></label></fieldset> : <p className="mt-4 text-xs text-muted-foreground">Traveller stories are reviewed before appearing publicly. Artisan stories are reserved for verified artisans.</p>}

      {/* media picker */}
      <div className="mt-5">
        {files.length === 0 ? (
          <label className="block cursor-pointer rounded-2xl border border-dashed border-white/15 bg-background/40 p-10 text-center hover:bg-background/60">
            <Upload className="mx-auto h-7 w-7 text-primary" />
            <div className="mt-2 text-sm">Drag photos or videos here, or click to choose</div>
            <div className="text-xs text-muted-foreground">Up to 10 items · images up to 8 MB · videos up to 20 MB</div>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
          </label>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {files.map((f, i) => (
                <div key={i} className="group relative aspect-square overflow-hidden rounded-xl bg-black/30">
                  {f.type === "video" ? (
                    <video src={f.preview} className="h-full w-full object-cover" />
                  ) : (
                    <img src={f.preview} alt="" className="h-full w-full object-cover" />
                  )}
                  <button
                    onClick={() => removeAt(i)}
                    className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                    {f.type === "video" ? <Film className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                  </div>
                </div>
              ))}
              {files.length < 10 && (
                <button
                  onClick={() => inputRef.current?.click()}
                  className="aspect-square rounded-xl border border-dashed border-white/15 text-xs text-muted-foreground hover:bg-white/5"
                >
                  + Add more
                </button>
              )}
            </div>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
          </>
        )}
      </div>

      {/* fields */}
      <div className="mt-5 grid gap-4">
        <div>
          <Label htmlFor="e-title">Title (optional)</Label>
          <Input id="e-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Give your echo a name" maxLength={140} />
        </div>
        <div>
          <Label htmlFor="e-caption">Caption</Label>
          <Textarea id="e-caption" rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="A line, a feeling, a memory…" maxLength={2200} />
        </div>
        <div>
          <Label htmlFor="e-story">Story (optional, longer)</Label>
          <Textarea id="e-story" rows={5} value={story} onChange={(e) => setStory(e.target.value)} placeholder="The fuller story - why this matters, who it belongs to, what it preserves." />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="e-cat">Heritage category</Label>
            <select id="e-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background/40 px-3 text-sm">
              <option value="">Select…</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="e-state">Region / state</Label>
            <select id="e-state" value={state} onChange={(e) => setState(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background/40 px-3 text-sm">
              <option value="">Select…</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="e-loc">Location (optional)</Label>
            <Input id="e-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Old Delhi, Chandni Chowk" />
          </div>
          <div>
            <Label htmlFor="e-tags">Tags</Label>
            <Input id="e-tags" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="festival, weaving, monsoon" />
          </div>
        </div>
        <label className="mt-1 flex items-start gap-3 rounded-2xl border border-[var(--glass-border)] bg-background/40 p-4">
          <input type="checkbox" checked={submitToLib} onChange={(e) => setSubmitToLib(e.target.checked)} className="mt-1 h-4 w-4" />
          <span className="text-sm">
            <span className="font-medium">Add to the Library</span>
            <span className="block text-xs text-muted-foreground">Make this echo part of the permanent, searchable archive.</span>
          </span>
        </label>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2">
        <Button variant="ghost" onClick={reset} disabled={submit.isPending}>Clear</Button>
        <Button variant="outline" onClick={() => { nextStatus.current = "draft"; submit.mutate(); }} disabled={submit.isPending}>Save draft</Button>
        <Button onClick={() => { nextStatus.current = "published"; submit.mutate(); }} disabled={submit.isPending} className="gradient-ember text-primary-foreground">
          {submit.isPending ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {uploading ? "Uploading…" : "Publishing…"}</>
          ) : (
            <>Publish echo</>
          )}
        </Button>
      </div>
    </motion.div>
  );
}
