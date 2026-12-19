import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";

const AtlasMap = lazy(() => import("@/components/map/AtlasMap").then((m) => ({ default: m.AtlasMap })));
type AtlasSearch = { site?: string };
export const Route = createFileRoute("/atlas")({
  validateSearch: (search: Record<string, unknown>): AtlasSearch => ({
    ...(typeof search["site"] === "string" ? { site: search["site"] } : {}),
  }),
  head: () => ({ meta: [
    { title: "Heritage Atlas - VIRSA" },
    { name: "description", content: "Explore India's monuments, sanctuaries, crafts and living traditions together on one interactive heritage map." },
    { property: "og:title", content: "Heritage Atlas - VIRSA" },
    { property: "og:description", content: "One map of India's heritage, with gently raised states and stories at every pin." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AtlasPage,
});
function MapLoading() {
  return <div className="grid h-[68vh] min-h-[520px] place-items-center rounded-3xl ring-1 ring-border bg-card">
    <div className="inline-flex items-center gap-3 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading the Atlas…</div>
  </div>;
}
function AtlasPage() {
  const { site } = Route.useSearch();
  return <div className="pt-24"><div className="mx-auto max-w-7xl px-5">
    <div className="mb-6">
      <p className="text-xs uppercase tracking-[0.28em] text-primary/90">Heritage Atlas</p>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">An atlas of memory.</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Explore monuments, nature, crafts and living traditions on one map. Tap a state to gently lift it, or a pin to discover its story.</p>
    </div>
    <ClientOnly fallback={<MapLoading />}><Suspense fallback={<MapLoading />}><AtlasMap initialSiteId={site} /></Suspense></ClientOnly>
  </div></div>;
}
