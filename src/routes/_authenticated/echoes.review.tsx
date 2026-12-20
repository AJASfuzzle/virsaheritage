import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Check, Loader2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { getEchoReviewQueue, reviewEchoSubmission, setEchoFeatured } from "@/lib/echoes.functions";

export const Route = createFileRoute("/_authenticated/echoes/review")({
  head: () => ({ meta: [
    { title: "Review Echoes - VIRSA" },
    { name: "description", content: "Review traveller stories and manage featured Echoes." },
    { property: "og:title", content: "Review Echoes - VIRSA" },
    { property: "og:description", content: "Review community travel stories before they appear publicly." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: EchoReviewPage,
});

function EchoReviewPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const load = useServerFn(getEchoReviewQueue);
  const decide = useServerFn(reviewEchoSubmission);
  const feature = useServerFn(setEchoFeatured);
  const query = useQuery({ queryKey: ["echo-review-queue", user?.id], queryFn: () => load(), enabled: !!user });
  const review = useMutation({
    mutationFn: decide,
    onSuccess: async () => { toast.success("Review saved"); await qc.invalidateQueries({ queryKey: ["echo-review-queue"] }); await qc.invalidateQueries({ queryKey: ["echoes-feed"] }); },
    onError: (error: Error) => toast.error(error.message || "The review could not be saved."),
  });
  const toggleFeatured = useMutation({
    mutationFn: feature,
    onSuccess: async () => { toast.success("Featured status updated"); await qc.invalidateQueries({ queryKey: ["echo-review-queue"] }); await qc.invalidateQueries({ queryKey: ["echoes-feed"] }); },
    onError: (error: Error) => toast.error(error.message || "Featured status could not be updated."),
  });

  if (loading || query.isLoading) return <main className="mx-auto min-h-screen max-w-4xl px-5 pt-32 text-sm text-muted-foreground">Loading review workspace…</main>;
  if (query.error) return <main className="mx-auto min-h-screen max-w-4xl px-5 pt-32"><p role="alert" className="text-destructive">The review workspace could not be opened.</p></main>;
  if (!query.data?.authorized) return <main className="mx-auto min-h-screen max-w-3xl px-5 pt-32"><h1 className="font-display text-3xl">Review access is restricted</h1><p className="mt-2 text-sm text-muted-foreground">Only VIRSA administrators can review or feature Echoes.</p><Link to="/echoes" className="mt-5 inline-block text-primary">Back to Echoes</Link></main>;

  const posts = query.data.posts;
  return <main className="mx-auto min-h-screen max-w-4xl space-y-6 px-5 pb-24 pt-28">
    <Link to="/echoes/dashboard" className="text-sm text-primary">← Echoes dashboard</Link>
    <header><p className="text-[10px] uppercase tracking-[0.25em] text-primary">VIRSA moderation</p><h1 className="mt-2 font-display text-4xl">Review submissions</h1><p className="mt-2 text-sm text-muted-foreground">Traveller posts stay private until approved. Approved posts can be featured in the public Echoes feed.</p></header>
    {!posts.length && <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No traveller stories are waiting for review.</div>}
    {posts.map((post) => <article key={post.id} className="rounded-3xl border border-border bg-card/60 p-5 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><span className={`rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.15em] ${post.moderation_status === "pending" ? "bg-amber-500/10 text-amber-700 dark:text-amber-200" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"}`}>{post.moderation_status === "pending" ? "Pending review" : "Approved"}</span><h2 className="mt-3 font-display text-2xl">{post.title ?? "Untitled echo"}</h2><p className="mt-1 text-xs text-muted-foreground">{post.post_type === "artisan_story" ? "Artisan story" : "Traveller moment"} · {post.category ?? "Uncategorised"}{post.location ? ` · ${post.location}` : ""}</p></div><time className="text-xs text-muted-foreground">{new Date(post.created_at).toLocaleDateString()}</time></div>
      {post.media_signed.map((media, index) => <div key={`${post.id}-${index}`} className="mt-4 aspect-video max-w-xl overflow-hidden rounded-xl bg-background/40">{media.type === "video" ? <video src={media.url} controls preload="none" className="h-full w-full object-contain" /> : <img src={media.url} alt={post.title ?? "Echo submission"} width={960} height={540} className="h-full w-full object-contain" loading="lazy" />}</div>)}
      {post.caption && <p className="mt-4 whitespace-pre-wrap text-sm">{post.caption}</p>}{post.story && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{post.story}</p>}
      {!!post.tags?.length && <div className="mt-3 flex flex-wrap gap-1.5">{post.tags.map((tag: string) => <span key={tag} className="rounded-full bg-primary/8 px-2.5 py-1 text-[10px] text-primary">#{tag}</span>)}</div>}
      <div className="mt-5 flex flex-wrap gap-2">{post.moderation_status === "pending" ? <><Button disabled={review.isPending} onClick={() => review.mutate({ data: { postId: post.id, decision: "approved" } })} className="gap-2"><Check size={15}/> Approve</Button><Button disabled={review.isPending} variant="outline" onClick={() => review.mutate({ data: { postId: post.id, decision: "rejected" } })} className="gap-2"><X size={15}/> Reject</Button></> : <Button disabled={toggleFeatured.isPending} variant={post.featured ? "default" : "outline"} onClick={() => toggleFeatured.mutate({ data: { postId: post.id, featured: !post.featured } })} className="gap-2"><Star size={15} className={post.featured ? "fill-current" : ""}/>{post.featured ? "Remove featured" : "Feature in Echoes"}</Button>}</div>
    </article>)}
    {(review.isPending || toggleFeatured.isPending) && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/> Saving review…</p>}
  </main>;
}