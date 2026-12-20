import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Bot, Check, Clock3, Compass, Loader2, MapPin, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { LANGUAGE_CONFIG } from "@/lib/translate.functions";
import { reliefStates } from "@/components/map/relief-data";
import { trails } from "@/lib/trails-data";
import { Button } from "@/components/ui/button";
import {
  createGeneratedTrail,
  generateTrailPreview,
  getPlannerCatalog,
  getVerifiedTrailFacts,
} from "@/lib/trail-planner.functions";
import {
  tripAnswersSchema,
  validateTripDates,
  type PlannerPlace,
  type TrailPreview,
  type TripAnswers,
} from "@/lib/trail-planner";

const STORAGE_KEY = "virsa.trail-planner.v1";
const TOTAL_QUESTIONS = 11;

const initialAnswers: TripAnswers = {
  travelerType: "Solo", travelerCount: "1", accessibilityFlag: false,
  states: [], suggestStates: false,
  startDate: "", endDate: "", datesFlexible: false, startCity: "Anywhere in my states",
  vibes: [], shoppingDays: [], shoppingCategories: [], adventureIntensity: "", nightActivities: [],
  recognition: "A mix", dayRhythm: "Easy mornings", includeRestBreak: false,
  pace: "Balanced", budget: "Comfortable", stayStyle: "No preference",
  transport: "Mix of everything", diets: ["No preference"], allergies: [], allergyOther: "",
  cuisines: [], spice: "Medium", translationLanguage: "en", addLocalPhraseAudio: false,
};

const PROMPTS = [
  "Who’s joining the journey?", "Where should the road take you?", "When shall we set out?",
  "Where will your first chai be?", "What kind of days feel like you?", "Famous, or delightfully hidden?",
  "What time does your day begin?", "How much do you like to fit in?", "How shall we get around?",
  "What should we keep in mind at the table?", "Which language should travel with you?",
];

const COMPANIONS = ["Solo", "Couple", "Friends", "Family with kids", "Family with elders"];
const TRAVELER_COUNTS = ["1", "2", "3–4", "5–8", "9+"];
const VIBES = ["Heritage and culture", "Relaxing", "Fun and lively", "Sightseeing", "Adventure", "Food and flavours", "Crafts and artisans", "Shopping and markets", "Spiritual and peaceful", "Nature and wildlife"];
const SHOPPING_CATEGORIES = ["Handicrafts", "Textiles and sarees", "Jewellery", "Spices and tea", "Home decor", "Souvenirs", "Books and art"];
const NIGHT_ACTIVITIES = ["Cafés and music", "Night markets", "Festivals and shows", "Nightlife"];
const DIETS = ["Vegetarian", "Vegan", "Eggetarian", "Non-vegetarian", "Jain", "Halal", "Pescatarian", "No preference"];
const ALLERGIES = ["Nuts", "Dairy", "Gluten", "Shellfish", "Other"];
const CUISINES = ["North Indian", "South Indian", "Street food", "Coastal and seafood", "Regional and tribal specialities", "Sweets and desserts", "Cafés and bakeries", "Fine dining", "Street-side chai", "Cooking class or market tour", "Surprise me"];
const CITIES = ["Delhi", "Mumbai", "Chennai", "Kolkata", "Bengaluru", "Hyderabad", "Jaipur", "Kochi", "Guwahati", "Amritsar", "Anywhere in my states", "Other"];
const CITY_STATE: Record<string, string> = { Delhi: "Delhi", Mumbai: "Maharashtra", Chennai: "Tamil Nadu", Kolkata: "West Bengal", Bengaluru: "Karnataka", Hyderabad: "Telangana", Jaipur: "Rajasthan", Kochi: "Kerala", Guwahati: "Assam", Amritsar: "Punjab" };
const RHYTHMS = ["Early bird", "Easy mornings", "Afternoon person", "Night owl"];
const TRANSPORT = ["Hired car with driver", "Trains and buses", "Self-drive or scooter", "Mix of everything", "Mostly walking and autos"];
const LANGUAGE_OPTIONS = [{ code: "en", name: "English" }, ...Object.entries(LANGUAGE_CONFIG).filter(([code]) => code !== "en").map(([code, value]) => ({ code, name: value.name }))];

function dateOnly(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString().slice(0, 10);
}

function monthRange(offset: number) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + offset;
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const start = offset === 0 && dateOnly(now) > dateOnly(first) ? dateOnly(now) : dateOnly(first);
  return { start, end: dateOnly(last) };
}

function tripDays(start: string, end: string) {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  return Number.isFinite(from) && Number.isFinite(to) && to >= from ? Math.floor((to - from) / 86_400_000) + 1 : 0;
}

function outlinePath(ring: number[][]) {
  const points = ring.flatMap((point, index) => {
    const lng = point[0], lat = point[1];
    return lng === undefined || lat === undefined ? [] : [`${index ? "L" : "M"}${lng},${38 - lat}`];
  });
  return points.join(" ") + " Z";
}

function ToggleChip({ label, pressed, onClick, icon }: { label: string; pressed: boolean; onClick: () => void; icon?: string }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${pressed ? "border-primary/50 bg-primary/15 text-foreground" : "border-border bg-card/60 text-foreground/80 hover:bg-accent/30"}`}>
      {icon && <span aria-hidden="true">{icon}</span>}{label}
    </button>
  );
}

function ChoiceCard({ label, description, icon, selected, onClick }: { label: string; description?: string; icon: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={`flex min-h-[88px] w-full flex-col items-start justify-center gap-1 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-primary/60 bg-primary/12 shadow-[var(--shadow-glow)]" : "border-border bg-card/60 hover:border-primary/40 hover:bg-accent/20"}`}>
      <span className="text-xl" aria-hidden="true">{icon}</span>
      <span className="text-sm font-medium">{label}</span>
      {description && <span className="text-xs text-muted-foreground">{description}</span>}
    </button>
  );
}

