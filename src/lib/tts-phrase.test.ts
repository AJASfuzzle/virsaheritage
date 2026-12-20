import { describe, expect, it } from "vitest";
import { phraseAudioCachePath, trustedKitabPhrase } from "./tts-phrase";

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

  it("reuses cached audio only for the same language phrase and voice", async () => {
    const first = await phraseAudioCachePath("Kharia", "Ighay ay bar?", "voice-one");
    expect(await phraseAudioCachePath("Kharia", "Ighay ay bar?", "voice-one")).toBe(first);
    expect(await phraseAudioCachePath("Kharia", "A different phrase", "voice-one")).not.toBe(first);
    expect(await phraseAudioCachePath("Kharia", "Ighay ay bar?", "voice-two")).not.toBe(first);
    expect(first).toMatch(/^[a-f0-9]{64}\.mp3$/);
  });
});