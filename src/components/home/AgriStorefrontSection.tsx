"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Leaf, MapPin, Sparkles, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";

const POLAROID_SLIDES = [
  {
    src: "/images/farm-coorg.jpg",
    alt: "Misty coffee plantation stay in Coorg",
    caption: "a weekend in Coorg",
    href: "/farms"
  },
  {
    src: "/images/farm-banaras-guava.jpg",
    alt: "Guava orchard harvest in Banaras",
    caption: "morning harvest in Banaras",
    href: "/explore-farms"
  },
  {
    src: "/images/farm-himachal.jpg",
    alt: "Mountain orchard homestay in Himachal",
    caption: "apple orchards of Himachal",
    href: "/destinations"
  }
];

export function AgriStorefrontSection() {
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % POLAROID_SLIDES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  const activeSlide = POLAROID_SLIDES[slideIdx];

  return (
    <section className="pb-20 sm:pb-24 px-4 sm:px-6 lg:px-8 mx-auto w-full max-w-7xl">
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#E9F3EA] via-[#F4F8F1] to-[#DFEEE0] border border-[#1B4332]/12 px-6 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20 shadow-[0_24px_60px_-24px_rgba(27,67,50,0.22)]">
        {/* Subtle Ambient Animated Glows */}
        <motion.div
          animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#52B788]/20 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.25, 0.45, 0.25] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#EAB308]/15 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Copy & CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="lg:col-span-5 space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur-xs border border-[#1B4332]/10 px-3.5 py-1.5 text-xs font-semibold text-[#1B4332] shadow-2xs">
              <Sprout className="h-3.5 w-3.5 text-[#237A37]" />
              RuralRoots Host &amp; Artisan Network
            </span>

            <h2 className="font-serif text-4xl sm:text-5xl font-bold tracking-[-0.02em] text-[#111827] leading-[1.12]">
              Have a Farm?
              <br />
              Turn It Into an{" "}
              <span className="relative inline-block">
                Experience
                <svg
                  viewBox="0 0 220 18"
                  fill="none"
                  aria-hidden="true"
                  className="absolute -bottom-2 left-0 w-full h-3.5 text-[#EAB308]"
                >
                  <motion.path
                    d="M3 12.5C58 4.5 148 3.5 217 9.5"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.85, delay: 0.25, ease: "easeOut" }}
                  />
                </svg>
              </span>
            </h2>

            <p className="text-base text-[#1F2937]/80 leading-relaxed max-w-md">
              Welcome mindful travelers to your orchard, homestay, or artisan
              craft workshop. Earn dignified seasonal income while sharing
              authentic rural heritage, local produce, and hands-on village
              experiences.
            </p>

            <div className="flex flex-wrap gap-2 text-xs font-medium text-[#1B4332]">
              <span className="rounded-full bg-white/70 px-3 py-1 border border-[#1B4332]/10">
                Farm Stays
              </span>
              <span className="rounded-full bg-white/70 px-3 py-1 border border-[#1B4332]/10">
                Artisan &amp; Crafts
              </span>
              <span className="rounded-full bg-white/70 px-3 py-1 border border-[#1B4332]/10">
                Guided Farm Tours
              </span>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Button
                asChild
                size="lg"
                className="bg-[#237A37] hover:bg-[#1B4332] text-white rounded-xl px-6 shadow-md group"
              >
                <Link href="/farms">
                  <span>Explore RuralRoots</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>

              <Button
                asChild
                size="lg"
                variant="outline"
                className="bg-white hover:bg-[#F8F5EC] text-[#111827] border-[#1B4332]/15 rounded-xl px-6 shadow-xs"
              >
                <Link href="/host">Become a Host</Link>
              </Button>
            </div>
          </motion.div>

          {/* Right Tactile Animated Collage */}
          <div className="lg:col-span-7 relative sm:min-h-[470px] flex items-center justify-center">
            <div className="relative w-full max-w-[560px] flex flex-col gap-4 sm:block sm:h-[470px]">
              {/* Top annotation */}
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.35 }}
                className="hidden sm:flex items-center gap-1.5 absolute top-0 left-20 text-xs italic text-[#1B4332]/80 font-medium z-20"
              >
                <span>live it on the farm</span>
                <svg
                  width="36"
                  height="20"
                  viewBox="0 0 36 20"
                  fill="none"
                  aria-hidden="true"
                  className="text-[#1B4332]/70"
                >
                  <path
                    d="M2 8C14 2 24 4 33 14M33 14L27 14M33 14L32 8"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </motion.div>

              {/* 1. Animated Polaroid Photo Card with Cycling RuralRoots Scenes */}
              <motion.div
                initial={{ opacity: 0, y: 24, rotate: -6 }}
                whileInView={{ opacity: 1, y: 0, rotate: -3 }}
                viewport={{ once: true, amount: 0.2 }}
                animate={{ y: [0, -6, 0] }}
                transition={{
                  y: { duration: 5.5, repeat: Infinity, ease: "easeInOut" },
                  opacity: { duration: 0.5 },
                }}
                whileHover={{ rotate: 0, scale: 1.04, y: -4, zIndex: 30 }}
                className="relative sm:absolute sm:top-6 sm:left-6 w-full max-w-[260px] mx-auto sm:mx-0 sm:w-64 bg-white p-3 pb-4 rounded-sm shadow-[0_20px_40px_-12px_rgba(0,0,0,0.22)] border border-black/5 z-10 cursor-pointer"
              >
                {/* Tape strips */}
                <div className="absolute -top-2.5 left-4 w-12 h-4 bg-white/80 backdrop-blur-xs -rotate-12 shadow-2xs border border-black/5 z-10" />
                <div className="absolute -top-2.5 right-4 w-12 h-4 bg-white/80 backdrop-blur-xs rotate-12 shadow-2xs border border-black/5 z-10" />

                <Link href={activeSlide.href} className="block">
                  <div className="relative aspect-square w-full overflow-hidden bg-[#D8F3DC]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeSlide.src}
                        initial={{ opacity: 0, scale: 1.06 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.55 }}
                        className="absolute inset-0"
                      >
                        <Image
                          src={activeSlide.src}
                          alt={activeSlide.alt}
                          fill
                          sizes="260px"
                          className="object-cover"
                        />
                      </motion.div>
                    </AnimatePresence>
                  </div>
                  <div className="mt-3 flex items-center justify-between px-1">
                    <p className="text-xs sm:text-sm italic text-[#1F2937]/85 font-serif truncate">
                      {activeSlide.caption}
                    </p>
                    <span className="flex gap-1">
                      {POLAROID_SLIDES.map((s, i) => (
                        <span
                          key={s.src}
                          className={`h-1.5 w-1.5 rounded-full transition-colors ${
                            i === slideIdx ? "bg-[#237A37]" : "bg-[#1B4332]/20"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                </Link>
              </motion.div>

              {/* 2. Event / Craft Workshop Ticket Card */}
              <motion.div
                initial={{ opacity: 0, x: 24, rotate: 4 }}
                whileInView={{ opacity: 1, x: 0, rotate: 2 }}
                viewport={{ once: true, amount: 0.2 }}
                animate={{ y: [0, 5, 0] }}
                transition={{
                  y: { duration: 6.2, repeat: Infinity, ease: "easeInOut", delay: 0.4 },
                  opacity: { duration: 0.5, delay: 0.1 }
                }}
                whileHover={{ rotate: 0, scale: 1.04, y: -3, zIndex: 30 }}
                className="relative sm:absolute sm:top-3 sm:right-2 w-full sm:w-72 z-20"
              >
                <Link
                  href="/experiences"
                  className="flex overflow-hidden rounded-xl bg-[#FAF6EE] shadow-[0_18px_36px_-12px_rgba(27,67,50,0.25)] border border-[#1B4332]/12"
                >
                  <div className="w-3.5 bg-[#237A37] shrink-0" />
                  <div className="p-3.5 sm:p-4 flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A47148]">
                        Workshop · On The Farm
                      </p>
                      <div className="relative h-7 w-7 rounded-md overflow-hidden border border-[#1B4332]/10 shrink-0">
                        <Image
                          src="/images/exp-pottery.jpg"
                          alt="Pottery & craft workshop"
                          fill
                          sizes="28px"
                          className="object-cover"
                        />
                      </div>
                    </div>
                    <div>
                      <p className="font-sans text-base font-bold text-[#111827] leading-tight">
                        Pottery &amp; Organic Harvest
                      </p>
                      <p className="text-[11px] text-[#1F2937]/65 mt-0.5 flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#237A37]" />
                        Varanasi &amp; Coorg Hosts
                      </p>
                    </div>
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-[#111827]">
                        ₹1,200{" "}
                        <span className="font-normal text-[#1F2937]/60">
                          / seat
                        </span>
                      </span>
                      <div
                        className="flex items-center gap-[1.5px] h-4 opacity-75"
                        aria-hidden="true"
                      >
                        {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1].map(
                          (w, i) => (
                            <span
                              key={i}
                              style={{ width: `${w}px` }}
                              className="h-full bg-[#111827]"
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>

              {/* 3. Artisan & Rural Guide Card */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                animate={{ y: [0, -5, 0] }}
                transition={{
                  y: { duration: 5.8, repeat: Infinity, ease: "easeInOut", delay: 0.8 },
                  opacity: { duration: 0.5, delay: 0.2 }
                }}
                whileHover={{ scale: 1.04, y: -3, zIndex: 30 }}
                className="relative sm:absolute sm:top-44 sm:right-4 w-full sm:w-72 z-20"
              >
                <Link
                  href="/handloom-artisans"
                  className="block rounded-2xl bg-white p-4 shadow-[0_20px_42px_-14px_rgba(27,67,50,0.24)] border border-[#1B4332]/12 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-10 rounded-full overflow-hidden bg-[#D8F3DC] shrink-0 border border-[#1B4332]/10">
                        <Image
                          src="/images/farm-bhadohi-kaleen.jpg"
                          alt="Meera Devi Artisan"
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#111827]">
                          Bhadohi Handloom Studio
                        </p>
                        <p className="text-[11px] text-[#1F2937]/65">
                          Artisan &amp; Village Craft
                        </p>
                      </div>
                    </div>
                    <Sparkles className="h-4 w-4 text-[#237A37] shrink-0" />
                  </div>

                  <div className="pt-2 border-t border-[#1B4332]/8 flex items-center justify-between text-xs">
                    <span className="text-[#1F2937]/70">
                      Guided craft trail · 2 hrs
                    </span>
                    <span className="font-bold text-[#111827] text-sm">
                      ₹850
                    </span>
                  </div>
                </Link>
              </motion.div>

              {/* Bottom right annotation */}
              <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.45 }}
                className="hidden sm:flex items-center gap-1.5 absolute bottom-12 right-2 text-xs italic text-[#1B4332]/80 font-medium z-20"
              >
                <svg
                  width="28"
                  height="22"
                  viewBox="0 0 28 22"
                  fill="none"
                  aria-hidden="true"
                  className="text-[#1B4332]/70"
                >
                  <path
                    d="M24 18C14 17 8 11 4 3M4 3L3 9M4 3L10 5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>learn from local artisans</span>
              </motion.div>

              {/* 4. Farm Stay Hang-Tag */}
              <motion.div
                initial={{ opacity: 0, y: 20, rotate: 5 }}
                whileInView={{ opacity: 1, y: 0, rotate: 3 }}
                viewport={{ once: true, amount: 0.2 }}
                animate={{ y: [0, 5, 0] }}
                transition={{
                  y: { duration: 6.5, repeat: Infinity, ease: "easeInOut", delay: 0.6 },
                  opacity: { duration: 0.5, delay: 0.25 }
                }}
                whileHover={{ rotate: 0, scale: 1.04, y: -3, zIndex: 30 }}
                className="relative sm:absolute sm:bottom-2 sm:left-28 w-full sm:w-68 z-20"
              >
                <Link
                  href="/farms"
                  className="relative flex items-center gap-3 rounded-xl bg-[#EAD6B3] p-4 pl-6 shadow-[0_18px_34px_-12px_rgba(27,67,50,0.26)] border border-[#A47148]/25"
                >
                  <span className="absolute left-2.5 top-5 h-2.5 w-2.5 rounded-full bg-[#F2F7F0] border border-[#A47148]/35" />
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A47148] flex items-center gap-1">
                      <Leaf className="h-3 w-3" /> Farm Stay
                    </p>
                    <p className="font-sans text-base font-bold text-[#111827] leading-tight truncate">
                      Misty Ridge Coffee Estate
                    </p>
                    <p className="text-[11px] text-[#1F2937]/70">
                      Madikeri, Coorg · Karnataka
                    </p>
                    <p className="text-sm font-bold text-[#111827] pt-0.5">
                      ₹4,200{" "}
                      <span className="font-normal text-xs text-[#1F2937]/65">
                        / night
                      </span>
                    </p>
                  </div>
                </Link>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
