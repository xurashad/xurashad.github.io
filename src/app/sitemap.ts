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
  {
    path: "/books",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [
      absoluteUrl("/images/projects_backgrounds/theoretical-physics-book-cover.jpg"),
      absoluteUrl("/images/projects_backgrounds/theoretical-physics-book-cover-dark.jpg"),
    ],
  },
  {
    path: "/books/foundations-of-theoretical-physics",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [
      absoluteUrl("/images/projects_backgrounds/theoretical-physics-book-cover.jpg"),
      absoluteUrl("/images/projects_backgrounds/theoretical-physics-book-cover-dark.jpg"),
    ],
  },
  {
    path: "/projects",
    changeFrequency: "weekly",
    priority: 0.9,
    images: [
      absoluteUrl("/images/projects_backgrounds/science.jpg"),
      absoluteUrl("/images/projects_backgrounds/palestine.jpg"),
    ],
  },
  {
    path: "/projects/science",
    changeFrequency: "weekly",
    priority: 0.9,
    images: [
      absoluteUrl("/images/projects_backgrounds/science.jpg"),
      absoluteUrl("/images/projects_backgrounds/integrability.jpg"),
      absoluteUrl("/images/projects_backgrounds/quantum-information-science.jpg"),
      absoluteUrl("/images/projects_backgrounds/theoretical-physics.jpg"),
      absoluteUrl("/images/projects_backgrounds/mathematics.jpg"),
    ],
  },
  {
    path: "/projects/science/integrability",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/integrability.jpg")],
  },
  {
    path: "/projects/science/quantum-information",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/quantum-information-science.jpg")],
  },
  {
    path: "/projects/science/theoretical-physics",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/theoretical-physics.jpg")],
  },
  {
    path: "/projects/science/mathematics",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/mathematics.jpg")],
  },
  {
    path: "/projects/palestine",
    changeFrequency: "weekly",
    priority: 0.9,
    images: [
      absoluteUrl("/images/projects_backgrounds/palestine.jpg"),
      absoluteUrl("/images/projects_backgrounds/palestinian-embroidery-tatreez.jpg"),
      absoluteUrl("/images/projects_backgrounds/historical-maps-of-palestine.jpg"),
      absoluteUrl("/images/projects_backgrounds/palestine-in-literature.jpg"),
    ],
  },
  {
    path: "/projects/palestine/tatreez",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/palestinian-embroidery-tatreez.jpg")],
  },
  {
    path: "/projects/palestine/literature",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/palestine-in-literature.jpg")],
  },
  {
    path: "/projects/palestine/historical-maps",
    changeFrequency: "monthly",
    priority: 0.9,
    images: [absoluteUrl("/images/projects_backgrounds/historical-maps-of-palestine.jpg")],
  },
  { path: "/personal", changeFrequency: "monthly", priority: 0.8 },
  { path: "/photography", changeFrequency: "monthly", priority: 0.8 },
  { path: "/art", changeFrequency: "monthly", priority: 0.8 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.8 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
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
