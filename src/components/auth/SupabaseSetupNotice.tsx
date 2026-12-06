"use client";

import { Database, ShieldAlert } from "lucide-react";
import Link from "next/link";

export function SupabaseSetupNotice() {
  return (
    <div className="glass-card border border-solar-400/35 bg-solar-500/[0.06] p-5 text-sm space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-solar-400/15 text-solar-300 flex items-center justify-center flex-shrink-0">
          <ShieldAlert size={18} />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-semibold text-foreground text-base font-sans">
            Database Connection Not Configured Yet
          </h3>
          <p className="text-foreground/70 text-xs leading-relaxed">
            Authentication and user tiers run securely through Supabase. Add{" "}
            <code className="px-1.5 py-0.5 rounded bg-foreground/10 dark:bg-white/10 font-mono text-[11px]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="px-1.5 py-0.5 rounded bg-foreground/10 dark:bg-white/10 font-mono text-[11px]">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            to <code className="font-mono text-[11px]">.env.local</code> (and GitHub Actions secrets for{" "}
            <code className="font-mono text-[11px]">xurashad.github.io</code>) and run{" "}
            <code className="font-mono text-[11px]">supabase/schema.sql</code>.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono text-quantum">
            <span className="inline-flex items-center gap-1.5">
              <Database size={12} />
              See docs/AUTH_DATABASE_GUIDE.md
            </span>
            <Link href="/pricing" className="underline hover:text-foreground transition-colors">
              View Free &amp; Pro Plans
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
