import type { MetadataRoute } from "next";
import { POSTS } from "@/lib/blogData";
import { APP_SEO_CATALOG } from "@/lib/appSeo";
import { absoluteUrl, canonicalUrl, SITE_LAST_UPDATED } from "@/lib/seo";

export const dynamic = "force-static";

const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
  images?: string[];
}> = [
  {
    path: "",
    changeFrequency: "weekly",
    priority: 1.0,
    images: [absoluteUrl("/images/logo-512.png"), absoluteUrl("/images/og-image.jpg")],
  },
  { path: "/apps", changeFrequency: "weekly", priority: 0.9 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.9 },
  { path: "/cv", changeFrequency: "monthly", priority: 0.9 },
  { path: "/resources", changeFrequency: "monthly", priority: 0.8 },
  { path: "/datasets", changeFrequency: "monthly", priority: 0.8 },
  { path: "/documents", changeFrequency: "monthly", priority: 0.8 },
  { path: "/personal", changeFrequency: "monthly", priority: 0.8 },
  { path: "/photography", changeFrequency: "monthly", priority: 0.8 },
  { path: "/art", changeFrequency: "monthly", priority: 0.8 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.8 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
  { path: "/palestine", changeFrequency: "monthly", priority: 0.8 },
  { path: "/art/ai-images", changeFrequency: "monthly", priority: 0.7 },
  { path: "/art/ai-music", changeFrequency: "monthly", priority: 0.7 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticLastModified = new Date(SITE_LAST_UPDATED);

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: canonicalUrl(route.path),
    lastModified: staticLastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
    ...(route.images ? { images: route.images } : {}),
  }));

  const appEntries: MetadataRoute.Sitemap = Object.values(APP_SEO_CATALOG).map(
    (app) => ({
      url: canonicalUrl(app.path),
      lastModified: staticLastModified,
      changeFrequency: "monthly",
      priority: app.isEditorSubroute ? 0.7 : 0.8,
      images: [absoluteUrl(app.image)],
    }),
  );

  const blogEntries: MetadataRoute.Sitemap = POSTS.map((post) => ({
    url: canonicalUrl(`/blog/${post.id}`),
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: 0.7,
    ...(post.coverImage
      ? { images: [absoluteUrl(post.coverImage.src)] }
      : {}),
  }));

  return [...staticEntries, ...appEntries, ...blogEntries];
}
