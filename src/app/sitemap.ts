import type { MetadataRoute } from "next";
import { POSTS } from "@/lib/blogData";

export const dynamic = "force-static";

const BASE_URL = "https://xurashad.github.io";

const STATIC_ROUTES = [
  "",
  "/apps",
  "/resources",
  "/datasets",
  "/documents",
  "/personal",
  "/blog",
  "/art",
  "/art/ai-images",
  "/art/ai-music",
  "/cv",
  "/pricing",
  "/contact",
  "/palestine",
];

const APP_ROUTES = [
  "/apps/2048",
  "/apps/ai-chatbot",
  "/apps/base64",
  "/apps/celestia",
  "/apps/chess",
  "/apps/earth-explorer",
  "/apps/feynman-diagram",
  "/apps/font-generator",
  "/apps/fractal-explorer",
  "/apps/graphing-calculator",
  "/apps/hisab-jummal",
  "/apps/image-editor",
  "/apps/imgen",
  "/apps/markdown-studio",
  "/apps/markdown-studio/editor",
  "/apps/particle-physics",
  "/apps/pdf-tools",
  "/apps/periodic-table",
  "/apps/plagiarism",
  "/apps/qr-generator",
  "/apps/sequences",
  "/apps/stellarium",
  "/apps/unicode",
  "/apps/website-builder",
  "/apps/website-builder/editor",
  "/apps/wetex",
  "/apps/wetex/editor",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const blogRoutes = POSTS.map((post) => `/blog/${post.id}`);

  const allRoutes = [...STATIC_ROUTES, ...APP_ROUTES, ...blogRoutes];

  return allRoutes.map((route) => ({
    url: `${BASE_URL}${route || "/"}`,
    lastModified: now,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route.startsWith("/apps/") || route.startsWith("/blog/") ? 0.7 : 0.8,
  }));
}
