import type { Metadata, Viewport } from "next";
import { App } from "@/components/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Minhas finanças",
  robots: { index: false, follow: false },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#17694a", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body><App>{children}</App></body></html>;
}
