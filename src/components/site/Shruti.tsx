import { motion } from "framer-motion";
import { Loader2, Pause, Volume2, Waves } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { synthesizePhrase } from "@/lib/tts.functions";

import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FILTERS, LANGUAGE_COUNT, filterLanguages, languageDescription, languageAudio, type Filter, type Lang } from "@/lib/kitab-languages";

const statusClass = {
  Endangered: "bg-destructive/15 text-destructive ring-destructive/30",
  Vulnerable: "bg-accent/15 text-accent ring-accent/30",
  Stable: "bg-jade/15 text-jade ring-jade/30",
};

function useVoice() {
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef(0);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const synth = useServerFn(synthesizePhrase);

  useEffect(() => () => {
    requestRef.current += 1;
    audioRef.current?.pause();
    audioRef.current = null;
  }, []);

  const speak = async (lang: Lang) => {
    if (typeof window === "undefined") return;
    const request = ++requestRef.current;
    const clip = languageAudio(lang);
    setLoading(null);
    const id = lang.name;
    if (audioRef.current && playing === id) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    setPlaying(null);
    try {
      let src = cacheRef.current.get(id);
      if (!src) {
        setLoading(id);
        const res = await synth({
          data: {
            text: clip.text,
            voiceId: lang.voiceId,
            instructions: clip.instructions,
          },
        });
        src = res.audio;
        cacheRef.current.set(id, src);
      }
      if (request !== requestRef.current) return;
      setLoading(null);
      const audio = new Audio(src);
      audio.volume = 1;
      // Preserve the existing keeper voice volume boost.
      try {
        const AC = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) {
          const ctx = new AC();
          const source = ctx.createMediaElementSource(audio);
          const gain = ctx.createGain();
          gain.gain.value = 1.8;
          source.connect(gain).connect(ctx.destination);
        }
      } catch {
        // Use the audio element's normal output if WebAudio is unavailable.
      }
      audio.onended = () => setPlaying((p) => (p === id ? null : p));
      audio.onerror = () => {
        if (request !== requestRef.current) return;
        setPlaying(null);
        toast.error("Audio could not play. Please try again.");
      };
      audioRef.current = audio;
      setPlaying(id);
      await audio.play();
    } catch (e) {
      if (request !== requestRef.current) return;
      console.error(e);
      toast.error("Audio is unavailable right now. Please try again.");
      setLoading(null);
      setPlaying(null);
    }
  };

  return { playing, loading, speak };
}

export function Shruti() {
  const { playing, loading, speak } = useVoice();
  const [filter, setFilter] = useState<Filter>("All");
  const shown = filterLanguages(filter);
  const [selected, setSelected] = useState<Lang | null>(null);

  const audioControl = (lang: Lang) => {
    const isPlaying = playing === lang.name;
    const isLoading = loading === lang.name;
    const clip = languageAudio(lang);
    return (
      <div className="mt-6 flex items-center gap-3 rounded-2xl bg-background/40 p-3 ring-1 ring-white/5">
        <Button
          type="button"
          onClick={() => void speak(lang)}
          aria-label={isPlaying ? `Pause ${lang.name}` : `Play ${lang.name}`}
          aria-pressed={isPlaying}
          disabled={isLoading}
          size="icon"
          className="btn-glossy relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full gradient-ember text-primary-foreground shadow-[0_8px_22px_-8px_oklch(0.74_0.13_75/0.7)] disabled:opacity-70"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isPlaying ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </Button>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground">{clip.label}</div>
          {lang.phrase && <div className="font-display text-lg italic leading-tight" data-i18n-skip>"{lang.phrase}"</div>}
          <div className="mt-0.5 text-xs text-muted-foreground">{lang.phrase ? lang.meaning : "Listen to an introduction in English."}</div>
        </div>
        {isPlaying && <Waves className="h-4 w-4 shrink-0 text-primary animate-pulse" />}
      </div>
    );
  };

  return (
    <section id="shruti" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5">
        <div className="mb-12 flex items-end justify-between gap-6 flex-wrap">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.28em] text-primary/90">Kitab · Language Archive</p>
            <h2 className="mt-3 font-display text-4xl sm:text-5xl text-balance">
              Voices that <span className="italic text-gradient-ember">refuse to fade</span>
            </h2>
            <p className="mt-4 text-muted-foreground text-pretty">
              India speaks in over a thousand tongues. Many will be silent within
            a generation. <span className="italic inline-block ml-[0.28em] mr-[0.18em] pb-[0.14em] leading-[1.15]">Kitab</span> records them -
              pronunciation, proverb, song and script - for the centuries to come.
              Tap the speaker on any language to hear a phrase or a labelled English introduction.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-2 text-sm">
            <Volume2 className="h-4 w-4 text-primary" /> {LANGUAGE_COUNT}+ languages mapped
          </div>
        </div>

        <div className="mb-8 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`rounded-full px-4 py-1.5 text-sm ring-1 transition ${filter === f ? "gradient-ember text-primary-foreground ring-transparent" : "glass ring-[var(--glass-border)] text-foreground/80 hover:text-foreground"}`}
            >
              {f}
            </Button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((l, i) => {
            return (
              <motion.div
                key={l.name}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.55, delay: (i % 6) * 0.05 }}
                className="group relative flex flex-col overflow-hidden rounded-3xl glass p-6"
              >
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-3xl break-words">{l.name}</div>
                    {l.nativeName && <div className="mt-1 text-sm text-muted-foreground" data-i18n-skip dir="auto">{l.nativeName}</div>}
                    <div className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">
                      {l.region}
                    </div>
                  </div>
                  {l.status && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.2em] ring-1 ${statusClass[l.status]}`}>
                    {l.status}
                  </span>}
                </div>

                <p className="mt-4 text-sm text-muted-foreground">{languageDescription(l)}</p>
                {(l.family || l.script) && <div className="mt-3 text-xs text-muted-foreground">{[l.family, l.script && `${l.script} script`].filter(Boolean).join(" · ")}</div>}

                <div className="mt-auto">{audioControl(l)}</div>

                <div className="mt-5 flex flex-wrap gap-2 items-center justify-between text-xs text-muted-foreground">
                  {l.speakers && <span>{l.speakers} speakers</span>}
                  <button type="button" onClick={() => setSelected(l)} aria-label={`View ${l.name} details`} className="inline-flex items-center gap-1 transition hover:text-foreground">
                    <Volume2 className="h-3 w-3" /> Voices That Refuse to Fade →
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-3xl">
          {selected && <>
            <DialogTitle className="pr-6 font-display text-3xl">{selected.name}</DialogTitle>
            <DialogDescription>{languageDescription(selected)}</DialogDescription>
            {selected.nativeName && <p data-i18n-skip dir="auto">{selected.nativeName}</p>}
            <p className="text-sm text-muted-foreground">{selected.region}</p>
            {(selected.family || selected.script) && <p className="text-sm text-muted-foreground">{[selected.family, selected.script && `${selected.script} script`].filter(Boolean).join(" · ")}</p>}
            {selected.speakers && <p className="text-sm text-muted-foreground">{selected.speakers} speakers</p>}
            {audioControl(selected)}
          </>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