export const Route = createFileRoute("/trails/plan")({
  head: () => ({ meta: [
    { title: "Craft My Trail - VIRSA" },
    { name: "description", content: "Build a personal heritage itinerary from real places already recorded by VIRSA." },
    { property: "og:title", content: "Craft My Trail - VIRSA" },
    { property: "og:description", content: "A personal journey through India's living heritage." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TrailPlannerPage,
});

function TrailPlannerPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [answers, setAnswers] = useState<TripAnswers>(initialAnswers);
  const [step, setStep] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [preview, setPreview] = useState<TrailPreview | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [stateSearch, setStateSearch] = useState("");
  const [citySearch, setCitySearch] = useState("");
  const [languageSearch, setLanguageSearch] = useState("");
  const [otherCity, setOtherCity] = useState("");
  const [formError, setFormError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewedStep = useRef<number | null>(null);
  const finished = useRef(false);
  const reducedMotion = useReducedMotion();

  const loadCatalog = useServerFn(getPlannerCatalog);
  const previewTrail = useServerFn(generateTrailPreview);
  const saveTrail = useServerFn(createGeneratedTrail);
  const { data: catalog } = useQuery({ queryKey: ["planner-catalog"], queryFn: () => loadCatalog(), staleTime: 5 * 60_000 });
  const states = catalog?.coverage ?? reliefStates.map((state) => ({ name: state.name, count: 0, region: state.region }));

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { answers?: unknown; step?: unknown; preview?: unknown };
        const checked = tripAnswersSchema.safeParse(parsed.answers);
        if (checked.success) setAnswers(checked.data);
        if (typeof parsed.step === "number" && Number.isInteger(parsed.step)) setStep(Math.max(0, Math.min(11, parsed.step)));
        if (parsed.preview && typeof parsed.preview === "object") setPreview(parsed.preview as TrailPreview);
      }
    } catch { /* a bad local draft should never stop the wizard */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ answers, step, preview })); } catch { /* storage may be disabled */ }
  }, [answers, step, preview, hydrated]);

  useEffect(() => {
    if (!hydrated || viewedStep.current === step) return;
    viewedStep.current = step;
    window.__lovableEvents?.track?.("project.trail_planner_step_viewed", { step: step + 1 });
  }, [hydrated, step]);

  useEffect(() => {
    if (!hydrated) return;
    const onPageHide = () => {
      if (!finished.current) window.__lovableEvents?.track?.("project.trail_planner_abandoned", { last_step: step + 1 });
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [hydrated, step]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const moveTo = (next: number) => {
    if (timer.current) clearTimeout(timer.current);
    setFormError("");
    setStep(Math.max(0, Math.min(11, next)));
  };

  const choose = (field: keyof TripAnswers, value: string | boolean) => {
    setAnswers((current) => ({ ...current, [field]: value }));
    setPreview(null);
    setFormError("");
  };

  const toggleStrings = (field: "states" | "vibes" | "shoppingCategories" | "nightActivities" | "diets" | "allergies" | "cuisines", value: string, limit: number) => {
    setAnswers((current) => {
      const list = current[field];
      const next = list.includes(value) ? list.filter((item) => item !== value) : list.length < limit ? [...list, value] : list;
      const patch: Partial<TripAnswers> = { [field]: next };
      return { ...current, ...patch };
    });
    setPreview(null);
  };

  const toggleShoppingDay = (day: number) => {
    setAnswers((current) => ({ ...current, shoppingDays: current.shoppingDays.includes(day) ? current.shoppingDays.filter((item) => item !== day) : [...current.shoppingDays, day].sort((a, b) => a - b) }));
    setPreview(null);
  };

  const autoAdvance = (field: keyof TripAnswers, value: string) => {
    choose(field, value);
    window.__lovableEvents?.track?.("project.trail_planner_step_answered", { step: step + 1 });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => moveTo(step + 1), reducedMotion ? 0 : 350);
  };

  const selectFlexibleDates = () => {
    const start = new Date();
    start.setDate(start.getDate() + 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 2);
    setAnswers((current) => ({ ...current, startDate: dateOnly(start), endDate: dateOnly(end), datesFlexible: true }));
    setPreview(null);
  };

  const surprise = () => {
    if (step === 0) setAnswers((current) => ({ ...current, travelerType: "Solo", travelerCount: "1", accessibilityFlag: false }));
    if (step === 1) setAnswers((current) => ({ ...current, suggestStates: true, states: [] }));
    if (step === 2) selectFlexibleDates();
    if (step === 3) setAnswers((current) => ({ ...current, startCity: "Anywhere in my states" }));
    if (step === 4) setAnswers((current) => ({ ...current, vibes: ["Heritage and culture", "Food and flavours"] }));
    if (step === 5) setAnswers((current) => ({ ...current, recognition: "A mix" }));
    if (step === 6) setAnswers((current) => ({ ...current, dayRhythm: "Easy mornings", includeRestBreak: true }));
    if (step === 7) setAnswers((current) => ({ ...current, pace: "Balanced", budget: "Comfortable", stayStyle: "No preference" }));
    if (step === 8) setAnswers((current) => ({ ...current, transport: "Mix of everything" }));
    if (step === 9) setAnswers((current) => ({ ...current, diets: ["No preference"], cuisines: ["Surprise me"], allergies: [] }));
    if (step === 10) setAnswers((current) => ({ ...current, translationLanguage: "en", addLocalPhraseAudio: false }));
    window.__lovableEvents?.track?.("project.trail_planner_step_answered", { step: step + 1 });
    setPreview(null);
    moveTo(step + 1);
  };

  const chooseQuickDates = (range: { start: string; end: string }, flexible: boolean) => {
    const days = tripDays(range.start, range.end);
    const end = days > 21 ? dateOnly(new Date(Date.parse(`${range.start}T00:00:00Z`) + 20 * 86_400_000)) : range.end;
    setAnswers((current) => ({ ...current, startDate: range.start, endDate: end, datesFlexible: flexible }));
    setPreview(null);
  };

  const finishPlan = async () => {
    const checked = tripAnswersSchema.safeParse(answers);
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Finish the required choices first.");
      return;
    }
    if (!validateTripDates(answers.startDate, answers.endDate)) {
      setFormError("Choose future dates for a trip of 1–21 days.");
      return;
    }
    const started = Date.now();
    setLoadingPlan(true);
    setFormError("");
    try {
      if (user) {
        const [saved] = await Promise.all([
          saveTrail({ data: { answers } }),
          new Promise((resolve) => setTimeout(resolve, Math.max(0, 6000 - (Date.now() - started)))),
        ]);
        finished.current = true;
        try { window.sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
        await navigate({ to: "/trails/my/$id", params: { id: saved.id } });
      } else {
        const [result] = await Promise.all([
          previewTrail({ data: { answers } }),
          new Promise((resolve) => setTimeout(resolve, Math.max(0, 6000 - (Date.now() - started)))),
        ]);
        setPreview(result);
        setAnswers((current) => current);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "VIRSA couldn't weave the trail just now.");
    } finally {
      setLoadingPlan(false);
    }
  };

  const filteredStates = useMemo(() => states.filter((state) => state.name.toLocaleLowerCase().includes(stateSearch.toLocaleLowerCase())), [states, stateSearch]);
  const allowedCities = answers.suggestStates || !answers.states.length ? CITIES : CITIES.filter((city) => city === "Anywhere in my states" || city === "Other" || answers.states.includes(CITY_STATE[city] ?? ""));
  const filteredCities = allowedCities.filter((city) => city.toLocaleLowerCase().includes(citySearch.toLocaleLowerCase()));
  const tripLength = tripDays(answers.startDate, answers.endDate);
  const localeLanguages = LANGUAGE_OPTIONS.filter((language) => language.name.toLocaleLowerCase().includes(languageSearch.toLocaleLowerCase()));
  const coverageByState = new Map(states.map((state) => [state.name, state.count]));
  const currentQuestion = step < TOTAL_QUESTIONS;

  const renderDateChips = () => {
    const days = Math.max(1, Math.min(tripLength || 3, 21));
    return <div className="flex flex-wrap gap-2">{Array.from({ length: days }, (_, index) => index + 1).map((day) => {
      const date = new Date(Date.parse(`${answers.startDate}T00:00:00Z`) + (day - 1) * 86_400_000);
      const label = date.toLocaleDateString("en", { weekday: "short", day: "numeric" });
      return <ToggleChip key={day} label={label} pressed={answers.shoppingDays.includes(day)} onClick={() => toggleShoppingDay(day)} />;
    })}</div>;
  };

  const questionContent = () => {
    if (step === 0) return <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{COMPANIONS.map((choice, index) => <ChoiceCard key={choice} label={choice} icon={["🧭", "💛", "🧑‍🤝‍🧑", "🪁", "🌿"][index]!} selected={answers.travelerType === choice} onClick={() => setAnswers((current) => ({ ...current, travelerType: choice as TripAnswers["travelerType"], ...(choice === "Family with elders" ? { accessibilityFlag: true } : {}) }))} />)}</div>
      <div className="mt-5"><p className="mb-2 text-sm text-muted-foreground">How many travellers?</p><div className="flex flex-wrap gap-2">{TRAVELER_COUNTS.map((count) => <ToggleChip key={count} label={count} pressed={answers.travelerCount === count} onClick={() => choose("travelerCount", count)} />)}</div></div>
      <label className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card/50 p-4 text-sm"><input className="mt-1 accent-primary" type="checkbox" checked={answers.accessibilityFlag} onChange={(event) => choose("accessibilityFlag", event.target.checked)} /><span><b>I need step-free or low-walking routes</b><span className="mt-1 block text-xs text-muted-foreground">Places without recorded access details will be flagged, not assumed accessible.</span></span></label>
    </>;

    if (step === 1) return <>
      <div className="grid gap-4 lg:grid-cols-[minmax(240px,0.8fr)_1.2fr]">
        <div className="rounded-2xl border border-border bg-card/50 p-3">
          <svg viewBox="65 0 38 40" role="img" aria-label="Selectable outline map of India" className="h-56 w-full">
            {reliefStates.map((state) => {
              const selected = answers.states.includes(state.name);
              const d = state.rings.map((ring) => outlinePath(ring)).join(" ");
              return <path key={state.name} d={d} role="button" tabIndex={0} aria-label={`${state.name}${coverageByState.get(state.name) ? `, ${coverageByState.get(state.name)} stops` : ", no mapped stops"}`} aria-pressed={selected}
                onClick={() => { if (answers.states.includes(state.name)) toggleStrings("states", state.name, 4); else if (answers.states.length < 4) { setAnswers((current) => ({ ...current, states: [...current.states, state.name], suggestStates: false })); setPreview(null); } }}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (!answers.states.includes(state.name) && answers.states.length >= 4) return; setAnswers((current) => ({ ...current, states: current.states.includes(state.name) ? current.states.filter((name) => name !== state.name) : [...current.states, state.name], suggestStates: false })); } }}
                className="cursor-pointer transition focus:outline-none" fill={selected ? "var(--primary)" : "var(--muted)"} fillOpacity={selected ? 0.9 : 0.42} stroke="var(--border)" strokeWidth="0.13" />;
            })}
          </svg>
          <p className="px-2 text-center text-xs text-muted-foreground">Tap the map or search the list · up to four states</p>
        </div>
        <div>
          <label className="sr-only" htmlFor="planner-state-search">Search states</label>
          <input id="planner-state-search" value={stateSearch} onChange={(event) => setStateSearch(event.target.value)} placeholder="Search states and union territories" className="h-11 w-full rounded-xl border border-input bg-background/50 px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary" />
          <div className="mt-3 grid max-h-64 grid-cols-2 gap-2 overflow-auto pr-1 sm:grid-cols-3">{filteredStates.map((state) => {
            const count = coverageByState.get(state.name) ?? 0;
            const selected = answers.states.includes(state.name);
            return <button key={state.name} type="button" aria-pressed={selected} onClick={() => { if (!selected && answers.states.length >= 4) { toast.info("Choose up to four states."); return; } setAnswers((current) => ({ ...current, states: selected ? current.states.filter((name) => name !== state.name) : [...current.states, state.name], suggestStates: false })); setPreview(null); }} className={`min-h-12 rounded-xl border p-2 text-left text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${selected ? "border-primary/60 bg-primary/10" : "border-border bg-card/50 hover:bg-accent/20"}`}>
              <span className="block font-medium">{state.name}</span><span className="mt-1 block text-muted-foreground">{count} mapped stops</span>
            </button>;
          })}</div>
          <button type="button" aria-pressed={answers.suggestStates} onClick={() => setAnswers((current) => ({ ...current, suggestStates: !current.suggestStates, states: [] }))} className={`mt-3 w-full rounded-xl border px-4 py-3 text-left text-sm ${answers.suggestStates ? "border-primary/60 bg-primary/10" : "border-border bg-card/50"}`}><span className="font-medium">✨ Not sure? Suggest for me</span><span className="mt-1 block text-xs text-muted-foreground">VIRSA will suggest a state with the most mapped places.</span></button>
        </div>
      </div>
      {answers.states.some((state) => (coverageByState.get(state) ?? 0) < 3) && <p className="mt-4 rounded-xl bg-primary/8 p-3 text-sm text-muted-foreground">Few stops here yet; we’ll add nearby ones only when they’re already in VIRSA’s catalogue.</p>}
    </>;

    if (step === 2) {
      const quickRanges = [{ label: "This month", value: monthRange(0) }, { label: "Next month", value: monthRange(1) }];
      const seasonTrail = trails.find((trail) => answers.states.some((state) => trail.region.toLocaleLowerCase().includes(state.toLocaleLowerCase())));
      return <>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Start date<input type="date" value={answers.startDate} onChange={(event) => setAnswers((current) => ({ ...current, startDate: event.target.value, datesFlexible: false }))} className="mt-2 h-12 w-full rounded-xl border border-input bg-background/50 px-3 text-foreground" /></label><label className="text-sm">End date<input type="date" value={answers.endDate} onChange={(event) => setAnswers((current) => ({ ...current, endDate: event.target.value, datesFlexible: false }))} className="mt-2 h-12 w-full rounded-xl border border-input bg-background/50 px-3 text-foreground" /></label></div>
        <div className="mt-4 flex flex-wrap gap-2">{quickRanges.map((item) => <ToggleChip key={item.label} label={item.label} pressed={answers.startDate === item.value.start} onClick={() => chooseQuickDates(item.value, false)} />)}<ToggleChip label="I’m flexible" pressed={answers.datesFlexible} onClick={selectFlexibleDates} /></div>
        <p className="mt-4 text-sm text-muted-foreground">{tripLength ? `${tripLength} day${tripLength === 1 ? "" : "s"} · trips can be 1–21 days` : "Choose dates to see trip length."}</p>
        {seasonTrail && <p className="mt-2 rounded-xl bg-primary/8 p-3 text-xs text-muted-foreground">Existing VIRSA trail note for {seasonTrail.title}: {seasonTrail.bestSeason} is its recorded best season. This is general, not a live forecast.</p>}
        <p className="mt-2 text-xs text-muted-foreground">Festival schedules and live weather are not connected, so confirm them before travelling.</p>
      </>;
    }

    if (step === 3) return <>
      <label htmlFor="planner-city-search" className="sr-only">Search arrival cities</label><input id="planner-city-search" value={citySearch} onChange={(event) => setCitySearch(event.target.value)} placeholder="Search arrival cities" className="h-11 w-full rounded-xl border border-input bg-background/50 px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary" />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{filteredCities.map((city, index) => <ChoiceCard key={city} icon={["🏙️", "🌊", "🛕", "🏛️", "🌳", "🌆", "🏰", "🌴", "🌿", "🪯", "🧭", "✍️"][index] ?? "📍"} label={city} selected={answers.startCity === city} onClick={() => { if (city === "Other") { choose("startCity", otherCity || "Other"); return; } autoAdvance("startCity", city); }} />)}</div>
      {filteredCities.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No listed arrival city matches. Try “Other” or “Anywhere in my states”.</p>}
      {(answers.startCity === "Other" || (otherCity !== "" && answers.startCity === otherCity)) && <label className="mt-3 block text-sm">Arrival city<input value={otherCity} onChange={(event) => { setOtherCity(event.target.value); choose("startCity", event.target.value || "Other"); }} maxLength={100} className="mt-2 h-11 w-full rounded-xl border border-input bg-background/50 px-4" /></label>}
      <p className="mt-3 text-xs text-muted-foreground">A map start marker uses a real VIRSA place when one matches. Otherwise, the first mapped stop becomes the starting point.</p>
    </>;

    if (step === 4) return <>
      <div className="flex flex-wrap gap-2">{VIBES.map((vibe) => <ToggleChip key={vibe} label={vibe} pressed={answers.vibes.includes(vibe)} onClick={() => toggleStrings("vibes", vibe, 3)} />)}</div>
      {answers.vibes.includes("Shopping and markets") && <div className="mt-5 space-y-4 rounded-2xl border border-border bg-card/40 p-4"><div><p className="mb-2 text-sm font-medium">Which trip days for shopping?</p>{answers.startDate ? renderDateChips() : <p className="text-xs text-muted-foreground">Choose dates in the previous step to see day chips.</p>}</div><div><p className="mb-2 text-sm font-medium">What are you hunting for?</p><div className="flex flex-wrap gap-2">{SHOPPING_CATEGORIES.map((item) => <ToggleChip key={item} label={item} pressed={answers.shoppingCategories.includes(item)} onClick={() => toggleStrings("shoppingCategories", item, 7)} />)}</div></div><p className="text-xs text-muted-foreground">Market opening days aren’t recorded for the current archive, so this won’t claim a market is open.</p></div>}
      {answers.vibes.includes("Adventure") && <div className="mt-4"><p className="mb-2 text-sm font-medium">Adventure intensity</p><div className="flex flex-wrap gap-2">{["Gentle", "Moderate", "Thrilling"].map((item) => <ToggleChip key={item} label={item} pressed={answers.adventureIntensity === item} onClick={() => choose("adventureIntensity", item)} />)}</div></div>}
      {answers.vibes.includes("Fun and lively") && <div className="mt-4"><p className="mb-2 text-sm font-medium">What sounds fun?</p><div className="flex flex-wrap gap-2">{NIGHT_ACTIVITIES.map((item) => <ToggleChip key={item} label={item} pressed={answers.nightActivities.includes(item)} onClick={() => toggleStrings("nightActivities", item, 4)} />)}</div></div>}
    </>;

    if (step === 5) return <div className="grid gap-3 sm:grid-cols-3">{[
      ["Iconic highlights", "🪔", "Big names from VIRSA’s mapped archive"], ["A mix", "🧵", "A little of each, where recorded"], ["Hidden gems only", "🌙", "Hidden-gem ratings are used only when available"],
    ].map(([label, icon, description]) => <ChoiceCard key={label} label={label} icon={icon} description={description} selected={answers.recognition === label} onClick={() => autoAdvance("recognition", label)} />)}</div>;

    if (step === 6) return <><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{RHYTHMS.map((rhythm, index) => <ChoiceCard key={rhythm} icon={["🌅", "☕", "☀️", "🌙"][index]!} label={rhythm} selected={answers.dayRhythm === rhythm} onClick={() => choose("dayRhythm", rhythm)} />)}</div><ToggleChip label="Include a siesta or rest break" pressed={answers.includeRestBreak} onClick={() => choose("includeRestBreak", !answers.includeRestBreak)} /></>;

    if (step === 7) return <div className="space-y-5"><div><p className="mb-2 text-sm font-medium">Pace</p><div className="grid gap-2 sm:grid-cols-3">{[["Slow", "2–3 stops a day"], ["Balanced", "3–4 stops a day"], ["Packed", "Up to 5 stops a day"]].map(([label, desc]) => <ChoiceCard key={label} icon="⏱️" label={label} description={desc} selected={answers.pace === label} onClick={() => choose("pace", label)} />)}</div></div><div><p className="mb-2 text-sm font-medium">Budget for food and activities</p><div className="flex flex-wrap gap-2">{["Shoestring", "Comfortable", "Treat myself"].map((item) => <ToggleChip key={item} label={item} pressed={answers.budget === item} onClick={() => choose("budget", item)} />)}</div></div><div><p className="mb-2 text-sm font-medium">Stay style · optional</p><div className="flex flex-wrap gap-2">{["Homestay", "Heritage hotel", "Hostel", "Comfortable hotel", "No preference"].map((item) => <ToggleChip key={item} label={item} pressed={answers.stayStyle === item} onClick={() => choose("stayStyle", item)} />)}</div></div><p className="text-xs text-muted-foreground">No real stay prices are available in VIRSA yet.</p></div>;

    if (step === 8) return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{TRANSPORT.map((item, index) => <ChoiceCard key={item} icon={["🚘", "🚆", "🛵", "🧭", "🚶"][index]!} label={item} selected={answers.transport === item} onClick={() => autoAdvance("transport", item)} />)}</div>;

    if (step === 9) return <div className="space-y-5"><div><p className="mb-2 text-sm font-medium">Diet</p><div className="flex flex-wrap gap-2">{DIETS.map((item) => <ToggleChip key={item} label={item} pressed={answers.diets.includes(item)} onClick={() => {
      setAnswers((current) => ({ ...current, diets: item === "No preference" ? [item] : current.diets.filter((diet) => diet !== "No preference").includes(item) ? current.diets.filter((diet) => diet !== item && diet !== "No preference") : [...current.diets.filter((diet) => diet !== "No preference"), item] }));
      setPreview(null);
    }} />)}</div></div><div><p className="mb-2 text-sm font-medium">Allergies</p><div className="flex flex-wrap gap-2">{ALLERGIES.map((item) => <ToggleChip key={item} label={item} pressed={answers.allergies.includes(item)} onClick={() => toggleStrings("allergies", item, 5)} />)}</div>{answers.allergies.includes("Other") && <input aria-label="Other allergy" value={answers.allergyOther} onChange={(event) => setAnswers((current) => ({ ...current, allergyOther: event.target.value }))} placeholder="Tell VIRSA about another allergy" maxLength={160} className="mt-3 h-11 w-full rounded-xl border border-input bg-background/50 px-4" />}</div><div><p className="mb-2 text-sm font-medium">Cuisine and experiences · up to four</p><div className="flex flex-wrap gap-2">{CUISINES.map((item) => <ToggleChip key={item} label={item} pressed={answers.cuisines.includes(item)} onClick={() => toggleStrings("cuisines", item, 4)} />)}</div></div><div><p className="mb-2 text-sm font-medium">Spice level</p><div className="flex flex-wrap gap-2">{["Mild", "Medium", "Bring the heat"].map((item) => <ToggleChip key={item} label={item} pressed={answers.spice === item} onClick={() => choose("spice", item)} />)}</div></div><p className="rounded-xl bg-primary/8 p-3 text-xs text-muted-foreground">VIRSA has no verified restaurant or allergy records yet; your preferences will be saved, but the preview won’t claim meal matches.</p></div>;

    if (step === 10) return <><label htmlFor="planner-language-search" className="sr-only">Search translation languages</label><input id="planner-language-search" value={languageSearch} onChange={(event) => setLanguageSearch(event.target.value)} placeholder="Search supported languages" className="h-11 w-full rounded-xl border border-input bg-background/50 px-4 text-sm" /><div className="mt-3 grid max-h-56 grid-cols-2 gap-2 overflow-auto sm:grid-cols-3">{localeLanguages.map((language) => <ChoiceCard key={language.code} icon="🗣️" label={language.name} selected={answers.translationLanguage === language.code} onClick={() => choose("translationLanguage", language.code)} />)}</div><label className="mt-4 flex items-start gap-3 rounded-2xl border border-border bg-card/40 p-4 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={answers.addLocalPhraseAudio} onChange={(event) => choose("addLocalPhraseAudio", event.target.checked)} /><span><b>Add a useful local phrase and audio to each stop</b><span className="mt-1 block text-xs text-muted-foreground">Only stops with a sourced Kitab phrase and audio can include one.</span></span></label></>;

    return null;
  };

  const recapItems: Array<{ label: string; value: string; step: number }> = [
    { label: "Travellers", value: `${answers.travelerType} · ${answers.travelerCount}`, step: 0 },
    { label: "States", value: answers.suggestStates ? "Suggest for me" : answers.states.join(", ") || "Choose states", step: 1 },
    { label: "Dates", value: answers.startDate ? `${answers.startDate} – ${answers.endDate}` : "Choose dates", step: 2 },
    { label: "Start", value: answers.startCity, step: 3 },
    { label: "Vibe", value: answers.vibes.join(", ") || "Choose a vibe", step: 4 },
    { label: "Rhythm", value: answers.dayRhythm, step: 6 },
    { label: "Pace", value: `${answers.pace} · ${answers.budget}`, step: 7 },
    { label: "Food", value: `${answers.diets.join(", ")} · ${answers.cuisines.join(", ") || "No cuisines selected"}`, step: 9 },
  ];

  if (!hydrated) return <div className="mx-auto min-h-screen max-w-4xl px-5 pt-32"><p className="text-muted-foreground">Restoring your trail choices…</p></div>;

  return <main className="mx-auto min-h-screen max-w-5xl px-4 pb-20 pt-24 sm:px-6 sm:pt-28" data-testid="trail-planner">
    <div className="mb-6 flex items-center justify-between gap-3"><Link to="/trails" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> Back to trails</Link><span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs text-muted-foreground"><Bot size={14} className="text-primary" /> VIRSA · Craft my trail</span></div>
    <section className="overflow-hidden rounded-[2rem] border border-border bg-card/50 shadow-[var(--shadow-soft)]">
      <div className="grid gap-0 lg:grid-cols-[0.8fr_1.2fr]">
        <aside className="border-b border-border bg-background/40 p-5 sm:p-8 lg:border-b-0 lg:border-r">
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full gradient-ember text-primary-foreground"><Bot size={20} /></span><div className="rounded-2xl rounded-tl-md border border-border bg-card/70 px-4 py-3 text-sm leading-relaxed">{step < TOTAL_QUESTIONS ? PROMPTS[step] : preview ? preview.tagline : "Lovely. Let me read the map before we set off."}</div></div>
          <div className="mt-7 rounded-2xl border border-border bg-background/30 p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{currentQuestion ? `Question ${step + 1} of ${TOTAL_QUESTIONS}` : "Your recap"}</span><Compass size={15} className="text-primary" /></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${currentQuestion ? ((step + 1) / TOTAL_QUESTIONS) * 100 : 100}%` }} /></div><p className="mt-3 text-xs text-muted-foreground">Your answers stay in this browser until you save the trail.</p></div>
          {step === 1 && <div className="mt-4 space-y-2">{answers.states.map((state) => <p key={state} className="flex items-center justify-between rounded-xl bg-background/40 px-3 py-2 text-xs"><span>{state}</span><span className="text-muted-foreground">{coverageByState.get(state) ?? 0} mapped stops</span></p>)}</div>}
        </aside>
        <div className="p-5 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={reducedMotion ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={reducedMotion ? undefined : { opacity: 0, x: -12 }} transition={{ duration: reducedMotion ? 0 : 0.22 }}>
              {currentQuestion ? <>
                <p className="text-[10px] uppercase tracking-[0.26em] text-primary">{["WHO’S COMING?", "WHERE IN INDIA?", "WHEN?", "WHERE DOES IT START?", "WHAT’S THE VIBE?", "HOW FAMOUS?", "YOUR DAY RHYTHM?", "PACE AND BUDGET?", "GETTING AROUND?", "FOOD: WHAT DO YOU EAT?", "LANGUAGE HELP?"][step]}</p>
                <h1 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{PROMPTS[step]}</h1>
                <div className="mt-6 min-h-64">{questionContent()}</div>
              </> : <>
                <p className="text-[10px] uppercase tracking-[0.26em] text-primary">YOUR JOURNEY, YOURS</p>
                <h1 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{preview?.title ?? "A trail is taking shape"}</h1>
                <p className="mt-2 text-sm text-muted-foreground">{preview?.tagline ?? "Check your choices, then let VIRSA weave a route."}</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">{recapItems.map((item) => <button key={item.label} type="button" onClick={() => { setPreview(null); moveTo(item.step); }} className="rounded-xl border border-border bg-background/40 p-3 text-left hover:bg-accent/20"><span className="block text-[10px] uppercase tracking-wider text-muted-foreground">{item.label} · edit</span><span className="mt-1 block text-sm">{item.value}</span></button>)}</div>
                {preview && <PreviewSummary preview={preview} />}
              </>}
            </motion.div>
          </AnimatePresence>

          {formError && <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{formError}</p>}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <Button type="button" variant="ghost" onClick={() => moveTo(step - 1)} disabled={step === 0 || loadingPlan} className="gap-2"><ArrowLeft size={15} /> Back</Button>
            {currentQuestion ? <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="ghost" onClick={surprise} disabled={loadingPlan} className="gap-2"><Sparkles size={15} /> Surprise me</Button>{step === 5 || step === 8 ? <span className="px-3 text-xs text-muted-foreground">Advancing…</span> : <Button type="button" onClick={() => {
              if (step === 1 && !answers.states.length && !answers.suggestStates) return setFormError("Choose a state or ask VIRSA to suggest one.");
              if (step === 2 && !validateTripDates(answers.startDate, answers.endDate)) return setFormError("Choose future dates for a trip of 1–21 days.");
              if (step === 3 && answers.startCity === "Other") return setFormError("Add the arrival city name, or choose another city.");
              if (step === 4 && answers.vibes.length > 3) return setFormError("Choose up to three vibes.");
              window.__lovableEvents?.track?.("project.trail_planner_step_answered", { step: step + 1 });
              moveTo(step + 1);
            }} className="gap-2">Next <ArrowRight size={15} /></Button>}</div>
              : preview && !user ? <Link to="/auth" search={{ mode: "signin", redirect: "/trails/plan" }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full gradient-ember px-5 text-sm font-medium text-primary-foreground"><span>Sign in to save this trail</span><ArrowRight size={15} /></Link>
                : preview && user ? <Button type="button" onClick={() => void finishPlan()} disabled={loadingPlan} className="gap-2">Save trail to my map <ArrowRight size={15} /></Button>
                  : <Button type="button" onClick={() => void finishPlan()} disabled={loadingPlan || authLoading} className="gap-2 px-6"><Sparkles size={15} /> Weave my trail <ArrowRight size={15} /></Button>}
          </div>
        </div>
      </div>
    </section>
    <p className="mx-auto mt-5 max-w-3xl text-center text-xs text-muted-foreground">VIRSA uses existing mapped places only. No restaurants, access details, opening times, or local facts are invented.</p>
    {loadingPlan && <GenerationOverlay states={answers.states} />}
  </main>;
}

