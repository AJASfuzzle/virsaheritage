import { describe, expect, it } from "vitest";
import { additionalLanguages } from "./kitab-additions";
import { filterLanguages, LANGUAGE_COUNT, languages, languageAudio } from "./kitab-languages";

const requested = [
  "Hindi", "Bengali", "Marathi", "Telugu", "Tamil", "Gujarati", "Urdu", "Kannada", "Malayalam", "Punjabi",
  "Garhwali", "Kumaoni", "Rajasthani (Marwari)", "Chhattisgarhi", "Magahi", "Awadhi", "Bundeli", "Haryanvi", "Kinnauri", "Sora (Saora)", "Kui", "Kuvi", "Juang", "Birhor", "Asur", "Kharia", "Malto", "Sadri (Nagpuri)", "Lambadi (Banjara)", "Kota", "Kurumba", "Paniya", "Beary", "Adi", "Galo", "Monpa", "Wancho", "Nocte", "Tangsa", "Sherdukpen", "Thadou (Kuki)", "Hmar", "Sumi (Sema)", "Rengma", "Dimasa", "Rabha", "Tiwa", "Toto", "Onge",
  "Italian", "Greek", "Hebrew", "Burmese", "Khmer", "Vietnamese", "Malay", "Filipino (Tagalog)", "Hausa", "Yoruba", "Zulu", "Amharic", "Quechua", "Māori", "Welsh", "Irish", "Basque", "Ainu",
];

describe("Kitab expansion", () => {
  it.each([
    ["Sora (Saora)", "~409,500"], ["Kuvi", "~43,900"],
    ["Birhor", "~2,000 (estimate)"], ["Asur", "~7,000 (estimate)"],
    ["Malto", "~235,000"], ["Sadri (Nagpuri)", "~5.11 M (Sadri + Nagpuria)"],
    ["Lambadi (Banjara)", "~3.28 M"], ["Kota", "~900 (estimate)"],
    ["Paniya", "~22,800"], ["Beary", "2 M+ (estimate)"],
    ["Adi", "~110,300"], ["Monpa", "~13,700"],
  ])("shows the sourced speaker count for %s", (name, count) => {
    const lang = languages.find((entry) => entry.name === name);
    expect(lang?.speakers).toBe(count);
    expect(lang?.sources?.length).toBeGreaterThan(0);
  });
  it("does not substitute Kurumba community population for a speaker total", () => {
    expect(languages.find((entry) => entry.name === "Kurumba")?.speakers).toBeUndefined();
    expect(languages.filter((entry) => entry.name === "Paniya")).toHaveLength(1);
  });
  it("keeps speaker counts free of the removed census suffix", () => {
    for (const lang of languages) {
      expect(lang.speakers ?? "", lang.name).not.toContain("India, 2011 mother tongue");
    }
  });
  it("sends the ten sourced north India and Odisha phrases to speech unchanged", () => {
    const phrases = {
      Kumaoni: "कस छा?", "Rajasthani (Marwari)": "खम्मा घणी",
      Chhattisgarhi: "जय जोहार! का हाल चाल हे?", Magahi: "कैसन हखिन?",
      Awadhi: "Tu kaise aha?", Bundeli: "राम-राम", Haryanvi: "राम राम भाई, के हाल सै?",
      "Sora (Saora)": "le:m-t-am uci!", Kui: "johari!", Kuvi: "zoraba",
    };
    for (const [name, phrase] of Object.entries(phrases)) {
      const lang = languages.find((entry) => entry.name === name);
      expect(lang, name).toBeDefined();
      if (!lang) throw new Error(`Missing ${name}`);
      expect(languageAudio(lang).text, name).toBe(phrase);
      expect(lang.sources?.length, name).toBeGreaterThan(1);
    }
  });
  it("plays a real phrase in the language for every entry, never an English introduction", () => {
    for (const lang of languages) {
      expect(lang.phrase?.trim(), lang.name).toBeTruthy();
      expect(languageAudio(lang)).toMatchObject({ text: lang.phrase, label: "Language phrase" });
    }
  });
  it("carries no description on any language", () => {
    for (const lang of languages) expect(lang).not.toHaveProperty("intro");
  });
  it("keeps a source for every phrase added to the newer entries", () => {
    for (const lang of additionalLanguages) expect(lang.sources.length, lang.name).toBeGreaterThan(0);
  });
  it("contains each of the 67 requested languages exactly once", () => {
    for (const name of requested) expect(languages.filter((l) => l.name === name)).toHaveLength(1);
    expect(new Set(languages.map((l) => l.name.toLowerCase())).size).toBe(languages.length);
  });
  it("keeps the original 62 entries and derives the real total of 129", () => {
    expect(additionalLanguages).toHaveLength(67);
    expect(LANGUAGE_COUNT).toBe(129);
    expect(filterLanguages("All")).toHaveLength(129);
  });
  it("classifies new Indian and International entries through the existing filters", () => {
    expect(filterLanguages("Indian")).toHaveLength(95);
    expect(filterLanguages("International")).toHaveLength(34);
    expect(filterLanguages("Indian").some((l) => l.name === "Hindi")).toBe(true);
    expect(filterLanguages("International").some((l) => l.name === "Ainu")).toBe(true);
  });
  it("marks new endangered entries only with assessment evidence", () => {
    const endangered = additionalLanguages.filter((l) => l.status === "Endangered");
    expect(endangered.map((l) => l.name).sort()).toEqual(["Ainu", "Birhor", "Kota", "Onge", "Toto"]);
    for (const entry of endangered) {
      expect(entry.statusSource).toMatch(/^https:\/\//);
      expect(entry.sources).toContain(entry.statusSource);
      expect(filterLanguages("Endangered")).toContainEqual(expect.objectContaining({ name: entry.name }));
    }
    expect(additionalLanguages.find((l) => l.name === "Monpa")?.status).toBeUndefined();
  });
});