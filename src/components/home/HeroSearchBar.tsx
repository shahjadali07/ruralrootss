"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Calendar,
  Users,
  Search,
  Minus,
  Plus,
  Navigation,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBookingStore } from "@/store/useBookingStore";

const SUGGESTED_DESTINATIONS = [
  {
    name: "Coorg, Karnataka",
    subtitle: "Coffee & spice plantations",
    region: "Coorg",
  },
  {
    name: "Tirthan Valley, Himachal",
    subtitle: "Apple orchards & mountain rivers",
    region: "Himachal",
  },
  {
    name: "Wayanad, Kerala",
    subtitle: "Tropical spice & coconut estates",
    region: "Wayanad",
  },
  {
    name: "Udaipur, Rajasthan",
    subtitle: "Heritage courtyards & herb farms",
    region: "Udaipur",
  },
  {
    name: "Birbhum, West Bengal",
    subtitle: "Terracotta crafts & permaculture",
    region: "Birbhum",
  },
  {
    name: "Varanasi, Uttar Pradesh",
    subtitle: "Guava orchards & handloom villages",
    region: "Banaras",
  },
];

export function HeroSearchBar() {
  const router = useRouter();
  const { searchFilters, setSearchFilters } = useBookingStore();

  const [location, setLocation] = useState(searchFilters.location || "");
  const [checkIn, setCheckIn] = useState(searchFilters.checkIn || "");
  const [checkOut, setCheckOut] = useState(searchFilters.checkOut || "");
  const [guests, setGuests] = useState(searchFilters.guests || 2);
  const [locationOpen, setLocationOpen] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyCoords, setNearbyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyError, setNearbyError] = useState<string | null>(null);

  const locationContainerRef = useRef<HTMLDivElement>(null);
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(new Date().toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        locationContainerRef.current &&
        !locationContainerRef.current.contains(event.target as Node)
      ) {
        setLocationOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredDestinations = useMemo(() => {
    const q = location.trim().toLowerCase();
    if (!q || q === "nearby") return SUGGESTED_DESTINATIONS;
    return SUGGESTED_DESTINATIONS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q)
    );
  }, [location]);

  const navigateToSearch = (opts?: {
    overrideLocation?: string;
    isNearby?: boolean;
    coords?: { lat: number; lng: number } | null;
  }) => {
    const locValue = opts?.overrideLocation ?? location;
    const isNearby = opts?.isNearby ?? Boolean(nearbyCoords && locValue === "Nearby");
    const coords = opts?.coords ?? nearbyCoords;

    setSearchFilters({
      location: isNearby ? "" : locValue,
      checkIn,
      checkOut,
      guests,
    });

    const params = new URLSearchParams();
    if (isNearby) {
      params.set("nearby", "true");
      if (coords) {
        params.set("lat", coords.lat.toFixed(5));
        params.set("lng", coords.lng.toFixed(5));
      }
    } else if (locValue.trim()) {
      params.set("location", locValue.trim());
    }
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    if (guests) params.set("guests", String(guests));

    router.push(`/farms${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const handleNearbySelect = () => {
    setNearbyError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocation("Nearby");
      setLocationOpen(false);
      navigateToSearch({ overrideLocation: "Nearby", isNearby: true, coords: null });
      return;
    }

    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setNearbyCoords(coords);
        setLocation("Nearby");
        setNearbyLoading(false);
        setLocationOpen(false);
        navigateToSearch({ overrideLocation: "Nearby", isNearby: true, coords });
      },
      () => {
        setNearbyLoading(false);
        setLocation("Nearby");
        setLocationOpen(false);
        navigateToSearch({ overrideLocation: "Nearby", isNearby: true, coords: null });
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setLocationOpen(false);
    navigateToSearch();
  };

  return (
    <form
      onSubmit={handleSearch}
      className="w-full max-w-5xl mx-auto rounded-3xl lg:rounded-full bg-white/95 backdrop-blur-md p-3 lg:p-2.5 shadow-[0_24px_60px_-15px_rgba(27,67,50,0.35)] border border-white/60 relative z-30"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 items-center gap-2 lg:gap-0">
        {/* Location with Suggested Destinations & Nearby */}
        <div
          ref={locationContainerRef}
          className="lg:col-span-4 relative lg:border-r lg:border-[#1B4332]/10 px-4 py-2"
        >
          <div
            onClick={() => setLocationOpen(true)}
            className="flex items-center gap-3 cursor-pointer text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D8F3DC] text-[#1B4332]">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="hero-location"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#A47148]"
              >
                Location
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="hero-location"
                  type="text"
                  value={location}
                  onFocus={() => setLocationOpen(true)}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setNearbyCoords(null);
                    setLocationOpen(true);
                  }}
                  placeholder="Where do you want to unwind?"
                  autoComplete="off"
                  className="w-full bg-transparent text-sm font-medium text-[#1F2937] placeholder:text-[#1F2937]/45 focus:outline-none truncate"
                />
                {location && (
                  <button
                    type="button"
                    aria-label="Clear location"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLocation("");
                      setNearbyCoords(null);
                    }}
                    className="p-0.5 rounded-full text-[#1F2937]/45 hover:text-[#1B4332] hover:bg-[#D8F3DC]/60"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {locationOpen && (
            <div className="absolute left-0 top-full mt-3 w-full sm:w-80 rounded-2xl border border-[#E6DFD1] bg-white p-2.5 shadow-2xl z-50 text-left">
              {/* Nearby Option */}
              <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#A47148]">
                Suggested destinations
              </p>

              <button
                type="button"
                onClick={handleNearbySelect}
                disabled={nearbyLoading}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-[#D8F3DC]/60 transition-colors cursor-pointer mb-1 border border-transparent hover:border-[#52B788]/30"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5E9] text-[#1B4332]">
                  {nearbyLoading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <Navigation className="h-4.5 w-4.5 text-[#237A37]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1B4332]">Nearby</p>
                  <p className="text-xs text-[#1F2937]/65">
                    {nearbyLoading ? "Detecting your location..." : "Find what\u2019s around you"}
                  </p>
                </div>
              </button>

              {nearbyError && (
                <p className="px-2.5 pb-1 text-[11px] text-rose-600">{nearbyError}</p>
              )}

              <div className="my-1.5 border-t border-[#1B4332]/8" />

              {/* Suggested Regions */}
              <div className="max-h-56 overflow-y-auto space-y-0.5">
                {filteredDestinations.length > 0 ? (
                  filteredDestinations.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => {
                        setLocation(item.region);
                        setNearbyCoords(null);
                        setLocationOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[#FAF8F2] transition-colors cursor-pointer group"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F2] border border-[#1B4332]/10 text-[#52B788] group-hover:bg-[#D8F3DC]/60">
                        <MapPin className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#1F2937] group-hover:text-[#1B4332] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[#1F2937]/60 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-2 text-xs text-[#1F2937]/60">
                    Press Search to find stays matching &ldquo;{location}&rdquo;.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Check-in */}
        <div className="lg:col-span-2 lg:border-r lg:border-[#1B4332]/10 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 text-[#52B788] shrink-0" />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="hero-checkin"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#A47148]"
              >
                Check-in
              </label>
              <input
                id="hero-checkin"
                type="date"
                min={today}
                value={checkIn}
                onChange={(e) => {
                  const val = e.target.value;
                  setCheckIn(val);
                  if (checkOut && val && checkOut < val) {
                    setCheckOut(val);
                  }
                }}
                className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#1F2937] focus:outline-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Check-out */}
        <div className="lg:col-span-2 lg:border-r lg:border-[#1B4332]/10 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 text-[#52B788] shrink-0" />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="hero-checkout"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#A47148]"
              >
                Check-out
              </label>
              <input
                id="hero-checkout"
                type="date"
                min={checkIn || today}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#1F2937] focus:outline-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Guests */}
        <div className="lg:col-span-2 px-4 py-2">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-2.5 text-left cursor-pointer"
              >
                <Users className="h-4 w-4 text-[#52B788] shrink-0" />
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#A47148]">
                    Guests
                  </span>
                  <span className="block text-sm font-medium text-[#1F2937]">
                    {guests} {guests === 1 ? "Guest" : "Guests"}
                  </span>
                </div>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-60">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#1B4332]">Travelers</p>
                  <p className="text-xs text-[#1F2937]/60">Adults &amp; children</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label="Decrease guests"
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1B4332]/20 text-[#1B4332] hover:bg-[#D8F3DC] transition-colors cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-semibold text-[#1F2937]">
                    {guests}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase guests"
                    onClick={() => setGuests((g) => Math.min(10, g + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1B4332]/20 text-[#1B4332] hover:bg-[#D8F3DC] transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Search CTA */}
        <div className="sm:col-span-2 lg:col-span-2 flex justify-end lg:pl-2">
          <Button
            type="submit"
            size="lg"
            className="w-full h-12 lg:h-13 rounded-2xl lg:rounded-full bg-[#1B4332] hover:bg-[#143326] text-white font-semibold shadow-md"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </Button>
        </div>
      </div>
    </form>
  );
}
