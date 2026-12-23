import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexCondensed = IBM_Plex_Sans_Condensed({
  variable: "--font-plex-condensed",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const DESCRIPTION =
  "Point a camera at a conveyor belt and count, classify, and segregate every item by SKU, lot, and approval status in real time.";

export const metadata: Metadata = {
  metadataBase: process.env.APP_BASE_URL
    ? new URL(process.env.APP_BASE_URL)
    : undefined,
  title: "Conveyor Vision Counter",
  description: DESCRIPTION,
  openGraph: {
    title: "Conveyor Vision Counter",
    description: DESCRIPTION,
    siteName: "Conveyor Vision Counter",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Conveyor Vision Counter",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexCondensed.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-enamel text-ink">
        {children}
        {/*
          Paints the belt placeholder while the app bundle boots, so the video
          panel is never an empty black rectangle on first load.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){function p(){var c=document.getElementById("cv-feed");if(!c)return false;var x=c.getContext("2d");if(!x)return true;var w=c.width,h=c.height;x.fillStyle="#2b3338";x.fillRect(0,0,w,h);x.strokeStyle="#333c42";x.lineWidth=3;for(var i=-h;i<w;i+=56){x.beginPath();x.moveTo(i,0);x.lineTo(i-h*0.18,h);x.stroke();}x.strokeStyle="#3b454b";x.lineWidth=6;x.strokeRect(3,3,w-6,h-6);return true;}if(!p())document.addEventListener("DOMContentLoaded",p);})();`,
          }}
        />
      </body>
    </html>
  );
}
