"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, addDays } from "date-fns";
import {
  MapPin,
  Star,
  Leaf,
  Users,
  BedDouble,
  Check,
  ArrowLeft,
  Wifi,
  Utensils,
  Flame,
  Sun,
  Bike,
  Car,
  Sparkles,
  Info,
  CalendarCheck,
  Calendar,
  ChevronDown,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FarmGallery } from "@/components/farms/FarmGallery";
import { FarmLocationMap } from "@/components/farms/FarmLocationMap";
import { FarmHostInquiry } from "@/components/farms/FarmHostInquiry";
import { FarmHeaderActions } from "@/components/farms/FarmHeaderActions";
import { AvailabilityCalendar } from "@/components/booking/AvailabilityCalendar";
import { StayRecord, StayFarmRef, StayFarmerRef } from "@/lib/api/stayApi";
import { exploreApi, FarmReviewItem } from "@/lib/api/exploreApi";
import { AvailabilityRecord, bookingApi } from "@/lib/api/bookingApi";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import { formatCurrency } from "@/lib/utils";

const AMENITY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "Organic Meals": Utensils,
  "Wi-Fi": Wifi,
  "Woodfire Hearth": Flame,
  "Private Veranda": Sun,
  Bicycles: Bike,
  Parking: Car,
};

interface MongoStayDetailsClientProps {
  stay: StayRecord;
}

