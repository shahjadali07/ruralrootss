"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  PlusCircle,
  CalendarCheck,
  CalendarClock,
  Wallet,
  Star,
  MessageSquareWarning,
  UserCog,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Eye,
  Edit3,
  Trash2,
  Send,
  Loader2,
  Ban,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SidebarNavItem } from "@/components/dashboard/DashboardSidebar";
import { StatsCard } from "@/components/common/StatsCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import { ServiceProviderProfileSection } from "@/components/service-provider/ServiceProviderProfileSection";
import {
  SERVICE_CATEGORIES,
  TRANSPORTATION_SERVICE_TYPES,
  VEHICLE_TYPES,
  ServiceAvailability,
  ServiceBookingItem,
  ServiceCategory,
  ServiceComplaintItem,
  ServiceItem,
  ServiceProviderProfile,
  ServiceReviewItem,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";
import { formatCurrency } from "@/lib/utils";

type ProviderTab =
  | "overview"
  | "services"
  | "add-service"
  | "bookings"
  | "availability"
  | "earnings"
  | "reviews"
  | "complaints"
  | "profile";

const CATEGORY_FIELDS: Record<
  ServiceCategory,
  Array<{ key: string; label: string; placeholder: string }>
> = {
  Transportation: [
    { key: "vehicleType", label: "Vehicle Type", placeholder: "4x4 Jeep / Tempo Traveller" },
    { key: "passengerCapacity", label: "Passenger Capacity", placeholder: "6" },
    { key: "pickupLocation", label: "Pickup Location", placeholder: "Varanasi Junction" },
    { key: "dropLocation", label: "Drop Location", placeholder: "Farm / Village Retreat" },
    { key: "routeInfo", label: "Distance / Route Info", placeholder: "28 km scenic highway" },
  ],
  "Local Guide": [
    { key: "languages", label: "Languages", placeholder: "English, Hindi, Bhojpuri" },
    { key: "experience", label: "Years of Experience", placeholder: "8 years" },
    { key: "tourDuration", label: "Tour Duration", placeholder: "3 hours" },
    { key: "maxGroupSize", label: "Max Group Size", placeholder: "12 guests" },
  ],
  "Food and Catering": [
    { key: "cuisineType", label: "Cuisine Type", placeholder: "Traditional Village Thali" },
    { key: "menu", label: "Menu Highlights", placeholder: "Bati Chokha, Organic Dal, Lassi" },
    { key: "dietaryType", label: "Veg / Non-Veg", placeholder: "Pure Vegetarian" },
    { key: "peopleServed", label: "People Served", placeholder: "Up to 30" },
  ],
  "Equipment Rental": [
    { key: "equipmentType", label: "Equipment Type", placeholder: "Trekking Cycles / Camping Tents" },
    { key: "quantity", label: "Available Quantity", placeholder: "10 units" },
    { key: "rentalDuration", label: "Rental Duration", placeholder: "Full Day (8 hrs)" },
    { key: "securityDeposit", label: "Security Deposit (₹, optional)", placeholder: "500" },
  ],
  "Adventure and Outdoor Activities": [
    { key: "activityType", label: "Activity Type", placeholder: "Nature Trail / River Kayaking" },
    { key: "duration", label: "Duration", placeholder: "2.5 hours" },
    { key: "ageRestrictions", label: "Age Restrictions", placeholder: "10+ years" },
    { key: "safetyRequirements", label: "Safety Requirements", placeholder: "Life jacket & shoes provided" },
  ],
  "Cultural Experiences": [
    { key: "experienceType", label: "Experience Type", placeholder: "Pottery / Folk Music / Weaving" },
    { key: "duration", label: "Session Duration", placeholder: "2 hours" },
    { key: "languages", label: "Languages", placeholder: "Hindi, English" },
    { key: "inclusions", label: "Materials Included", placeholder: "Clay, wheel & refreshments" },
  ],
  Accommodation: [
    { key: "accommodationType", label: "Accommodation Type", placeholder: "Eco Cottage / Mud House" },
    { key: "numberOfRooms", label: "Number of Rooms", placeholder: "4" },
    { key: "guestCapacity", label: "Guest Capacity", placeholder: "8" },
    { key: "facilities", label: "Facilities", placeholder: "Wi-Fi, Home-cooked meals, Parking" },
  ],
  "Other Services": [
    { key: "customServiceType", label: "Custom Service Type", placeholder: "Photography / Wellness" },
    { key: "pricingNotes", label: "Pricing Information", placeholder: "Includes equipment & edits" },
    { key: "specificDetails", label: "Service-Specific Details", placeholder: "Custom schedule available" },
  ],
};

function statusBadgeVariant(
  status: string
): "forest" | "earth" | "cream" | "default" | "outline" {
  if (["Verified", "Approved", "Confirmed", "Completed", "Resolved", "PAID"].includes(status)) {
    return "forest";
  }
  if (["Pending", "Under Review", "Draft", "Unpublished"].includes(status)) {
    return "earth";
  }
  if (["Rejected", "Suspended", "Cancelled"].includes(status)) {
    return "earth";
  }
  return "default";
}

function ServiceProviderDashboardInner() {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = (searchParams.get("tab") as ProviderTab) || "overview";

  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<ServiceProviderProfile | null>(null);
  const [stats, setStats] = useState({
    totalServices: 0,
    approvedServices: 0,
    pendingServices: 0,
    totalBookings: 0,
    pendingBookings: 0,
    confirmedBookings: 0,
    completedBookings: 0,
    cancelledBookings: 0,
    totalEarnings: 0,
  });
  const [monthlyRevenue, setMonthlyRevenue] = useState<
    Array<{ month: string; revenue: number }>
  >([]);
  const [recentBookings, setRecentBookings] = useState<ServiceBookingItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [bookings, setBookings] = useState<ServiceBookingItem[]>([]);
  const [bookingFilter, setBookingFilter] = useState("all");
  const [reviews, setReviews] = useState<ServiceReviewItem[]>([]);
  const [complaints, setComplaints] = useState<ServiceComplaintItem[]>([]);
  const [earnings, setEarnings] = useState<{
    summary: {
      totalRevenue: number;
      completedRevenue: number;
      pendingPayments: number;
      cancelledAmount: number;
    };
    monthlyRevenue: Array<{ month: string; revenue: number }>;
    transactions: Array<{
      _id: string;
      bookingCode: string;
      serviceName: string;
      category: string;
      touristName: string;
      bookingDate: string;
      totalAmount: number;
      status: string;
      paymentStatus: string;
      paymentReference?: string;
    }>;
  } | null>(null);

  // Add/Edit Service Form State
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [srvName, setSrvName] = useState("");
  const [srvCategory, setSrvCategory] =
    useState<ServiceCategory>("Transportation");
  const [srvDesc, setSrvDesc] = useState("");
  const [srvPrice, setSrvPrice] = useState("500");
  const [srvUnit, setSrvUnit] = useState("per person");
  const [srvLocation, setSrvLocation] = useState("");
  const [srvArea, setSrvArea] = useState("");
  const [srvCapacity, setSrvCapacity] = useState("6");
  const [srvAvailSummary, setSrvAvailSummary] = useState("");
  const [srvAdditional, setSrvAdditional] = useState("");
  const [srvCategoryDetails, setSrvCategoryDetails] = useState<
    Record<string, string>
  >({});
  const [srvRetainedImages, setSrvRetainedImages] = useState<string[]>([]);
  const [srvNewFiles, setSrvNewFiles] = useState<File[]>([]);
  const [srvLicenceNumber, setSrvLicenceNumber] = useState("");
  const [srvDriverPhoto, setSrvDriverPhoto] = useState<File | null>(null);
  const [srvLicenceDoc, setSrvLicenceDoc] = useState<File | null>(null);
  const [srvRcDoc, setSrvRcDoc] = useState<File | null>(null);
  const [srvInsuranceDoc, setSrvInsuranceDoc] = useState<File | null>(null);
  const [srvPricingModels, setSrvPricingModels] = useState<{
    perKm?: string;
    perHour?: string;
    perDay?: string;
    fixedRoutePrice?: string;
    driverAllowance?: string;
    additionalCharges?: string;
  }>({});
  const [srvSaving, setSrvSaving] = useState(false);

  // Availability State
  const [availServiceId, setAvailServiceId] = useState("");
  const [availState, setAvailState] = useState<ServiceAvailability | null>(null);
  const [availBlockedInput, setAvailBlockedInput] = useState("");
  const [availSlotsInput, setAvailSlotsInput] = useState("09:00 AM, 02:00 PM");
  const [availSaving, setAvailSaving] = useState(false);

  // Complaint Response State
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const dash = await serviceProviderApi.getDashboard();
      setProvider(dash.provider);
      setStats(dash.stats);
      setMonthlyRevenue(dash.monthlyRevenue);
      setRecentBookings(dash.recentBookings);

      if (dash.provider) {
        const [srvRes, bkRes, revRes, cmpRes, earnRes] = await Promise.all([
          serviceProviderApi.getMyServices(),
          serviceProviderApi.getProviderBookings(bookingFilter),
          serviceProviderApi.getProviderReviews(),
          serviceProviderApi.getProviderComplaints(),
          serviceProviderApi.getEarnings(),
        ]);
        setServices(srvRes.services);
        setBookings(bkRes.bookings);
        setReviews(revRes.reviews);
        setComplaints(cmpRes.complaints);
        setEarnings(earnRes);
        if (!availServiceId && srvRes.services.length > 0) {
          setAvailServiceId(srvRes.services[0]._id);
        }
      }
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [availServiceId, bookingFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  useEffect(() => {
    if (!availServiceId) return;
    serviceProviderApi
      .getAvailability(availServiceId)
      .then((res) => {
        setAvailState(res.availability);
        setAvailSlotsInput((res.availability.timeSlots || []).join(", "));
      })
      .catch(() => {});
  }, [availServiceId]);

  const navItems: SidebarNavItem[] = [
    {
      label: "Overview",
      href: "/dashboard/service-provider?tab=overview",
      icon: LayoutDashboard,
      exact: true,
    },
    {
      label: "My Services",
      href: "/dashboard/service-provider?tab=services",
      icon: Briefcase,
      badge: stats.totalServices || undefined,
    },
    {
      label: "Add New Service",
      href: "/dashboard/service-provider?tab=add-service",
      icon: PlusCircle,
    },
    {
      label: "Bookings",
      href: "/dashboard/service-provider?tab=bookings",
      icon: CalendarCheck,
      badge: stats.pendingBookings || undefined,
    },
    {
      label: "Availability",
      href: "/dashboard/service-provider?tab=availability",
      icon: CalendarClock,
    },
    {
      label: "Earnings",
      href: "/dashboard/service-provider?tab=earnings",
      icon: Wallet,
    },
    {
      label: "Reviews",
      href: "/dashboard/service-provider?tab=reviews",
      icon: Star,
    },
    {
      label: "Complaints",
      href: "/dashboard/service-provider?tab=complaints",
      icon: MessageSquareWarning,
      badge:
        complaints.filter((c) => c.status === "Open").length || undefined,
    },
    {
      label: "My Profile",
      href: "/dashboard/service-provider?tab=profile",
      icon: UserCog,
    },
  ];

  const resetServiceForm = () => {
    setEditingServiceId(null);
    setSrvName("");
    setSrvCategory("Transportation");
    setSrvDesc("");
    setSrvPrice("500");
    setSrvUnit("per person");
    setSrvLocation(provider?.operatingLocation || "");
    setSrvArea("");
    setSrvCapacity("6");
    setSrvAvailSummary("");
    setSrvAdditional("");
    setSrvCategoryDetails({});
    setSrvRetainedImages([]);
    setSrvNewFiles([]);
  };

  const startEditService = (s: ServiceItem) => {
    setEditingServiceId(s._id);
    setSrvName(s.serviceName);
    setSrvCategory(s.category);
    setSrvDesc(s.description);
    setSrvPrice(String(s.price));
    setSrvUnit(s.pricingUnit || "per person");
    setSrvLocation(s.operatingLocation);
    setSrvArea(s.serviceArea || "");
    setSrvCapacity(String(s.maxCapacity));
    setSrvAvailSummary(s.availabilitySummary || "");
    setSrvAdditional(s.additionalInfo || "");
    const details: Record<string, string> = {};
    for (const [k, v] of Object.entries(s.categoryDetails || {})) {
      details[k] = String(v ?? "");
    }
    setSrvCategoryDetails(details);
    setSrvRetainedImages(s.images || []);
    setSrvNewFiles([]);
    router.push("/dashboard/service-provider?tab=add-service");
  };

  const handleSaveService = async (targetStatus: "Draft" | "Pending") => {
    if (!srvName.trim() || !srvDesc.trim() || !srvLocation.trim()) {
      toast({
        title: "Missing Fields",
        description: "Service name, description, and location are required.",
        variant: "error",
      });
      return;
    }
    setSrvSaving(true);
    try {
      const fd = new FormData();
      fd.append("serviceName", srvName.trim());
      fd.append("category", srvCategory);
      fd.append("description", srvDesc.trim());
      fd.append("price", srvPrice);
      fd.append("pricingUnit", srvUnit);
      fd.append("operatingLocation", srvLocation.trim());
      fd.append("serviceArea", srvArea.trim());
      fd.append("maxCapacity", srvCapacity);
      fd.append("availabilitySummary", srvAvailSummary.trim());
      fd.append("additionalInfo", srvAdditional.trim());
      fd.append("status", targetStatus);
      const categoryPayload: Record<string, unknown> = { ...srvCategoryDetails };
      if (srvCategory === "Transportation") {
        categoryPayload.pricingModels = {
          ...(srvPricingModels.perKm ? { perKm: Number(srvPricingModels.perKm) } : {}),
          ...(srvPricingModels.perHour ? { perHour: Number(srvPricingModels.perHour) } : {}),
          ...(srvPricingModels.perDay ? { perDay: Number(srvPricingModels.perDay) } : {}),
          ...(srvPricingModels.fixedRoutePrice
            ? { fixedRoutePrice: Number(srvPricingModels.fixedRoutePrice) }
            : {}),
          ...(srvPricingModels.driverAllowance
            ? { driverAllowance: Number(srvPricingModels.driverAllowance) }
            : {}),
          ...(srvPricingModels.additionalCharges
            ? { additionalCharges: Number(srvPricingModels.additionalCharges) }
            : {}),
        };
      }
      fd.append("categoryDetails", JSON.stringify(categoryPayload));
      if (srvLicenceNumber.trim()) {
        fd.append("drivingLicenceNumber", srvLicenceNumber.trim());
      }
      if (srvDriverPhoto) fd.append("driverProfileImage", srvDriverPhoto);
      if (srvLicenceDoc) fd.append("drivingLicenceDoc", srvLicenceDoc);
      if (srvRcDoc) fd.append("vehicleRcDoc", srvRcDoc);
      if (srvInsuranceDoc) fd.append("vehicleInsuranceDoc", srvInsuranceDoc);
      if (editingServiceId) {
        fd.append("retainedImages", JSON.stringify(srvRetainedImages));
      }
      for (const f of srvNewFiles) fd.append("images", f);

      const res = editingServiceId
        ? await serviceProviderApi.updateService(editingServiceId, fd)
        : await serviceProviderApi.createService(fd);

      toast({
        title: editingServiceId ? "Service Updated" : "Service Saved",
        description: res.message,
        variant: "success",
      });
      resetServiceForm();
      await loadAll();
      router.push("/dashboard/service-provider?tab=services");
    } catch (err) {
      toast({
        title: "Failed to Save Service",
        description:
          err instanceof ApiClientError ? err.message : "Could not save service.",
        variant: "error",
      });
    } finally {
      setSrvSaving(false);
    }
  };

  const handleSaveAvailability = async () => {
    if (!availServiceId || !availState) return;
    setAvailSaving(true);
    try {
      const slots = availSlotsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await serviceProviderApi.updateAvailability(availServiceId, {
        ...availState,
        timeSlots: slots,
      });
      setAvailState(res.availability);
      toast({
        title: "Availability Saved",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Save Failed",
        description:
          err instanceof ApiClientError ? err.message : "Could not update availability.",
        variant: "error",
      });
    } finally {
      setAvailSaving(false);
    }
  };

  return (
    <DashboardShell
      portalTitle="Service Partner"
      portalSubtitle="RuralRoots Services"
      navItems={navItems}
      headerTitle="Service Provider Dashboard"
      headerSubtitle="Manage your rural services, bookings, availability, and earnings."
      headerBadge={provider?.verificationStatus || "Profile Incomplete"}
      headerActions={
        <Button asChild size="sm">
          <Link href="/dashboard/service-provider?tab=add-service">
            <PlusCircle className="h-4 w-4 mr-1.5" />
            Add Service
          </Link>
        </Button>
      }
    >
      {/* Prominent Verification Status Banner */}
      {!loading && (!provider || provider.verificationStatus !== "Verified") && (
        <div
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            provider?.verificationStatus === "Rejected" ||
            provider?.verificationStatus === "Suspended"
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-semibold">
                {!provider
                  ? "Complete your Service Provider profile to start listing services."
                  : provider.verificationStatus === "Pending"
                  ? "Account Verification Pending"
                  : `Account ${provider.verificationStatus}`}
              </p>
              <p className="opacity-85 mt-0.5">
                {!provider
                  ? "Fill out your business details and operating location in Profile Settings."
                  : provider.verificationStatus === "Pending"
                  ? "You can create service drafts now. Submitting services for public approval requires admin verification."
                  : provider.rejectionReason ||
                    "Please review admin feedback and update your profile."}
              </p>
              {provider?.requestedInfoNote && (
                <p className="mt-1 font-medium">
                  Admin Note: {provider.requestedInfoNote}
                </p>
              )}
            </div>
          </div>
          {!provider && (
            <Button
              size="sm"
              onClick={() =>
                router.push("/dashboard/service-provider?tab=profile")
              }
            >
              Complete Profile
            </Button>
          )}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              label="Total Services"
              value={stats.totalServices}
              helper={`${stats.approvedServices} approved · ${stats.pendingServices} pending`}
              icon={Briefcase}
            />
            <StatsCard
              label="Total Bookings"
              value={stats.totalBookings}
              helper={`${stats.pendingBookings} pending requests`}
              icon={CalendarCheck}
            />
            <StatsCard
              label="Completed Bookings"
              value={stats.completedBookings}
              helper={`${stats.confirmedBookings} confirmed`}
              icon={CheckCircle2}
            />
            <StatsCard
              label="Total Earnings (Simulated)"
              value={formatCurrency(stats.totalEarnings)}
              helper="Demo Mode revenue"
              icon={Wallet}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E6DFD1] p-5 space-y-4">
              <h2 className="font-serif font-bold text-lg text-[#1B4332]">
                Monthly Revenue Overview
              </h2>
              {monthlyRevenue.length === 0 ? (
                <p className="text-sm text-[#6B7280] py-12 text-center">
                  Revenue analytics will appear once bookings are confirmed or completed.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFECE3" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar
                        dataKey="revenue"
                        fill="#1B4332"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E6DFD1] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-lg text-[#1B4332]">
                  Recent Booking Activity
                </h2>
                <Link
                  href="/dashboard/service-provider?tab=bookings"
                  className="text-xs font-semibold text-[#1B4332] hover:underline"
                >
                  View all
                </Link>
              </div>
              {recentBookings.length === 0 ? (
                <p className="text-sm text-[#6B7280] py-10 text-center">
                  No service bookings yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {recentBookings.slice(0, 5).map((b) => (
                    <div
                      key={b._id}
                      className="rounded-xl bg-[#FAF8F2] border border-[#EFECE3] p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1B4332] truncate">
                          {typeof b.serviceId === "object"
                            ? b.serviceId.serviceName
                            : "Service"}
                        </p>
                        <p className="text-[#6B7280]">
                          {b.bookingDate} · {b.guestsOrQuantity} guest(s)
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <Badge variant={statusBadgeVariant(b.status)}>
                          {b.status}
                        </Badge>
                        <p className="font-semibold text-[#1B4332]">
                          {formatCurrency(b.totalAmount)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY SERVICES */}
      {activeTab === "services" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif font-bold text-xl text-[#1B4332]">
              My Services ({services.length})
            </h2>
            <Button
              size="sm"
              onClick={() => {
                resetServiceForm();
                router.push("/dashboard/service-provider?tab=add-service");
              }}
            >
              <PlusCircle className="h-4 w-4 mr-1.5" />
              Add New Service
            </Button>
          </div>

          {services.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center space-y-3">
              <p className="text-sm text-[#6B7280]">
                You haven&apos;t created any services yet.
              </p>
              <Button
                onClick={() =>
                  router.push("/dashboard/service-provider?tab=add-service")
                }
              >
                Create Your First Service
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {services.map((s) => (
                <div
                  key={s._id}
                  className="rounded-2xl bg-white border border-[#E6DFD1] p-5 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A47148]">
                          {s.category}
                        </span>
                        <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                          {s.serviceName}
                        </h3>
                      </div>
                      <Badge variant={statusBadgeVariant(s.status)}>
                        {s.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#4B5563] line-clamp-2">
                      {s.description}
                    </p>
                    <p className="text-xs font-medium text-[#1B4332]">
                      {formatCurrency(s.price)} {s.pricingUnit} ·{" "}
                      {s.operatingLocation} · Max {s.maxCapacity}
                    </p>
                    {s.rejectionReason && (
                      <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-800">
                        <strong>Admin Feedback:</strong> {s.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EFECE3]">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditService(s)}
                    >
                      <Edit3 className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/services/${s._id}`}>
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        Preview
                      </Link>
                    </Button>
                    {(s.status === "Draft" || s.status === "Rejected") && (
                      <Button
                        size="sm"
                        disabled={provider?.verificationStatus !== "Verified"}
                        onClick={async () => {
                          try {
                            await serviceProviderApi.submitService(s._id);
                            toast({
                              title: "Submitted",
                              description: "Service submitted for approval.",
                              variant: "success",
                            });
                            loadAll();
                          } catch (err) {
                            toast({
                              title: "Cannot Submit",
                              description:
                                err instanceof ApiClientError
                                  ? err.message
                                  : "Verification required.",
                              variant: "error",
                            });
                          }
                        }}
                      >
                        <Send className="h-3.5 w-3.5 mr-1" />
                        Submit
                      </Button>
                    )}
                    {(s.status === "Approved" || s.status === "Unpublished") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await serviceProviderApi.togglePublish(s._id);
                          loadAll();
                        }}
                      >
                        {s.status === "Approved" ? "Unpublish" : "Publish"}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600 border-red-200 hover:bg-red-50"
                      onClick={async () => {
                        await serviceProviderApi.deleteService(s._id);
                        toast({
                          title: "Deleted",
                          description: "Service deleted.",
                          variant: "info",
                        });
                        loadAll();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ADD / EDIT SERVICE */}
      {activeTab === "add-service" && (
        <div className="rounded-2xl bg-white border border-[#E6DFD1] p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif font-bold text-xl text-[#1B4332]">
              {editingServiceId ? "Edit Service" : "Add New Service"}
            </h2>
            {editingServiceId && (
              <Button size="sm" variant="outline" onClick={resetServiceForm}>
                Cancel Edit
              </Button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Service Name *
              </label>
              <Input
                value={srvName}
                onChange={(e) => setSrvName(e.target.value)}
                placeholder="4x4 Village Safari & Estate Transfer"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Category *
              </label>
              <select
                value={srvCategory}
                onChange={(e) => {
                  setSrvCategory(e.target.value as ServiceCategory);
                  setSrvCategoryDetails({});
                }}
                className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Price (₹) *
              </label>
              <Input
                type="number"
                min={0}
                value={srvPrice}
                onChange={(e) => setSrvPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Pricing Unit *
              </label>
              <select
                value={srvUnit}
                onChange={(e) => setSrvUnit(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm"
              >
                <option value="per person">per person</option>
                <option value="per trip">per trip</option>
                <option value="per hour">per hour</option>
                <option value="per day">per day</option>
                <option value="per group">per group</option>
                <option value="per night">per night</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Operating Location *
              </label>
              <Input
                value={srvLocation}
                onChange={(e) => setSrvLocation(e.target.value)}
                placeholder="Varanasi, Uttar Pradesh"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Service Area / Radius
              </label>
              <Input
                value={srvArea}
                onChange={(e) => setSrvArea(e.target.value)}
                placeholder="Within 30 km of Varanasi"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Maximum Capacity *
              </label>
              <Input
                type="number"
                min={1}
                value={srvCapacity}
                onChange={(e) => setSrvCapacity(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Availability Summary
              </label>
              <Input
                value={srvAvailSummary}
                onChange={(e) => setSrvAvailSummary(e.target.value)}
                placeholder="Daily 7 AM - 7 PM"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1B4332] mb-1">
              Description *
            </label>
            <textarea
              rows={3}
              value={srvDesc}
              onChange={(e) => setSrvDesc(e.target.value)}
              placeholder="Describe what travelers will experience..."
              className="w-full rounded-xl border border-[#E6DFD1] p-3 text-sm"
            />
          </div>

          {/* Dynamic Category-Specific Fields */}
          {srvCategory === "Transportation" ? (
            <div className="rounded-2xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                Car Driver / Taxi Service Details
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Transportation Service Type
                  </label>
                  <select
                    value={srvCategoryDetails.serviceType || "Taxi Service"}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, serviceType: e.target.value }))
                    }
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-xs"
                  >
                    {TRANSPORTATION_SERVICE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Driver Name
                  </label>
                  <Input
                    value={srvCategoryDetails.driverName || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, driverName: e.target.value }))
                    }
                    placeholder="Suresh Yadav"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Driving Experience
                  </label>
                  <Input
                    value={srvCategoryDetails.drivingExperience || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, drivingExperience: e.target.value }))
                    }
                    placeholder="8 years"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Driving Licence Number (Private - Admin Only)
                  </label>
                  <Input
                    value={srvLicenceNumber}
                    onChange={(e) => setSrvLicenceNumber(e.target.value)}
                    placeholder="UP65 20180012345"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Vehicle Type
                  </label>
                  <select
                    value={srvCategoryDetails.vehicleType || "Sedan"}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, vehicleType: e.target.value }))
                    }
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-xs"
                  >
                    {VEHICLE_TYPES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Vehicle Brand &amp; Model
                  </label>
                  <Input
                    value={srvCategoryDetails.vehicleModel || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, vehicleModel: e.target.value }))
                    }
                    placeholder="Toyota Innova Crysta"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Vehicle Registration Number
                  </label>
                  <Input
                    value={srvCategoryDetails.vehicleRegistrationNumber || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({
                        ...p,
                        vehicleRegistrationNumber: e.target.value,
                      }))
                    }
                    placeholder="UP65 AB 1234"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    AC / Non-AC
                  </label>
                  <select
                    value={srvCategoryDetails.acType || "AC"}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, acType: e.target.value }))
                    }
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-xs"
                  >
                    <option value="AC">AC</option>
                    <option value="Non-AC">Non-AC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Trip Type Supported
                  </label>
                  <select
                    value={srvCategoryDetails.tripScope || "Both"}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, tripScope: e.target.value }))
                    }
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-xs"
                  >
                    <option value="One-Way">One-Way</option>
                    <option value="Round Trip">Round Trip</option>
                    <option value="Both">One-Way &amp; Round Trip</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Pickup Location
                  </label>
                  <Input
                    value={srvCategoryDetails.pickupLocation || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, pickupLocation: e.target.value }))
                    }
                    placeholder="Varanasi Junction / Airport"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Available Routes
                  </label>
                  <Input
                    value={srvCategoryDetails.availableRoutes || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, availableRoutes: e.target.value }))
                    }
                    placeholder="Varanasi - Sarnath - Bhadohi"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Max Travel Distance (km)
                  </label>
                  <Input
                    value={srvCategoryDetails.maxTravelDistance || ""}
                    onChange={(e) =>
                      setSrvCategoryDetails((p) => ({ ...p, maxTravelDistance: e.target.value }))
                    }
                    placeholder="250"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6DFD1] space-y-2">
                <p className="text-xs font-semibold text-[#1B4332]">
                  Supported Pricing Models (enter applicable rates in ₹)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <Input
                    type="number"
                    placeholder="Per KM (₹)"
                    value={srvPricingModels.perKm || ""}
                    onChange={(e) =>
                      setSrvPricingModels((p) => ({ ...p, perKm: e.target.value }))
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Per Hour (₹)"
                    value={srvPricingModels.perHour || ""}
                    onChange={(e) =>
                      setSrvPricingModels((p) => ({ ...p, perHour: e.target.value }))
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Per Day (₹)"
                    value={srvPricingModels.perDay || ""}
                    onChange={(e) =>
                      setSrvPricingModels((p) => ({ ...p, perDay: e.target.value }))
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Fixed Route Price (₹)"
                    value={srvPricingModels.fixedRoutePrice || ""}
                    onChange={(e) =>
                      setSrvPricingModels((p) => ({ ...p, fixedRoutePrice: e.target.value }))
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Driver Allowance (₹)"
                    value={srvPricingModels.driverAllowance || ""}
                    onChange={(e) =>
                      setSrvPricingModels((p) => ({ ...p, driverAllowance: e.target.value }))
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Additional Charges (₹)"
                    value={srvPricingModels.additionalCharges || ""}
                    onChange={(e) =>
                      setSrvPricingModels((p) => ({ ...p, additionalCharges: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6DFD1] grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Driver Profile Image
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setSrvDriverPhoto(e.target.files?.[0] || null)}
                    className="block w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Driving Licence Document (Private)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setSrvLicenceDoc(e.target.files?.[0] || null)}
                    className="block w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Vehicle RC Document (Private)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setSrvRcDoc(e.target.files?.[0] || null)}
                    className="block w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Vehicle Insurance Document (Private)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setSrvInsuranceDoc(e.target.files?.[0] || null)}
                    className="block w-full text-xs"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                {srvCategory} Details
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {CATEGORY_FIELDS[srvCategory].map((f) => (
                  <div key={f.key}>
                    <label className="block text-xs font-medium text-[#1B4332] mb-1">
                      {f.label}
                    </label>
                    <Input
                      value={srvCategoryDetails[f.key] || ""}
                      onChange={(e) =>
                        setSrvCategoryDetails((prev) => ({
                          ...prev,
                          [f.key]: e.target.value,
                        }))
                      }
                      placeholder={f.placeholder}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1B4332] mb-1">
              Additional Information
            </label>
            <Input
              value={srvAdditional}
              onChange={(e) => setSrvAdditional(e.target.value)}
              placeholder="Inclusions, cancellation note, or special instructions"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1B4332] mb-1">
              Service Images (up to 6)
            </label>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                setSrvNewFiles(Array.from(e.target.files || []).slice(0, 6))
              }
              className="block w-full text-xs text-[#4B5563] file:mr-3 file:py-2 file:px-3 file:rounded-full file:border-0 file:bg-[#D8F3DC] file:text-[#1B4332] file:font-semibold"
            />
            {srvRetainedImages.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {srvRetainedImages.map((url) => (
                  <div key={url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt="Service"
                      className="h-16 w-20 object-cover rounded-lg border border-[#E6DFD1]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSrvRetainedImages((prev) =>
                          prev.filter((u) => u !== url)
                        )
                      }
                      className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={srvSaving}
              onClick={() => handleSaveService("Draft")}
            >
              Save as Draft
            </Button>
            <Button
              type="button"
              disabled={
                srvSaving || provider?.verificationStatus !== "Verified"
              }
              onClick={() => handleSaveService("Pending")}
            >
              {srvSaving ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <Send className="h-4 w-4 mr-1.5" />
              )}
              Submit for Approval
            </Button>
          </div>
        </div>
      )}

      {/* TAB 4: BOOKINGS */}
      {activeTab === "bookings" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif font-bold text-xl text-[#1B4332]">
              Service Bookings
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {["all", "Pending", "Confirmed", "Rejected", "Cancelled", "Completed"].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setBookingFilter(st)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                      bookingFilter === st
                        ? "bg-[#1B4332] text-white border-[#1B4332]"
                        : "bg-white text-[#4B5563] border-[#E6DFD1]"
                    }`}
                  >
                    {st === "all" ? "All Bookings" : st}
                  </button>
                )
              )}
            </div>
          </div>

          {bookings.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center text-sm text-[#6B7280]">
              No bookings found for this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b._id}
                  className="rounded-2xl bg-white border border-[#E6DFD1] p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#A47148]">
                        {b.bookingCode}
                      </span>
                      <Badge variant={statusBadgeVariant(b.status)}>
                        {b.status}
                      </Badge>
                      <Badge variant={statusBadgeVariant(b.paymentStatus)}>
                        {b.paymentStatus}
                      </Badge>
                    </div>
                    <p className="font-semibold text-[#1B4332]">
                      {typeof b.serviceId === "object"
                        ? b.serviceId.serviceName
                        : "Service"}
                    </p>
                    <p className="text-xs text-[#4B5563]">
                      Tourist:{" "}
                      {typeof b.touristId === "object"
                        ? `${b.touristId.name} (${b.touristId.phone || b.touristId.email || ""})`
                        : "Tourist"}{" "}
                      · Date: {b.bookingDate} ({b.timeSlot}) · Qty:{" "}
                      {b.guestsOrQuantity}
                    </p>
                    {b.tripDetails && (
                      <p className="text-xs text-[#1B4332] font-medium">
                        Route: {b.tripDetails.pickupLocation || "—"} →{" "}
                        {b.tripDetails.dropLocation || "—"} ({b.tripDetails.tripType || "One-Way"}
                        {b.tripDetails.estimatedDistanceKm
                          ? ` · ${b.tripDetails.estimatedDistanceKm} km`
                          : ""}
                        )
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#1B4332] mr-2">
                      {formatCurrency(b.totalAmount)}
                    </span>
                    {b.status === "Pending" && (
                      <>
                        <Button
                          size="sm"
                          disabled={provider?.verificationStatus === "Suspended"}
                          onClick={async () => {
                            await serviceProviderApi.updateBookingStatus(
                              b._id,
                              "Confirmed"
                            );
                            loadAll();
                          }}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 border-red-200"
                          onClick={async () => {
                            const reason = window.prompt(
                              "Enter rejection reason:"
                            );
                            if (!reason) return;
                            await serviceProviderApi.updateBookingStatus(
                              b._id,
                              "Rejected",
                              reason
                            );
                            loadAll();
                          }}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" />
                          Reject
                        </Button>
                      </>
                    )}
                    {b.status === "Confirmed" && (
                      <Button
                        size="sm"
                        onClick={async () => {
                          await serviceProviderApi.updateBookingStatus(
                            b._id,
                            "Completed"
                          );
                          loadAll();
                        }}
                      >
                        Mark Completed
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: AVAILABILITY */}
      {activeTab === "availability" && (
        <div className="rounded-2xl bg-white border border-[#E6DFD1] p-6 space-y-5">
          <h2 className="font-serif font-bold text-xl text-[#1B4332]">
            Service Availability Management
          </h2>
          {services.length === 0 ? (
            <p className="text-sm text-[#6B7280]">
              Create a service first to configure its availability.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Select Service
                </label>
                <select
                  value={availServiceId}
                  onChange={(e) => setAvailServiceId(e.target.value)}
                  className="w-full max-w-md h-10 rounded-xl border border-[#E6DFD1] px-3 text-sm"
                >
                  {services.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.serviceName} ({s.category})
                    </option>
                  ))}
                </select>
              </div>

              {availState && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1B4332] mb-1.5">
                      Available Weekdays
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                        (day, idx) => {
                          const active =
                            availState.availableWeekdays.includes(idx);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() =>
                                setAvailState((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        availableWeekdays: active
                                          ? prev.availableWeekdays.filter(
                                              (d) => d !== idx
                                            )
                                          : [...prev.availableWeekdays, idx],
                                      }
                                    : prev
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                                active
                                  ? "bg-[#1B4332] text-white border-[#1B4332]"
                                  : "bg-[#FAF8F2] text-[#4B5563] border-[#E6DFD1]"
                              }`}
                            >
                              {day}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1B4332] mb-1">
                        Working Start
                      </label>
                      <Input
                        type="time"
                        value={availState.workingHours.start}
                        onChange={(e) =>
                          setAvailState({
                            ...availState,
                            workingHours: {
                              ...availState.workingHours,
                              start: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1B4332] mb-1">
                        Working End
                      </label>
                      <Input
                        type="time"
                        value={availState.workingHours.end}
                        onChange={(e) =>
                          setAvailState({
                            ...availState,
                            workingHours: {
                              ...availState.workingHours,
                              end: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1B4332] mb-1">
                        Max Daily Capacity
                      </label>
                      <Input
                        type="number"
                        min={1}
                        value={availState.maxDailyCapacity}
                        onChange={(e) =>
                          setAvailState({
                            ...availState,
                            maxDailyCapacity: Number(e.target.value) || 1,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1B4332] mb-1">
                        Max Per Slot
                      </label>
                      <Input
                        type="number"
                        min={1}
                        value={availState.maxBookingsPerSlot}
                        onChange={(e) =>
                          setAvailState({
                            ...availState,
                            maxBookingsPerSlot: Number(e.target.value) || 1,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1B4332] mb-1">
                        Time Slots (comma-separated)
                      </label>
                      <Input
                        value={availSlotsInput}
                        onChange={(e) => setAvailSlotsInput(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1B4332] mb-1">
                        Block / Mark Unavailable Date
                      </label>
                      <div className="flex gap-2">
                        <Input
                          type="date"
                          value={availBlockedInput}
                          onChange={(e) => setAvailBlockedInput(e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            if (!availBlockedInput) return;
                            if (
                              !availState.unavailableDates.includes(
                                availBlockedInput
                              )
                            ) {
                              setAvailState({
                                ...availState,
                                unavailableDates: [
                                  ...availState.unavailableDates,
                                  availBlockedInput,
                                ],
                              });
                            }
                            setAvailBlockedInput("");
                          }}
                        >
                          Block Date
                        </Button>
                      </div>
                    </div>
                  </div>

                  {availState.unavailableDates.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {availState.unavailableDates.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-xs text-red-700"
                        >
                          {d}
                          <button
                            type="button"
                            onClick={() =>
                              setAvailState({
                                ...availState,
                                unavailableDates:
                                  availState.unavailableDates.filter(
                                    (x) => x !== d
                                  ),
                              })
                            }
                            className="font-bold cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <Button
                    disabled={availSaving}
                    onClick={handleSaveAvailability}
                  >
                    {availSaving ? "Saving..." : "Save Availability Settings"}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 6: EARNINGS */}
      {activeTab === "earnings" && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#F8F5EC] border border-[#E6DFD1] px-4 py-2.5 text-xs text-[#A47148] font-medium">
            SIMULATED REVENUE (DEMO MODE) — No real financial transactions are processed.
          </div>
          {earnings && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatsCard
                  label="Total Revenue (Simulated)"
                  value={formatCurrency(earnings.summary.totalRevenue)}
                  icon={Wallet}
                />
                <StatsCard
                  label="Completed Revenue"
                  value={formatCurrency(earnings.summary.completedRevenue)}
                  icon={CheckCircle2}
                />
                <StatsCard
                  label="Pending Payments"
                  value={formatCurrency(earnings.summary.pendingPayments)}
                  icon={Clock}
                />
                <StatsCard
                  label="Cancelled Amount"
                  value={formatCurrency(earnings.summary.cancelledAmount)}
                  icon={Ban}
                />
              </div>

              <div className="rounded-2xl bg-white border border-[#E6DFD1] p-5 overflow-x-auto">
                <h3 className="font-serif font-bold text-lg text-[#1B4332] mb-4">
                  Booking-Wise Revenue &amp; Transactions
                </h3>
                {earnings.transactions.length === 0 ? (
                  <p className="text-sm text-[#6B7280] py-8 text-center">
                    No transactions recorded yet.
                  </p>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="border-b border-[#EFECE3] text-[#6B7280]">
                      <tr>
                        <th className="py-2 pr-3">Booking</th>
                        <th className="py-2 pr-3">Service</th>
                        <th className="py-2 pr-3">Tourist</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Booking Status</th>
                        <th className="py-2">Payment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EFE4]">
                      {earnings.transactions.map((t) => (
                        <tr key={t._id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold text-[#1B4332]">
                            {t.bookingCode}
                          </td>
                          <td className="py-2.5 pr-3">{t.serviceName}</td>
                          <td className="py-2.5 pr-3">{t.touristName}</td>
                          <td className="py-2.5 pr-3">{t.bookingDate}</td>
                          <td className="py-2.5 pr-3 font-semibold">
                            {formatCurrency(t.totalAmount)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge variant={statusBadgeVariant(t.status)}>
                              {t.status}
                            </Badge>
                          </td>
                          <td className="py-2.5">
                            <Badge variant={statusBadgeVariant(t.paymentStatus)}>
                              {t.paymentStatus}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 7: REVIEWS */}
      {activeTab === "reviews" && (
        <div className="rounded-2xl bg-white border border-[#E6DFD1] p-6 space-y-4">
          <h2 className="font-serif font-bold text-xl text-[#1B4332]">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No customer reviews yet.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div
                  key={r._id}
                  className="rounded-xl bg-[#FAF8F2] border border-[#EFECE3] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-[#1B4332]">
                      {typeof r.serviceId === "object"
                        ? r.serviceId.serviceName
                        : "Service"}
                    </p>
                    <span className="text-xs font-bold text-amber-600">
                      {"★".repeat(r.rating)} ({r.rating}/5)
                    </span>
                  </div>
                  <p className="text-xs text-[#374151]">{r.comment}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    By{" "}
                    {typeof r.touristId === "object"
                      ? r.touristId.name
                      : "Tourist"}{" "}
                    · {new Date(r.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: COMPLAINTS */}
      {activeTab === "complaints" && (
        <div className="rounded-2xl bg-white border border-[#E6DFD1] p-6 space-y-4">
          <h2 className="font-serif font-bold text-xl text-[#1B4332]">
            Complaints ({complaints.length})
          </h2>
          {complaints.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No complaints received.</p>
          ) : (
            <div className="space-y-3">
              {complaints.map((c) => (
                <div
                  key={c._id}
                  className="rounded-xl bg-[#FAF8F2] border border-[#EFECE3] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-[#1B4332]">
                      {c.subject}
                    </p>
                    <Badge variant={statusBadgeVariant(c.status)}>
                      {c.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#374151]">{c.description}</p>
                  {c.providerResponse && (
                    <p className="text-xs text-[#1B4332] bg-white rounded-lg p-2 border border-[#E6DFD1]">
                      <strong>Your Response:</strong> {c.providerResponse}
                    </p>
                  )}
                  {c.adminNote && (
                    <p className="text-xs text-[#A47148]">
                      <strong>Admin Note:</strong> {c.adminNote}
                    </p>
                  )}
                  {!c.providerResponse && (
                    <div className="flex gap-2 pt-1">
                      <Input
                        value={replyText[c._id] || ""}
                        onChange={(e) =>
                          setReplyText((prev) => ({
                            ...prev,
                            [c._id]: e.target.value,
                          }))
                        }
                        placeholder="Write a response..."
                        className="h-8 text-xs"
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          const text = replyText[c._id];
                          if (!text?.trim()) return;
                          await serviceProviderApi.respondComplaint(
                            c._id,
                            text
                          );
                          toast({
                            title: "Response Sent",
                            variant: "success",
                          });
                          loadAll();
                        }}
                      >
                        Respond
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 9: MY PROFILE */}
      {activeTab === "profile" && (
        <ServiceProviderProfileSection onProfileUpdated={loadAll} />
      )}
    </DashboardShell>
  );
}

export default function ServiceProviderDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["service_provider"]}>
      <Suspense fallback={null}>
        <ServiceProviderDashboardInner />
      </Suspense>
    </ProtectedRoute>
  );
}
