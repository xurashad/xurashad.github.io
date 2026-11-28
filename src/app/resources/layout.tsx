import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resources",
  description:
    "Open scientific datasets, Mathematica research notebooks, General Relativity calculators, and theoretical physics documents.",
};

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
