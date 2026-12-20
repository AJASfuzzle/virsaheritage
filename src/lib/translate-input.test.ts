import { describe, expect, it } from "vitest";
import { translationInputSchema } from "./translate-input";
import { canGenerateUncachedTranslations } from "./translate-access";

describe("public translation request limits", () => {
  it("allows a small batch within the documented character limits", () => {
    expect(translationInputSchema.safeParse({ targetLang: "hi", texts: ["Welcome to the archive", "Explore a story"] }).success).toBe(true);
  });

  it("rejects excessive item counts, single-item size and total size", () => {
    expect(translationInputSchema.safeParse({ targetLang: "hi", texts: Array(17).fill("a") }).success).toBe(false);
    expect(translationInputSchema.safeParse({ targetLang: "hi", texts: ["a".repeat(2001)] }).success).toBe(false);
    expect(translationInputSchema.safeParse({ targetLang: "hi", texts: ["a".repeat(2000), "b".repeat(2000), "c".repeat(2000), "d".repeat(2000), "e".repeat(2000), "f".repeat(2000), "g".repeat(1)] }).success).toBe(false);
  });
});

describe("translation generation access", () => {
  it("keeps cached translations available to signed-out visitors", () => {
    expect(canGenerateUncachedTranslations(false, false)).toBe(true);
  });

  it("does not allow signed-out visitors to trigger paid translations", () => {
    expect(canGenerateUncachedTranslations(true, false)).toBe(false);
  });

  it("allows signed-in visitors to generate uncached translations", () => {
    expect(canGenerateUncachedTranslations(true, true)).toBe(true);
  });
});