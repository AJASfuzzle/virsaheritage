import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Info, Map as MapIcon, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FlightButton, LegConnector, MapsButton, StopFacts, StopTypeChip, VerifiedBadge } from "@/components/guide/StopBits";
import { useAuth } from "@/hooks/use-auth";
import { getEchoSubmissionPermissions } from "@/lib/echoes.functions";
import { getGuideTrailPage, getMyStopReviews, submitStopReview } from "@/lib/guide-trails.functions";
import { BUDGET_LABEL, BUDGET_TIERS, getGuideTrail, ratingLabel, visibleByBudget, type BudgetTier, type GuideStop } from "@/lib/guide-trails";

const trailQuery = (slug: string) => queryOptions({
  queryKey: ["guide-trail", slug],
  queryFn: async () => {
    const data = await getGuideTrailPage({ data: { slug } });
    if (!data) throw notFound();
    return data;
  },
});

export const Route = createFileRoute("/trails/guide/$slug")({
  loader: ({ context, params }) => {
    if (!getGuideTrail(params.slug)) throw notFound();
    return context.queryClient.ensureQueryData(trailQuery(params.slug));
  },
  head: ({ params }) => {
    const trail = getGuideTrail(params.slug);
    const title = trail ? `${trail.title} - VIRSA Trail` : "Trail - VIRSA";
    const description = trail?.tagline ?? "A VIRSA heritage trail.";
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary" },
      ...(trail ? [] : [{ name: "robots", content: "noindex" }]),
    ] };
  },
  component: GuideTrailPage,
  notFoundComponent: () => <main className="px-5 pb-24 pt-32 text-center"><h1 className="font-display text-4xl">Trail not found</h1><Link to="/trails" className="mt-6 inline-block text-primary hover:underline">← Back to Trails</Link></main>,
  errorComponent: ({ error }: ErrorComponentProps) => <main className="px-5 pb-24 pt-32 text-center"><h1 className="font-display text-3xl">This trail could not be loaded</h1><p role="alert" className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : "Please try again."}</p><Link to="/trails" className="mt-6 inline-block text-primary hover:underline">← Back to Trails</Link></main>,
});

type MyReview = { stop_id: string; rating: number; review: string | null; status: string };

function GuideTrailPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(trailQuery(slug));
  const { user } = useAuth();
  const { trail, stops, legs, ratings, reviews, affiliateTemplate } = data;
  const [day, setDay] = useState(1);
  const [budget, setBudget] = useState<BudgetTier | null>(null);
  const fetchMine = useServerFn(getMyStopReviews);
  const fetchPermissions = useServerFn(getEchoSubmissionPermissions);
  const { data: mine = [] } = useQuery({ queryKey: ["my-stop-reviews", user?.id], queryFn: () => fetchMine(), enabled: !!user });
  const { data: permissions } = useQuery({ queryKey: ["echo-permissions", user?.id], queryFn: () => fetchPermissions(), enabled: !!user });

  const days = useMemo(() => Array.from({ length: Math.max(trail.days, ...stops.map((stop) => stop.day_number)) }, (_, index) => index + 1), [trail.days, stops]);
  const numberOf = useMemo(() => new Map(stops.map((stop, index) => [stop.id, index + 1])), [stops]);
  const legByStop = useMemo(() => new Map(legs.map((leg) => [leg.from_stop_id, leg])), [legs]);
  const dayStops = stops.filter((stop) => stop.day_number === day);
  const shown = visibleByBudget(dayStops, budget);
  const hiddenCount = dayStops.length - shown.length;
  const shownIds = new Set(shown.map((stop) => stop.id));
  const know = {
    safety: shown.filter((stop) => stop.safety_notes).map((stop) => `${stop.name}: ${stop.safety_notes}`),
    hours: shown.filter((stop) => stop.open_days).map((stop) => `${stop.name}: ${stop.open_days}`),
    access: shown.filter((stop) => stop.wheelchair_access !== "unknown").map((stop) => `${stop.name}: ${stop.wheelchair_access === "yes" ? "wheelchair accessible" : stop.wheelchair_access === "partial" ? "partly wheelchair accessible" : "not wheelchair accessible"}`),
  };

  return <main className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-24 sm:px-6 sm:pt-28">
    <Link to="/trails" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16} aria-hidden="true" /> Trails</Link>

    <header className="mt-4 overflow-hidden rounded-[2rem] border border-border bg-card/60 p-5 shadow-[var(--shadow-soft)] sm:p-8">
      <p className="text-[10px] uppercase tracking-[0.28em] text-primary">Hidden Gems · {trail.city}</p>
      <h1 className="mt-2 font-display text-4xl leading-tight text-balance sm:text-5xl">{trail.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{trail.tagline}</p>
      <p className="mt-3 text-xs text-muted-foreground">{trail.days} days · {stops.length} stops</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/atlas" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/30 bg-primary/8 px-4 text-sm font-medium text-primary hover:bg-primary/15"><MapIcon className="h-4 w-4" aria-hidden="true" /> See on the Atlas</Link>
        {permissions?.isAdmin && <Link to="/admin/trails" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm hover:bg-accent/15">Edit this trail</Link>}
      </div>
    </header>

    <div role="tablist" aria-label="Trail days" className="mt-6 flex gap-2">
      {days.map((value) => <button key={value} type="button" role="tab" aria-selected={day === value} onClick={() => setDay(value)} className={`min-h-11 flex-1 rounded-full border px-4 text-sm font-medium transition ${day === value ? "border-transparent gradient-ember text-primary-foreground" : "border-border bg-card/50 text-foreground hover:bg-accent/15"}`}>Day {value}</button>)}
    </div>

    <div className="mt-4" role="group" aria-label="Budget filter">
      <p className="text-xs text-muted-foreground">Show stops up to</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" aria-pressed={budget === null} onClick={() => setBudget(null)} className={`min-h-9 rounded-full border border-border px-3.5 text-xs ${budget === null ? "bg-foreground text-background" : "bg-card text-foreground"}`}>Any budget</button>
        {BUDGET_TIERS.map((tier) => <button key={tier} type="button" aria-pressed={budget === tier} onClick={() => setBudget(tier)} className={`min-h-9 rounded-full border border-border px-3.5 text-xs ${budget === tier ? "bg-foreground text-background" : "bg-card text-foreground"}`}>{BUDGET_LABEL[tier]}</button>)}
      </div>
      {hiddenCount > 0 && <p className="mt-2 text-xs text-muted-foreground" role="status">{hiddenCount} {hiddenCount === 1 ? "stop is" : "stops are"} hidden because {hiddenCount === 1 ? "it costs" : "they cost"} more than this.</p>}
    </div>

    <section className="mt-5 rounded-3xl border border-primary/25 bg-primary/5 p-5" aria-labelledby="know-before">
      <h2 id="know-before" className="flex items-center gap-2 font-display text-xl"><Info className="h-4 w-4 text-primary" aria-hidden="true" /> Know before you go</h2>
      {([["Safety", know.safety], ["Hours", know.hours], ["Access", know.access]] as const).map(([label, items]) => <div key={label} className="mt-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</h3>
        {items.length ? <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">Not yet researched for Day {day}. Please check locally.</p>}
      </div>)}
    </section>

    <ol className="mt-6" aria-label={`Day ${day} stops`}>
      {shown.map((stop, index) => {
        const next = stops[(numberOf.get(stop.id) ?? 0)];
        const showLeg = !!next && shownIds.has(next.id) && index < shown.length - 1;
        return <li key={stop.id}>
          <article className="rounded-3xl border border-border bg-card/55 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary" aria-label={`Stop ${numberOf.get(stop.id)}`}>{numberOf.get(stop.id)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><StopTypeChip type={stop.stop_type} /><VerifiedBadge stop={stop} /></div>
                <h3 className="mt-2 font-display text-2xl leading-snug">{stop.name}</h3>
                {stop.photo_url && <div className="mt-3 overflow-hidden rounded-2xl bg-background/40"><img src={stop.photo_url} alt={stop.name} width={960} height={540} loading="lazy" className="aspect-[16/9] w-full object-cover" /></div>}
                <div className="mt-3"><StopFacts stop={stop} /></div>
                <div className="mt-4"><MapsButton stop={stop} /></div>
                {(stop.stop_type === "arrival" || stop.stop_type === "departure") && <FlightButton template={affiliateTemplate} trailSlug={trail.slug} direction={stop.stop_type} city={trail.city} />}
                <StopRating stop={stop} summary={ratings[stop.id]} reviews={reviews[stop.id] ?? []} mine={(mine as MyReview[]).find((item) => item.stop_id === stop.id)} signedIn={!!user} slug={slug} />
              </div>
            </div>
          </article>
          {showLeg ? <LegConnector leg={legByStop.get(stop.id)} /> : index < shown.length - 1 ? <div className="h-4" /> : null}
        </li>;
      })}
      {!shown.length && <li className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{dayStops.length ? "No stops fit this budget on this day." : "No stops are recorded for this day yet."}</li>}
    </ol>
  </main>;
}

function StopRating({ stop, summary, reviews, mine, signedIn, slug }: {
  stop: GuideStop; summary: { count: number; average: number | null } | undefined;
  reviews: Array<{ id: string; rating: number; review: string }>; mine: MyReview | undefined; signedIn: boolean; slug: string;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [text, setText] = useState(mine?.review ?? "");
  const queryClient = useQueryClient();
  const submit = useServerFn(submitStopReview);
  const save = useMutation({
    mutationFn: () => submit({ data: { stopId: stop.id, rating, review: text } }),
    onSuccess: async () => { toast.success("Thanks. Your review will appear once it has been checked."); setOpen(false); await queryClient.invalidateQueries({ queryKey: ["my-stop-reviews"] }); },
    onError: (error: Error) => toast.error(error.message || "Your review could not be saved."),
  });
  return <section className="mt-5 border-t border-border pt-4" aria-label={`Ratings for ${stop.name}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="inline-flex items-center gap-1.5 text-sm font-medium"><Star className="h-4 w-4 text-primary" aria-hidden="true" /> {ratingLabel(summary?.count ?? 0, summary?.average ?? null)}</p>
      {signedIn
        ? <Button type="button" size="sm" variant="outline" onClick={() => { setRating(mine?.rating ?? rating); setText(mine?.review ?? text); setOpen((value) => !value); }}>{mine ? "Edit my rating" : "Rate this stop"}</Button>
        : <Link to="/auth" search={{ mode: "signin", redirect: `/trails/guide/${slug}` }} className="text-xs text-primary underline">Sign in to rate</Link>}
    </div>
    {mine && <p className="mt-2 text-xs text-muted-foreground">Your rating: {mine.rating} of 5 · {mine.status === "approved" ? "published" : mine.status === "rejected" ? "not approved" : "waiting for review"}</p>}
    {reviews.length > 0 && <ul className="mt-3 space-y-2">{reviews.map((item) => <li key={item.id} className="rounded-xl bg-background/40 p-3 text-sm"><span className="text-xs text-muted-foreground">{item.rating} of 5 · VIRSA traveller</span><p className="mt-1">{item.review}</p></li>)}</ul>}
    {open && signedIn && <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); if (rating < 1) { toast.error("Choose 1 to 5 stars."); return; } save.mutate(); }}>
      <div role="radiogroup" aria-label="Your rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} ${value === 1 ? "star" : "stars"}`} onClick={() => setRating(value)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-accent/15"><Star className={`h-6 w-6 ${value <= rating ? "fill-primary text-primary" : "text-muted-foreground"}`} aria-hidden="true" /></button>)}
      </div>
      <Textarea value={text} maxLength={500} rows={3} aria-label="Short review" placeholder="A short review (optional)" onChange={(event) => setText(event.target.value)} />
      <div className="flex items-center gap-3"><Button type="submit" size="sm" disabled={save.isPending}>{save.isPending ? "Saving…" : "Send for review"}</Button><p className="text-[11px] text-muted-foreground">Reviews are checked before they appear.</p></div>
    </form>}
  </section>;
}