export function MongoStayDetailsClient({ stay }: MongoStayDetailsClientProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const farmRef =
    typeof stay.farmId === "object" ? (stay.farmId as StayFarmRef) : null;
  const farmerRef =
    typeof stay.farmerId === "object" ? (stay.farmerId as StayFarmerRef) : null;

  const farmId = farmRef?._id || String(stay.farmId);
  const village = farmRef?.location?.village || farmerRef?.village || "";
  const district = farmRef?.location?.district || farmerRef?.district || "";
  const state = farmRef?.location?.state || farmerRef?.state || "India";
  const locationLabel = [village, district].filter(Boolean).join(", ") || state;

  const gallery =
    stay.images && stay.images.length > 0
      ? stay.images
      : farmRef?.farmImages && farmRef.farmImages.length > 0
        ? farmRef.farmImages
        : ["/images/farm-coorg.jpg"];

  // Dynamic highlights & activities from host-submitted Stay + Farm fields
  const stayHighlights: string[] = [
    `${stay.stayType} accommodation (${stay.totalRooms} ${stay.totalRooms === 1 ? "room" : "rooms"}, up to ${stay.maxGuests} guests)`,
    farmRef?.farmingType
      ? `${farmRef.farmingType} working farm environment`
      : "Authentic rural homestead setting",
    `Check-in ${stay.checkInTime} · Check-out ${stay.checkOutTime}`,
    ...(stay.amenities?.slice(0, 3) || []),
  ];

  const offeredActivities: string[] = [
    ...(farmRef?.experiences || []),
    ...(farmRef?.cultivatedCrops?.map((c) => `${c} Farm Walk`) || []),
  ];

  // Reviews + Real Availability
  const [reviews, setReviews] = useState<FarmReviewItem[]>([]);
  const [reviewSummary, setReviewSummary] = useState({
    averageRating: 4.9,
    totalReviews: 0,
  });
  const [availability, setAvailability] = useState<AvailabilityRecord[]>([]);
  const [availLoading, setAvailLoading] = useState(true);

  // Booking Card state
  const [calendarConfirmed, setCalendarConfirmed] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [guests, setGuests] = useState(Math.min(stay.maxGuests || 2, 2));
  const [guestMenuOpen, setGuestMenuOpen] = useState(false);
  const [selectedExpIds, setSelectedExpIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      exploreApi.getFarmReviews(farmId).catch(() => null),
      bookingApi.getFarmAvailability(farmId).catch(() => null),
    ])
      .then(([revRes, availRes]) => {
        if (!active) return;
        if (revRes) {
          setReviews(revRes.reviews || []);
          setReviewSummary({
            averageRating: revRes.summary?.averageRating || 4.9,
            totalReviews: revRes.summary?.totalReviews || 0,
          });
        }
        const recs = availRes?.availability || [];
        setAvailability(recs);
        const firstOpen = recs.find(
          (r) =>
            r.isAvailable &&
            r.timeSlots.some(
              (s) => s.isSlotAvailable && s.maxCapacity - s.bookedVisitors > 0
            )
        );
        if (firstOpen) {
          setSelectedDate(firstOpen.date);
          setCheckOutDate(
            format(addDays(new Date(`${firstOpen.date}T00:00:00`), 1), "yyyy-MM-dd")
          );
          const firstSlot = firstOpen.timeSlots.find(
            (s) => s.isSlotAvailable && s.maxCapacity - s.bookedVisitors > 0
          );
          if (firstSlot) setSelectedSlot(firstSlot.slotLabel);
        }
      })
      .finally(() => {
        if (active) setAvailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [farmId]);

  const activeAvail =
    availability.find((r) => r.date === selectedDate) || null;
  const activeSlotObj =
    activeAvail?.timeSlots.find((s) => s.slotLabel === selectedSlot) || null;
  const maxAllowedVisitors = activeSlotObj
    ? Math.min(
        stay.maxGuests,
        Math.max(0, activeSlotObj.maxCapacity - activeSlotObj.bookedVisitors)
      )
    : stay.maxGuests;

  const nightlyRate = stay.pricePerNight || activeAvail?.pricePerVisitor || 0;
  const nights = (() => {
    if (!selectedDate || !checkOutDate) return 1;
    const start = new Date(`${selectedDate}T00:00:00`);
    const end = new Date(`${checkOutDate}T00:00:00`);
    const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
    return diff > 0 ? diff : 1;
  })();

  const availableAddOns = stay.experiences || [];
  const toggleExperience = (id: string) => {
    setSelectedExpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };
  const staySubtotal = nightlyRate * nights;
  const experienceTotal = availableAddOns
    .filter((e) => selectedExpIds.includes(e._id))
    .reduce(
      (sum, e) => sum + (e.isFree ? 0 : Number(e.pricePerPerson || 0) * guests),
      0
    );
  const communityFundFee = Math.round(staySubtotal * 0.05);
  const grandTotal = staySubtotal + experienceTotal + communityFundFee;

  const handleCreateStayBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Please sign in as a tourist to book this Farm Stay.",
        variant: "info",
      });
      router.push("/login");
      return;
    }
    if (user.role !== "tourist") {
      toast({
        title: "Tourist account required",
        description: "Please use a tourist account to book farm stays.",
        variant: "error",
      });
      return;
    }
    if (!selectedDate || !selectedSlot) {
      toast({
        title: "Select check-in date",
        description: "Please choose an available date from the calendar.",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const expNames = availableAddOns
        .filter((ex) => selectedExpIds.includes(ex._id))
        .map((ex) => ex.experienceName);
      const stayNote = `Farm Stay: ${stay.stayName} (${selectedDate} to ${
        checkOutDate || selectedDate
      }, ${nights} night(s))${
        expNames.length ? ` | Experiences: ${expNames.join(", ")}` : ""
      }`;
      const res = await bookingApi.createBooking({
        farmId,
        bookingDate: selectedDate,
        timeSlot: selectedSlot,
        visitors: guests,
        notes: stayNote,
        stayId: stay._id,
        nights,
        checkOutDate: checkOutDate || undefined,
        experienceIds: selectedExpIds,
      });
      toast({
        title: "Booking Created",
        description: "Redirecting to Demo Payment checkout...",
        variant: "success",
      });
      router.push(`/checkout/${res.booking._id}`);
    } catch (err) {
      toast({
        title: "Booking failed",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Could not complete booking.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const hostData = {
    _id: farmerRef?._id || String(stay.farmerId),
    name: farmerRef?.fullName || "Verified Farm Host",
    village: village || district || state,
    yearsHosting: 3,
    bio: `Verified RuralRoots host welcoming guests to ${stay.stayName} at ${farmRef?.farmName || "our homestead"}.`,
    languages: ["Hindi", "English"],
    verified: true,
  };

  const locationMeta = {
    coordinates: `${district || state}, India`,
    elevation: "Rural Homestead",
    nearestTown: `${district || state} Center`,
    nearestTransit: "Regional Rail & Road Access",
    neighborhoodSummary: `Located at ${farmRef?.farmName || stay.stayName} in ${locationLabel}, ${state}.`,
  };

  return (
    <div className="pt-28 pb-24 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
      {/* Breadcrumb */}
      <Link
        href="/farms"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#1B4332] hover:text-[#52B788] transition-colors mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Explore Farms</span>
      </Link>

      {/* Farm Stay Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{stay.stayType}</Badge>
            <Badge variant="earth">
              {farmRef?.farmingType ? `${farmRef.farmingType} Homestead` : "Admin Verified Stay"}
            </Badge>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[48px] font-bold tracking-[-0.02em] text-[#1B4332] leading-[1.15]">
            {stay.stayName}
          </h1>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#1F2937]/80">
            <a
              href="#reviews"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1B4332] hover:underline"
            >
              <Star className="h-4 w-4 fill-[#A47148] text-[#A47148]" />
              <span>{reviewSummary.averageRating.toFixed(2)}</span>
              <span className="font-normal text-[#1F2937]/65">
                ({reviewSummary.totalReviews} reviews)
              </span>
            </a>

            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#A47148]" />
              <span>
                {locationLabel}, {state}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#52B788]" />
              <span>Up to {stay.maxGuests} guests</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <BedDouble className="h-4 w-4 text-[#52B788]" />
              <span>
                {stay.totalRooms} {stay.totalRooms === 1 ? "room" : "rooms"}
              </span>
            </span>
          </div>
        </div>

        <FarmHeaderActions farmId={stay._id} title={stay.stayName} />
      </div>

      {/* Large Image Gallery */}
      <div className="mb-12">
        <FarmGallery title={stay.stayName} images={gallery} />
      </div>

      {/* Main Content + Sticky Booking Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-10">
          {/* Host Information */}
          <FarmHostInquiry host={hostData} farmTitle={stay.stayName} />

          {/* Property Description & Highlights */}
          <section className="space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1B4332]">
              About This Homestead
            </h2>
            <p className="text-base leading-relaxed text-[#1F2937]/85">
              {stay.description}
            </p>

            <div className="rounded-3xl bg-white p-6 border border-[#1B4332]/10 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#1B4332]">
                Stay Highlights
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stayHighlights.map((item, index) => (
                  <li
                    key={`${item}-${index}`}
                    className="flex items-start gap-2.5 text-sm text-[#1F2937]"
                  >
                    <Leaf className="h-4 w-4 text-[#52B788] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Available Amenities */}
          {stay.amenities && stay.amenities.length > 0 && (
            <section className="space-y-4 pt-2 border-t border-[#1B4332]/10">
              <h2 className="font-serif text-2xl font-semibold text-[#1B4332]">
                Available Amenities
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {stay.amenities.map((amenity, index) => {
                  const Icon = AMENITY_ICONS[amenity] ?? Check;
                  return (
                    <div
                      key={`${amenity}-${index}`}
                      className="flex items-center gap-3 rounded-2xl bg-white p-4 border border-[#1B4332]/10"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D8F3DC]/70 text-[#1B4332]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-medium text-[#1F2937]">
                        {amenity}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Rural Experiences */}
          {stay.experiences && stay.experiences.length > 0 && (
            <section className="space-y-4 pt-2 border-t border-[#1B4332]/10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#1B4332]">
                    Rural Experiences
                  </h2>
                  <p className="text-sm text-[#1F2937]/70 mt-1">
                    Authentic hands-on activities hosted at {stay.stayName}.
                  </p>
                </div>
                <Link
                  href="/experiences"
                  className="text-xs font-semibold text-[#1B4332] hover:text-[#52B788]"
                >
                  Explore all experiences →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {stay.experiences.map((exp, idx) => (
                  <article
                    key={`${exp._id}-${idx}`}
                    className="rounded-2xl bg-white border border-[#1B4332]/10 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-36 bg-[#F8F5EC]">
                        {exp.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={exp.images[0]}
                            alt={exp.experienceName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#1B4332]/25">
                            <Sparkles className="h-8 w-8" />
                          </div>
                        )}
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332]">
                          {exp.category}
                        </span>
                        <span className="absolute bottom-2.5 right-2.5 rounded-full bg-[#1B4332]/90 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {exp.isFree
                            ? "Free"
                            : `${formatCurrency(exp.pricePerPerson)}/guest`}
                        </span>
                      </div>
                      <div className="p-4 space-y-2">
                        <h3 className="font-serif text-base font-semibold text-[#1B4332]">
                          {exp.experienceName}
                        </h3>
                        <p className="text-xs text-[#1F2937]/75 line-clamp-2">
                          {exp.shortDescription}
                        </p>
                        <p className="text-[11px] text-[#52606D]">
                          <strong>What you&apos;ll do:</strong>{" "}
                          {exp.whatVisitorsWillDo}
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px] text-[#A47148] font-medium pt-1">
                          <span>{exp.duration}</span>
                          <span>· {exp.difficultyLevel}</span>
                          <span>· {exp.suitableAgeGroup}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Activities & Farm Experiences */}
          {offeredActivities.length > 0 && (
            <section className="space-y-4 pt-2 border-t border-[#1B4332]/10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#1B4332]">
                    Activities &amp; Farm Experiences
                  </h2>
                  <p className="text-sm text-[#1F2937]/70 mt-1">
                    Hosted at {farmRef?.farmName || "this homestead"}.
                  </p>
                </div>
                <Link
                  href="/experiences"
                  className="text-xs font-semibold text-[#1B4332] hover:text-[#52B788]"
                >
                  Explore all experiences →
                </Link>
              </div>
              <div className="rounded-3xl bg-[#D8F3DC]/40 p-5 border border-[#1B4332]/10 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                  Available On This Farm
                </p>
                <div className="flex flex-wrap gap-3">
                  {offeredActivities.map((act, index) => (
                    <span
                      key={`${act}-${index}`}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#1B4332] shadow-xs"
                    >
                      <Check className="h-3.5 w-3.5 text-[#52B788]" />
                      {act}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Pricing & Stay Policy */}
          <section className="space-y-4 pt-2 border-t border-[#1B4332]/10">
            <h2 className="font-serif text-2xl font-semibold text-[#1B4332]">
              Pricing &amp; Stay Policy
            </h2>
            <div className="rounded-3xl bg-white p-6 border border-[#1B4332]/10 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                  Nightly Rate
                </p>
                <p className="font-serif text-2xl font-bold text-[#1B4332] mt-1">
                  {formatCurrency(stay.pricePerNight)}
                </p>
                <p className="text-xs text-[#1F2937]/70 mt-1">
                  Per night · {stay.stayType}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                  Check-in / Out
                </p>
                <p className="text-sm font-semibold text-[#1B4332] mt-1.5">
                  {stay.checkInTime} · {stay.checkOutTime}
                </p>
                <p className="text-xs text-[#1F2937]/70 mt-1">
                  Direct host coordination
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                  Cancellation
                </p>
                <p className="text-sm font-semibold text-[#52B788] mt-1.5">
                  Policy-backed refunds
                </p>
                <p className="text-xs text-[#1F2937]/70 mt-1 flex items-center gap-1">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  100% transparent farmer payout
                </p>
              </div>
            </div>
          </section>

          {/* Location */}
          <section className="space-y-4 pt-2 border-t border-[#1B4332]/10">
            <h2 className="font-serif text-2xl font-semibold text-[#1B4332]">
              Where You&apos;ll Stay
            </h2>
            <FarmLocationMap
              location={locationLabel}
              state={state}
              meta={locationMeta}
            />
          </section>

          {/* Guest Reviews */}
          <section
            id="reviews"
            className="space-y-6 pt-2 border-t border-[#1B4332]/10"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1B4332] text-white font-serif text-xl font-bold">
                {reviewSummary.averageRating.toFixed(1)}
              </div>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1B4332]">
                  Guest Reviews
                </h2>
                <p className="text-xs text-[#1F2937]/70">
                  {reviewSummary.totalReviews} verified guest review(s)
                </p>
              </div>
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 border border-[#1B4332]/10 text-sm text-[#52606D]">
                No guest reviews yet for {stay.stayName}. Be the first to book and share your experience!
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <article
                    key={review._id}
                    className="rounded-3xl bg-white p-6 border border-[#1B4332]/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif text-lg font-semibold text-[#1B4332]">
                        {review.reviewerName}
                      </h3>
                      <Badge variant="cream">
                        <Sparkles className="h-3 w-3 text-[#52B788]" />
                        {review.rating} ★
                      </Badge>
                    </div>
                    <p className="text-sm text-[#1F2937]/85 leading-relaxed">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Booking Card (Step 1: Calendar -> Confirm Date -> Step 2: Reserve & Payment Summary) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-28">
          <div className="rounded-[2rem] bg-white border border-[#1B4332]/12 p-6 sm:p-7 shadow-[0_20px_50px_-20px_rgba(27,67,50,0.2)] space-y-5">
            <div className="flex items-baseline justify-between border-b border-[#1B4332]/10 pb-4">
              <div>
                <span className="font-serif text-3xl font-bold text-[#1B4332]">
                  {formatCurrency(nightlyRate)}
                </span>
                <span className="text-xs text-[#52606D] ml-1.5">/ night</span>
              </div>
              {calendarConfirmed ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
                  <Star className="h-3.5 w-3.5 fill-[#A47148] text-[#A47148]" />
                  <span>
                    {reviewSummary.averageRating.toFixed(2)} ·{" "}
                    {reviewSummary.totalReviews} reviews
                  </span>
                </div>
              ) : (
                <Badge variant="forest">
                  <ShieldCheck className="h-3 w-3 mr-1" />
                  Verified Stay
                </Badge>
              )}
            </div>

            {availLoading ? (
              <div className="py-8 text-center text-sm text-[#52606D]">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-[#1B4332]" />
                Checking real-time availability...
              </div>
            ) : availability.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F5EC] border border-[#E6DFD1] p-5 text-center space-y-3">
                <CalendarCheck className="h-7 w-7 text-[#A47148] mx-auto" />
                <p className="text-sm font-semibold text-[#1B4332]">
                  Availability Calendar Not Opened Yet
                </p>
                <p className="text-xs text-[#52606D]">
                  The host has not published open dates on the booking calendar yet. Please check back soon or message the host.
                </p>
                {user?.role === "farmer" && (
                  <Button asChild size="sm" className="mt-1">
                    <Link href={`/farmer/availability?farmId=${farmId}`}>
                      Open Booking Dates Now
                    </Link>
                  </Button>
                )}
              </div>
            ) : !calendarConfirmed ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-2">
                    Select Available Date
                  </p>
                  <AvailabilityCalendar
                    records={availability}
                    selectedDate={selectedDate}
                    onSelectDate={(d) => {
                      setSelectedDate(d);
                      setCheckOutDate(
                        format(
                          addDays(new Date(`${d}T00:00:00`), 1),
                          "yyyy-MM-dd"
                        )
                      );
                      const rec = availability.find((r) => r.date === d);
                      const firstSlot = rec?.timeSlots.find(
                        (s) =>
                          s.isSlotAvailable &&
                          s.maxCapacity - s.bookedVisitors > 0
                      );
                      setSelectedSlot(firstSlot?.slotLabel || "");
                    }}
                  />
                </div>

                {activeAvail && (
                  <div className="rounded-xl bg-[#D8F3DC]/40 border border-[#1B4332]/15 px-3.5 py-2.5 text-xs text-[#1B4332] flex items-center justify-between">
                    <span className="font-semibold">
                      Full-Day Stay ({selectedDate})
                    </span>
                    <span>
                      {maxAllowedVisitors > 0
                        ? `${maxAllowedVisitors} guest spots available`
                        : "Fully booked"}
                    </span>
                  </div>
                )}

                <Button
                  type="button"
                  className="w-full"
                  disabled={
                    !selectedDate || !selectedSlot || maxAllowedVisitors <= 0
                  }
                  onClick={() => setCalendarConfirmed(true)}
                >
                  Confirm Date
                </Button>
              </div>
            ) : (
              <form onSubmit={handleCreateStayBooking} className="space-y-4">
                {/* Check-in / Check-out / Guests Summary Box */}
                <div className="rounded-2xl border border-[#1B4332]/20 overflow-visible">
                  <div className="grid grid-cols-2 border-b border-[#1B4332]/15">
                    <div className="p-3 border-r border-[#1B4332]/15">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A47148]">
                        <Calendar className="h-3 w-3" />
                        Check-In
                      </span>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1B4332]">
                          {selectedDate}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCalendarConfirmed(false)}
                          className="text-[11px] font-semibold text-[#52B788] hover:underline"
                        >
                          Change
                        </button>
                      </div>
                    </div>
                    <div className="p-3">
                      <label
                        htmlFor="stay-checkout-date"
                        className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A47148]"
                      >
                        <Calendar className="h-3 w-3" />
                        Check-Out
                      </label>
                      <input
                        id="stay-checkout-date"
                        type="date"
                        min={selectedDate}
                        value={checkOutDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        className="mt-1 w-full bg-transparent text-xs font-semibold text-[#1B4332] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Guests Selector */}
                  <div className="p-3 flex items-center justify-between relative">
                    <div>
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A47148]">
                        <Users className="h-3 w-3" />
                        Guests
                      </span>
                      <span className="text-xs text-[#52606D]">
                        Up to {maxAllowedVisitors} guests
                      </span>
                    </div>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setGuestMenuOpen((v) => !v)}
                        className="flex items-center gap-2 rounded-xl border border-[#1B4332]/20 bg-[#F8F5EC]/60 px-3 py-1.5 text-xs font-semibold text-[#1B4332]"
                      >
                        <span>
                          {guests} {guests === 1 ? "Guest" : "Guests"}
                        </span>
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      {guestMenuOpen && (
                        <div className="absolute right-0 z-20 mt-1 w-32 rounded-xl border border-[#1B4332]/15 bg-white py-1 shadow-lg">
                          {Array.from(
                            { length: Math.max(1, maxAllowedVisitors) },
                            (_, idx) => idx + 1
                          ).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => {
                                setGuests(n);
                                setGuestMenuOpen(false);
                              }}
                              className={`flex w-full items-center px-3 py-1.5 text-left text-xs ${
                                guests === n
                                  ? "bg-[#D8F3DC]/60 font-semibold text-[#1B4332]"
                                  : "text-[#1F2933] hover:bg-[#F8F5EC]"
                              }`}
                            >
                              {n} {n === 1 ? "Guest" : "Guests"}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Add Farm Experiences (only listed Rural Experiences for this Farm Stay) */}
                {availableAddOns.length > 0 && (
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1B4332]">
                      <Sparkles className="h-3.5 w-3.5 text-[#52B788]" />
                      Add Farm Experiences
                    </p>
                    <div className="space-y-2">
                      {availableAddOns.map((exp, idx) => {
                        const active = selectedExpIds.includes(exp._id);
                        return (
                          <button
                            key={`${exp._id}-${idx}`}
                            type="button"
                            onClick={() => toggleExperience(exp._id)}
                            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs transition-all ${
                              active
                                ? "border-[#52B788] bg-[#D8F3DC]/45 font-semibold text-[#1B4332]"
                                : "border-[#1B4332]/10 bg-[#F8F5EC]/70 text-[#1F2933] hover:border-[#1B4332]/25"
                            }`}
                          >
                            <span>{exp.experienceName}</span>
                            <span>
                              {exp.isFree
                                ? "Free"
                                : `+${formatCurrency(exp.pricePerPerson)}/guest`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Price Breakdown */}
                <div className="space-y-2 border-t border-[#1B4332]/10 pt-3 text-xs">
                  <div className="flex justify-between text-[#52606D]">
                    <span>
                      {formatCurrency(nightlyRate)} &times; {nights}{" "}
                      {nights === 1 ? "night" : "nights"}
                    </span>
                    <span className="font-medium text-[#1F2933]">
                      {formatCurrency(staySubtotal)}
                    </span>
                  </div>
                  {experienceTotal > 0 && (
                    <div className="flex justify-between text-[#52606D]">
                      <span>Experiences ({guests} guests)</span>
                      <span className="font-medium text-[#1F2933]">
                        {formatCurrency(experienceTotal)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#52606D]">
                    <span>Village conservation &amp; support (5%)</span>
                    <span className="font-medium text-[#1F2933]">
                      {formatCurrency(communityFundFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#52B788] font-medium">
                    <span>Farm-to-table breakfast</span>
                    <span>Included</span>
                  </div>
                  <div className="flex justify-between border-t border-[#1B4332]/10 pt-2.5 text-base font-bold text-[#1B4332]">
                    <span>Total</span>
                    <span>{formatCurrency(grandTotal)}</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting || !selectedDate || !selectedSlot}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Creating Booking...
                    </>
                  ) : (
                    "Reserve"
                  )}
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#52606D]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#52B788]" />
                  Free cancellation up to 48 hrs before check-in
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
