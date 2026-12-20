import { describe, expect, it } from "vitest";
import { buildAffiliateLink, canShowFoodSafetyLabel, flightSubid, parseStopsCsv, ratingLabel, routeSegments, visibleByBudget } from "./guide-trails";

describe("guide trail rules", () => {
  it("hides stops above the chosen budget tier and keeps stops without a tier", () => {
    const stops = [{ id: "a", budget_tier: "free" as const }, { id: "b", budget_tier: "mid" as const }, { id: "c", budget_tier: "premium" as const }, { id: "d", budget_tier: null }];
    expect(visibleByBudget(stops, "low").map((stop) => stop.id)).toEqual(["a", "d"]);
    expect(visibleByBudget(stops, "mid").map((stop) => stop.id)).toEqual(["a", "b", "d"]);
    expect(visibleByBudget(stops, null)).toHaveLength(4);
  });

  it("shows the average only after three ratings, else New", () => {
    expect(ratingLabel(0, null)).toBe("New");
    expect(ratingLabel(2, 5)).toBe("New");
    expect(ratingLabel(3, 4.3)).toBe("4.3 · 3 ratings");
  });

  it("shows a food-safety label only when FSSAI was seen and the stop is verified", () => {
    expect(canShowFoodSafetyLabel({ stop_type: "eat", fssai_seen: true, verified_by_research: true })).toBe(true);
    expect(canShowFoodSafetyLabel({ stop_type: "eat", fssai_seen: true, verified_by_research: false })).toBe(false);
    expect(canShowFoodSafetyLabel({ stop_type: "eat", fssai_seen: false, verified_by_research: true })).toBe(false);
    expect(canShowFoodSafetyLabel({ stop_type: "shop", fssai_seen: true, verified_by_research: true })).toBe(false);
  });

  it("draws route lines only between consecutive stops that both have coordinates", () => {
    const stops = [
      { stop_order: 1, lat: 28.55, lng: 77.1 }, { stop_order: 2, lat: 28.53, lng: 77.2 },
      { stop_order: 3, lat: null, lng: null }, { stop_order: 4, lat: 28.6, lng: 77.2 },
    ];
    expect(routeSegments(stops).map(([from, to]) => [from.stop_order, to.stop_order])).toEqual([[1, 2]]);
  });

  it("builds the partner link from the template with the trail sub-id and nothing personal", () => {
    const subid = flightSubid("hidden-delhi-arrival-to-departure", "arrival");
    expect(subid).toBe("hidden-delhi-arrival-to-departure-arrival");
    expect(buildAffiliateLink("https://partner.example/f?o={from}&d={to}&on={date}&s={subid}", { from: "New York", to: "Delhi", date: "2027-01-05", subid }))
      .toBe("https://partner.example/f?o=New%20York&d=Delhi&on=2027-01-05&s=hidden-delhi-arrival-to-departure-arrival");
  });

  it("gives no flight link when the config is empty or unsafe", () => {
    const values = { from: "Pune", to: "Delhi", date: "2027-01-05", subid: "x-arrival" };
    expect(buildAffiliateLink("", values)).toBeNull();
    expect(buildAffiliateLink(undefined, values)).toBeNull();
    expect(buildAffiliateLink("javascript:alert({from})", values)).toBeNull();
    expect(buildAffiliateLink("https://partner.example/{from}", { ...values, date: "soon" })).toBeNull();
  });

  it("imports CSV stops as unverified unless the file says otherwise and reports bad rows", () => {
    const csv = 'name,type,day,lat,lng,budget_tier,diet_options\n"Khirki Masjid, Saket",monument,1,28.5316,77.2197,free,\nCafe,eat,1,,,low,veg|jain\nBad,castle,1,,,,\n';
    const { stops, errors } = parseStopsCsv(csv, "hidden-delhi-arrival-to-departure", 15);
    expect(stops.map((stop) => [stop.name, stop.stop_order, stop.verified_by_research])).toEqual([["Khirki Masjid, Saket", 15, false], ["Cafe", 16, false]]);
    expect(stops[1]?.diet_options).toEqual(["veg", "jain"]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("Row 4");
  });
});
