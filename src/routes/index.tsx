import { createFileRoute, Link } from "@tanstack/react-router";
import { Hero } from "@/components/site/Hero";
import { Stats } from "@/components/site/Stats";
import { RecommendationsRow } from "@/components/recs/RecommendationsRow";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VIRSA - India's Living Memory & Heritage Atlas" },
      {
        name: "description",
        content:
          "VIRSA preserves India's languages, stories, recipes, festivals and traditions on an AI-powered cultural memory map.",
      },
      { property: "og:title", content: "VIRSA - India's Living Memory & Heritage Atlas" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://virsa.com.co/__l5e/assets-v1/c5da08f2-997c-473a-9d6a-35259983ce9d/virsa-share.jpg" },
      { name: "twitter:image", content: "https://virsa.com.co/__l5e/assets-v1/c5da08f2-997c-473a-9d6a-35259983ce9d/virsa-share.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content:
          "An AI-powered atlas of India's heritage - languages, stories, festivals and crafts, mapped across geography and time.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <>
      <Hero />
      <RecommendationsRow
        surface="home"
        title="Your Virsa, for you"
        subtitle="Stories, trails and heritage sites ranked by Virsa AI from your interests and check-ins."
      />
      <div className="mx-auto w-full max-w-7xl px-5 pb-8 -mt-2">
        <Link to="/trails/plan" className="inline-flex items-center gap-2 rounded-full gradient-ember px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] transition hover:brightness-110">
          Craft my trail <span aria-hidden="true">→</span>
        </Link>
      </div>
      <Stats />
    </>
  );
}
