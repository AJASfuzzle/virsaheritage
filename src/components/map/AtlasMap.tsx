import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Coins,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  ShieldCheck,
  Sparkles,
  X,
  Plus, Minus, RotateCcw, Maximize,
  Focus, Route as RouteIcon,
} from "lucide-react";
import { toast } from "sonner";
import { ReliefScene, type ReliefHandle, type MapRouteStop, type MapRegionStatus, type MapGuideStop, type MapGuideSegment } from "./ReliefScene";
import { reliefStates, REGIONS, containsPoint, type Region } from "./relief-data";
import "./relief.css";
import { listAllSites } from "@/lib/atlas.functions";
import { checkInAtSite, getMyState } from "@/lib/virsa.functions";
import { useAuth } from "@/hooks/use-auth";
import { trails } from "@/lib/trails-data";
import { unifiedAtlasPins } from "@/lib/atlas-pins";
import { categoryStyles, heritageCategories, type HeritageCategory, type HeritageSite } from "@/lib/heritage-sites";
import { HeritageSitePanel } from "@/components/site/HeritageAtlas";
import { getMyGeneratedTrail, listMyGeneratedTrails } from "@/lib/trail-planner.functions";
import { listGuideStopsForAtlas } from "@/lib/guide-trails.functions";
import { ATLAS_CHIPS, atlasChipFor, getGuideTrail, hasCoordinates, routeSegments, type AtlasChip } from "@/lib/guide-trails";
import { MapsButton, StopFacts, StopTypeChip, VerifiedBadge } from "@/components/guide/StopBits";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";


type Site = Awaited<ReturnType<typeof listAllSites>>[number];

type GeoConsent = "granted" | "denied" | "unset";

const CONSENT_KEY = "virsa-geo-consent";

function readConsent(): GeoConsent {
  if (typeof window === "undefined") return "unset";
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    if (v === "granted" || v === "denied") return v;
  } catch {
    /* ignore */
  }
  return "unset";
}

function writeConsent(value: GeoConsent) {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* ignore */
  }
}

