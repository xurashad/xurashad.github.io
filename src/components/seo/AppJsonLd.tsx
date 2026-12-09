import { JsonLd } from "@/components/seo/JsonLd";
import { getAppJsonLd, type AppSeoSlug } from "@/lib/appSeo";

/**
 * Emits Schema.org `WebApplication` and `BreadcrumbList` JSON-LD for an app route.
 */
export function AppJsonLd({ slug }: { slug: AppSeoSlug }) {
  return <JsonLd data={getAppJsonLd(slug)} />;
}
