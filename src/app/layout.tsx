import Script from "next/script";
import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { KitsuneLoader } from "@/components/KitsuneLoader";
import { CustomCursor } from "@/components/CustomCursor";
import { CosmicBackdrop } from "@/components/CosmicBackdrop";
import { AmbientAudioHost } from "@/components/AmbientAudioHost";
import { MainShell } from "@/components/MainShell";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  canonicalUrl,
  DEFAULT_OG_IMAGE,
  DEFAULT_ROBOTS,
  getSiteGraphJsonLd,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["300", "400", "500"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#020309",
};

const googleVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
  "ptTVJ27tZjtmTu0BQVY9oqHngSk_ExU91O3VQl0wabU";
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: canonicalUrl("/"),
  },
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Personal website and research portfolio of Rashad Hamidi — PhD researcher in Mathematical and Theoretical Physics at Durham University, specialising in integrable sigma models, string theory, and quantum field theories.",
  keywords: [
    "Rashad Hamidi",
    "integrable models",
    "string theory",
    "quantum field theories",
    "Durham University",
    "theoretical physics",
    "Palestine",
    "Yang-Baxter",
    "sigma models",
  ],
  authors: [{ name: SITE_NAME, url: canonicalUrl("/") }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  referrer: "strict-origin-when-cross-origin",
  robots: DEFAULT_ROBOTS,
  icons: {
    icon: [
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/images/logo-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  ...(googleVerification || bingVerification
    ? {
        verification: {
          ...(googleVerification ? { google: googleVerification } : {}),
          ...(bingVerification
            ? { other: { "msvalidate.01": bingVerification } }
            : {}),
        },
      }
    : {}),
  openGraph: {
    type: "website",
    locale: "en_US",
    url: canonicalUrl("/"),
    title: SITE_NAME,
    description:
      "PhD researcher at Durham University specialising in integrable sigma models, string theory, and quantum field theories.",
    siteName: SITE_NAME,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Rashad Hamidi — Theoretical Physics Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: "Integrable models, string theory, quantum field theories.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${playfair.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen flex flex-col antialiased" suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-cosmos-950 focus:text-quantum focus:border focus:border-quantum/50 focus:outline-none"
        >
          Skip to main content
        </a>
        {/* Google tag (gtag.js) */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-NYNSX08KYK"
          strategy="lazyOnload"
        />
        <Script id="google-analytics" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', 'G-NYNSX08KYK');
          `}
        </Script>
        <JsonLd data={getSiteGraphJsonLd()} />
        <ThemeProvider>
          <AuthProvider>
            <CosmicBackdrop />
            <AmbientAudioHost />
            <CustomCursor />
            <Navbar />
            <KitsuneLoader />
            <MainShell>{children}</MainShell>
            <Footer />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