export function AtlasMap({ initialSiteId }: { initialSiteId?: string }) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const reliefApi = useRef<ReliefHandle | null>(null);
  const [region, setRegion] = useState<Region>('All India');
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [heritageSelected, setHeritageSelected] = useState<HeritageSite | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<HeritageCategory | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<Site | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [consent, setConsent] = useState<GeoConsent>(() => readConsent());
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [myTrailsOpen, setMyTrailsOpen] = useState(false);
  const [activeGeneratedTrailId, setActiveGeneratedTrailId] = useState<string | null>(null);
  const [selectedRouteStopId, setSelectedRouteStopId] = useState<string | null>(null);

  const [guideChips, setGuideChips] = useState<AtlasChip[]>([]);
  const [guideStopId, setGuideStopId] = useState<string | null>(null);

  const { user } = useAuth();
  const fetchGuideStops = useServerFn(listGuideStopsForAtlas);
  const { data: guideStops = [] } = useQuery({ queryKey: ["guide-atlas-stops"], queryFn: () => fetchGuideStops(), staleTime: 5 * 60 * 1000 });
  const shownGuideStops = useMemo(() => guideStops.filter((stop) => {
    if (!guideChips.length) return true;
    const chip = atlasChipFor(stop.stop_type);
    return chip !== null && guideChips.includes(chip);
  }), [guideStops, guideChips]);
  const guidePins: MapGuideStop[] = useMemo(() => shownGuideStops.filter(hasCoordinates).map((stop) => ({ id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng, stopOrder: stop.stop_order, type: stop.stop_type })), [shownGuideStops]);
  const guideSegments: MapGuideSegment[] = useMemo(() => {
    const shown = new Set(shownGuideStops.map((stop) => stop.id));
    const slugs = [...new Set(guideStops.map((stop) => stop.trail_slug))];
    return slugs.flatMap((slug) => routeSegments(guideStops.filter((stop) => stop.trail_slug === slug)))
      .filter(([from, to]) => shown.has(from.id) && shown.has(to.id))
      .map(([from, to]): MapGuideSegment => [{ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng }]);
  }, [guideStops, shownGuideStops]);
  const guideStop = guideStops.find((stop) => stop.id === guideStopId) ?? null;
  const fitGuide = () => { if (guidePins.length) reliefApi.current?.fit(guidePins.map(({ lat, lng }) => ({ lat, lng }))); };
  const fetchSites = useServerFn(listAllSites);
  const fetchState = useServerFn(getMyState);
  const checkIn = useServerFn(checkInAtSite);
  const listGeneratedTrails = useServerFn(listMyGeneratedTrails);
  const getGeneratedTrail = useServerFn(getMyGeneratedTrail);
  const qc = useQueryClient();

  const { data: sites = [] } = useQuery({
    queryKey: ["atlas-sites"],
    queryFn: () => fetchSites(),
    staleTime: 5 * 60 * 1000,
  });

  const { data: state } = useQuery({
    queryKey: ["my-state"],
    queryFn: () => fetchState(),
    enabled: !!user,
  });

  const { data: myGeneratedTrails = [] } = useQuery({
    queryKey: ["my-generated-trails", user?.id],
    queryFn: () => listGeneratedTrails(),
    enabled: !!user,
    staleTime: 30_000,
  });
  const { data: activeGeneratedTrail } = useQuery({
    queryKey: ["generated-trail-map", activeGeneratedTrailId, user?.id],
    queryFn: () => getGeneratedTrail({ data: { trailId: activeGeneratedTrailId! } }),
    enabled: !!user && !!activeGeneratedTrailId,
  });

  const visitedIds = useMemo(
    () => new Set((state?.progress ?? []).map((p) => p.site_id)),
    [state]
  );

  const completedStates = useMemo(() => [...new Set(myGeneratedTrails
    .filter((trail) => trail.progressStatus === "completed")
    .flatMap((trail) => trail.states))], [myGeneratedTrails]);
  const regionStatuses = useMemo(() => {
    const result: Partial<Record<string, MapRegionStatus>> = {};
    const priority: Record<MapRegionStatus, number> = { locked: 0, assigned: 1, in_progress: 2, completed: 3 };
    for (const trail of myGeneratedTrails) {
      const status: MapRegionStatus = trail.progressStatus === "completed" ? "completed" : trail.progressStatus === "in_progress" ? "in_progress" : "assigned";
      for (const name of trail.states) {
        const regionName = reliefStates.find((item) => item.name === name)?.region;
        if (regionName && priority[status] > priority[result[regionName] ?? "locked"]) result[regionName] = status;
      }
    }
    return result;
  }, [myGeneratedTrails]);
  const routeStops: MapRouteStop[] = useMemo(() => (activeGeneratedTrail?.stops ?? []).flatMap((stop) => {
    const place = stop.place;
    if (!place || typeof place.lat !== "number" || typeof place.lng !== "number") return [];
    return [{ id: stop.id, name: place.name, lat: place.lat, lng: place.lng, stopOrder: stop.stop_order, dayNumber: stop.day_number, imageUrl: place.image_url }];
  }), [activeGeneratedTrail]);

  useEffect(() => {
    if (!activeGeneratedTrailId || !routeStops.length) return;
    reliefApi.current?.fit(routeStops.map(({ lat, lng }) => ({ lat, lng })));
  }, [activeGeneratedTrailId, routeStops]);

  const pins = useMemo(() => unifiedAtlasPins(sites), [sites]);
  const visiblePins = useMemo(() => pins.filter((pin) => (!activeCategory || pin.heritage?.category === activeCategory)
    && (region === 'All India' || reliefStates.some(s => s.region === region && containsPoint(s.name, pin.lng, pin.lat)))), [pins, activeCategory, region]);
  const statePins = useMemo(() => selectedState ? pins.filter(pin => containsPoint(selectedState, pin.lng, pin.lat)) : [], [pins, selectedState]);
  const selectedStateData = reliefStates.find(s => s.name === selectedState);
  const stateCover = statePins.find(pin => pin.heritage)?.heritage;
  const openPin = (pin: typeof pins[number]) => {
    if (document.fullscreenElement) void document.exitFullscreen();
    if (pin.trail) { setHeritageSelected(null); setSelected(pin.trail); }
    else if (pin.heritage) { setSelected(null); setHeritageSelected(pin.heritage); }
  };

  useEffect(() => {
    if (!ready || !initialSiteId) return;
    const pin = pins.find(pin => pin.id === initialSiteId || pin.trail?.id === initialSiteId);
    if (pin) { openPin(pin); reliefApi.current?.locate(pin.lat, pin.lng); }
  }, [ready, initialSiteId, pins]);

  const trailLookup = useMemo(() => {
    const m = new Map<string, { title: string; hero: string }>();
    for (const t of trails) m.set(t.slug, { title: t.title, hero: t.hero });
    return m;
  }, []);

  // --- Geolocation watch ---
  useEffect(() => {
    if (consent !== "granted") return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPos({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        if (import.meta.env.DEV) console.warn("[atlas] geolocation error", err);
        if (err.code === err.PERMISSION_DENIED) {
          setConsent("denied");
          writeConsent("denied");
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    watchIdRef.current = id;
    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    };
  }, [consent]);

  const requestLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Your browser doesn't support location.");
      return;
    }
    setConsent("granted");
    writeConsent("granted");
  };

  const declineLocation = () => {
    setConsent("denied");
    writeConsent("denied");
  };

  const panToUser = () => { if (userPos) reliefApi.current?.locate(userPos.lat, userPos.lng); };

  const mutation = useMutation({
    mutationFn: ({ site, lat, lng }: { site: Site; lat: number; lng: number }) =>
      checkIn({ data: { siteId: site.id, lat, lng } }),
    onSuccess: (res, vars) => {
      setPendingId(null);
      if (!res.ok) {
        if (res.reason === "too_far") {
          toast.error(`You're ${res.distance_m}m away. Get within ${res.required_m}m to check in.`);
        } else if (res.reason === "already_checked_in") {
          toast.info("Already checked in here.");
        } else {
          toast.error("Check-in failed");
        }
        return;
      }
      qc.invalidateQueries({ queryKey: ["my-state"] });
      toast.success(`+${res.earned} Virsa Coins - ${vars.site.name}`);
      if (res.trail_complete) {
        toast.success("Trail complete! +100 bonus.", { duration: 5000 });
      }
    },
    onError: (e: Error) => {
      setPendingId(null);
      toast.error(e.message);
    },
  });

  const attemptCheckIn = (site: Site) => {
    if (!user) {
      toast.info("Sign in to check in and earn Virsa Coins.");
      return;
    }
    setPendingId(site.id);
    if (userPos && userPos.accuracy < 200) {
      mutation.mutate({ site, lat: userPos.lat, lng: userPos.lng });
      return;
    }
    if (!("geolocation" in navigator)) {
      toast.error("Geolocation not supported.");
      setPendingId(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => mutation.mutate({ site, lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        toast.error(err.message || "Couldn't get your location");
        setPendingId(null);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    );
  };

  useEffect(() => {
    if (!selected && !heritageSelected && !selectedState) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setSelected(null); setHeritageSelected(null); setSelectedState(null); }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selected, heritageSelected, selectedState]);

  const selectedHeritage = selected ? pins.find((pin) => pin.trail?.id === selected.id)?.heritage : null;
  const selectedTrail = selected ? trailLookup.get(selected.trail_slug) : null;
  const selectedVisited = selected ? visitedIds.has(selected.id) : false;
  const isPending = selected ? pendingId === selected.id : false;

  return (
    <div className="relief-atlas relative w-full">
      <div className="mb-3 flex flex-wrap gap-2" aria-label="Regions">
        {REGIONS.map(name => <button key={name} aria-pressed={region === name} onClick={() => { setRegion(name); setSelectedState(null); }} className={`rounded-full border border-border px-4 py-2 text-xs ${region === name ? 'bg-foreground text-background' : 'bg-card text-foreground'}`}>{name}</button>)}
      </div>
      <div className="mb-3 flex flex-wrap gap-2" aria-label="Heritage categories">
        <button onClick={() => setActiveCategory(null)} aria-pressed={!activeCategory} className={`rounded-full px-3.5 py-1.5 text-xs border border-border ${!activeCategory ? "bg-foreground text-background" : "bg-card text-foreground"}`}>All sites</button>
        {heritageCategories.map((category) => <button key={category} onClick={() => setActiveCategory(activeCategory === category ? null : category)} aria-pressed={activeCategory === category} className={`rounded-full px-3.5 py-1.5 text-xs border border-border ${activeCategory === category ? "bg-foreground text-background" : "bg-card text-foreground"}`}>{category}</button>)}
      </div>
      {guideStops.length > 0 && <section className="mb-3 rounded-2xl border border-border bg-card/55 p-3" aria-label="Hidden Gems trail stops">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 pr-1 text-xs font-medium"><i className="relief-guide-swatch" aria-hidden="true" /> Hidden Gems</span>
          {ATLAS_CHIPS.map((chip) => { const active = guideChips.includes(chip.id); return <button key={chip.id} type="button" aria-pressed={active} onClick={() => setGuideChips(active ? guideChips.filter((id) => id !== chip.id) : [...guideChips, chip.id])} className={`rounded-full border border-border px-3.5 py-1.5 text-xs ${active ? "bg-foreground text-background" : "bg-card text-foreground"}`}>{chip.label}</button>; })}
          {guidePins.length > 0 && <button type="button" onClick={fitGuide} className="rounded-full border border-primary/30 bg-primary/8 px-3.5 py-1.5 text-xs text-primary">Zoom to stops</button>}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground" role="status">{shownGuideStops.length} stops · {guidePins.length} on the map{guidePins.length < shownGuideStops.length ? " · the rest have no map position recorded yet" : ""}</p>
        <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted-foreground">Show stops</summary>
          <div className="mt-2 flex flex-wrap gap-1.5">{shownGuideStops.map((stop) => <button key={stop.id} type="button" onClick={() => { setGuideStopId(stop.id); if (hasCoordinates(stop)) reliefApi.current?.locate(stop.lat, stop.lng); }} className="rounded-full border border-border bg-background/40 px-3 py-1.5 text-left hover:bg-accent/15">{stop.stop_order}. {stop.name}</button>)}</div>
        </details>
      </section>}
      {user && <div className="relative z-30 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/55 p-3">
        <button type="button" aria-expanded={myTrailsOpen} onClick={() => setMyTrailsOpen((open) => !open)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-4 text-sm text-primary hover:bg-primary/15">
          <RouteIcon size={16}/> My trails <span className="rounded-full bg-background/70 px-2 py-0.5 text-xs">{myGeneratedTrails.length}</span>
        </button>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground" aria-label="Trail region status legend">
          {([['locked','Locked'],['assigned','Assigned'],['in_progress','In progress'],['completed','Completed']] as Array<[MapRegionStatus,string]>).map(([status,label]) => <span key={status} className={`inline-flex items-center gap-1.5 relief-legend-${status}`}><i aria-hidden="true"/>{label}</span>)}
        </div>
        {myTrailsOpen && <div className="absolute left-0 top-full mt-2 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-2xl">
          <div className="flex items-center justify-between"><h2 className="font-display text-xl">Your saved trails</h2><button type="button" aria-label="Close my trails" onClick={() => setMyTrailsOpen(false)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-accent/20"><X size={15}/></button></div>
          {!myGeneratedTrails.length ? <div className="mt-3 rounded-xl bg-background/45 p-4 text-sm text-muted-foreground">No personal trails yet. <Link to="/trails/plan" className="text-primary underline">Craft your first trail</Link></div> : <div className="mt-3 max-h-64 space-y-2 overflow-auto">{myGeneratedTrails.map((trail) => <button key={trail.id} type="button" onClick={() => { setActiveGeneratedTrailId(trail.id); setSelectedRouteStopId(null); setMyTrailsOpen(false); }} className={`w-full rounded-xl border p-3 text-left transition ${activeGeneratedTrailId === trail.id ? "border-primary/50 bg-primary/8" : "border-border bg-background/35 hover:bg-accent/15"}`}><span className="flex items-center justify-between gap-3"><span className="font-medium">{trail.title}</span><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wide relief-status-chip-${trail.progressStatus}`}>{trail.progressStatus.replace("_", " ")}</span></span><span className="mt-1 block text-xs text-muted-foreground">{trail.start_date} – {trail.end_date}{trail.states.length ? ` · ${trail.states.join(", ")}` : ""}</span></button>)}</div>}
          {activeGeneratedTrailId && <button type="button" onClick={() => { setActiveGeneratedTrailId(null); setSelectedRouteStopId(null); }} className="mt-3 text-xs text-muted-foreground underline">Clear selected trail route</button>}
        </div>}
      </div>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground" role="status">28 states · 8 union territories · {visiblePins.length} heritage sites · {user ? `${completedStates.length} states unlocked` : selectedState ? `${selectedState} raised` : 'Drag to orbit, scroll or pinch to zoom, arrow keys to pan'}</p>
        <details className="relative text-xs z-40"><summary className="cursor-pointer text-muted-foreground">Choose a state</summary>
          <div className="absolute right-0 top-7 w-64 max-h-72 overflow-auto rounded-xl border border-border bg-card p-2 shadow-xl">
            {reliefStates.filter(s => region === 'All India' || region === s.region).map(s => <button key={s.name} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-accent/20" onClick={e => { setSelectedState(s.name); e.currentTarget.closest('details')?.removeAttribute('open'); }}>{s.name}</button>)}
          </div>
        </details>
      </div>
      <div ref={stageRef} className="relief-stage" role="region" aria-label="Heritage Atlas map of India">
        <ReliefScene selected={selectedState} hovered={hoveredState} region={region} onSelect={setSelectedState} onHover={setHoveredState} onReady={() => setReady(true)} api={reliefApi} userPos={userPos} signedIn={!!user} completedStates={completedStates} regionStatuses={regionStatuses} routeStops={routeStops} selectedRouteStopId={selectedRouteStopId} onRouteStopSelect={(stop) => { setSelectedRouteStopId(stop.id); reliefApi.current?.locate(stop.lat, stop.lng); }} guideStops={guidePins} guideSegments={guideSegments} selectedGuideStopId={guideStopId} onGuideStopSelect={setGuideStopId} onGuideCluster={fitGuide} />
        <div className="relief-brand"><Compass size={30} strokeWidth={0.8} /><div><em>Bhārat</em><small>8°4′N – 37°6′N · 68°7′E – 97°25′E</small></div></div>
        {hoveredState && hoveredState !== selectedState && <div className="relief-tooltip">{hoveredState}</div>}
        <div className="relief-tools">
          <button aria-label="Zoom in" onClick={() => reliefApi.current?.zoom(0.8)}><Plus size={15} /></button>
          <button aria-label="Zoom out" onClick={() => reliefApi.current?.zoom(1.25)}><Minus size={15} /></button>
          {routeStops.length > 0 && <button aria-label="Fit to my trail" title="Fit to my trail" onClick={() => reliefApi.current?.fit(routeStops.map(({ lat, lng }) => ({ lat, lng })))}><Focus size={14}/></button>}
          <button aria-label="Fullscreen map" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void stageRef.current?.requestFullscreen(); }}><Maximize size={14} /></button>
          <button aria-label="Reset map" onClick={() => { setSelectedState(null); setRegion('All India'); reliefApi.current?.reset(); }}><RotateCcw size={14} /></button>
        </div>
        {!selectedState && <div className="relief-hint">Select a state to begin</div>}
        {selectedStateData && <section className="relief-state-panel" aria-label={`${selectedState} heritage`}>
          <button className="relief-state-close" aria-label="Close state details" onClick={() => setSelectedState(null)}><X size={15} /></button>
          <div className="relief-state-cover">{stateCover && <img src={stateCover.imageUrl} alt={stateCover.name} width={580} height={300} />}<span>{stateCover?.name ?? 'Living heritage of India'}</span></div>
          <div className="relief-state-content">
            <div className="text-[9px] uppercase tracking-[0.2em] text-terracotta">{['Delhi','Chandigarh','Ladakh','Jammu and Kashmir','Puducherry','Lakshadweep','Andaman and Nicobar Islands','Dadra and Nagar Haveli and Daman and Diu'].includes(selectedStateData.name) ? 'Union territory' : 'State'} · {selectedStateData.region}</div>
            <h2>{selectedState}</h2>
            <p>{stateCover?.shortDescription ?? 'Explore the heritage sites and living traditions documented on VIRSA.'}</p>
            <p>{statePins.length} documented sites & trail stops</p>
            <div className="relief-state-sites">{statePins.map(pin => <button key={pin.id} onClick={() => openPin(pin)}>{pin.name}<small>{pin.heritage?.category ?? 'Heritage trail'} ↗</small></button>)}</div>
            {!statePins.length && <p>No sites have been documented here yet. Explore a neighbouring state.</p>}
          </div>
        </section>}
        {!ready && <div className="absolute inset-0 grid place-items-center bg-background/70"><span className="inline-flex gap-3 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading the Atlas…</span></div>}

        {/* Geolocation consent card */}
        {ready && consent === "unset" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute left-4 right-4 bottom-4 sm:left-auto sm:right-4 sm:bottom-4 sm:max-w-sm rounded-2xl glass ring-1 ring-[var(--glass-border)] p-4"
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium">Allow location?</p>
                <p className="mt-1 text-muted-foreground text-[13px]">
                  Show your position on the Atlas so you can check in at heritage sites.
                  We never store your coordinates.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={requestLocation}
                    className="btn-glossy rounded-full gradient-ember px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  >
                    Allow
                  </button>
                  <button
                    onClick={declineLocation}
                    className="rounded-full bg-foreground/5 px-3 py-1.5 text-xs text-foreground/75 hover:bg-foreground/10"
                  >
                    Not now
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Pan-to-me button */}
        {ready && consent === "granted" && userPos && (
          <button
            onClick={panToUser}
            className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full glass ring-1 ring-[var(--glass-border)] px-3 py-1.5 text-xs font-medium text-foreground hover:bg-foreground/5 transition"
            aria-label="Center on my location"
          >
            <Navigation className="h-3.5 w-3.5 text-red-500" />
            My location
          </button>
        )}

        {/* Enable location later (after decline) */}
        {ready && consent === "denied" && (
          <button
            onClick={requestLocation}
            className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full glass ring-1 ring-[var(--glass-border)] px-3 py-1.5 text-xs text-foreground/75 hover:text-foreground transition"
          >
            <MapPin className="h-3.5 w-3.5" />
            Enable location
          </button>
        )}

      </div>

      <p className="mt-3 text-[10px] text-muted-foreground">State outlines: <a href="https://github.com/RajShukla1/india-geojson" target="_blank" rel="noreferrer" className="underline">India GeoJSON</a> · CC BY 4.0 · simplified for display. Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer" className="underline">Terrain Tiles</a> (SRTM, GMTED2010, ETOPO1). Imagery: NASA Blue Marble.</p>
      <Dialog open={guideStop !== null} onOpenChange={(open) => { if (!open) setGuideStopId(null); }}>
        <DialogContent aria-describedby={undefined} className="max-h-[85vh] overflow-y-auto rounded-3xl">
          {guideStop && <>
            <div className="flex flex-wrap items-center gap-2 pr-6"><StopTypeChip type={guideStop.stop_type} /><VerifiedBadge stop={guideStop} /></div>
            <DialogTitle className="pr-6 font-display text-3xl">{guideStop.name}</DialogTitle>
            <p className="text-xs text-muted-foreground">{getGuideTrail(guideStop.trail_slug)?.title} · Day {guideStop.day_number}</p>
            {guideStop.photo_url && <img src={guideStop.photo_url} alt={guideStop.name} width={960} height={540} loading="lazy" className="aspect-[16/9] w-full rounded-2xl object-cover" />}
            <StopFacts stop={guideStop} />
            <div className="flex flex-wrap items-center gap-2"><MapsButton stop={guideStop} /><Link to="/trails/guide/$slug" params={{ slug: guideStop.trail_slug }} className="inline-flex min-h-10 items-center rounded-full bg-foreground/5 px-4 text-sm hover:bg-foreground/10">Open trail</Link></div>
          </>}
        </DialogContent>
      </Dialog>
      <AnimatePresence>{heritageSelected && <HeritageSitePanel site={heritageSelected} onClose={() => setHeritageSelected(null)} />}</AnimatePresence>
      {/* Site detail dialog */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-black/60 backdrop-blur-sm p-3 sm:p-6"
            onClick={() => setSelected(null)}
          >
            <motion.div
              role="dialog" aria-modal="true" aria-label={selected.name}
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 240, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-3xl bg-card ring-1 ring-[var(--glass-border)] shadow-[var(--shadow-soft)] overflow-hidden"
            >
              <div className="relative px-6 pt-6 pb-5">
                <button
                  onClick={() => setSelected(null)}
                  aria-label="Close"
                  className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-foreground/5 hover:bg-foreground/10"
                >
                  <X className="h-4 w-4" />
                </button>
                <p className="text-[11px] uppercase tracking-[0.22em] text-primary inline-flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" />
                  {selectedTrail?.hero} {selectedTrail?.title ?? selected.trail_slug}
                </p>
                <h3 className="mt-2 font-display text-2xl">{selected.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> {selected.place}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary ring-1 ring-primary/25 px-2.5 py-1">
                    <Coins className="h-3 w-3" /> {selected.coin_reward} coins
                  </span>
                  <span className="text-muted-foreground">Check-in radius {selected.radius_m} m</span>
                  {selectedVisited && (
                    <span className="rounded-full bg-jade/15 text-jade ring-1 ring-jade/30 px-2.5 py-1 font-medium">
                      ✓ Visited
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {selectedHeritage && <button onClick={() => { setSelected(null); setHeritageSelected(selectedHeritage); }} className="rounded-full bg-foreground/5 px-4 py-2 text-sm hover:bg-foreground/10">Read heritage story</button>}
                  {!selectedVisited && (
                    <button
                      onClick={() => attemptCheckIn(selected)}
                      disabled={isPending || !user}
                      className="btn-glossy inline-flex items-center gap-2 rounded-full gradient-ember px-4 py-2 text-sm font-medium text-primary-foreground shadow-[0_10px_30px_-10px_oklch(0.72_0.18_55/0.7)] disabled:opacity-50"
                    >
                      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                      Check in here
                    </button>
                  )}
                  {!user && (
                    <Link
                      to="/auth"
                      search={{ mode: "signin" }}
                      className="rounded-full bg-foreground/5 px-4 py-2 text-sm hover:bg-foreground/10"
                    >
                      Sign in to earn coins
                    </Link>
                  )}
                  <Link
                    to="/trails/$slug"
                    params={{ slug: selected.trail_slug }}
                    className="rounded-full bg-foreground/5 px-4 py-2 text-sm hover:bg-foreground/10"
                  >
                    Open trail
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
