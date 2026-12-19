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
} from "lucide-react";
import { toast } from "sonner";
import { ReliefScene, type ReliefHandle } from "./ReliefScene";
import { reliefStates, REGIONS, containsPoint, type Region } from "./relief-data";
import "./relief.css";
import { listAllSites } from "@/lib/atlas.functions";
import { checkInAtSite, getMyState } from "@/lib/virsa.functions";
import { useAuth } from "@/hooks/use-auth";
import { trails } from "@/lib/trails-data";
import { unifiedAtlasPins } from "@/lib/atlas-pins";
import { categoryStyles, heritageCategories, type HeritageCategory, type HeritageSite } from "@/lib/heritage-sites";
import { HeritageSitePanel } from "@/components/site/HeritageAtlas";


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

  const { user } = useAuth();
  const fetchSites = useServerFn(listAllSites);
  const fetchState = useServerFn(getMyState);
  const checkIn = useServerFn(checkInAtSite);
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

  const visitedIds = useMemo(
    () => new Set((state?.progress ?? []).map((p) => p.site_id)),
    [state]
  );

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
    mutationFn: ({ site, lat, lng, force }: { site: Site; lat: number; lng: number; force?: boolean }) =>
      checkIn({ data: { siteId: site.id, lat, lng, force } }),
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

  const attemptCheckIn = (site: Site, force = false) => {
    if (!user) {
      toast.info("Sign in to check in and earn Virsa Coins.");
      return;
    }
    setPendingId(site.id);
    if (force) {
      mutation.mutate({ site, lat: site.lat, lng: site.lng, force: true });
      return;
    }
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
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground" role="status">28 states · 8 union territories · {visiblePins.length} heritage sites · {selectedState ? `${selectedState} raised` : 'Drag to orbit, scroll to zoom, right-drag to pan'}</p>
        <details className="relative text-xs z-40"><summary className="cursor-pointer text-muted-foreground">Choose a state</summary>
          <div className="absolute right-0 top-7 w-64 max-h-72 overflow-auto rounded-xl border border-border bg-card p-2 shadow-xl">
            {reliefStates.filter(s => region === 'All India' || region === s.region).map(s => <button key={s.name} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-accent/20" onClick={e => { setSelectedState(s.name); e.currentTarget.closest('details')?.removeAttribute('open'); }}>{s.name}</button>)}
          </div>
        </details>
      </div>
      <div ref={stageRef} className="relief-stage" role="region" aria-label="Heritage Atlas map of India">
        <ReliefScene selected={selectedState} hovered={hoveredState} region={region} onSelect={setSelectedState} onHover={setHoveredState} onReady={() => setReady(true)} api={reliefApi} userPos={userPos} />
        <div className="relief-brand"><Compass size={30} strokeWidth={0.8} /><div><em>Bhārat</em><small>8°4′N – 37°6′N · 68°7′E – 97°25′E</small></div></div>
        {hoveredState && hoveredState !== selectedState && <div className="relief-tooltip">{hoveredState}</div>}
        <div className="relief-tools">
          <button aria-label="Zoom in" onClick={() => reliefApi.current?.zoom(0.8)}><Plus size={15} /></button>
          <button aria-label="Zoom out" onClick={() => reliefApi.current?.zoom(1.25)}><Minus size={15} /></button>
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
                  {import.meta.env.DEV && user && !selectedVisited && (
                    <button
                      onClick={() => attemptCheckIn(selected, true)}
                      disabled={isPending}
                      className="rounded-full bg-foreground/5 px-3 py-2 text-xs text-foreground/60 hover:text-foreground"
                      title="Dev only - bypass geolocation"
                    >
                      Demo
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
