export type KitabVoiceEntry = { name: string; phrase?: string; voiceId: string };

export function trustedKitabPhrase(name: string, catalogue: readonly KitabVoiceEntry[]) {
  const entry = catalogue.find((language) => language.name === name);
  const text = entry?.phrase?.trim();
  if (!entry || !text || !entry.voiceId) return null;
  return { text, voiceId: entry.voiceId };
}

export async function phraseAudioCachePath(name: string, text: string, voiceId: string): Promise<string> {
  const source = new TextEncoder().encode(`${name}\u0000${text}\u0000${voiceId}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", source));
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hash}.mp3`;
}