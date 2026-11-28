import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Personal",
  description:
    "Long-form essays on theoretical physics and cosmology alongside curated AI-generated visual art and music.",
};

export default function PersonalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
