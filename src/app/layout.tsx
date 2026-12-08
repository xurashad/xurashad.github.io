import Script from "next/script";
import type { Metadata } from "next";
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

export const metadata: Metadata = {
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
  },
  twitter: {
    card: "summary_large_image",
    title: "Rashad Hamidi",
    description: "Integrable models, string theory, quantum field theories.",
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
      suppressHydrationWarning
      className={`${inter.variable} ${playfair.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen flex flex-col antialiased" suppressHydrationWarning>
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
