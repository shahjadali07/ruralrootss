"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import {
  Calendar,
  Users,
  Sparkles,
  ShieldCheck,
  Star,
} from "lucide-react";
import { FarmStay } from "@/types";
import { RURAL_EXPERIENCES } from "@/data/mockData";
import { AvailabilityCalendar } from "@/components/booking/AvailabilityCalendar";
import { AvailabilityRecord } from "@/lib/api/bookingApi";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { useBookingStore } from "@/store/useBookingStore";

interface FarmBookingCardProps {
  farm: FarmStay;
}

export function FarmBookingCard({ farm }: FarmBookingCardProps) {
  const router = useRouter();
  const { searchFilters, confirmBooking } = useBookingStore();

  const [calendarConfirmed, setCalendarConfirmed] = useState(false);
  const [checkIn, setCheckIn] = useState(
    searchFilters.checkIn || format(new Date(), "yyyy-MM-dd")
  );
  const [checkOut, setCheckOut] = useState(
    searchFilters.checkOut || format(addDays(new Date(), 1), "yyyy-MM-dd")
  );

  const mockAvailability = useMemo<AvailabilityRecord[]>(() => {
    const start = new Date();
    return Array.from({ length: 30 }, (_, idx) => {
      const ymd = format(addDays(start, idx), "yyyy-MM-dd");
      return {
        _id: `stay-avail-${farm._id}-${idx}`,
        farm: farm._id,
        farmer: farm.host._id,
        date: ymd,
        maximumCapacity: farm.maxGuests,
        bookedVisitors: 0,
        pricePerVisitor: farm.pricePerNight,
        isAvailable: true,
        blockReason: "",
        isRecurring: false,
        timeSlots: [
          {
            slotLabel: "Full Day Stay",
            maxCapacity: farm.maxGuests,
            bookedVisitors: 0,
            isSlotAvailable: true,
          },
        ],
      };
    });
  }, [farm._id, farm.host._id, farm.maxGuests, farm.pricePerNight]);

  const [guests, setGuests] = useState(
    Math.min(farm.maxGuests, searchFilters.guests || 2)
  );
  const [selectedExpIds, setSelectedExpIds] = useState<string[]>(["exp-1"]);

  const nights = (() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round(
      (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diff > 0 ? diff : 1;
  })();

  const toggleExperience = (id: string) => {
    setSelectedExpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const matchedExperiences = RURAL_EXPERIENCES.filter((e) =>
    farm.activities.includes(e.title)
  );
  const availableAddOns =
    matchedExperiences.length > 0
      ? matchedExperiences
      : RURAL_EXPERIENCES.slice(0, 3);

  const experienceTotal = RURAL_EXPERIENCES.filter((e) =>
    selectedExpIds.includes(e._id)
  ).reduce((sum, e) => sum + e.pricePerPerson * guests, 0);

  const staySubtotal = farm.pricePerNight * nights;
  const communityFundFee = Math.round(staySubtotal * 0.05);
  const grandTotal = staySubtotal + experienceTotal + communityFundFee;

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    const code = confirmBooking({
      farmId: farm._id,
      farmTitle: farm.title,
      pricePerNight: farm.pricePerNight,
      checkIn,
      checkOut,
      guests,
      selectedExperienceIds: selectedExpIds,
    });
    router.push(
      `/checkout/demo-${code}?farm=${encodeURIComponent(farm.title)}&amount=${grandTotal}&checkIn=${encodeURIComponent(checkIn)}&guests=${guests}`
    );
  };

  if (!calendarConfirmed) {
    return (
      <div className="sticky top-24 rounded-3xl bg-white p-5 sm:p-6 border border-[#1B4332]/10 shadow-[0_18px_45px_-18px_rgba(27,67,50,0.2)] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-serif text-2xl font-bold text-[#1B4332]">
              {formatCurrency(farm.pricePerNight)}
            </span>
            <span className="text-sm text-[#1F2937]/65"> / night</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332]">
            <Star className="h-3.5 w-3.5 fill-[#A47148] text-[#A47148]" />
            {farm.rating.toFixed(2)} · {farm.reviewCount} reviews
          </span>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A47148] mb-2">
            Select Available Date
          </p>
          <AvailabilityCalendar
            records={mockAvailability}
            selectedDate={checkIn}
            onSelectDate={(d) => {
              setCheckIn(d);
              setCheckOut(
                format(addDays(new Date(`${d}T00:00:00`), 1), "yyyy-MM-dd")
              );
            }}
          />
        </div>

        <div className="rounded-xl bg-[#D8F3DC]/40 border border-[#1B4332]/15 px-3.5 py-2 text-xs text-[#1B4332] flex items-center justify-between">
          <span className="font-semibold">Full-Day Stay ({checkIn})</span>
          <span>Up to {farm.maxGuests} guests</span>
        </div>

        <Button
          type="button"
          className="w-full"
          disabled={!checkIn}
          onClick={() => setCalendarConfirmed(true)}
        >
          Confirm Date
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleBook}
      className="sticky top-24 rounded-3xl bg-white p-6 sm:p-7 border border-[#1B4332]/10 shadow-[0_18px_45px_-18px_rgba(27,67,50,0.2)] space-y-5"
    >
      {/* Header Pricing & Rating */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="font-serif text-2xl font-bold text-[#1B4332]">
            {formatCurrency(farm.pricePerNight)}
          </span>
          <span className="text-sm text-[#1F2937]/65"> / night</span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332]">
          <Star className="h-3.5 w-3.5 fill-[#A47148] text-[#A47148]" />
          {farm.rating.toFixed(2)} · {farm.reviewCount} reviews
        </span>
      </div>

      {/* Check-in / Check-out / Guests */}
      <div className="rounded-2xl border border-[#1B4332]/15 overflow-hidden divide-y divide-[#1B4332]/15">
        <div className="grid grid-cols-2 divide-x divide-[#1B4332]/15">
          <div className="p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#A47148]">
                <Calendar className="h-3 w-3" /> Check-in
              </span>
              <button
                type="button"
                onClick={() => setCalendarConfirmed(false)}
                className="text-[11px] font-semibold text-[#52B788] hover:underline"
              >
                Change
              </button>
            </div>
            <span className="text-xs font-semibold text-[#1F2937]">
              {checkIn}
            </span>
          </div>
          <div className="p-3">
            <label
              htmlFor="booking-checkout"
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#A47148] mb-1"
            >
              <Calendar className="h-3 w-3" /> Check-out
            </label>
            <input
              id="booking-checkout"
              type="date"
              min={checkIn}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full text-xs font-semibold text-[#1F2937] focus:outline-none cursor-pointer"
            />
          </div>
        </div>

        <div className="p-3 flex items-center justify-between">
          <div>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#A47148]">
              <Users className="h-3 w-3" /> Guests
            </span>
            <span className="text-xs font-semibold text-[#1F2937]">
              Up to {farm.maxGuests} guests
            </span>
          </div>
          <select
            aria-label="Number of guests"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="rounded-xl border border-[#1B4332]/15 bg-[#F8F5EC] px-3 py-1.5 text-sm font-semibold text-[#1B4332] focus:outline-none cursor-pointer"
          >
            {Array.from({ length: farm.maxGuests }, (_, i) => i + 1).map(
              (num) => (
                <option key={num} value={num}>
                  {num} {num === 1 ? "Guest" : "Guests"}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {/* Optional Experiences Add-on */}
      <div className="space-y-2.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
          <Sparkles className="h-3.5 w-3.5 text-[#52B788]" />
          <span>Add Farm Experiences</span>
        </p>
        <div className="space-y-2">
          {availableAddOns.map((exp) => {
            const active = selectedExpIds.includes(exp._id);
            return (
              <button
                key={exp._id}
                type="button"
                onClick={() => toggleExperience(exp._id)}
                className={`w-full flex items-center justify-between rounded-xl p-2.5 text-left text-xs border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#D8F3DC]/60 border-[#52B788] text-[#1B4332]"
                    : "bg-[#F8F5EC]/60 border-transparent text-[#1F2937]/80 hover:bg-[#F8F5EC]"
                }`}
              >
                <span className="font-medium">{exp.title}</span>
                <span className="font-semibold">
                  +{formatCurrency(exp.pricePerPerson)}/guest
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Calculation Breakdown */}
      <div className="space-y-2 pt-3 border-t border-[#1B4332]/10 text-sm">
        <div className="flex justify-between text-[#1F2937]/75">
          <span>
            {formatCurrency(farm.pricePerNight)} × {nights}{" "}
            {nights === 1 ? "night" : "nights"}
          </span>
          <span>{formatCurrency(staySubtotal)}</span>
        </div>
        {experienceTotal > 0 && (
          <div className="flex justify-between text-[#1F2937]/75">
            <span>
              Experiences ({guests} {guests === 1 ? "guest" : "guests"})
            </span>
            <span>{formatCurrency(experienceTotal)}</span>
          </div>
        )}
        <div className="flex justify-between text-[#1F2937]/75">
          <span>Village conservation &amp; support (5%)</span>
          <span>{formatCurrency(communityFundFee)}</span>
        </div>
        <div className="flex justify-between text-[#52B788] font-medium text-xs">
          <span>Farm-to-table breakfast</span>
          <span>Included</span>
        </div>
        <div className="flex justify-between font-bold text-base text-[#1B4332] pt-2 border-t border-[#1B4332]/10">
          <span>Total</span>
          <span>{formatCurrency(grandTotal)}</span>
        </div>
      </div>

      <Button type="submit" size="lg" className="w-full">
        Reserve
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-[#1F2937]/60 text-center">
        <ShieldCheck className="h-3.5 w-3.5 text-[#52B788] shrink-0" />
        <span>Free cancellation up to 48 hrs before check-in</span>
      </p>
    </form>
  );
}
