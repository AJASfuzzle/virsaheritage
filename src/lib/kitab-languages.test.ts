import { describe, expect, it } from "vitest";
import { additionalLanguages } from "./kitab-additions";
import { filterLanguages, hasLanguageSpeechControl, LANGUAGE_COUNT, languages, languageAudio } from "./kitab-languages";

const requested = [
  "Hindi", "Bengali", "Marathi", "Telugu", "Tamil", "Gujarati", "Urdu", "Kannada", "Malayalam", "Punjabi",
  "Garhwali", "Kumaoni", "Rajasthani (Marwari)", "Chhattisgarhi", "Magahi", "Awadhi", "Bundeli", "Haryanvi", "Kinnauri", "Sora (Saora)", "Kui", "Kuvi", "Juang", "Birhor", "Asur", "Kharia", "Malto", "Sadri (Nagpuri)", "Lambadi (Banjara)", "Kota", "Kurumba", "Paniya", "Beary", "Adi", "Galo", "Monpa", "Wancho", "Nocte", "Tangsa", "Sherdukpen", "Thadou (Kuki)", "Hmar", "Sumi (Sema)", "Rengma", "Dimasa", "Rabha", "Tiwa", "Toto", "Onge",
  "Italian", "Greek", "Hebrew", "Burmese", "Khmer", "Vietnamese", "Malay", "Filipino (Tagalog)", "Hausa", "Yoruba", "Zulu", "Amharic", "Quechua", "Māori", "Welsh", "Irish", "Basque", "Ainu",
];

describe("Kitab expansion", () => {
  it("removes speech controls only for the four owner-named languages", () => {
    expect(languages.filter((lang) => !hasLanguageSpeechControl(lang)).map((lang) => lang.name).sort())
      .toEqual(["Kota", "Kurumba", "Nocte", "Sherdukpen"]);
    for (const name of ["Paniya", "Toto", "Kinnauri"]) {
      const lang = languages.find((entry) => entry.name === name);
      if (!lang) throw new Error(`Missing ${name}`);
      expect(hasLanguageSpeechControl(lang), name).toBe(true);
    }
  });
  it.each([
    ["Sora (Saora)", "~409,500"], ["Kuvi", "~43,900"],
    ["Birhor", "~2,000"], ["Asur", "~7,000"],
    ["Malto", "~235,000"], ["Sadri (Nagpuri)", "~5.11 M"],
    ["Lambadi (Banjara)", "~3.28 M"], ["Kota", "~900"],
    ["Paniya", "~22,800"], ["Beary", "2 M+"],
    ["Adi", "~110,300"], ["Monpa", "~13,700"],
    ["Ainu", "~15"], ["Amharic", "~35 M"], ["Khmer", "~19 M"],
    ["Onge", "~96"], ["Toto", "~1,500"], ["Tangsa", "~38,600"],
    ["Sherdukpen", "~4,500"],
  ])("shows the sourced speaker count for %s", (name, count) => {
    const lang = languages.find((entry) => entry.name === name);
    expect(lang?.speakers).toBe(count);
    expect(lang?.sources?.length).toBeGreaterThan(0);
  });
  it("uses the owner-selected Kuruba/Kurumba census mother-tongue count", () => {
    const kurumba = languages.find((entry) => entry.name === "Kurumba");
    expect(kurumba?.speakers).toBe("~24,200");
    expect(kurumba?.sources).toContain("https://langlex.com/cens/MTProfile.php?mtname=Kuruba%2FKurumba");
    expect(languages.filter((entry) => entry.name === "Paniya")).toHaveLength(1);
  });
  it.each([
    ["Paniya", "ninnə pēru ennatēi?", "What is your name?", "https://www.crdeepjournal.org/wp-content/uploads/2017/08/Vol-5-2-5-GJCR.pdf"],
    ["Toto", "Garaani Shengja!", "Greetings!", "https://www.linkedin.com/posts/pipilitarafoundation_tungtungkamu2026-totopara-totocommunity-activity-7528512579959328768-fVyd"],
    ["Kinnauri", "ham biō", "Where are you going?", "https://hdl.handle.net/2433/263984"],
  ])("connects the sourced %s phrase to speech", (name, phrase, meaning, source) => {
    const lang = languages.find((entry) => entry.name === name);
    if (!lang) throw new Error(`Missing ${name}`);
    expect(languageAudio(lang).text).toBe(phrase);
    expect(lang.meaning).toBe(meaning);
    expect(lang.sources).toContain(source);
    expect(hasLanguageSpeechControl(lang)).toBe(true);
  });
  it("shows speaker counts with no brackets, notes or sources", () => {
    for (const lang of languages) expect(lang.speakers ?? "", lang.name).not.toMatch(/[()[\]]/);
  });
  it("uses the owner's phrases for the nineteen listed languages", () => {
    const phrases = {
      Kharia: "Ighay ay bar?", "Sadri (Nagpuri)": "तोर नाम का हेके?", "Lambadi (Banjara)": "राम राम",
      Adi: "Ngo aidung", Monpa: "Nan wa ga de le?", Wancho: "Bəle", Tangsa: "Dzäkdzi rämri",
      "Sumi (Sema)": "Oshikimthi", "Thadou (Kuki)": "Kalem Uve!", Rengma: "Lonyu kegwa",
      Dimasa: "Ning barani?", Rabha: "Nem phar", Tiwa: "Nuwane puluga mande",
      Asur: "जोहार", Birhor: "जोहार", Malto: "जोहार", Juang: "ନମସ୍କାର / ଜୋହାର",
      Onge: "Konyune onorange-tanka?", Beary: "ಎಂಗನ ಉಲ್ಲ?",
    };
    for (const [name, phrase] of Object.entries(phrases)) {
      const lang = languages.find((entry) => entry.name === name);
      if (!lang) throw new Error(`Missing ${name}`);
      expect(languageAudio(lang).text, name).toBe(phrase);
    }
  });
  it("gives Kota, Kurumba, Nocte and Sherdukpen no speech clip", () => {
    for (const name of ["Kota", "Kurumba", "Nocte", "Sherdukpen"]) {
      const lang = languages.find((entry) => entry.name === name);
      if (!lang) throw new Error(`Missing ${name}`);
      expect(languageAudio(lang).text, name).toBe("");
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
  it("plays the language's own phrase wherever one exists, never an English introduction", () => {
    for (const lang of languages) {
      expect(languageAudio(lang)).toMatchObject({ text: lang.phrase?.trim() ?? "", label: "Language phrase" });
    }
    expect(languages.filter((l) => !l.phrase).map((l) => l.name).sort()).toEqual(
      ["Kota", "Kurumba", "Nocte", "Sherdukpen"],
    );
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