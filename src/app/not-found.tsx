import Link from "next/link";
import { Atom, Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-20 celestial-bg">
      <div className="glass-card max-w-lg w-full p-8 sm:p-10 text-center border border-quantum/25 space-y-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-quantum/12 border border-quantum/30 text-quantum mx-auto">
          <Atom size={26} />
        </div>

        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-widest text-quantum/70">
            Error 404 · Coordinate Outside Manifold
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold gradient-text-quantum">
            Page Not Found
          </h1>
          <p className="text-sm text-foreground/60 leading-relaxed">
            This trajectory doesn&apos;t map to a known route in this portfolio.
            Return to the home observatory or launch one of the 24 interactive tools.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 border border-quantum/40 text-quantum text-sm font-semibold hover:bg-quantum/30 transition-colors"
          >
            <Home size={15} />
            Back Home
          </Link>
          <Link
            href="/apps"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-foreground/[0.05] dark:bg-white/5 border border-foreground/15 dark:border-white/15 text-foreground/80 text-sm font-medium hover:bg-foreground/10 dark:hover:bg-white/10 transition-colors"
          >
            <Compass size={15} />
            Explore Apps
          </Link>
        </div>
      </div>
    </div>
  );
}
