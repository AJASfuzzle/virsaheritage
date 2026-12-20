import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Composer } from "@/components/echoes/Composer";
import { echoesHead } from "@/lib/echoes-head";
import { getGeneratedTrailEchoContext } from "@/lib/trail-planner.functions";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/echoes/new")({
  validateSearch: (search: Record<string, unknown>) => z.object({ trailId: z.string().optional(), stopId: z.string().optional() }).parse(search),
  head: () => echoesHead("Publish your echo", "Share a photograph, recipe, song or memory with the VIRSA community."),
  component: PublishEcho,
});
function PublishEcho() {
  const navigate = Route.useNavigate();
  const { user } = useAuth();
  const { trailId, stopId } = Route.useSearch();
  const getContext = useServerFn(getGeneratedTrailEchoContext);
  const hasTripContext = !!trailId && !!stopId;
  const { data: tripContext, isLoading } = useQuery({
    queryKey: ["generated-trail-echo-context", trailId, stopId, user?.id],
    queryFn: () => getContext({ data: { trailId: trailId!, stopId: stopId! } }),
    enabled: !!user && hasTripContext,
  });
  if (isLoading) return <div className="mx-auto min-h-screen max-w-2xl px-5 pt-32 text-sm text-muted-foreground">Preparing your Echoes moment…</div>;
  return <div className="mx-auto max-w-2xl px-5 pb-24 pt-28">
    <Link to="/echoes" className="mb-6 inline-block text-sm text-primary">← Back to Echoes</Link>
    {hasTripContext && !tripContext && <p className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-muted-foreground">This trail stop is no longer available. You can still share an Echo without the trip tags.</p>}
    <Composer tripContext={tripContext ?? null} onPosted={(result) => { void navigate({ to: result.moderationStatus === "pending" ? "/echoes/dashboard" : "/echoes" }); }} />
  </div>;
}