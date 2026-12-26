"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence, useInView } from "framer-motion";
import {
  HandHeart,
  Leaf,
  ShieldCheck,
  ArrowRight,
  Sprout,
  Compass,
  Users,
  Sparkles,
  ShoppingBasket,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const IMPACT_STATS = [
  { label: "Verified Family Farms", target: 60, suffix: "+" },
  { label: "Direct Farmer Payout", target: 88, suffix: "%" },
  { label: "Rural Villages Connected", target: 24, suffix: "" },
  { label: "Eco-Certified Stays", target: 100, suffix: "%" },
];

function AnimatedStatValue({ target, suffix }: { target: number; suffix: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let rafId = 0;
    const duration = 1400;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, target]);

  return (
    <p
      ref={ref}
      className="font-serif text-4xl sm:text-5xl font-bold text-[#52B788]"
    >
      {count}
      {suffix}
    </p>
  );
}

const HERO_GALLERY = [
  {
    src: "/images/exp-organic-farming.jpg",
    alt: "Harvesting fresh organic tomatoes with village farmers",
    caption: "Hands-on Organic Harvests",
  },
  {
    src: "/images/farm-coorg.jpg",
    alt: "Misty coffee plantation homestay in Coorg",
    caption: "Shade-Grown Coffee Estates, Coorg",
  },
  {
    src: "/images/farm-banaras-marigold.jpg",
    alt: "Marigold fields and heritage village homestead in Varanasi",
    caption: "Heritage Floriculture, Varanasi",
  },
  {
    src: "/images/exp-pottery.jpg",
    alt: "Artisan shaping terracotta pottery on a traditional wheel",
    caption: "Village Artisan & Craft Studios",
  },
];

const JOURNEY_STEPS = [
  {
    step: "01",
    title: "Discover Verified Villages",
    description:
      "Browse authentic working farms, spice estates, and artisan homesteads vetted for sustainability and warmth.",
    icon: Compass,
  },
  {
    step: "02",
    title: "Live Rural Traditions",
    description:
      "Join sunrise harvests, clay-hearth cooking, pottery wheels, and guided forest walks with local hosts.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Uplift Farming Families",
    description:
      "88% of your stay and workshop fee flows directly to rural households, funding native seeds and local crafts.",
    icon: Users,
  },
];

const ECOSYSTEM_PILLARS = [
  {
    title: "Eco-Farm Stays",
    description:
      "Stay in mud cottages, timber verandas, and orchard homestays surrounded by living crops.",
    href: "/farms",
    icon: Sprout,
  },
  {
    title: "Curated Experiences",
    description:
      "Hands-on workshops from organic composting and dairy churning to bullock-cart trails.",
    href: "/experiences",
    icon: Compass,
  },
  {
    title: "Artisan & Handloom",
    description:
      "Support master weavers, terracotta potters, and rural craft collectives directly.",
    href: "/handloom-artisans",
    icon: Palette,
  },
  {
    title: "Farm-Fresh Market",
    description:
      "Discover heirloom grains, single-estate spices, and chemical-free produce straight from growers.",
    href: "/explore-farms",
    icon: ShoppingBasket,
  },
];

