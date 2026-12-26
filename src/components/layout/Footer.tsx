"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Mail,
  MapPin,
  Phone,
  ArrowRight,
  CheckCircle2,
  Sprout,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AnimatedLogo } from "@/components/common/AnimatedLogo";

const FOOTER_COLUMNS = [
  {
    title: "Discover",
    links: [
      { label: "Farm Stays", href: "/farms" },
      { label: "Farm Market", href: "/explore-farms" },
      { label: "Featured Destinations", href: "/destinations" },
      { label: "Popular Farm Stays", href: "/popular-farm-stays" },
      { label: "Explore All", href: "/explore" },
    ],
  },
  {
    title: "Experiences & Crafts",
    links: [
      { label: "Rural Experiences", href: "/experiences" },
      { label: "Artisan & Crafts", href: "/handloom-artisans" },
      { label: "Produce Marketplace", href: "/products" },
      { label: "Rural Services", href: "/services" },
      { label: "Trip Planner", href: "/trip-planner" },
      { label: "AI Recommendations", href: "/recommendations" },
    ],
  },
  {
    title: "Hosting & Portals",
    links: [
      { label: "Become a Host", href: "/host" },
      { label: "Farmer Host Portal", href: "/host/dashboard" },
      { label: "Tourist Dashboard", href: "/dashboard" },
      { label: "Create Account", href: "/register" },
      { label: "Sign In", href: "/login" },
    ],
  },
];

export function Footer() {
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const isDashboardRoute =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/farmer") ||
    pathname.startsWith("/buyer") ||
    pathname.startsWith("/host/");

  if (isDashboardRoute) {
    return null;
  }

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="relative overflow-hidden bg-[#163829] text-[#F8F5EC] border-t border-white/10">
      {/* Subtle Ambient Background Glow */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.15, 0.28, 0.15] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-10 h-64 w-64 rounded-full bg-[#52B788]/25 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-9 pb-6">
        {/* Top Row: Compact Brand Summary + Warm Harvest Newsletter Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pb-7 border-b border-white/12"
        >
          <div className="lg:col-span-7 space-y-2.5">
            <AnimatedLogo variant="footer" />
            <p className="text-xs sm:text-sm leading-relaxed text-[#D8F3DC]/85 max-w-xl">
              Connecting mindful travelers with India&apos;s farming families,
              artisan villages, and regenerative countryside stays.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#D8F3DC]/90">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 border border-white/12 px-2.5 py-0.5">
                <Sprout className="h-3 w-3 text-[#52B788]" />
                60+ Partner Villages
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 border border-white/12 px-2.5 py-0.5">
                <ShieldCheck className="h-3 w-3 text-[#52B788]" />
                100% Verified Rural Hosts
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              className="rounded-2xl bg-gradient-to-br from-[#F8F5EC] via-[#EEF6EC] to-[#D8F3DC] text-[#163829] border border-[#52B788]/40 p-4 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.35)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A47148] flex items-center gap-1.5">
                    Seasonal Harvest Letters
                  </p>
                  <p className="text-xs text-[#1F2937]/75 mt-0.5">
                    Curated harvest trails, new farm stays &amp; village craft stories.
                  </p>
                </div>
              </div>

              {subscribed ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-2 rounded-xl bg-[#237A37]/15 border border-[#237A37]/30 px-3.5 py-2.5 text-xs font-medium text-[#163829]"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#237A37] shrink-0" />
                  <span>Thank you! Seasonal village stories will arrive soon.</span>
                </motion.div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#163829]/50" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className="h-10 w-full rounded-xl bg-white border border-[#1B4332]/15 pl-9 pr-3 text-xs sm:text-sm text-[#111827] placeholder:text-[#1F2937]/45 focus:outline-none focus:border-[#237A37]"
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label="Subscribe"
                    className="group inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 text-xs font-semibold text-white hover:bg-[#237A37] transition-colors cursor-pointer shrink-0 shadow-xs"
                  >
                    <span>Subscribe</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </form>
              )}
            </motion.div>
          </div>
        </motion.div>

        {/* Middle Row: Compact Structured 4-Column Navigation */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
          className="grid grid-cols-2 md:grid-cols-4 gap-6 py-7 border-b border-white/12"
        >
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="font-serif text-sm font-semibold text-white mb-2.5 tracking-wide">
                {col.title}
              </h4>
              <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#D8F3DC]/80">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="hover:text-white hover:translate-x-0.5 transition-all inline-block"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Column 4: About & Contact */}
          <div className="col-span-2 md:col-span-1 space-y-2.5">
            <h4 className="font-serif text-sm font-semibold text-white tracking-wide">
              About &amp; Contact
            </h4>
            <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#D8F3DC]/80">
              <li>
                <Link
                  href="/about"
                  className="hover:text-white hover:translate-x-0.5 transition-all inline-block"
                >
                  Our Sustainability Ethos
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="hover:text-white hover:translate-x-0.5 transition-all inline-block"
                >
                  Admin Console
                </Link>
              </li>
            </ul>
            <div className="pt-1 space-y-1.5 text-xs text-[#D8F3DC]/75">
              <div className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#52B788] mt-0.5" />
                <span>Indiranagar, Bengaluru · 60+ Villages</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#52B788]" />
                <span>hello@ruralroots.in</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#52B788]" />
                <span>+91 80 4123 9800</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Bottom Bar */}
        <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#D8F3DC]/70">
          <p>© 2026 RuralRoots Agri-Tourism. Crafted for slow, regenerative travel.</p>

          <div className="flex items-center gap-5">
            <Link href="/about" className="hover:text-white transition-colors">
              About
            </Link>
            <Link href="/destinations" className="hover:text-white transition-colors">
              Destinations
            </Link>
            <Link href="/trip-planner" className="hover:text-white transition-colors">
              Trip Planner
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {[
              {
                label: "Instagram",
                href: "https://instagram.com",
                icon: (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                ),
              },
              {
                label: "Facebook",
                href: "https://facebook.com",
                icon: (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                ),
              },
              {
                label: "YouTube",
                href: "https://youtube.com",
                icon: (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                    <path d="m10 15 5-3-5-3v6Z" />
                  </svg>
                ),
              },
            ].map((social) => (
              <motion.a
                key={social.label}
                whileHover={{ scale: 1.12, y: -1 }}
                whileTap={{ scale: 0.95 }}
                href={social.href}
                target="_blank"
                rel="noreferrer"
                aria-label={social.label}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#D8F3DC] hover:bg-[#52B788] hover:text-[#163829] transition-colors"
              >
                {social.icon}
              </motion.a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
