import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Souk Split-Tender — Yuno Prototype",
  description: "Pay one order with multiple payment methods. Prototype for Souk Digital.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-block h-3 w-3 rounded-full bg-souk-500" aria-hidden />
              <span>Souk Split-Tender</span>
              <span className="text-xs font-normal text-stone-400">· Yuno prototype</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/" className="text-stone-600 hover:text-stone-900">Checkout</Link>
              <Link href="/dashboard" className="text-stone-600 hover:text-stone-900">Merchant Dashboard</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-6 py-8 text-xs text-stone-400">
          Prototype · in-memory store · simulated authorization
        </footer>
      </body>
    </html>
  );
}
