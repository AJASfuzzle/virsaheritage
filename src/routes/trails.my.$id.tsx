import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Clock3, Coins, LocateFixed, MapPin, Printer, Share2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { checkInGeneratedTrailStop, getMyGeneratedTrail, startGeneratedTrail } from "@/lib/trail-planner.functions";
import { tripAnswersSchema } from "@/lib/trail-planner";
import { COINS_PER_STOP, COINS_TRAIL_BONUS } from "@/lib/trail-rewards";

const STORAGE_KEY = "virsa.trail-planner.v1";

export const Route = createFileRoute("/trails/my/$id")({
  head: () => ({ meta: [
    { title: "My VIRSA Trail" },
    { name: "description", content: "Your saved heritage itinerary from VIRSA." },
    { property: "og:title", content: "My VIRSA Trail" },
    { property: "og:description", content: "A personal journey through India's living heritage." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: GeneratedTrailPage,
});

function GeneratedTrailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();
  const getTrail = useServerFn(getMyGeneratedTrail);
  const startTrail = useServerFn(startGeneratedTrail);
  const checkIn = useServerFn(checkInGeneratedTrailStop);
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [busyStop, setBusyStop] = useState<string | null>(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["generated-trail", id, user?.id ?? "signed-out"],
    queryFn: () => getTrail({ data: { trailId: id } }),
    enabled: !!user && !loading,
  });

  const stops = data?.stops ?? [];
  const checkedIds = useMemo(() => new Set((data?.checkins ?? []).map((checkin) => checkin.stop_id)), [data?.checkins]);
  const selectedStop = stops.find((stop) => stop.id === activeStopId) ?? null;

  const saveAnswersForEdit = (change?: "slower" | "food" | "hidden" | "shopping") => {
    const checked = tripAnswersSchema.safeParse(data?.trail.answers);
    if (!checked.success) {
      toast.error("These saved choices cannot be reopened for editing.");
      return;
    }
    let answers = checked.data;
    if (change === "slower") answers = { ...answers, pace: "Slow" };
    if (change === "food") answers = { ...answers, vibes: [...new Set([...answers.vibes, "Food and flavours"])].slice(0, 3), cuisines: answers.cuisines.length ? answers.cuisines : ["Surprise me"] };
    if (change === "hidden") answers = { ...answers, recognition: "Hidden gems only" };
    if (change === "shopping") answers = { ...answers, vibes: [...new Set([...answers.vibes, "Shopping and markets"])].slice(0, 3) };
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ answers, step: change ? 4 : 11, preview: null })); } catch { /* ignore */ }
    void navigate({ to: "/trails/plan" });
  };

  const doCheckIn = async (stopId: string) => {
    if (!navigator.geolocation) { toast.error("This browser cannot share your location for a check-in."); return; }
    setBusyStop(stopId);
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const result = await checkIn({ data: { stopId, lat: position.coords.latitude, lng: position.coords.longitude } });
        if (!result.ok) {
          if (result.reason === "too_far") toast.error(`You are ${result.distance_m} m away. Get within ${result.required_m} m of the stop.`);
          else if (result.reason === "already_checked_in") toast.info("You have already checked in at this stop.");
          else toast.error("That check-in could not be recorded.");
        } else {
          if (result.earned) toast.success(`+${result.earned} VIRSA Coins earned`);
          if (result.trail_complete) toast.success("Trail unlocked · all required stops are complete.", { duration: 5000 });
          await refetch();
          await queryClient.invalidateQueries({ queryKey: ["my-generated-trails"] });
        }
      } catch (requestError) {
        toast.error(requestError instanceof Error ? requestError.message : "Check-in could not be completed.");
      } finally { setBusyStop(null); }
    }, (geoError) => { setBusyStop(null); toast.error(geoError.message || "Location permission is needed to check in."); }, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 5_000 });
  };

  const share = async () => {
    const text = `${data?.trail.title ?? "My VIRSA trail"}\n${data?.trail.tagline ?? "A heritage journey from VIRSA."}\nThis saved itinerary is private to your VIRSA account.\n${window.location.href}`;
    try {
      if (navigator.share) await navigator.share({ title: data?.trail.title ?? "My VIRSA trail", text, url: window.location.href });
      else { await navigator.clipboard.writeText(text); toast.success("Trail link copied. Only you can open this saved trail while sharing is not enabled."); }
    } catch { /* cancelled share sheet */ }
  };

  if (!user && !loading) return <main className="mx-auto min-h-screen max-w-2xl px-5 pt-32 text-center"><h1 className="font-display text-4xl">Your saved trail is private</h1><p className="mt-3 text-muted-foreground">Sign in with the account that created it to view this itinerary.</p><Link to="/auth" search={{ mode: "signin", redirect: `/trails/my/${id}` }} className="mt-6 inline-flex rounded-full gradient-ember px-6 py-3 text-sm font-medium text-primary-foreground">Sign in</Link></main>;
  if (isLoading || loading) return <main className="mx-auto min-h-screen max-w-5xl px-5 pt-32"><p className="text-muted-foreground">Opening your saved trail…</p></main>;
  if (error || !data) return <main className="mx-auto min-h-screen max-w-3xl px-5 pt-32"><Link to="/trails" className="text-sm text-primary">← Back to trails</Link><h1 className="mt-5 font-display text-4xl">This trail isn’t available</h1><p className="mt-2 text-muted-foreground">It may have been removed or belongs to another account.</p></main>;

  const days = (data.trail.daily_summaries as Array<{ dayNumber: number; date: string; state: string | null; theme: string; totalTravelMinutes: number; spendBand: string; seasonNote: string }> | null) ?? [];
  const groupedStops = new Map<number, typeof stops>();
  for (const stop of stops) groupedStops.set(stop.day_number, [...(groupedStops.get(stop.day_number) ?? []), stop]);

  return <main className="mx-auto min-h-screen max-w-6xl px-4 pb-20 pt-24 sm:px-6 sm:pt-28">
    <style>{`@media print { header, footer, nav, button, .no-print { display:none !important } main { padding:0 !important; max-width:none !important } section { break-inside:avoid } body { background:white !important; color:black !important } }`}</style>
    <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3"><Link to="/trails" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16}/> Trails</Link><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => window.print()} className="gap-2"><Printer size={15}/> Print itinerary</Button><Button variant="outline" onClick={() => void share()} className="gap-2"><Share2 size={15}/> Share</Button></div></div>
    <section className="rounded-[2rem] border border-border bg-card/60 p-5 shadow-[var(--shadow-soft)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[0.25em] text-primary">YOUR JOURNEY</p><h1 className="mt-2 font-display text-4xl leading-tight sm:text-5xl">{data.trail.title}</h1><p className="mt-3 max-w-3xl text-sm text-muted-foreground">{data.trail.tagline}</p><p className="mt-3 text-xs text-muted-foreground">{data.trail.start_date} – {data.trail.end_date} · {data.progress?.status ?? data.trail.status}</p></div><div className="rounded-2xl border border-primary/20 bg-primary/8 p-4 text-sm"><p className="font-medium">VIRSA Coins</p><p className="mt-1 text-xs text-muted-foreground">{COINS_PER_STOP} per new mapped stop · {COINS_TRAIL_BONUS} when every required stop is complete</p></div></div>
      {(data.trail.fallback_used || !stops.some((stop) => stop.why_it_fits)) && <p className="mt-5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">VIRSA used its archive-based route because the personalised ordering was unavailable. The places remain real VIRSA catalogue entries.</p>}
      {stops.some((stop) => stop.place && !stop.place.verified) && <p className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-muted-foreground">Some archive details are not independently verified. Confirm current conditions and opening times locally.</p>}
      <div className="no-print mt-5 flex flex-wrap gap-2"><Button onClick={async () => { const { error: startError } = await startTrail({ data: { trailId: id } }).then(() => ({ error: null })).catch((startError: Error) => ({ error: startError })); if (startError) toast.error(startError.message); else { toast.success("Trail started"); await queryClient.invalidateQueries({ queryKey: ["generated-trail", id] }); } }} className="gap-2"><MapPin size={15}/> Start this trail</Button><Button variant="outline" onClick={() => saveAnswersForEdit()} className="gap-2">Regenerate <Sparkles size={15}/></Button></div>
      <div className="no-print mt-4 flex flex-wrap gap-2"><Button variant="ghost" size="sm" onClick={() => saveAnswersForEdit("slower")}>Make it slower</Button><Button variant="ghost" size="sm" onClick={() => saveAnswersForEdit("food")}>More food</Button><Button variant="ghost" size="sm" onClick={() => saveAnswersForEdit("hidden")}>More hidden gems</Button><Button variant="ghost" size="sm" onClick={() => saveAnswersForEdit("shopping")}>More shopping</Button></div>
    </section>

    <div className="mt-6 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-4">{days.map((day) => <section key={day.dayNumber} className="rounded-3xl border border-border bg-card/50 p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] uppercase tracking-[0.22em] text-primary">DAY {day.dayNumber} · {day.date}</p><h2 className="mt-1 font-display text-2xl">{day.theme}</h2><p className="mt-1 text-xs text-muted-foreground">{day.state ?? "State not mapped"} · about {day.totalTravelMinutes} minutes between stops</p></div><span className="rounded-full bg-background/50 px-3 py-1 text-xs text-muted-foreground">{day.spendBand}</span></div>
          <p className="mt-3 text-xs text-muted-foreground">{day.seasonNote}</p>
          <ol className="mt-5 space-y-4">{(groupedStops.get(day.dayNumber) ?? []).map((stop) => {
            const place = stop.place as { id: string; name: string; place: string; state: string | null; district: string | null; lat: number; lng: number; category: string; tags: string[]; verified: boolean; source_kind: string; short_heritage_note: string | null; opening_hours_note: string | null; dietary_tags: string[]; allergen_tags: string[] | null; cuisine_tags: string[]; accessible: boolean | null; shopping_categories: string[]; local_phrase_id: string | null; image_url: string | null } | null;
            const checked = checkedIds.has(stop.id);
            return <li key={stop.id} className={`rounded-2xl border p-4 transition ${activeStopId === stop.id ? "border-primary/50 bg-primary/5" : "border-border bg-background/30"}`} onClick={() => setActiveStopId(stop.id)}>
              <div className="flex items-start gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{stop.stop_order}</span><div className="min-w-0 flex-1"><p className="text-xs text-primary">{stop.planned_time} · {stop.travel_minutes_from_previous ? `${stop.travel_minutes_from_previous} min from previous` : "Start"}</p><h3 className="mt-1 font-display text-xl">{place?.name ?? "VIRSA heritage stop"}</h3><p className="text-xs text-muted-foreground">{place?.place ?? "Place details unavailable"}{place?.state ? ` · ${place.state}` : ""}</p>{place?.image_url && <div className="mt-3 overflow-hidden rounded-xl bg-background/40"><img src={place.image_url} alt={place.name} width={960} height={540} loading="lazy" className="aspect-[16/9] w-full object-cover" /></div>}{stop.heritage_note && <p className="mt-3 text-sm leading-relaxed text-foreground/85">{stop.heritage_note}</p>}<p className="mt-2 text-xs text-muted-foreground">{stop.why_it_fits}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">{(place?.tags ?? []).map((tag) => <span key={tag} className="rounded-full bg-primary/8 px-2.5 py-1 text-[10px]">{tag}</span>)}{place?.dietary_tags?.length ? place.dietary_tags.map((tag) => <span key={tag} className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px]">{tag}</span>) : null}</div>
                {!place?.verified && <p className="mt-3 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[10px] text-amber-800 dark:text-amber-200">VIRSA archive · verify current details locally</p>}
                {place?.opening_hours_note ? <p className="mt-3 text-xs text-muted-foreground">{place.opening_hours_note} Hours can change; please confirm locally.</p> : <p className="mt-3 text-xs text-muted-foreground">Hours can change; please confirm locally.</p>}
                {stop.safety_note && <p className="mt-2 text-xs text-amber-700 dark:text-amber-200">{stop.safety_note}</p>}
                {stop.local_phrase ? <p className="mt-3 text-sm">{stop.local_phrase} <span className="text-xs text-muted-foreground">Audio will be available when a sourced Kitab recording is linked.</span></p> : <p className="mt-3 text-xs text-muted-foreground">No sourced local phrase is attached to this stop yet.</p>}
                <Button className="no-print mt-4 gap-2" size="sm" variant={checked ? "outline" : "default"} disabled={checked || busyStop === stop.id} onClick={(event) => { event.stopPropagation(); void doCheckIn(stop.id); }}>{checked ? <><Check size={14}/> Checked in</> : busyStop === stop.id ? <><Clock3 size={14}/> Checking…</> : <><LocateFixed size={14}/> Check in here</>}</Button>
                {checked && <Link to="/echoes/new" search={{ trailId: id, stopId: stop.id }} className="no-print mt-2 inline-flex min-h-9 items-center rounded-full border border-primary/30 bg-primary/8 px-3 text-xs font-medium text-primary hover:bg-primary/15">Share this moment on Echoes</Link>}
              </div></div>
            </li>;
          })}{!groupedStops.get(day.dayNumber)?.length && <li className="rounded-xl bg-background/40 p-4 text-sm text-muted-foreground">No mapped VIRSA stops are recorded for this day yet.</li>}</ol>
        </section>)}</div>
      <aside className="lg:sticky lg:top-24 lg:self-start"><section className="rounded-3xl border border-border bg-card/55 p-4 sm:p-5"><div className="flex items-center justify-between"><h2 className="font-display text-2xl">Your route</h2><Link to="/atlas" className="text-xs text-primary hover:underline">Open the Atlas</Link></div><TrailMiniMap stops={stops} activeStopId={selectedStop?.id ?? null} onSelect={setActiveStopId}/><div className="mt-4 rounded-xl border border-border bg-background/35 p-3 text-xs text-muted-foreground"><p className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-red-700"/> Start · first recorded stop</p><p className="mt-2">Straight-line map distances are estimates. Check local transport and route conditions.</p></div><p className="mt-3 text-[11px] text-muted-foreground">Select a numbered stop to highlight it in the itinerary.</p></section>
        <section className="no-print mt-4 rounded-3xl border border-border bg-card/50 p-5"><h2 className="font-display text-xl">Tune the weave</h2><p className="mt-1 text-xs text-muted-foreground">Edits reopen your answers before creating a new saved itinerary.</p><div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => saveAnswersForEdit("slower")}>Slower</Button><Button size="sm" variant="outline" onClick={() => saveAnswersForEdit("food")}>More food</Button><Button size="sm" variant="outline" onClick={() => saveAnswersForEdit("hidden")}>Hidden gems</Button><Button size="sm" variant="outline" onClick={() => saveAnswersForEdit("shopping")}>Shopping</Button></div><p className="mt-4 text-xs text-muted-foreground">Dietary, restaurant, accessibility, opening-hours, and weather data will appear only when verified place records are added.</p></section>
        <p className="no-print mt-4 flex items-center gap-2 text-xs text-muted-foreground"><Coins size={14} className="text-primary"/> New visits use the existing VIRSA balance and ledger.</p>
      </aside>
    </div>
  </main>;
}

