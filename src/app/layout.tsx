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
import { MainShell } from "@/components/MainShell";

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

export const metadata: Metadata = {
  metadataBase: new URL("https://xurashad.github.io"),
  alternates: {
    canonical: "./",
  },
  title: {
    default: "Rashad Hamidi",
    template: "%s | Rashad Hamidi",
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
  authors: [{ name: "Rashad Hamidi", url: "https://xurashad.github.io/" }],
  referrer: "strict-origin-when-cross-origin",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://xurashad.github.io/",
    title: "Rashad Hamidi",
    description:
      "PhD researcher at Durham University specialising in integrable sigma models, string theory, and quantum field theories.",
    siteName: "Rashad Hamidi",
    images: [
      {
        url: "/images/logo.png",
        width: 512,
        height: 512,
        alt: "Rashad Hamidi — Theoretical Physics Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Rashad Hamidi",
    description: "Integrable models, string theory, quantum field theories.",
    images: ["/images/logo.png"],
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
        <ThemeProvider>
          <AuthProvider>
            <CosmicBackdrop />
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
