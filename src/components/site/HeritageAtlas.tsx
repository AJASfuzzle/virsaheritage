import { motion } from "framer-motion";
import { X } from "lucide-react";
import { categoryStyles, type HeritageSite } from "@/lib/heritage-sites";

function formatYear(y: number) {
  return y < 0 ? `${Math.abs(y)} BCE` : y < 1000 ? `${y} CE` : `${y}`;
}

export function HeritageSitePanel({ site, onClose }: { site: HeritageSite; onClose: () => void }) {
  const color = categoryStyles[site.category].color;
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm"
      />
      {/* Desktop right rail */}
      <motion.aside
        key={site.id}
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 32 }}
        className="fixed right-4 top-4 bottom-4 z-50 hidden w-full max-w-md overflow-y-auto rounded-3xl bg-card shadow-2xl ring-1 ring-border sm:block"
      >
        <PanelBody site={site} color={color} onClose={onClose} />
      </motion.aside>

      {/* Mobile bottom sheet */}
      <motion.aside
        key={`${site.id}-m`}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 280, damping: 32 }}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-3xl bg-card shadow-2xl ring-1 ring-border sm:hidden"
      >
        <div className="sticky top-0 z-10 flex justify-center bg-card pt-2">
          <span className="h-1.5 w-12 rounded-full bg-border" />
        </div>
        <PanelBody site={site} color={color} onClose={onClose} />
      </motion.aside>
    </>
  );
}

function PanelBody({
  site,
  color,
  onClose,
}: {
  site: HeritageSite;
  color: string;
  onClose: () => void;
}) {
  return (
    <div>
      <div className="relative">
        <img src={site.imageUrl} alt={site.name} className="h-64 w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/10 to-transparent" />
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-card/90 text-foreground/80 ring-1 ring-border backdrop-blur hover:bg-card"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="absolute bottom-3 left-4 right-4">
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ring-1"
            style={{ color, boxShadow: `inset 0 0 0 1px ${color}33` }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
            {site.category}
          </span>
        </div>
      </div>

      <div className="px-6 pb-10 pt-5">
        <h2
          className="font-display text-3xl leading-tight text-foreground"
          style={{ fontFamily: "var(--font-display, 'Cormorant Garamond', serif)" }}
        >
          {site.name}
        </h2>
        <div className="mt-1 text-xs text-muted-foreground">
          {site.region} · {formatYear(site.year)}
        </div>

        <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-foreground/80">
          {site.fullDescription.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        <div className="mt-7">
          <div className="text-[10px] uppercase tracking-[0.22em]" style={{ color }}>
            Quick facts
          </div>
          <dl className="mt-3 divide-y divide-border rounded-xl border border-border">
            {site.quickFacts.map((f) => (
              <div key={f.label} className="grid grid-cols-[1fr_1.4fr] gap-3 px-4 py-2.5 text-sm">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="text-foreground">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
