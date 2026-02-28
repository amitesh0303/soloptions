import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "SolOptions – Decentralized Options on Solana",
  description:
    "Trade crypto options on Solana. Leverage without liquidation. Capped downside risk.",
  keywords: ["solana", "options", "defi", "crypto", "derivatives"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-gray-950 text-gray-100 min-h-screen antialiased">
        <Navbar />
        <main className="min-h-[calc(100vh-64px)]">{children}</main>
        <footer className="border-t border-gray-800 py-8 mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500">
            <span>© 2024 SolOptions. Decentralized options on Solana.</span>
            <div className="flex gap-6">
              <a href="#" className="hover:text-gray-300 transition-colors">
                Docs
              </a>
              <a href="#" className="hover:text-gray-300 transition-colors">
                GitHub
              </a>
              <a href="#" className="hover:text-gray-300 transition-colors">
                Discord
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