function PreviewSummary({ preview }: { preview: TrailPreview }) {
  const stopCount = preview.days.reduce((total, day) => total + day.stops.length, 0);
  return <div className="mt-5 space-y-4">
    <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-primary/10 px-3 py-1.5">{preview.days.length} days</span><span className="rounded-full bg-primary/10 px-3 py-1.5">{stopCount} real mapped stops</span><span className="rounded-full bg-primary/10 px-3 py-1.5">{preview.selectedStates.join(", ") || "No mapped state selected"}</span></div>
    {preview.warnings.map((warning) => <p key={warning} className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground">{warning}</p>)}
    {preview.days.map((day) => <section key={day.dayNumber} className="rounded-2xl border border-border bg-background/30 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl">Day {day.dayNumber} · {day.state ?? "Open day"}</h2><span className="text-xs text-muted-foreground">{day.date}</span></div><p className="mt-1 text-xs text-muted-foreground">{day.theme} · about {day.totalTravelMinutes} min travel · {day.spendBand}</p>{day.stops.length ? <ol className="mt-3 space-y-3">{day.stops.map((stop) => <li key={stop.place.id} className="border-l border-primary/40 pl-3"><p className="text-xs text-primary">{stop.plannedTime} · stop {stop.stopOrder}</p><p className="mt-1 font-medium">{stop.place.name}</p><p className="text-xs text-muted-foreground">{stop.place.place}</p>{stop.heritageNote && <p className="mt-2 text-sm leading-relaxed">{stop.heritageNote}</p>}{!stop.place.verified && <span className="mt-2 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[10px] text-amber-700 dark:text-amber-200">VIRSA archive · verify current details locally</span>}<p className="mt-2 text-xs text-muted-foreground">{stop.whyItFits}</p>{stop.place.openingHoursNote && <p className="mt-2 text-xs text-muted-foreground">{stop.place.openingHoursNote} Hours can change; please confirm locally.</p>}</li>)}</ol> : <p className="mt-3 text-sm text-muted-foreground">No mapped VIRSA stops for this day yet.</p>}</section>)}
  </div>;
}

function GenerationOverlay({ states }: { states: string[] }) {
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [stage, setStage] = useState(0);
  const [lit, setLit] = useState(0);
  const [factIndex, setFactIndex] = useState(0);
  const loadFacts = useServerFn(getVerifiedTrailFacts);
  const { data: facts = [] } = useQuery({ queryKey: ["verified-trail-facts", states], queryFn: () => loadFacts({ data: { states } }), staleTime: 5 * 60_000 });
  const preferredTrail = trails.find((trail) => states.some((state) => trail.region.toLocaleLowerCase().includes(state.toLocaleLowerCase()))) ?? trails[0];
  const cover = preferredTrail?.coverImage;
  const ticker = ["Reading your answers", "Choosing places that fit you", "Finding artisans and tables", "Plotting your route", "Adding stories"];
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const tickerId = window.setInterval(() => setStage((current) => Math.min(ticker.length - 1, current + 1)), 1350);
    const factId = window.setInterval(() => setFactIndex((current) => current + 1), 4000);
    return () => { window.clearInterval(tickerId); window.clearInterval(factId); };
  }, [playing, ticker.length]);
  const fact = facts.length ? facts[factIndex % facts.length] : null;
  const diyaFact = facts.length ? facts[(factIndex + lit) % facts.length] : null;
  return <div role="dialog" aria-modal="true" aria-label="VIRSA is weaving your trail" className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-background/95 p-4 backdrop-blur-md">
    {cover && <><img src={cover} alt="" fetchPriority="high" width={1920} height={1080} className={`absolute inset-0 z-0 size-full object-cover opacity-20 ${playing && !reducedMotion ? "animate-[kenburns_12s_ease-in-out_infinite_alternate]" : ""}`} /><div className="absolute inset-0 z-0 bg-gradient-to-b from-background/60 to-background/95" aria-hidden="true" /></>}
    <div className="relative z-10 w-full max-w-xl rounded-[2rem] border border-border bg-card/85 p-6 shadow-[var(--shadow-soft)] sm:p-9">
      <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-full gradient-ember text-primary-foreground"><Bot size={22} /></span><div><p className="text-xs uppercase tracking-[0.24em] text-primary">A little VIRSA magic</p><h2 className="mt-1 font-display text-3xl">VIRSA is weaving your trail</h2></div></div><button type="button" onClick={() => setPlaying((current) => !current)} className="shrink-0 rounded-full border border-border px-3 py-2 text-xs text-muted-foreground hover:bg-accent/20">{playing ? "Pause motion" : "Play motion"}</button></div>
      <ul className="mt-7 space-y-3" aria-live="polite">{ticker.map((item, index) => <li key={item} className={`flex items-center gap-3 text-sm ${index <= stage ? "text-foreground" : "text-muted-foreground/50"}`}><span className="grid h-6 w-6 place-items-center rounded-full border border-border">{index < stage ? <Check size={14} /> : index === stage ? <Loader2 className="animate-spin" size={14} /> : <span className="text-[10px]">{index + 1}</span>}</span>{item}</li>)}</ul>
      <div className="mt-6 min-h-20 rounded-2xl border border-border bg-background/50 p-4"><div className="flex items-start gap-2"><Sparkles size={15} className="mt-0.5 shrink-0 text-primary"/><p className="text-sm leading-relaxed">{fact?.text ?? "Only facts reviewed by the VIRSA team are shown here. No verified travel notes are published yet."}</p></div>{fact && <p className="mt-2 text-[10px] text-muted-foreground">{fact.source}{fact.state ? ` · ${fact.state}` : ""}</p>}</div>
      <div className="mt-4 flex items-center justify-between"><span className="text-xs text-muted-foreground">Diyas lit: {lit}</span><div className="flex gap-2">{Array.from({ length: 3 }, (_, index) => <button key={index} type="button" aria-label={`Light diya ${index + 1}`} onClick={() => setLit((count) => Math.min(3, count + 1))} disabled={lit > index} className={`grid h-11 w-11 place-items-center rounded-full border text-xl disabled:opacity-70 ${lit > index ? "border-primary/60 bg-primary/15" : "border-border bg-card/70 hover:bg-primary/10"}`}>{lit > index ? "🪔" : "🕯️"}</button>)}</div></div>
      {lit > 0 && <p className="mt-3 rounded-xl bg-primary/8 p-3 text-xs text-muted-foreground" aria-live="polite">{diyaFact?.text ?? "A verified extra fact will appear here once the archive team confirms one."}</p>}
    </div>
  </div>;
}