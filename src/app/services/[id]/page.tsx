"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  MapPin,
  Users,
  Star,
  CheckCircle2,
  ArrowLeft,
  Calendar,
  CreditCard,
  MessageSquareWarning,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import {
  ServiceAvailability,
  ServiceBookingItem,
  ServiceItem,
  ServiceReviewItem,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";
import { formatCurrency } from "@/lib/utils";

function ServiceDetailsContent() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const [service, setService] = useState<ServiceItem | null>(null);
  const [availability, setAvailability] = useState<ServiceAvailability | null>(
    null
  );
  const [reviews, setReviews] = useState<ServiceReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookingDate, setBookingDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("09:00 AM");
  const [guestsOrQuantity, setGuestsOrQuantity] = useState(1);
  const [specialRequests, setSpecialRequests] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [dropLocation, setDropLocation] = useState("");
  const [tripType, setTripType] = useState<"One-Way" | "Round Trip">("One-Way");
  const [estimatedDistanceKm, setEstimatedDistanceKm] = useState("25");
  const [dateCheck, setDateCheck] = useState<{
    isAvailable: boolean;
    remainingCapacity: number;
  } | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [createdBooking, setCreatedBooking] =
    useState<ServiceBookingItem | null>(null);

  // Complaint modal state
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [cmpSubject, setCmpSubject] = useState("");
  const [cmpDesc, setCmpDesc] = useState("");

  useEffect(() => {
    if (!id) return;
    serviceProviderApi
      .getServiceById(id)
      .then((res) => {
        setService(res.service);
        setAvailability(res.availability);
        setReviews(res.reviews);
        if (res.availability?.timeSlots?.[0]) {
          setTimeSlot(res.availability.timeSlots[0]);
        }
      })
      .catch(() => setService(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id || !bookingDate) return;
    serviceProviderApi
      .getAvailability(id, bookingDate)
      .then((res) => setDateCheck(res.dateCheck))
      .catch(() => setDateCheck(null));
  }, [bookingDate, id]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login");
      return;
    }
    if (!service || !bookingDate) {
      toast({
        title: "Select Date",
        description: "Please choose a booking date.",
        variant: "error",
      });
      return;
    }
    setBookingBusy(true);
    try {
      const res = await serviceProviderApi.createBooking({
        serviceId: service._id,
        bookingDate,
        timeSlot,
        guestsOrQuantity,
        specialRequests,
        ...(service.category === "Transportation"
          ? {
              tripDetails: {
                pickupLocation:
                  pickupLocation.trim() || service.operatingLocation,
                dropLocation: dropLocation.trim() || "Destination",
                pickupTime: timeSlot,
                tripType,
                estimatedDistanceKm: Math.max(0, Number(estimatedDistanceKm) || 0),
              },
            }
          : {}),
      });
      setCreatedBooking(res.booking);
      toast({
        title: "Booking Request Sent",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Booking Failed",
        description:
          err instanceof ApiClientError ? err.message : "Could not book service.",
        variant: "error",
      });
    } finally {
      setBookingBusy(false);
    }
  };

  const handleSimulatePayment = async () => {
    if (!createdBooking) return;
    try {
      const res = await serviceProviderApi.simulateBookingPayment(
        createdBooking._id
      );
      setCreatedBooking(res.booking);
      toast({
        title: "Demo Payment Confirmed",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Payment Failed",
        description:
          err instanceof ApiClientError ? err.message : "Simulation failed.",
        variant: "error",
      });
    }
  };

  if (loading) {
    return (
      <div className="pt-28 pb-20 px-4 max-w-5xl mx-auto">
        <div className="h-96 rounded-3xl bg-white border border-[#E6DFD1] animate-pulse" />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="pt-28 pb-20 px-4 max-w-3xl mx-auto text-center space-y-4">
        <h1 className="font-serif text-2xl font-bold text-[#1B4332]">
          Service Not Found
        </h1>
        <Button asChild>
          <Link href="/services">Back to Services</Link>
        </Button>
      </div>
    );
  }

  const provider =
    typeof service.providerId === "object" ? service.providerId : null;
  const slots =
    availability?.timeSlots && availability.timeSlots.length > 0
      ? availability.timeSlots
      : ["09:00 AM", "02:00 PM"];

  return (
    <div className="pt-28 pb-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-8">
      <Link
        href="/services"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Services
      </Link>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left: Service Info */}
        <div className="lg:col-span-7 space-y-6">
          {service.images && service.images.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {service.images.map((url, idx) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  src={url}
                  alt={service.serviceName}
                  className={`w-full object-cover rounded-2xl border border-[#E6DFD1] ${
                    idx === 0 ? "col-span-2 h-72" : "h-40"
                  }`}
                />
              ))}
            </div>
          )}

          <div className="rounded-3xl bg-white border border-[#E6DFD1] p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="forest">{service.category}</Badge>
              {service.reviewCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-500" />
                  {service.averageRating} ({service.reviewCount} reviews)
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1B4332]">
              {service.serviceName}
            </h1>
            <div className="flex flex-wrap gap-4 text-xs text-[#4B5563]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#52B788]" />
                {service.operatingLocation}
                {service.serviceArea ? ` (${service.serviceArea})` : ""}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#52B788]" />
                Max Capacity: {service.maxCapacity}
              </span>
            </div>
            <p className="text-sm text-[#374151] leading-relaxed">
              {service.description}
            </p>

            {service.categoryDetails &&
              Object.keys(service.categoryDetails).length > 0 && (
                <div className="rounded-2xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                    Service Specifications
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-2 text-xs">
                    {Object.entries(service.categoryDetails).map(([k, v]) =>
                      v ? (
                        <div key={k}>
                          <span className="text-[#6B7280] capitalize">
                            {k.replace(/([A-Z])/g, " $1")}:{" "}
                          </span>
                          <span className="font-medium text-[#1B4332]">
                            {String(v)}
                          </span>
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
              )}

            {provider && (
              <div className="rounded-2xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#6B7280]">Service Provider</p>
                  <p className="font-semibold text-sm text-[#1B4332]">
                    {provider.businessName || provider.fullName}
                  </p>
                  <p className="text-xs text-[#4B5563]">
                    {provider.businessType} · {provider.operatingLocation}
                  </p>
                </div>
                {user?.role === "tourist" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setComplaintOpen((v) => !v)}
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5 mr-1" />
                    Report Issue
                  </Button>
                )}
              </div>
            )}

            {complaintOpen && provider && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                <p className="text-xs font-semibold text-amber-900">
                  Submit a Complaint to Admin &amp; Provider
                </p>
                <Input
                  value={cmpSubject}
                  onChange={(e) => setCmpSubject(e.target.value)}
                  placeholder="Subject"
                />
                <textarea
                  rows={2}
                  value={cmpDesc}
                  onChange={(e) => setCmpDesc(e.target.value)}
                  placeholder="Describe the issue..."
                  className="w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs"
                />
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!cmpSubject.trim() || !cmpDesc.trim()) return;
                    await serviceProviderApi.createComplaint({
                      providerId: provider._id,
                      serviceId: service._id,
                      subject: cmpSubject,
                      description: cmpDesc,
                    });
                    toast({
                      title: "Complaint Submitted",
                      variant: "success",
                    });
                    setComplaintOpen(false);
                    setCmpSubject("");
                    setCmpDesc("");
                  }}
                >
                  Submit Complaint
                </Button>
              </div>
            )}
          </div>

          {/* Reviews */}
          <div className="rounded-3xl bg-white border border-[#E6DFD1] p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#1B4332]">
              Traveler Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No reviews yet.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div
                    key={r._id}
                    className="rounded-xl bg-[#FAF8F2] p-3.5 text-xs space-y-1"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#1B4332]">
                        {typeof r.touristId === "object"
                          ? r.touristId.name
                          : "Traveler"}
                      </span>
                      <span className="text-amber-600 font-bold">
                        {"★".repeat(r.rating)}
                      </span>
                    </div>
                    <p className="text-[#374151]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Booking Card */}
        <div className="lg:col-span-5">
          <div className="sticky top-28 rounded-3xl bg-white border border-[#E6DFD1] p-6 shadow-sm space-y-5">
            <div className="flex items-baseline justify-between border-b border-[#EFECE3] pb-4">
              <div>
                <span className="text-2xl font-bold text-[#1B4332]">
                  {formatCurrency(service.price)}
                </span>{" "}
                <span className="text-xs text-[#6B7280]">
                  {service.pricingUnit}
                </span>
              </div>
              <Badge variant="forest">Verified Partner</Badge>
            </div>

            {createdBooking ? (
              <div className="rounded-2xl bg-[#D8F3DC]/60 border border-[#52B788] p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#1B4332] text-sm">
                  <CheckCircle2 className="h-5 w-5" />
                  Booking Requested ({createdBooking.bookingCode})
                </div>
                <p className="text-[#1F2937]">
                  Date: <strong>{createdBooking.bookingDate}</strong> (
                  {createdBooking.timeSlot}) · Guests:{" "}
                  <strong>{createdBooking.guestsOrQuantity}</strong>
                </p>
                <p className="text-[#1F2937]">
                  Total: <strong>{formatCurrency(createdBooking.totalAmount)}</strong>{" "}
                  · Status: <strong>{createdBooking.status}</strong> · Payment:{" "}
                  <strong>{createdBooking.paymentStatus}</strong>
                </p>
                {createdBooking.paymentStatus !== "PAID" && (
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={handleSimulatePayment}
                  >
                    <CreditCard className="h-3.5 w-3.5 mr-1.5" />
                    Simulate Demo Payment
                  </Button>
                )}
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Select Date *
                  </label>
                  <div className="relative">
                    <Calendar className="h-4 w-4 absolute left-3 top-3 text-[#6B7280]" />
                    <Input
                      type="date"
                      value={bookingDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) setDateCheck(null);
                        setBookingDate(val);
                      }}
                      className="pl-9"
                      required
                    />
                  </div>
                  {dateCheck && (
                    <p
                      className={`text-[11px] mt-1 font-medium ${
                        dateCheck.isAvailable && dateCheck.remainingCapacity > 0
                          ? "text-[#1B4332]"
                          : "text-red-600"
                      }`}
                    >
                      {dateCheck.isAvailable && dateCheck.remainingCapacity > 0
                        ? `Available (${dateCheck.remainingCapacity} spots left)`
                        : "Unavailable on this date"}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1B4332] mb-1">
                      Time Slot
                    </label>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#E6DFD1] px-2.5 text-xs"
                    >
                      {slots.map((sl) => (
                        <option key={sl} value={sl}>
                          {sl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1B4332] mb-1">
                      Guests / Quantity
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={service.maxCapacity}
                      value={guestsOrQuantity}
                      onChange={(e) =>
                        setGuestsOrQuantity(Math.max(1, Number(e.target.value) || 1))
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Special Requests (Optional)
                  </label>
                  <Input
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Pickup point, dietary notes, etc."
                  />
                </div>

                {service.category === "Transportation" && (
                  <div className="rounded-2xl bg-[#FAF8F2] border border-[#E6DFD1] p-3.5 space-y-3">
                    <p className="text-xs font-semibold text-[#1B4332]">
                      Trip &amp; Route Details
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Input
                        value={pickupLocation}
                        onChange={(e) => setPickupLocation(e.target.value)}
                        placeholder="Pickup Location *"
                        className="h-9 text-xs"
                        required
                      />
                      <Input
                        value={dropLocation}
                        onChange={(e) => setDropLocation(e.target.value)}
                        placeholder="Drop Location *"
                        className="h-9 text-xs"
                        required
                      />
                      <select
                        value={tripType}
                        onChange={(e) =>
                          setTripType(e.target.value as "One-Way" | "Round Trip")
                        }
                        className="h-9 rounded-xl border border-[#E6DFD1] bg-white px-2.5 text-xs"
                      >
                        <option value="One-Way">One-Way</option>
                        <option value="Round Trip">Round Trip</option>
                      </select>
                      <Input
                        type="number"
                        min={1}
                        value={estimatedDistanceKm}
                        onChange={(e) => setEstimatedDistanceKm(e.target.value)}
                        placeholder="Est. Distance (km)"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-[#FAF8F2] border border-[#E6DFD1] p-3 flex justify-between text-sm font-bold text-[#1B4332]">
                  <span>Total Amount</span>
                  <span>
                    {formatCurrency(service.price * guestsOrQuantity)}
                  </span>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={
                    bookingBusy ||
                    (dateCheck !== null &&
                      (!dateCheck.isAvailable ||
                        dateCheck.remainingCapacity < guestsOrQuantity))
                  }
                >
                  {bookingBusy
                    ? "Submitting..."
                    : user
                    ? "Confirm Service Booking"
                    : "Sign In to Book"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ServiceDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-28 pb-20 px-4 max-w-5xl mx-auto">
          <div className="h-96 rounded-3xl bg-white border border-[#E6DFD1] animate-pulse" />
        </div>
      }
    >
      <ServiceDetailsContent />
    </Suspense>
  );
}
