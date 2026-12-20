import { describe, expect, it } from "vitest";
import { buildTrailPreview, canMarkGeneratedTrailComplete, haversineKm, tripAnswersSchema, validateTripDates, type PlannerPlace } from "./trail-planner";

const answers = tripAnswersSchema.parse({
  travelerType: "Solo", travelerCount: "1", accessibilityFlag: false,
  states: ["Tamil Nadu"], suggestStates: false,
  startDate: "2027-01-10", endDate: "2027-01-11", datesFlexible: false,
  startCity: "Anywhere in my states", vibes: ["Heritage and culture"],
  shoppingDays: [], shoppingCategories: [], adventureIntensity: "", nightActivities: [],
  recognition: "A mix", dayRhythm: "Easy mornings", includeRestBreak: false,
  pace: "Balanced", budget: "Comfortable", stayStyle: "No preference",
  transport: "Mix of everything", diets: ["No preference"], allergies: [], allergyOther: "",
  cuisines: [], spice: "Medium", translationLanguage: "en", addLocalPhraseAudio: false,
});

function place(id: string, state: string, lat: number, lng: number): PlannerPlace {
  return {
    id, trailSlug: "test", stopIndex: Number(id), name: `Stop ${id}`, place: state,
    lat, lng, category: "heritage_site", state, district: null, tags: [], offbeatScore: null,
    avgVisitMinutes: null, bestTimeOfDay: null, weeklyOffDays: [], openingHoursNote: null,
    dietaryTags: [], allergenTags: null, cuisineTags: [], spiceLevel: null, priceBand: null, accessible: null,
    shoppingCategories: [], verified: false, sourceKind: "virsa_archive", shortHeritageNote: null,
    localPhraseId: null, imageUrl: null, curatedBlurb: null,
  };
}

describe("VIRSA trip planner rules", () => {
  it("accepts inclusive trips up to 21 days and rejects longer or past ranges", () => {
    expect(validateTripDates("2027-01-01", "2027-01-21", new Date("2026-12-01T00:00:00Z"))).toBe(true);
    expect(validateTripDates("2027-01-01", "2027-01-22", new Date("2026-12-01T00:00:00Z"))).toBe(false);
    expect(validateTripDates("2026-11-30", "2026-12-01", new Date("2026-12-01T00:00:00Z"))).toBe(false);
  });

  it("returns only places that exist in the supplied catalogue and keeps a day within one state", () => {
    const catalogue = [place("1", "Tamil Nadu", 10, 78), place("2", "Tamil Nadu", 10.1, 78.1), place("3", "Karnataka", 15, 76)];
    const result = buildTrailPreview(catalogue, answers);
    const ids = result.days.flatMap((day) => day.stops.map((stop) => stop.place.id));
    expect(ids.every((id) => catalogue.some((candidate) => candidate.id === id))).toBe(true);
    expect(result.days.every((day) => new Set(day.stops.map((stop) => stop.place.state)).size <= 1)).toBe(true);
    expect(ids).not.toContain("3");
  });

  it("does not claim dietary suitability when the catalogue has no verified meal data", () => {
    const cookingClass = { ...place("1", "Tamil Nadu", 10, 78), name: "Chettinad Cooking Class" };
    const result = buildTrailPreview([cookingClass], {
      ...answers, diets: ["Jain"], cuisines: ["South Indian"],
    });
    expect(result.warnings.some((warning) => warning.includes("no food match is claimed"))).toBe(true);
    expect(result.days.flatMap((day) => day.stops).some((stop) => stop.place.id === cookingClass.id)).toBe(false);
  });

  it("filters food stops against recorded diets, cuisine and known allergens without removing heritage sites", () => {
    const food = {
      ...place("2", "Tamil Nadu", 10.1, 78.1),
      category: "restaurant", dietaryTags: ["vegan"], cuisineTags: ["South Indian"], allergenTags: [],
    };
    const allergenUnknown = { ...food, id: "3", allergenTags: null };
    const request = {
      ...answers, diets: ["Vegan"], cuisines: ["South Indian"], allergies: ["Nuts"],
    };
    const matching = buildTrailPreview([place("1", "Tamil Nadu", 10, 78), food, allergenUnknown], request);
    const ids = matching.days.flatMap((day) => day.stops.map((stop) => stop.place.id));
    expect(ids).toContain("1");
    expect(ids).toContain("2");
    expect(ids).not.toContain("3");
  });

  it("puts shopping stops only on the chosen day and skips markets on their recorded weekly closure", () => {
    const heritage = place("1", "Tamil Nadu", 10, 78);
    const market = { ...place("2", "Tamil Nadu", 10.1, 78.1), category: "market", shoppingCategories: ["Handicrafts"], weeklyOffDays: ["Sunday"] };
    const planned = buildTrailPreview([heritage, market], { ...answers, shoppingDays: [2], shoppingCategories: ["Handicrafts"], vibes: ["Shopping and markets"] });
    expect(planned.days[0]?.stops.some((stop) => stop.place.id === market.id)).toBe(false);
    expect(planned.days[1]?.stops.some((stop) => stop.place.id === market.id)).toBe(true);

    const closed = buildTrailPreview([heritage, market], { ...answers, shoppingDays: [1], shoppingCategories: ["Handicrafts"], vibes: ["Shopping and markets"] });
    expect(closed.days[0]?.stops.some((stop) => stop.place.id === heritage.id)).toBe(true);
    expect(closed.days[0]?.stops.some((stop) => stop.place.id === market.id)).toBe(false);
    expect(closed.days[1]?.stops.some((stop) => stop.place.id === market.id)).toBe(false);
    expect(closed.warnings.some((warning) => warning.includes("closed on your selected shopping day"))).toBe(true);
  });

  it("keeps existing heritage stops on a shopping day when the catalogue has no matching shops", () => {
    const heritage = place("1", "Tamil Nadu", 10, 78);
    const planned = buildTrailPreview([heritage], {
      ...answers,
      endDate: answers.startDate,
      shoppingCategories: ["Textiles and sarees"],
      vibes: ["Shopping and markets"],
    });

    expect(planned.days).toHaveLength(1);
    expect(planned.days[0]?.stops.map((stop) => stop.place.id)).toContain(heritage.id);
    expect(planned.warnings.some((warning) => warning.includes("No mapped market, artisan, or workshop record"))).toBe(true);
  });

  it("uses great-circle distance and completes only after at least one required stop", () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeGreaterThan(110);
    expect(canMarkGeneratedTrailComplete(2, 1)).toBe(false);
    expect(canMarkGeneratedTrailComplete(2, 2)).toBe(true);
    expect(canMarkGeneratedTrailComplete(0, 0)).toBe(false);
  });
});