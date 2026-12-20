export type KitabVoiceEntry = { name: string; phrase?: string; voiceId: string };

export function trustedKitabPhrase(name: string, catalogue: readonly KitabVoiceEntry[]) {
  const entry = catalogue.find((language) => language.name === name);
  const text = entry?.phrase?.trim();
  if (!entry || !text || !entry.voiceId) return null;
  return { text, voiceId: entry.voiceId };
}