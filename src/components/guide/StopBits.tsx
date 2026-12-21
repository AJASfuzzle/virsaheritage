import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, BedDouble, Bus, Car, Footprints, Landmark, MapPin, MoreHorizontal, Plane, PlaneLanding, PlaneTakeoff, ShoppingBag, TrainFront, Utensils, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { logFlightClick } from "@/lib/guide-trails.functions";
import { BUDGET_LABEL, buildAffiliateLink, canShowFoodSafetyLabel, flightSubid, googleMapsUrl, hasCoordinates, LEG_MODE_LABEL, STOP_TYPE_LABEL, type FlightDirection, type GuideLeg, type GuideStop, type LegMode, type StopType } from "@/lib/guide-trails";

export const STOP_ICON: Record<StopType, LucideIcon> = {
  monument: Landmark, eat: Utensils, shop: ShoppingBag, stay: BedDouble, transport: TrainFront, arrival: PlaneLanding, departure: PlaneTakeoff,
};
const LEG_ICON: Record<LegMode, LucideIcon> = { walk: Footprints, metro: TrainFront, bus: Bus, auto: Car, cab: Car };

export function VerifiedBadge({ stop }: { stop: Pick<GuideStop, "verified_by_research"> }) {
  if (!stop.verified_by_research) return null;
  return <span className="inline-flex items-center gap-1 rounded-full bg-jade/15 px-2.5 py-1 text-[11px] font-medium text-jade ring-1 ring-jade/30"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified by VIRSA Research</span>;
}

const WHEELCHAIR_TEXT = { yes: "Yes", no: "No", partial: "Partial", unknown: "Not yet known" } as const;

/** Every recorded field of a stop. Empty fields are left out rather than guessed. */
export function StopFacts({ stop }: { stop: GuideStop }) {
  const rows: Array<[string, string]> = [];
  const add = (label: string, value: string | null) => { if (value) rows.push([label, value]); };
  add("Cost", stop.cost_note);
  add("Budget", stop.budget_tier ? BUDGET_LABEL[stop.budget_tier] : null);
  add("Open days", stop.open_days);
  add("Best time", stop.best_time);
  add("Nearest metro", stop.nearest_metro);
  rows.push(["Wheelchair access", WHEELCHAIR_TEXT[stop.wheelchair_access]]);
  add("Safety", stop.safety_notes);
  if (stop.stop_type === "eat") {
    add("Food options", stop.diet_options.length ? stop.diet_options.map((option) => option === "veg" ? "Veg" : option === "jain" ? "Jain" : "Non-veg").join(", ") : null);
    add("Hygiene", stop.hygiene_notes);
    add("Allergens", stop.allergen_notes);
  }
  if (stop.stop_type === "shop") {
    add("Craft", stop.craft_type);
    add("Handmade", stop.handmade_note);
    add("Fair price", stop.fair_price_note);
  }
  return <div className="space-y-3">
    {stop.short_story ? <p className="text-sm leading-relaxed text-foreground/85">{stop.short_story}</p> : <p className="text-xs text-muted-foreground">Details for this stop are still being researched.</p>}
    {canShowFoodSafetyLabel(stop) && <p className="inline-flex rounded-full bg-jade/15 px-2.5 py-1 text-[11px] font-medium text-jade ring-1 ring-jade/30">FSSAI licence seen</p>}
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-xs">
      {rows.map(([label, value]) => <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>)}
    </dl>
  </div>;
}

export function MapsButton({ stop }: { stop: GuideStop }) {
  if (!hasCoordinates(stop)) return <p className="text-xs text-muted-foreground">Map location not recorded yet.</p>;
  return <a href={googleMapsUrl(stop.lat, stop.lng)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/30 bg-primary/8 px-4 text-sm font-medium text-primary hover:bg-primary/15"><MapPin className="h-4 w-4" aria-hidden="true" /> Open in Google Maps</a>;
}

export function StopTypeChip({ type }: { type: StopType }) {
  const Icon = STOP_ICON[type];
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary"><Icon className="h-3.5 w-3.5" aria-hidden="true" />{STOP_TYPE_LABEL[type]}</span>;
}

/** The small connector between two consecutive stops. */
export function LegConnector({ leg }: { leg: GuideLeg | undefined }) {
  const Icon = leg?.mode ? LEG_ICON[leg.mode] : MoreHorizontal;
  const notes = leg ? [leg.duration_note, leg.cost_note, leg.route_note].filter(Boolean).join(" · ") : "";
  return <div className="ml-4 flex items-start gap-3 border-l border-dashed border-primary/35 py-2 pl-5" aria-label={leg?.mode ? `Travel by ${LEG_MODE_LABEL[leg.mode]}` : "Travel to next stop"}>
    <span className="-ml-[2.05rem] grid h-7 w-7 shrink-0 place-items-center rounded-full border border-primary/30 bg-background text-primary"><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
    <div className="min-w-0 text-xs text-muted-foreground">
      <p>{leg?.mode ? LEG_MODE_LABEL[leg.mode] : "Getting there: not yet researched"}{notes ? ` · ${notes}` : ""}</p>
      {leg?.safety_note && <p className="mt-0.5 text-amber-700 dark:text-amber-200">{leg.safety_note}</p>}
    </div>
  </div>;
}

/** "Fly to Delhi" / "Fly home". Hidden entirely when no partner link is configured. */
export function FlightButton({ template, trailSlug, direction, city }: { template: string; trailSlug: string; direction: FlightDirection; city: string }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState("");
  const [date, setDate] = useState("");
  const logClick = useServerFn(logFlightClick);
  const subid = flightSubid(trailSlug, direction);
  const sample = buildAffiliateLink(template, { from: "a", to: "b", date: "2000-01-01", subid });
  if (!sample) return null;
  const arriving = direction === "arrival";
  const link = buildAffiliateLink(template, { from: arriving ? place : city, to: arriving ? city : place, date, subid });
  const label = arriving ? `Fly to ${city}` : "Fly home";
  return <div className="mt-3">
    <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-full gradient-ember px-4 text-sm font-semibold text-primary-foreground"><Plane className="h-4 w-4" aria-hidden="true" /> {label}</button>
    <p className="mt-2 text-[11px] leading-snug text-muted-foreground">We may earn a commission if you book. Booking and payment happen on the partner site.</p>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="rounded-3xl">
        <DialogTitle className="font-display text-2xl">{label}</DialogTitle>
        <DialogDescription>Only the city and date you enter are passed to the partner site.</DialogDescription>
        <div className="space-y-4">
          <div><Label htmlFor={`flight-city-${direction}`}>{arriving ? "Flying from" : "Flying to"}</Label><Input id={`flight-city-${direction}`} value={place} maxLength={60} autoComplete="off" placeholder="City" onChange={(event) => setPlace(event.target.value)} className="mt-1.5" /></div>
          <div><Label htmlFor={`flight-date-${direction}`}>Date</Label><Input id={`flight-date-${direction}`} type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1.5" /></div>
          {link
            ? <a href={link} target="_blank" rel="sponsored noopener" onClick={() => { void logClick({ data: { slug: trailSlug, direction } }).catch(() => undefined); setOpen(false); }} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full gradient-ember px-5 text-sm font-semibold text-primary-foreground">Search flights</a>
            : <span aria-disabled="true" className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-foreground/10 px-5 text-sm text-muted-foreground">Enter a city and date</span>}
          <p className="text-[11px] leading-snug text-muted-foreground">We may earn a commission if you book. Booking and payment happen on the partner site.</p>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
