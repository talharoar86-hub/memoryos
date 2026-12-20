"use client";

import Link from "next/link";
import Image from "next/image";
import { Heart, Sparkles, ArrowUpRight } from "lucide-react";

const footerLinks = {
  product: [
    { href: "/how-it-works", label: "How it works" },
    { href: "/features", label: "Features" },
    { href: "/pricing", label: "Pricing" },
  ],
  company: [
    { href: "/about", label: "About" },
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
  ],
  action: [
    { href: "https://app.memoryos.com", label: "Create Our Story", external: true },
    { href: "/#example-story", label: "Explore Example Demo", external: false },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-gray-200/80 bg-white/70 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-12 lg:px-20">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:grid-cols-4 lg:gap-16">
          <div className="sm:col-span-2 md:col-span-1">
            <Link href="/" className="group flex items-center gap-1.5 transition-transform hover:scale-[1.02]">
              <Image
                src="/assets/images/logo-sm.png"
                alt="MemoryOS"
                width={36}
                height={24}
              />
              <span className="text-xl font-bold tracking-tight text-ink">
                emory<span className="text-primary-accent">OS</span>
              </span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              Turn your WhatsApp relationship into a beautiful story of moments, messages, and memories.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-primary-accent">
              <Sparkles className="h-3.5 w-3.5" /> MVP 0 Keepsake Product
            </div>
          </div>

          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-ink">
              Product
            </h4>
            <ul className="space-y-3">
              {footerLinks.product.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm font-medium text-text-secondary transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-ink">
              Company
            </h4>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm font-medium text-text-secondary transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-ink">
              Get Started
            </h4>
            <ul className="space-y-3">
              {footerLinks.action.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-1 text-sm font-bold text-primary-accent transition-colors hover:text-primary"
                  >
                    {link.label}
                    {link.external && <ArrowUpRight className="h-3.5 w-3.5" />}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-gray-200/60 pt-8 sm:flex-row">
          <p className="text-xs text-text-muted">
            © {new Date().getFullYear()} MemoryOS. All rights reserved. Your conversations are your stories.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            Made with <Heart className="h-3.5 w-3.5 fill-primary-accent text-primary-accent" /> for your memories
          </p>
        </div>
      </div>
    </footer>
  );
}
