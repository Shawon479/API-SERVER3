import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";

const appName = process.env.NEXT_PUBLIC_APP_NAME || "Shawon API";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: `${appName} — One key. Every model.`,
    template: `%s · ${appName}`,
  },
  description:
    "One clean API for frontier AI models, media extraction and social data. 200 free requests every day.",
  keywords: ["API", "AI API", "ChatGPT API", "media downloader", "Instagram API"],
  openGraph: {
    title: `${appName} — One key. Every model.`,
    description:
      "One clean API for frontier AI models, media extraction and social data.",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#060909",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
