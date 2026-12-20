import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { phraseAudioCachePath } from "./tts-phrase";

// Default warm female voice - Sarah from ElevenLabs.
const DEFAULT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
const MAX_CACHED_AUDIO_BYTES = 2 * 1024 * 1024;

function audioDataUri(bytes: Uint8Array) {
  return `data:audio/mpeg;base64,${Buffer.from(bytes).toString("base64")}`;
}

export const synthesizePhrase = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({
      languageName: z.string().trim().min(1).max(80),
    }).parse(data)
  )
  .handler(async ({ data }) => {
    const [{ languages }, { trustedKitabPhrase }] = await Promise.all([
      import("@/lib/kitab-languages"),
      import("@/lib/tts-phrase"),
    ]);
    const phrase = trustedKitabPhrase(data.languageName, languages);
    if (!phrase) throw new Error("This language does not have a recorded phrase yet.");

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) throw new Error("ELEVENLABS_API_KEY missing - connect ElevenLabs.");

    const voiceId = phrase.voiceId || DEFAULT_VOICE_ID;
    const cachePath = await phraseAudioCachePath(data.languageName, phrase.text, voiceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const audioCache = supabaseAdmin.storage.from("kitab-audio-cache");
    const { data: cached } = await audioCache.download(cachePath);
    if (cached && cached.size > 0 && cached.size <= MAX_CACHED_AUDIO_BYTES) {
      return { audio: audioDataUri(new Uint8Array(await cached.arrayBuffer())) };
    }

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: phrase.text,
          model_id: "eleven_multilingual_v2",
          // Tuned for a human, lived-in delivery - low stability lets the
          // voice breathe and inflect, high similarity keeps it anchored
          // to the speaker's real timbre, a touch of style adds warmth,
          // and a slightly slower pace reads as reverent rather than rushed.
          voice_settings: {
            stability: 0.28,
            similarity_boost: 0.92,
            style: 0.55,
            use_speaker_boost: true,
            speed: 0.88,
          },
        }),
      }
    );

    if (!res.ok) {
      console.error("[Kitab speech] provider returned", res.status);
      throw new Error("Audio is unavailable right now. Please try again.");
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_CACHED_AUDIO_BYTES) {
      throw new Error("Audio response is too large to cache safely.");
    }
    const { error: cacheError } = await audioCache.upload(cachePath, bytes, {
      contentType: "audio/mpeg",
      upsert: true,
    });
    if (cacheError) console.error("[Kitab speech] audio cache write failed", cacheError.message);
    return { audio: audioDataUri(bytes) };
  });
