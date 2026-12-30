"use client";

import { useEffect, useState } from "react";

type KatexModule = typeof import("katex").default;

let katexPromise: Promise<KatexModule> | null = null;
let cachedKatex: KatexModule | null = null;

function loadKatex(): Promise<KatexModule> {
  if (cachedKatex) return Promise.resolve(cachedKatex);
  if (!katexPromise) {
    katexPromise = Promise.all([
      import("katex"),
      import("katex/dist/katex.min.css"),
    ]).then(([mod]) => {
      cachedKatex = mod.default;
      return cachedKatex;
    });
  }
  return katexPromise;
}

interface KatexMathProps {
  tex: string;
  displayMode?: boolean;
  className?: string;
}

export function KatexMath({ tex, displayMode = false, className = "" }: KatexMathProps) {
  const [katexMod, setKatexMod] = useState<KatexModule | null>(() => cachedKatex);

  useEffect(() => {
    if (katexMod) return;
    let active = true;
    void loadKatex().then((mod) => {
      if (active) setKatexMod(() => mod);
    });
    return () => {
      active = false;
    };
  }, [katexMod]);

  if (!katexMod) {
    return (
      <span
        className={`sci-mono text-[0.9em] opacity-80 ${
          displayMode ? "block text-center py-1" : "inline"
        } ${className}`}
      >
        {tex}
      </span>
    );
  }

  let html = "";
  try {
    html = katexMod.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: "ignore",
    });
  } catch {
    html = tex;
  }

  return displayMode ? (
    <div
      className={`sci-katex-wrap ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : (
    <span
      className={`sci-katex-wrap ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
