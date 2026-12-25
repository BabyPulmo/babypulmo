import type { Metadata } from "next";
import { Hanken_Grotesk, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

// Fonts are self-hosted by next/font at build time: no runtime request to
// Google, so the CSP needs no third-party font origins.
const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-hanken"
});
const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-bengali"
});

const TITLE = "Baby Pulmo: cough screening for children";
const DESCRIPTION =
  "A prototype for screening children's coughs in rural Bangladesh, with Bangla guidance and referral to health workers.";
const SITE_URL = "https://babypulmo.com";

// schema.org structured data, rendered into the server HTML.
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Baby Pulmo",
      url: SITE_URL,
      description: DESCRIPTION
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Baby Pulmo",
      url: SITE_URL,
      description: DESCRIPTION,
      inLanguage: ["en", "bn"],
      publisher: { "@id": `${SITE_URL}/#organization` }
    }
  ]
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    siteName: "Baby Pulmo",
    type: "website"
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hanken.variable} ${bengali.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body className="min-h-screen bg-pulmo-surface font-sans text-pulmo-deep antialiased">
        <SiteHeader />
        <main className="min-h-[calc(100vh-160px)]">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
