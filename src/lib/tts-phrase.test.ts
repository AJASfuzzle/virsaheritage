import { describe, expect, it } from "vitest";
import { trustedKitabPhrase } from "./tts-phrase";

const catalogue = [
  { name: "Kharia", phrase: "Ighay ay bar?", voiceId: "voice-one" },
  { name: "Pending", voiceId: "voice-two" },
];

describe("Kitab speech request allowlist", () => {
  it("returns only the saved phrase and voice for a known language", () => {
    expect(trustedKitabPhrase("Kharia", catalogue)).toEqual({ text: "Ighay ay bar?", voiceId: "voice-one" });
  });

  it("rejects unknown languages and entries without a phrase", () => {
    expect(trustedKitabPhrase("Arbitrary", catalogue)).toBeNull();
    expect(trustedKitabPhrase("Pending", catalogue)).toBeNull();
  });
});