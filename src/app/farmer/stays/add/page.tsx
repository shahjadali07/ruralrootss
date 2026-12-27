"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BedDouble, Check, Loader2, Lock, Sparkles } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { FARMER_NAV_ITEMS } from "@/components/farmer/farmerNav";
import { ImageUploadField } from "@/components/farmer/ImageUploadField";
import { DashboardSkeleton } from "@/components/common/SkeletonCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import { farmerApi, FarmRecord } from "@/lib/api/farmerApi";
import {
  experienceApi,
  RuralExperienceRecord,
} from "@/lib/api/experienceApi";
import {
  STAY_AMENITY_OPTIONS,
  STAY_TYPE_OPTIONS,
  stayApi,
  StayType,
} from "@/lib/api/stayApi";
import { cn } from "@/lib/utils";

function AddStayFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [hostExperiences, setHostExperiences] = useState<
    RuralExperienceRecord[]
  >([]);
  const [completeExpCount, setCompleteExpCount] = useState(0);
  const [canRegisterStay, setCanRegisterStay] = useState(false);
  const [selectedExpIds, setSelectedExpIds] = useState<string[]>([]);

  const [stayName, setStayName] = useState("");
  const [farmId, setFarmId] = useState("");
  const [stayType, setStayType] = useState<StayType>("Cottage");
  const [description, setDescription] = useState("");
  const [totalRooms, setTotalRooms] = useState("1");
  const [maxGuests, setMaxGuests] = useState("2");
  const [pricePerNight, setPricePerNight] = useState("");
  const [amenities, setAmenities] = useState<string[]>([
    "Wi-Fi",
    "Organic Meals",
  ]);
  const [checkInTime, setCheckInTime] = useState("12:00 PM");
  const [checkOutTime, setCheckOutTime] = useState("11:00 AM");
  const [isAvailable, setIsAvailable] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const [farmsRes, expRes] = await Promise.all([
          farmerApi.getMyFarms(),
          experienceApi.getMyExperiences().catch(() => ({
            experiences: [] as RuralExperienceRecord[],
            completeCount: 0,
            canRegisterStay: false,
          })),
        ]);
        if (!active) return;
        const ownedFarms = farmsRes.farms || [];
        setFarms(ownedFarms);
        setHostExperiences(expRes.experiences || []);
        setCompleteExpCount(expRes.completeCount || 0);
        setCanRegisterStay(Boolean(expRes.canRegisterStay));
        if (!editId && ownedFarms[0]) {
          setFarmId(ownedFarms[0]._id);
        }
        if (!editId && (expRes.experiences || []).length >= 2) {
          setSelectedExpIds(
            (expRes.experiences || []).slice(0, 2).map((ex) => ex._id)
          );
        }

        if (editId) {
          const stayRes = await stayApi.getStayById(editId);
          if (!active) return;
          const s = stayRes.stay;
          setStayName(s.stayName);
          setFarmId(
            typeof s.farmId === "object" ? s.farmId._id : String(s.farmId)
          );
          setStayType(s.stayType);
          setDescription(s.description);
          setTotalRooms(String(s.totalRooms));
          setMaxGuests(String(s.maxGuests));
          setPricePerNight(String(s.pricePerNight));
          setAmenities(s.amenities || []);
          setCheckInTime(s.checkInTime || "12:00 PM");
          setCheckOutTime(s.checkOutTime || "11:00 AM");
          setIsAvailable(Boolean(s.isAvailable));
          setExistingImages(s.images || []);
          setSelectedExpIds(
            (s.experiences || []).map((ex) =>
              typeof ex === "object" ? ex._id : String(ex)
            )
          );
        }
      } catch (err) {
        if (!active) return;
        toast({
          title: "Could Not Load Stay Details",
          description:
            err instanceof ApiClientError
              ? err.message
              : "Please ensure you have at least one registered farm.",
          variant: "error",
        });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, [editId, toast]);

  const toggleAmenity = (amenity: string) => {
    setAmenities((prev) =>
      prev.includes(amenity)
        ? prev.filter((item) => item !== amenity)
        : [...prev, amenity]
    );
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (stayName.trim().length < 2) {
      next.stayName = "Stay name must be at least 2 characters.";
    }
    if (!farmId) {
      next.farmId = "Please select one of your registered farms.";
    }
    if (description.trim().length < 10) {
      next.description = "Description must be at least 10 characters.";
    }
    if (!totalRooms || Number(totalRooms) < 1) {
      next.totalRooms = "Total rooms must be at least 1.";
    }
    if (!maxGuests || Number(maxGuests) < 1) {
      next.maxGuests = "Maximum guest capacity must be at least 1.";
    }
    if (pricePerNight === "" || Number(pricePerNight) < 0) {
      next.pricePerNight = "Enter a valid nightly price.";
    }
    if (!checkInTime.trim()) next.checkInTime = "Check-in time is required.";
    if (!checkOutTime.trim()) next.checkOutTime = "Check-out time is required.";
    if (selectedExpIds.length < 2) {
      next.experiences =
        "Please select at least 2 rural experiences for this Farm Stay.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const toggleExperience = (id: string) => {
    setSelectedExpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const formData = new FormData();
    formData.append("stayName", stayName.trim());
    formData.append("farmId", farmId);
    formData.append("stayType", stayType);
    formData.append("description", description.trim());
    formData.append("totalRooms", String(Math.floor(Number(totalRooms))));
    formData.append("maxGuests", String(Math.floor(Number(maxGuests))));
    formData.append("pricePerNight", String(Number(pricePerNight)));
    formData.append("amenities", JSON.stringify(amenities));
    formData.append("checkInTime", checkInTime.trim());
    formData.append("checkOutTime", checkOutTime.trim());
    formData.append("isAvailable", String(isAvailable));
    formData.append("experiences", JSON.stringify(selectedExpIds));

    if (editId) {
      formData.append("retainedImages", JSON.stringify(existingImages));
    }
    for (const file of files) {
      formData.append("images", file);
    }

    setSubmitting(true);
    try {
      if (editId) {
        await stayApi.updateStay(editId, formData);
        toast({
          title: "Farm Stay Updated",
          description: "Your accommodation details have been saved.",
        });
      } else {
        await stayApi.createStay(formData);
        toast({
          title: "Farm Stay Created",
          description: "Your accommodation has been added to your farm.",
        });
      }
      router.push("/farmer/stays");
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Could not save farm stay.";
      if (err instanceof ApiClientError && err.errors) {
        setErrors((prev) => ({ ...prev, ...err.errors }));
      }
      toast({
        title: "Submission Failed",
        description: msg,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      portalTitle="Farmer Portal"
      portalSubtitle={user?.email || "Farmer"}
      navItems={FARMER_NAV_ITEMS}
      headerBadge={editId ? "Edit Farm Stay" : "New Farm Stay"}
      headerTitle={editId ? "Update Farm Stay" : "Add a Farm Stay"}
      headerSubtitle="List cottages, farmhouses, tents, mud houses, or guest rooms for overnight travelers."
      headerActions={
        <Button asChild size="sm" variant="outline">
          <Link href="/farmer/stays">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Stays</span>
          </Link>
        </Button>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : !editId && !canRegisterStay ? (
        <div className="rounded-3xl bg-white p-8 border border-amber-200 max-w-2xl space-y-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-xl font-bold text-[#1B4332]">
                  Rural Experiences: {completeExpCount}/2
                </h2>
                <Badge variant="cream">Locked</Badge>
              </div>
              <p className="text-xs text-[#A47148] font-medium">
                Minimum 2 rural experiences required before Farm Stay registration
              </p>
            </div>
          </div>
          <p className="text-sm text-[#52606D] leading-relaxed">
            To register a Farm Stay, you must first create at least two rural
            experiences. These experiences help tourists understand what they
            can explore and enjoy during their stay.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild>
              <Link href="/farmer/experiences">
                <Sparkles className="h-4 w-4 mr-1.5" />
                Add Rural Experience
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/farmer/stays">Back to Manage Stays</Link>
            </Button>
          </div>
        </div>
      ) : farms.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 border border-[#1B4332]/10 text-center space-y-4">
          <h2 className="font-serif text-2xl font-bold text-[#1B4332]">
            Register a Farm First
          </h2>
          <p className="text-sm text-[#1F2937]/70 max-w-md mx-auto">
            You need at least one registered farm before you can add
            accommodation stays.
          </p>
          <Button asChild>
            <Link href="/farmer/farms/add">Register Your Farm</Link>
          </Button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl bg-white p-6 sm:p-8 border border-[#1B4332]/10 shadow-sm space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Stay Name *
              </label>
              <Input
                value={stayName}
                onChange={(e) => setStayName(e.target.value)}
                placeholder="e.g. Canopy Coffee Cottage"
                disabled={submitting}
              />
              {errors.stayName && (
                <p className="text-xs text-red-600 mt-1">{errors.stayName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Select Registered Farm *
              </label>
              <select
                value={farmId}
                onChange={(e) => setFarmId(e.target.value)}
                disabled={submitting}
                className="h-11 w-full rounded-2xl border border-[#1B4332]/15 bg-[#F8F5EC] px-4 text-sm text-[#1F2937]"
              >
                {farms.map((farm) => (
                  <option key={farm._id} value={farm._id}>
                    {farm.farmName} ({farm.location.district})
                  </option>
                ))}
              </select>
              {errors.farmId && (
                <p className="text-xs text-red-600 mt-1">{errors.farmId}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Stay Type *
              </label>
              <select
                value={stayType}
                onChange={(e) => setStayType(e.target.value as StayType)}
                disabled={submitting}
                className="h-11 w-full rounded-2xl border border-[#1B4332]/15 bg-[#F8F5EC] px-4 text-sm text-[#1F2937]"
              >
                {STAY_TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Description *
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                placeholder="Describe the stay, views, bedding, dining experience, and surroundings..."
                className="w-full rounded-2xl border border-[#1B4332]/15 bg-[#F8F5EC] p-4 text-sm text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#52B788]"
              />
              {errors.description && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.description}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Total Rooms *
              </label>
              <Input
                type="number"
                min={1}
                value={totalRooms}
                onChange={(e) => setTotalRooms(e.target.value)}
                disabled={submitting}
              />
              {errors.totalRooms && (
                <p className="text-xs text-red-600 mt-1">{errors.totalRooms}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Maximum Guest Capacity *
              </label>
              <Input
                type="number"
                min={1}
                value={maxGuests}
                onChange={(e) => setMaxGuests(e.target.value)}
                disabled={submitting}
              />
              {errors.maxGuests && (
                <p className="text-xs text-red-600 mt-1">{errors.maxGuests}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Price Per Night (INR) *
              </label>
              <Input
                type="number"
                min={0}
                value={pricePerNight}
                onChange={(e) => setPricePerNight(e.target.value)}
                placeholder="2500"
                disabled={submitting}
              />
              {errors.pricePerNight && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.pricePerNight}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Availability Status
              </label>
              <select
                value={isAvailable ? "true" : "false"}
                onChange={(e) => setIsAvailable(e.target.value === "true")}
                disabled={submitting}
                className="h-11 w-full rounded-2xl border border-[#1B4332]/15 bg-[#F8F5EC] px-4 text-sm text-[#1F2937]"
              >
                <option value="true">Available for Booking</option>
                <option value="false">Unavailable / Paused</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Check-in Time *
              </label>
              <Input
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                placeholder="12:00 PM"
                disabled={submitting}
              />
              {errors.checkInTime && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.checkInTime}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148] mb-1.5">
                Check-out Time *
              </label>
              <Input
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                placeholder="11:00 AM"
                disabled={submitting}
              />
              {errors.checkOutTime && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.checkOutTime}
                </p>
              )}
            </div>

            <div className="sm:col-span-2 space-y-2.5 pt-2 border-t border-[#1B4332]/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                  Rural Experiences * (Select at least 2 — {selectedExpIds.length} selected)
                </label>
                <Link
                  href="/farmer/experiences"
                  className="text-xs font-semibold text-[#1B4332] hover:underline"
                >
                  + Add New Rural Experience
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hostExperiences.map((exp) => {
                  const selected = selectedExpIds.includes(exp._id);
                  return (
                    <button
                      key={exp._id}
                      type="button"
                      onClick={() => toggleExperience(exp._id)}
                      className={cn(
                        "flex items-start gap-2.5 rounded-2xl p-3 text-left text-xs border transition-colors cursor-pointer",
                        selected
                          ? "bg-[#D8F3DC]/60 border-[#52B788] text-[#1B4332]"
                          : "bg-[#F8F5EC]/70 border-[#1B4332]/10 text-[#1F2937]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          selected
                            ? "bg-[#1B4332] border-[#1B4332] text-white"
                            : "border-[#1B4332]/30 bg-white"
                        )}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {exp.experienceName}
                        </p>
                        <p className="text-[11px] opacity-75">
                          {exp.category} · {exp.duration}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              {errors.experiences && (
                <p className="text-xs text-red-600">{errors.experiences}</p>
              )}
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A47148]">
                Amenities (Select all that apply)
              </label>
              <div className="flex flex-wrap gap-2">
                {STAY_AMENITY_OPTIONS.map((amenity) => {
                  const selected = amenities.includes(amenity);
                  return (
                    <button
                      key={amenity}
                      type="button"
                      disabled={submitting}
                      onClick={() => toggleAmenity(amenity)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer",
                        selected
                          ? "bg-[#1B4332] text-white border-[#1B4332]"
                          : "bg-[#F8F5EC] text-[#1B4332] border-[#1B4332]/15 hover:bg-[#D8F3DC]/50"
                      )}
                    >
                      {selected && <Check className="h-3.5 w-3.5 text-[#52B788]" />}
                      <span>{amenity}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <ImageUploadField
            label="Accommodation Images"
            multiple
            maxFiles={6}
            files={files}
            existingUrls={existingImages}
            onChange={setFiles}
            onRemoveExisting={
              editId
                ? (url) =>
                    setExistingImages((prev) =>
                      prev.filter((item) => item !== url)
                    )
                : undefined
            }
          />

          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving Stay...</span>
              </>
            ) : (
              <>
                <BedDouble className="h-4 w-4" />
                <span>{editId ? "Update Farm Stay" : "Create Farm Stay"}</span>
              </>
            )}
          </Button>
        </form>
      )}
    </DashboardShell>
  );
}

export default function AddStayPage() {
  return (
    <ProtectedRoute allowedRoles={["farmer"]}>
      <Suspense
        fallback={
          <div className="pt-28 text-center text-sm">Loading stay form...</div>
        }
      >
        <AddStayFormContent />
      </Suspense>
    </ProtectedRoute>
  );
}
