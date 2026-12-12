import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rashad Hamidi — Theoretical Physics & Interactive Lab",
    short_name: "Rashad Hamidi",
    description:
      "Research portfolio, integrable sigma model notebooks, datasets, essays, and 24 browser-native scientific & creative applications.",
    start_url: "/",
    display: "standalone",
    background_color: "#030b20",
    theme_color: "#00c3f5",
    icons: [
      {
        src: "/images/logo-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/images/logo-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/images/logo-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