export default function AboutPage() {
  const [heroSlide, setHeroSlide] = useState(0);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % HERO_GALLERY.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const currentHero = HERO_GALLERY[heroSlide];

  return (
    <div className="pt-28 pb-20 overflow-hidden">
      {/* Intro */}
      <section className="px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl mb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="lg:col-span-6 space-y-5"
          >
            <span className="inline-flex items-center rounded-full bg-[#D8F3DC] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
              About RuralRoots
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[48px] font-bold tracking-[-0.02em] text-[#1B4332] leading-[1.15]">
              Reconnecting Urban Travelers With Living Soil &amp; Rural Wisdom
            </h1>
            <p className="text-base text-[#1F2937]/80 leading-relaxed">
              RuralRoots was founded on a simple conviction: regenerative farmers
              and village artisans deserve dignified, year-round livelihoods - and
              city dwellers deserve spaces to slow down, breathe clean air, and
              remember where real food comes from.
            </p>
            <p className="text-base text-[#1F2937]/80 leading-relaxed">
              Unlike conventional resorts that pave over farmland, every listing
              on RuralRoots is a working family farm, orchard, or craft
              homestead where hospitality supports sustainable agriculture.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/farms">
                  <span>Explore Farm Stays</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/host">Partner as a Farmer Host</Link>
              </Button>
            </div>
          </motion.div>

          {/* Animated Hero Image Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="lg:col-span-6 relative"
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-xl border border-[#1B4332]/10 bg-[#D8F3DC]/30 group">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentHero.src}
                  initial={{ opacity: 0, scale: 1.06 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                  className="absolute inset-0"
                >
                  <Image
                    src={currentHero.src}
                    alt={currentHero.alt}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </motion.div>
              </AnimatePresence>

              <div className="absolute inset-0 bg-gradient-to-t from-[#163829]/75 via-transparent to-transparent pointer-events-none" />

              {/* Floating Caption & Slide Dots */}
              <div className="absolute bottom-4 inset-x-4 flex items-center justify-between gap-3">
                <motion.div
                  key={currentHero.caption}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="rounded-full bg-white/90 backdrop-blur-sm px-4 py-1.5 text-xs font-semibold text-[#1B4332] shadow-sm"
                >
                  {currentHero.caption}
                </motion.div>

                <div className="flex items-center gap-1.5 bg-black/30 backdrop-blur-sm rounded-full px-2.5 py-1.5">
                  {HERO_GALLERY.map((item, idx) => (
                    <button
                      key={item.src}
                      type="button"
                      aria-label={`Show ${item.caption}`}
                      onClick={() => setHeroSlide(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${idx === heroSlide
                          ? "w-5 bg-[#52B788]"
                          : "w-2 bg-white/60 hover:bg-white"
                        }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Minimalist Editorial Standards Strip (Before Impact Metrics) */}
      <section className="px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl mb-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              num: "01",
              title: "Fair Direct Economics",
              detail: "88% direct payout to farming families and craft collectives.",
            },
            {
              num: "02",
              title: "Ecological Stewardship",
              detail: "Audited for water conservation, native seeds, and zero plastic.",
            },
            {
              num: "03",
              title: "Hospitality Standards",
              detail: "Hygienic farm-to-table kitchens, clean stays, and safety checks.",
            },
          ].map((item) => (
            <div
              key={item.num}
              className="border-t-2 border-[#1B4332]/15 hover:border-[#237A37] transition-colors pt-4 space-y-1.5"
            >
              <span className="text-xs font-bold tracking-widest text-[#A47148]">
                {item.num}
              </span>
              <h4 className="font-serif text-lg font-semibold text-[#1B4332]">
                {item.title}
              </h4>
              <p className="text-sm text-[#1F2937]/75 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Impact Metrics */}
      <section
        id="impact"
        className="py-16 bg-[#1B4332] text-white px-4 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-7xl grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
          {IMPACT_STATS.map((stat) => (
            <div key={stat.label} className="space-y-1.5">
              <AnimatedStatValue target={stat.target} suffix={stat.suffix} />
              <p className="text-sm text-[#D8F3DC] font-medium">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Purpose, Mission & Vision (Card-Free Editorial Layout, No Images) */}
      <section className="pt-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl mb-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="space-y-10 border-y border-[#1B4332]/15 py-12"
        >
          {/* Editorial Header */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A47148]">
                Purpose &amp; Commitment
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1B4332] leading-tight">
                Growing Rural Prosperity, Season by Season
              </h2>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <Link
                href="/host"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#237A37] hover:text-[#1B4332] transition-colors"
              >
                <span>Partner as a Host</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Card-Free 2-Column Narrative: Mission & Vision */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14 pt-2">
            <div className="space-y-3 border-l-2 border-[#237A37] pl-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#237A37]">
                Our Mission · 88% Direct Payout
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#1B4332]">
                Dignified Livelihoods Through Slow Travel
              </h3>
              <p className="text-sm sm:text-base text-[#1F2937]/80 leading-relaxed">
                We partner directly with smallholder farmers, spice growers, and
                rural women&apos;s collectives so hospitality becomes a reliable,
                year-round source of income alongside agriculture. By eliminating
                middlemen, 88% of every booking stays within the host village.
              </p>
              <p className="text-sm text-[#1F2937]/70 leading-relaxed">
                Guests experience authentic regional cooking, heirloom harvests,
                and traditional crafts while families preserve their land without
                distress migration to crowded cities.
              </p>
            </div>

            <div className="space-y-3 border-l-2 border-[#A47148] pl-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A47148]">
                Our Vision · 2030 Roadmap
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#1B4332]">
                1,000 Thriving Eco-Villages by 2030
              </h3>
              <p className="text-sm sm:text-base text-[#1F2937]/80 leading-relaxed">
                Our goal is to build India&apos;s most trusted regenerative
                agri-tourism network where weekend travel actively funds native
                seed banks, rainwater harvesting, and soil restoration across
                every state.
              </p>
              <p className="text-sm text-[#1F2937]/70 leading-relaxed">
                From Himalayan apple valleys to Western Ghats coffee hills and
                Varanasi craft belts, every RuralRoots village becomes a living
                classroom for sustainable living.
              </p>
            </div>
          </div>

          {/* Clean Inline Pillars Summary */}
          <div className="pt-6 border-t border-[#1B4332]/10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-serif font-semibold text-[#1B4332]">
                Year-Round Rural Income
              </p>
              <p className="text-xs text-[#1F2937]/70 mt-1">
                Diversifying farm revenue beyond unpredictable harvest cycles.
              </p>
            </div>
            <div>
              <p className="font-serif font-semibold text-[#1B4332]">
                Native Seed Preservation
              </p>
              <p className="text-xs text-[#1F2937]/70 mt-1">
                Supporting heirloom crops, organic compost, and zero-plastic stays.
              </p>
            </div>
            <div>
              <p className="font-serif font-semibold text-[#1B4332]">
                Women-Led Village Kitchens
              </p>
              <p className="text-xs text-[#1F2937]/70 mt-1">
                Celebrating regional recipes cooked with fresh farm-grown produce.
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* How RuralRoots Works (Interactive Editorial Split + Typographic Strip, No Icons/Emojis) */}
      <section className="px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl mb-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-[#D8F3DC] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
              How It Works
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1B4332]">
              From City Noise to Village Rhythm
            </h2>
          </div>
        </div>

        {/* Interactive Split Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-12">
          {/* Left: Interactive Step Selector */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-3">
            {[
              {
                step: "01",
                tag: "Discover",
                title: "Discover Verified Villages",
                description:
                  "Browse authentic working farms, spice estates, and artisan homesteads vetted for sustainability and warmth.",
                standardTitle: "Hospitality Standards",
                standardNote:
                  "Clean linen, hygienic farm-to-table kitchens, clear directions, and attentive safety checks.",
              },
              {
                step: "02",
                tag: "Immerse",
                title: "Live Rural Traditions",
                description:
                  "Join sunrise harvests, clay-hearth cooking, pottery wheels, and guided forest walks with local hosts.",
                standardTitle: "Ecological Stewardship",
                standardNote:
                  "Audited for water conservation, native seed preservation, and zero single-use plastics.",
              },
              {
                step: "03",
                tag: "Empower",
                title: "Uplift Farming Families",
                description:
                  "88% of your stay and workshop fee flows directly to rural households, funding native seeds and local crafts.",
                standardTitle: "Fair Direct Economics",
                standardNote:
                  "88% of stay and workshop revenue goes directly to farming families and craft collectives.",
              },
            ].map((item, idx) => {
              const isSelected = activeStep === idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`text-left rounded-2xl p-5 sm:p-6 transition-all cursor-pointer border ${isSelected
                      ? "bg-gradient-to-br from-[#E9F5EC] via-[#F2F8F3] to-[#D8F3DC] text-[#1B4332] border-[#237A37]/40 border-l-4 border-l-[#237A37] shadow-md"
                      : "bg-white text-[#1F2937] border-[#1B4332]/10 hover:border-[#237A37]/35 hover:bg-[#FAF8F2]"
                    }`}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.16em] ${isSelected ? "text-[#237A37]" : "text-[#A47148]"
                        }`}
                    >
                      Step {item.step} · {item.tag}
                    </span>
                    <span
                      className={`font-serif text-lg font-bold ${isSelected ? "text-[#1B4332]/30" : "text-[#1B4332]/18"
                        }`}
                    >
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold mt-1.5 text-[#1B4332]">
                    {item.title}
                  </h3>
                  <p
                    className={`text-sm mt-2 leading-relaxed ${isSelected ? "text-[#1F2937]/85" : "text-[#1F2937]/70"
                      }`}
                  >
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Dynamic Visual + Standard Spotlight */}
          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-[#1B4332]/12 bg-[#163829] min-h-[360px] flex flex-col justify-end shadow-xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="absolute inset-0"
              >
                <Image
                  src={
                    activeStep === 0
                      ? "/images/farm-coorg.jpg"
                      : activeStep === 1
                        ? "/images/exp-pottery.jpg"
                        : "/images/farm-banaras-guava.jpg"
                  }
                  alt="RuralRoots journey stage"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#112A1F] via-[#112A1F]/45 to-transparent" />
              </motion.div>
            </AnimatePresence>

            <motion.div
              key={`card-${activeStep}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="relative z-10 m-5 sm:m-7 rounded-2xl bg-white/95 backdrop-blur-md p-6 border border-white/40 shadow-lg space-y-2"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A47148]">
                Our Promise · Stage 0{activeStep + 1}
              </p>
              <h4 className="font-serif text-xl font-bold text-[#1B4332]">
                {activeStep === 0
                  ? "Hospitality Standards"
                  : activeStep === 1
                    ? "Ecological Stewardship"
                    : "Fair Direct Economics"}
              </h4>
              <p className="text-sm text-[#1F2937]/80 leading-relaxed">
                {activeStep === 0
                  ? "Clean linen, hygienic farm-to-table kitchens, clear directions, and attentive safety checks ensure worry-free rural immersion."
                  : activeStep === 1
                    ? "We audit every partner homestead for water conservation, native seed preservation, and zero single-use plastics."
                    : "88% of stay and workshop revenue goes directly to farming families and local kitchen/craft collectives, reducing distress migration."}
              </p>
            </motion.div>
          </div>
        </div>

      </section>

      {/* Complete RuralRoots Ecosystem (Card-Free Editorial Layout, No Icons/Images) */}
      <section className="px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl mb-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="border-y border-[#1B4332]/15 py-12 space-y-10"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A47148]">
                Our Ecosystem
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1B4332]">
                More Ways to Experience Rural India
              </h2>
              <p className="text-sm sm:text-base text-[#1F2937]/75 leading-relaxed">
                Beyond weekend stays, RuralRoots connects travelers directly with
                authentic village workshops, master artisans, and chemical-free
                harvests across India.
              </p>
            </div>
            <Link
              href="/trip-planner"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#237A37] hover:text-[#1B4332] transition-colors shrink-0"
            >
              <span>Plan Your Rural Trip</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                num: "01",
                tag: "Homestays",
                title: "Eco-Farm Stays",
                description:
                  "Stay in mud cottages, timber verandas, and orchard homestays surrounded by living crops and forest canopy.",
                href: "/farms",
                cta: "Browse Farm Stays",
              },
              {
                num: "02",
                tag: "Workshops",
                title: "Curated Experiences",
                description:
                  "Join hands-on sessions from organic composting and dairy churning to bullock-cart trails and clay-hearth cooking.",
                href: "/experiences",
                cta: "Explore Experiences",
              },
              {
                num: "03",
                tag: "Heritage",
                title: "Artisan & Handloom",
                description:
                  "Meet master weavers, terracotta potters, and rural craft collectives preserving centuries-old regional skills.",
                href: "/handloom-artisans",
                cta: "Meet Artisans",
              },
              {
                num: "04",
                tag: "Harvests",
                title: "Farm-Fresh Market",
                description:
                  "Discover heirloom grains, single-estate spices, and chemical-free seasonal produce straight from verified growers.",
                href: "/explore-farms",
                cta: "Visit Farm Market",
              },
            ].map((item) => (
              <Link
                key={item.num}
                href={item.href}
                className="group border-t-2 border-[#1B4332]/15 hover:border-[#237A37] transition-colors pt-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A47148]">
                    {item.num} · {item.tag}
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-[#1B4332] group-hover:text-[#237A37] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#1F2937]/75 leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#237A37]">
                  <span>{item.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </motion.div>
      </section>
    </div>
  );
}
