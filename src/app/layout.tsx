import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SideNav } from "@/components/side-nav";
import { EvidenceDrawerProvider } from "@/components/evidence-drawer/context";
import { EvidenceDrawer } from "@/components/evidence-drawer/drawer";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cadence — Professional Services Control Tower",
  description:
    "The commercial layer between Jira and a professional services P&L, built for LexisNexis Risk Solutions Fraud & Identity Professional Services.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} h-full`}>
      <body className="h-full flex bg-bg text-text antialiased">
        <EvidenceDrawerProvider>
          <SideNav />
          <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">{children}</div>
          <EvidenceDrawer />
        </EvidenceDrawerProvider>
      </body>
    </html>
  );
}
