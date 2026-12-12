import type { Metadata } from "next";
import type { Post } from "@/lib/blogData";

export const SITE_URL = "https://xurashad.github.io";
export const SITE_NAME = "Rashad Hamidi";
export const DEFAULT_OG_IMAGE = "/images/og-image.jpg";
export const SITE_LOGO_IMAGE = "/images/logo-512.png";
export const SITE_LAST_UPDATED = "2026-12-09";

export const DEFAULT_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

/**
 * Normalizes an internal route path into a canonical absolute URL with a trailing slash,
 * matching `trailingSlash: true` in `next.config.ts` for GitHub Pages static exports.
 */
export function canonicalUrl(path: string): string {
  const clean = path.split("?")[0].split("#")[0].trim();
  if (!clean || clean === "/") {
    return `${SITE_URL}/`;
  }
  const withLeading = clean.startsWith("/") ? clean : `/${clean}`;
  const withTrailing = withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
  return `${SITE_URL}${withTrailing}`;
}

/**
 * Converts a relative or absolute asset path into an absolute URL under `SITE_URL`.
 */
export function absoluteUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  const withLeading = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_URL}${withLeading}`;
}

export interface BuildPageMetadataOptions {
  path: string;
  title: string;
  titleTemplate?: string;
  ogTitle?: string;
  description: string;
  keywords?: string[];
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  robots?: Metadata["robots"];
  type?: "website" | "article" | "profile";
}

/**
 * Builds consistent Next.js `Metadata` with canonical URL, Open Graph, and Twitter Card tags.
 */
export function buildPageMetadata({
  path,
  title,
  titleTemplate,
  ogTitle,
  description,
  keywords,
  image = DEFAULT_OG_IMAGE,
  imageAlt = `${title} — ${SITE_NAME}`,
  imageWidth,
  imageHeight,
  robots = DEFAULT_ROBOTS,
  type = "website",
}: BuildPageMetadataOptions): Metadata {
  const url = canonicalUrl(path);
  const resolvedOgTitle = ogTitle ?? `${title} | ${SITE_NAME}`;

  return {
    title: titleTemplate
      ? { default: title, template: titleTemplate }
      : title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    robots,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type,
      locale: "en_US",
      siteName: SITE_NAME,
      url,
      title: resolvedOgTitle,
      description,
      images: [
        {
          url: image,
          ...(imageWidth ? { width: imageWidth } : {}),
          ...(imageHeight ? { height: imageHeight } : {}),
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: resolvedOgTitle,
      description,
      images: [image],
    },
  };
}

/**
 * Returns the global Schema.org `@graph` describing Rashad Hamidi (`Person`) and the `WebSite`.
 */
export function getSiteGraphJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#person`,
        name: "Rashad Hamidi",
        url: `${SITE_URL}/`,
        image: absoluteUrl(SITE_LOGO_IMAGE),
        jobTitle: "PhD Researcher in Mathematical and Theoretical Physics",
        affiliation: {
          "@type": "CollegeOrUniversity",
          name: "Durham University",
        },
        sameAs: [
          "https://github.com/xurashad/",
          "https://www.linkedin.com/in/rashad-hamidi/",
        ],
        knowsAbout: [
          "Integrable Sigma Models",
          "String Theory",
          "Quantum Field Theory",
          "Mathematical Physics",
          "Yang-Baxter Equation",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        description:
          "Personal website, scientific web applications, datasets, and theoretical physics research portfolio of Rashad Hamidi.",
        inLanguage: "en",
        author: { "@id": `${SITE_URL}/#person` },
        publisher: { "@id": `${SITE_URL}/#person` },
      },
    ],
  };
}

/**
 * Returns Schema.org `BlogPosting` + `BreadcrumbList` JSON-LD for a blog article.
 */
export function getBlogPostJsonLd(post: Post): Record<string, unknown> {
  const url = canonicalUrl(`/blog/${post.id}`);
  const imageUrl = absoluteUrl(post.coverImage?.src ?? DEFAULT_OG_IMAGE);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title,
        description: post.excerpt,
        url,
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": url,
        },
        datePublished: post.date,
        dateModified: post.date,
        image: imageUrl,
        articleSection: post.category,
        keywords: post.tags.join(", "),
        inLanguage: "en",
        author: { "@id": `${SITE_URL}/#person` },
        publisher: { "@id": `${SITE_URL}/#person` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: canonicalUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: canonicalUrl("/blog"),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: post.title,
            item: url,
          },
        ],
      },
    ],
  };
}
