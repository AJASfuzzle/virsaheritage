import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown, Plus, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { deleteGuideStop, getGuideAdmin, importGuideStops, moderateStopReview, saveGuideLeg, saveGuideStop } from "@/lib/guide-trails.functions";
import { BUDGET_LABEL, BUDGET_TIERS, CSV_COLUMNS, DIET_OPTIONS, emptyStop, GUIDE_TRAILS, LEG_MODES, LEG_MODE_LABEL, parseStopsCsv, STOP_TYPES, STOP_TYPE_LABEL, WHEELCHAIR, type GuideLeg, type GuideStop, type LegInput, type StopInput } from "@/lib/guide-trails";

export const Route = createFileRoute("/_authenticated/admin/trails")({
  head: () => ({ meta: [
    { title: "Edit trails - VIRSA" },
    { name: "description", content: "Add and edit trail stops and the legs between them." },
    { property: "og:title", content: "Edit trails - VIRSA" },
    { property: "og:description", content: "VIRSA trail editor for administrators." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: AdminTrailsPage,
});

const NONE = "none";
const KEYS = ["guide-admin", "guide-trail", "guide-atlas-stops"];

function Pick({ label, value, options, onChange }: { label: string; value: string; options: Array<[string, string]>; onChange: (value: string) => void }) {
  return <div><Label className="text-xs">{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{options.map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent></Select></div>;
}
function Field({ label, value, onChange, long, type }: { label: string; value: string | null; onChange: (value: string | null) => void; long?: boolean; type?: string }) {
  const props = { value: value ?? "", "aria-label": label, className: "mt-1" };
  return <div className={long ? "sm:col-span-2" : ""}><Label className="text-xs">{label}</Label>{long
    ? <Textarea {...props} rows={2} onChange={(event) => onChange(event.target.value || null)} />
    : <Input {...props} type={type ?? "text"} onChange={(event) => onChange(event.target.value || null)} />}</div>;
}
const toStopInput = (stop: GuideStop): StopInput => { const { id: _id, ...rest } = stop; return rest; };
const numberOrNull = (value: string | null) => { if (value === null || value.trim() === "") return null; const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null; };

function AdminTrailsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const load = useServerFn(getGuideAdmin);
  const query = useQuery({ queryKey: ["guide-admin", user?.id], queryFn: () => load(), enabled: !!user });
  const [slug, setSlug] = useState(GUIDE_TRAILS[0]?.slug ?? "");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const refresh = async () => { await Promise.all(KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))); };
  const moderate = useServerFn(moderateStopReview);
  const decide = useMutation({ mutationFn: moderate, onSuccess: async () => { toast.success("Review updated"); await refresh(); }, onError: (error: Error) => toast.error(error.message) });

  if (query.isLoading) return <main className="mx-auto min-h-screen max-w-4xl px-5 pt-32 text-sm text-muted-foreground">Loading the trail editor…</main>;
  if (query.error) return <main className="mx-auto min-h-screen max-w-4xl px-5 pt-32"><p role="alert" className="text-destructive">The trail editor could not be opened.</p></main>;
  if (!query.data?.authorized) return <main className="mx-auto min-h-screen max-w-3xl px-5 pt-32"><h1 className="font-display text-3xl">Trail editing is restricted</h1><p className="mt-2 text-sm text-muted-foreground">Only VIRSA administrators can edit trails.</p><Link to="/trails" className="mt-5 inline-block text-primary">Back to Trails</Link></main>;

  const stops = query.data.stops.filter((stop) => stop.trail_slug === slug);
  const legs = new Map(query.data.legs.map((leg) => [leg.from_stop_id, leg]));
  const nextOrder = Math.max(0, ...stops.map((stop) => stop.stop_order)) + 1;
  const stopName = new Map(query.data.stops.map((stop) => [stop.id, stop.name]));

  return <main className="mx-auto min-h-screen max-w-4xl space-y-8 px-4 pb-24 pt-28 sm:px-6">
    <header>
      <p className="text-[10px] uppercase tracking-[0.25em] text-primary">VIRSA admin</p>
      <h1 className="mt-2 font-display text-4xl">Edit trails</h1>
      <p className="mt-2 text-sm text-muted-foreground">Add and edit stops and the legs between them. Leave a field empty when it has not been researched.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <Pick label="Trail" value={slug} options={GUIDE_TRAILS.map((trail) => [trail.slug, trail.title])} onChange={setSlug} />
        <Link to="/trails/guide/$slug" params={{ slug }} className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm hover:bg-accent/15">View trail page</Link>
      </div>
    </header>

    <section aria-labelledby="stops-heading">
      <div className="flex items-center justify-between gap-3"><h2 id="stops-heading" className="font-display text-2xl">Stops ({stops.length})</h2><Button type="button" size="sm" className="gap-2" onClick={() => setAdding((value) => !value)}><Plus size={15} /> Add stop</Button></div>
      {adding && <div className="mt-3 rounded-2xl border border-primary/30 bg-card/60 p-4"><StopForm key={nextOrder} id={null} initial={emptyStop(slug, nextOrder, stops.at(-1)?.day_number ?? 1)} onDone={async () => { setAdding(false); await refresh(); }} /></div>}
      <ol className="mt-4 space-y-2">
        {stops.map((stop, index) => <li key={stop.id} className="rounded-2xl border border-border bg-card/50">
          <button type="button" aria-expanded={openId === stop.id} onClick={() => setOpenId(openId === stop.id ? null : stop.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left">
            <span className="min-w-0"><span className="block truncate font-medium">{stop.stop_order}. {stop.name}</span><span className="block text-xs text-muted-foreground">Day {stop.day_number} · {STOP_TYPE_LABEL[stop.stop_type]} · {stop.verified_by_research ? "Verified" : "Not verified"}{stop.lat === null ? " · no map position" : ""}</span></span>
            <ChevronDown className={`h-4 w-4 shrink-0 transition ${openId === stop.id ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {openId === stop.id && <div className="space-y-6 border-t border-border p-4">
            <StopForm id={stop.id} initial={toStopInput(stop)} onDone={refresh} />
            {index < stops.length - 1 && <LegForm fromStopId={stop.id} nextName={stops[index + 1]?.name ?? "next stop"} leg={legs.get(stop.id)} onDone={refresh} />}
          </div>}
        </li>)}
      </ol>
    </section>

    <CsvImport slug={slug} nextOrder={nextOrder} onDone={refresh} />

    <section aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className="font-display text-2xl">Reviews waiting ({query.data.pendingReviews.length})</h2>
      {!query.data.pendingReviews.length && <p className="mt-2 text-sm text-muted-foreground">No reviews are waiting.</p>}
      <ul className="mt-3 space-y-2">{query.data.pendingReviews.map((review) => <li key={review.id} className="rounded-2xl border border-border bg-card/50 p-4">
        <p className="text-xs text-muted-foreground">{stopName.get(review.stop_id) ?? "Stop"} · {review.rating} of 5 · {new Date(review.created_at).toLocaleDateString()}</p>
        <p className="mt-1 text-sm">{review.review ?? "No written review."}</p>
        <div className="mt-3 flex gap-2"><Button size="sm" className="gap-2" disabled={decide.isPending} onClick={() => decide.mutate({ data: { id: review.id, decision: "approved" } })}><Check size={14} /> Approve</Button><Button size="sm" variant="outline" className="gap-2" disabled={decide.isPending} onClick={() => decide.mutate({ data: { id: review.id, decision: "rejected" } })}><X size={14} /> Reject</Button></div>
      </li>)}</ul>
    </section>
  </main>;
}

function StopForm({ id, initial, onDone }: { id: string | null; initial: StopInput; onDone: () => Promise<void> | void }) {
  const [stop, setStop] = useState<StopInput>(initial);
  const [lat, setLat] = useState(initial.lat === null ? "" : String(initial.lat));
  const [lng, setLng] = useState(initial.lng === null ? "" : String(initial.lng));
  const set = <K extends keyof StopInput>(key: K, value: StopInput[K]) => setStop((current) => ({ ...current, [key]: value }));
  const saveFn = useServerFn(saveGuideStop);
  const removeFn = useServerFn(deleteGuideStop);
  const save = useMutation({
    mutationFn: () => saveFn({ data: { id, stop: { ...stop, lat: numberOrNull(lat), lng: numberOrNull(lng) } } }),
    onSuccess: async () => { toast.success("Stop saved"); await onDone(); },
    onError: () => toast.error("The stop could not be saved. Check the name, the photo link (https) and that latitude and longitude are both filled or both empty."),
  });
  const remove = useMutation({ mutationFn: () => removeFn({ data: { id: id! } }), onSuccess: async () => { toast.success("Stop deleted"); await onDone(); }, onError: (error: Error) => toast.error(error.message) });
  return <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
    <Field label="Name" value={stop.name} onChange={(value) => set("name", value ?? "")} />
    <Pick label="Type" value={stop.stop_type} options={STOP_TYPES.map((type) => [type, STOP_TYPE_LABEL[type]])} onChange={(value) => set("stop_type", value as StopInput["stop_type"])} />
    <Field label="Day" type="number" value={String(stop.day_number)} onChange={(value) => set("day_number", Math.max(1, Math.round(numberOrNull(value) ?? 1)))} />
    <Field label="Order on the trail" type="number" value={String(stop.stop_order)} onChange={(value) => set("stop_order", Math.max(1, Math.round(numberOrNull(value) ?? 1)))} />
    <Field label="Short story" long value={stop.short_story} onChange={(value) => set("short_story", value)} />
    <Field label="Latitude" value={lat} onChange={(value) => setLat(value ?? "")} />
    <Field label="Longitude" value={lng} onChange={(value) => setLng(value ?? "")} />
    <Field label="Cost note" value={stop.cost_note} onChange={(value) => set("cost_note", value)} />
    <Pick label="Budget tier" value={stop.budget_tier ?? NONE} options={[[NONE, "Not recorded"], ...BUDGET_TIERS.map((tier): [string, string] => [tier, BUDGET_LABEL[tier]])]} onChange={(value) => set("budget_tier", value === NONE ? null : value as StopInput["budget_tier"])} />
    <Field label="Open days" value={stop.open_days} onChange={(value) => set("open_days", value)} />
    <Field label="Best time" value={stop.best_time} onChange={(value) => set("best_time", value)} />
    <Field label="Nearest metro" value={stop.nearest_metro} onChange={(value) => set("nearest_metro", value)} />
    <Pick label="Wheelchair access" value={stop.wheelchair_access} options={WHEELCHAIR.map((value) => [value, value[0]?.toUpperCase() + value.slice(1)])} onChange={(value) => set("wheelchair_access", value as StopInput["wheelchair_access"])} />
    <Field label="Safety notes" long value={stop.safety_notes} onChange={(value) => set("safety_notes", value)} />
    <Field label="Photo link (https)" long value={stop.photo_url} onChange={(value) => set("photo_url", value)} />
    {stop.stop_type === "eat" && <>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={stop.fssai_seen} onCheckedChange={(value) => set("fssai_seen", value === true)} /> FSSAI licence seen</label>
      <div className="flex flex-wrap items-center gap-4 text-sm">{DIET_OPTIONS.map((option) => <label key={option} className="flex items-center gap-2"><Checkbox checked={stop.diet_options.includes(option)} onCheckedChange={(value) => set("diet_options", value === true ? [...new Set([...stop.diet_options, option])] : stop.diet_options.filter((item) => item !== option))} /> {option === "veg" ? "Veg" : option === "jain" ? "Jain" : "Non-veg"}</label>)}</div>
      <Field label="Hygiene notes" long value={stop.hygiene_notes} onChange={(value) => set("hygiene_notes", value)} />
      <Field label="Allergen notes" long value={stop.allergen_notes} onChange={(value) => set("allergen_notes", value)} />
    </>}
    {stop.stop_type === "shop" && <>
      <Field label="Craft type" value={stop.craft_type} onChange={(value) => set("craft_type", value)} />
      <Field label="What is handmade" value={stop.handmade_note} onChange={(value) => set("handmade_note", value)} />
      <Field label="Fair-price note" long value={stop.fair_price_note} onChange={(value) => set("fair_price_note", value)} />
    </>}
    <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={stop.verified_by_research} onCheckedChange={(value) => set("verified_by_research", value === true)} /> Verified by VIRSA Research</label>
    <div className="flex flex-wrap gap-2 sm:col-span-2">
      <Button type="submit" size="sm" disabled={save.isPending}>{save.isPending ? "Saving…" : id ? "Save stop" : "Add stop"}</Button>
      {id && <Button type="button" size="sm" variant="outline" className="gap-2" disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete "${stop.name}" and its ratings?`)) remove.mutate(); }}><Trash2 size={14} /> Delete</Button>}
    </div>
  </form>;
}

function LegForm({ fromStopId, nextName, leg, onDone }: { fromStopId: string; nextName: string; leg: GuideLeg | undefined; onDone: () => Promise<void> | void }) {
  const [value, setValue] = useState<LegInput>({ from_stop_id: fromStopId, mode: leg?.mode ?? null, duration_note: leg?.duration_note ?? null, cost_note: leg?.cost_note ?? null, route_note: leg?.route_note ?? null, safety_note: leg?.safety_note ?? null });
  const set = <K extends keyof LegInput>(key: K, next: LegInput[K]) => setValue((current) => ({ ...current, [key]: next }));
  const saveFn = useServerFn(saveGuideLeg);
  const save = useMutation({ mutationFn: () => saveFn({ data: value }), onSuccess: async () => { toast.success("Leg saved"); await onDone(); }, onError: (error: Error) => toast.error(error.message) });
  return <form className="grid gap-3 rounded-2xl border border-dashed border-primary/30 p-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
    <h3 className="font-display text-lg sm:col-span-2">Leg to {nextName}</h3>
    <Pick label="Mode" value={value.mode ?? NONE} options={[[NONE, "Not recorded"], ...LEG_MODES.map((mode): [string, string] => [mode, LEG_MODE_LABEL[mode]])]} onChange={(next) => set("mode", next === NONE ? null : next as LegInput["mode"])} />
    <Field label="Duration note" value={value.duration_note} onChange={(next) => set("duration_note", next)} />
    <Field label="Leg cost note" value={value.cost_note} onChange={(next) => set("cost_note", next)} />
    <Field label="Route note (line, stops, bus number)" value={value.route_note} onChange={(next) => set("route_note", next)} />
    <Field label="Leg safety note" long value={value.safety_note} onChange={(next) => set("safety_note", next)} />
    <div className="sm:col-span-2"><Button type="submit" size="sm" variant="outline" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save leg"}</Button></div>
  </form>;
}

function CsvImport({ slug, nextOrder, onDone }: { slug: string; nextOrder: number; onDone: () => Promise<void> | void }) {
  const [text, setText] = useState("");
  const parsed = text.trim() ? parseStopsCsv(text, slug, nextOrder) : { stops: [], errors: [] };
  const importFn = useServerFn(importGuideStops);
  const run = useMutation({
    mutationFn: () => importFn({ data: { stops: parsed.stops } }),
    onSuccess: async (result) => { toast.success(`${result.imported} stops imported`); setText(""); await onDone(); },
    onError: (error: Error) => toast.error(error.message),
  });
  return <section aria-labelledby="csv-heading" className="rounded-3xl border border-border bg-card/50 p-5">
    <h2 id="csv-heading" className="font-display text-2xl">Import stops from CSV</h2>
    <p className="mt-2 text-xs text-muted-foreground">First row = column names. Required: name, type. Optional: {CSV_COLUMNS.filter((column) => column !== "name" && column !== "type").join(", ")}. Separate diet options with |. Imported stops are added to the end of the selected trail and stay unverified unless the file says true.</p>
    <div className="mt-3"><Label htmlFor="csv-file" className="text-xs">CSV file</Label><Input id="csv-file" type="file" accept=".csv,text/csv" className="mt-1" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 500_000) { toast.error("The file is larger than 500 KB."); return; } setText(await file.text()); }} /></div>
    <Textarea aria-label="CSV text" className="mt-3 font-mono text-xs" rows={5} value={text} placeholder={"name,type,day\nKhirki Masjid,monument,1"} onChange={(event) => setText(event.target.value)} />
    {parsed.errors.length > 0 && <ul role="alert" className="mt-3 list-disc space-y-1 pl-5 text-xs text-destructive">{parsed.errors.slice(0, 8).map((error) => <li key={error}>{error}</li>)}</ul>}
    <Button type="button" size="sm" className="mt-3 gap-2" disabled={!parsed.stops.length || run.isPending} onClick={() => run.mutate()}><Upload size={14} /> {run.isPending ? "Importing…" : `Import ${parsed.stops.length} ${parsed.stops.length === 1 ? "stop" : "stops"}`}</Button>
  </section>;
}