type MapStop = { id: string; place_id: string; stop_order: number; place: { lat: number; lng: number; name: string } | null };
function TrailMiniMap({ stops, activeStopId, onSelect }: { stops: MapStop[]; activeStopId: string | null; onSelect: (id: string) => void }) {
  const points = stops.flatMap((stop) => stop.place ? [{ stop, x: stop.place.lng, y: stop.place.lat }] : []);
  if (!points.length) return <div className="mt-4 grid h-64 place-items-center rounded-2xl bg-background/40 text-sm text-muted-foreground">No place coordinates to map.</div>;
  const minX = Math.min(...points.map((point) => point.x)); const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y)); const maxY = Math.max(...points.map((point) => point.y));
  const project = (lng: number, lat: number) => ({ x: 16 + (lng - minX) / (maxX - minX || 1) * 268, y: 228 - (lat - minY) / (maxY - minY || 1) * 196 });
  const route = points.map((point) => { const value = project(point.x, point.y); return `${value.x},${value.y}`; }).join(" ");
  return <svg viewBox="0 0 300 250" role="img" aria-label="Map of saved route stops" className="mt-4 h-64 w-full rounded-2xl border border-border bg-background/40">
    <polyline points={route} fill="none" stroke="var(--primary)" strokeWidth="1.7" strokeDasharray="4 3" />
    {points.map(({ stop, x, y }, index) => { const position = project(x, y); const selected = activeStopId === stop.id; return <g key={stop.id} role="button" tabIndex={0} aria-label={`Select stop ${stop.stop_order}: ${stop.place?.name ?? "Place"}`} onClick={() => onSelect(stop.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(stop.id); } }} className="cursor-pointer"><circle cx={position.x} cy={position.y} r={selected ? 8 : index === 0 ? 7 : 5} fill={index === 0 ? "#9b1c31" : selected ? "var(--primary)" : "var(--accent)"} stroke="var(--background)" strokeWidth="2"/><text x={position.x} y={position.y + 2.5} textAnchor="middle" fontSize="6" fill="white">{index === 0 ? "•" : stop.stop_order}</text></g>; })}
  </svg>;
}