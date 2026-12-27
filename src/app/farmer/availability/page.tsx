"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, addDays } from "date-fns";
import {
  CalendarDays,
  Trash2,
  Save,
  Loader2,
  Ban,
  ArrowRight,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { FARMER_NAV_ITEMS } from "@/components/farmer/farmerNav";
import { AvailabilityCalendar } from "@/components/booking/AvailabilityCalendar";
import { DashboardSkeleton } from "@/components/common/SkeletonCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { farmerApi, FarmRecord } from "@/lib/api/farmerApi";
import { AvailabilityRecord, bookingApi } from "@/lib/api/bookingApi";

function FarmerAvailabilityContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const queryFarmId = searchParams.get("farmId") || "";

  const [loading, setLoading] = useState(true);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState("");
  const [farmMenuOpen, setFarmMenuOpen] = useState(false);
  const [records, setRecords] = useState<AvailabilityRecord[]>([]);
  const [bulkOpening, setBulkOpening] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );

  // Form state for selectedDate
  const [isAvailable, setIsAvailable] = useState(true);
  const [blockReason, setBlockReason] = useState("");
  const [pricePerVisitor, setPricePerVisitor] = useState("500");
  const [dailyCapacity, setDailyCapacity] = useState("10");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringWeeks, setRecurringWeeks] = useState("2");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadAvailability = useCallback(
    async (farmId: string) => {
      if (!farmId) return;
      try {
        const res = await bookingApi.getFarmAvailability(farmId);
        setRecords(res.availability);
      } catch (err) {
        toast({
          title: "Could not load availability",
          description:
            err instanceof Error ? err.message : "Please try again.",
          variant: "error",
        });
      }
    },
    [toast]
  );

  useEffect(() => {
    let active = true;
    farmerApi
      .getMyFarms()
      .then((res) => {
        if (!active) return;
        setFarms(res.farms);
        const preferred =
          (queryFarmId && res.farms.find((f) => f._id === queryFarmId)) ||
          res.farms[0];
        if (preferred) {
          setSelectedFarmId(preferred._id);
          loadAvailability(preferred._id);
        }
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: "Failed to load farms",
          description:
            err instanceof Error ? err.message : "Please refresh.",
          variant: "error",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadAvailability, queryFarmId, toast]);

  const buildFullDaySlot = (cap: number, available: boolean) => [
    {
      slotLabel: "Full Day Stay",
      maxCapacity: Math.max(1, cap),
      isSlotAvailable: available,
    },
  ];

  const handleBulkOpen = async (days: number) => {
    if (!selectedFarmId) return;
    const cap = Number(dailyCapacity) || 10;
    setBulkOpening(true);
    try {
      const start = new Date();
      await Promise.all(
        Array.from({ length: days }, (_, idx) => {
          const ymd = format(addDays(start, idx), "yyyy-MM-dd");
          return bookingApi.upsertAvailability({
            farmId: selectedFarmId,
            date: ymd,
            timeSlots: buildFullDaySlot(cap, true),
            pricePerVisitor: Number(pricePerVisitor) || 500,
            isAvailable: true,
            blockReason: "",
            isRecurring: false,
            recurringDays: 0,
          });
        })
      );
      await loadAvailability(selectedFarmId);
      toast({
        title: `Opened Next ${days} Days`,
        description: `Tourists can now book dates for the next ${days} days.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Bulk open failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setBulkOpening(false);
    }
  };

  const activeRecord = records.find((r) => r.date === selectedDate) || null;

  const handleDateSelect = (ymd: string) => {
    setSelectedDate(ymd);
    const rec = records.find((r) => r.date === ymd);
    if (rec) {
      setIsAvailable(rec.isAvailable);
      setBlockReason(rec.blockReason || "");
      setPricePerVisitor(String(rec.pricePerVisitor));
      setDailyCapacity(String(rec.maximumCapacity || 10));
    } else {
      setIsAvailable(true);
      setBlockReason("");
      setPricePerVisitor("500");
      setDailyCapacity("10");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarmId) return;
    const cap = Math.max(1, Number(dailyCapacity) || 1);

    setSaving(true);
    try {
      const res = await bookingApi.upsertAvailability({
        farmId: selectedFarmId,
        date: selectedDate,
        timeSlots: buildFullDaySlot(cap, isAvailable),
        pricePerVisitor: Number(pricePerVisitor) || 0,
        isAvailable,
        blockReason: isAvailable ? "" : blockReason.trim(),
        isRecurring,
        recurringDays: isRecurring ? Number(recurringWeeks) || 0 : 0,
      });
      await loadAvailability(selectedFarmId);
      toast({
        title: "Availability saved",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Failed to save availability",
        description:
          err instanceof Error ? err.message : "Please check your inputs.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeRecord) return;
    if (!window.confirm(`Delete availability for ${selectedDate}?`)) return;
    setDeleting(true);
    try {
      await bookingApi.deleteAvailability(activeRecord._id);
      await loadAvailability(selectedFarmId);
      toast({
        title: "Availability deleted",
        description: `Removed schedule for ${selectedDate}.`,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Cannot delete",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell
      portalTitle="RuralRoots"
      portalSubtitle="Farmer Portal"
      navItems={FARMER_NAV_ITEMS}
      headerTitle="Farm Availability Calendar"
      headerSubtitle="Configure visit dates, time slots, visitor capacity, and holiday blocks for your farms."
      headerActions={
        <Button asChild variant="outline" size="sm">
          <Link href="/farmer/bookings">
            Manage Bookings <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        </Button>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : farms.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No farms registered yet"
          description="Register a farm first before configuring visitor availability and time slots."
          actionLabel="Register Farm"
          actionHref="/farmer/farms/add"
        />
      ) : (
        <div className="space-y-6">
          {/* Farm Selector + Quick Open Calendar */}
          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="block text-sm font-semibold text-[#1B4332]">
                Select Farm to Manage
              </span>
              <p className="text-xs text-[#6B7280]">
                Choose a farm or use Quick Open to publish booking dates immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setFarmMenuOpen((v) => !v)}
                  className="flex h-10 min-w-[240px] items-center justify-between gap-2 rounded-xl border border-[#D8D0C0] bg-white px-4 text-sm font-medium text-[#1B4332] hover:border-[#1B4332]/40"
                >
                  <span className="truncate">
                    {(() => {
                      const activeFarm = farms.find(
                        (f) => f._id === selectedFarmId
                      );
                      return activeFarm
                        ? `${activeFarm.farmName} (${activeFarm.verificationStatus})`
                        : "Select Farm";
                    })()}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#52606D]" />
                </button>
                {farmMenuOpen && (
                  <div className="absolute right-0 z-20 mt-1.5 w-full min-w-[260px] rounded-xl border border-[#1B4332]/15 bg-white py-1 shadow-lg">
                    {farms.map((f) => (
                      <button
                        key={f._id}
                        type="button"
                        onClick={() => {
                          setSelectedFarmId(f._id);
                          setFarmMenuOpen(false);
                          loadAvailability(f._id);
                        }}
                        className={`flex w-full items-center px-3.5 py-2 text-left text-sm ${
                          f._id === selectedFarmId
                            ? "bg-[#D8F3DC]/60 font-semibold text-[#1B4332]"
                            : "text-[#1F2933] hover:bg-[#F8F5EC]"
                        }`}
                      >
                        {f.farmName} ({f.verificationStatus})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkOpening || !selectedFarmId}
                onClick={() => handleBulkOpen(14)}
              >
                {bulkOpening ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 mr-1.5 text-[#52B788]" />
                )}
                Quick Open 14 Days
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={bulkOpening || !selectedFarmId}
                onClick={() => handleBulkOpen(30)}
              >
                {bulkOpening ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <CalendarDays className="h-3.5 w-3.5 mr-1.5" />
                )}
                Quick Open 30 Days
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Calendar */}
            <div className="lg:col-span-5">
              <AvailabilityCalendar
                records={records}
                selectedDate={selectedDate}
                onSelectDate={handleDateSelect}
                allowUnconfigured
              />
            </div>

            {/* Date Configuration Form */}
            <form
              onSubmit={handleSave}
              className="lg:col-span-7 rounded-2xl border border-[#E6DFD1] bg-white p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE4] pb-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#1B4332]">
                    Schedule for {selectedDate}
                  </h2>
                  <p className="text-xs text-[#6B7280]">
                    {activeRecord
                      ? `Booked visitors: ${activeRecord.bookedVisitors} / ${activeRecord.maximumCapacity}`
                      : "Not configured yet — set slots & capacity below."}
                  </p>
                </div>
                {activeRecord && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="text-red-600 border-red-200 hover:bg-red-50"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                    )}
                    Delete
                  </Button>
                )}
              </div>

              {/* Availability Status Toggle */}
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4332] cursor-pointer">
                  <input
                    type="radio"
                    checked={isAvailable}
                    onChange={() => setIsAvailable(true)}
                    className="accent-[#1B4332]"
                  />
                  Available for Visitors
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-red-700 cursor-pointer">
                  <input
                    type="radio"
                    checked={!isAvailable}
                    onChange={() => setIsAvailable(false)}
                    className="accent-red-600"
                  />
                  <Ban className="h-3.5 w-3.5" />
                  Block Date (Holiday / Personal)
                </label>
              </div>

              {!isAvailable && (
                <div>
                  <label className="block text-sm font-medium text-[#1F2937] mb-1.5">
                    Block Reason (Optional)
                  </label>
                  <Input
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="e.g. Family festival / Harvest maintenance"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1F2937] mb-1.5">
                    Price Per Visitor (₹)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={pricePerVisitor}
                    onChange={(e) => setPricePerVisitor(e.target.value)}
                  />
                </div>

                <div className="flex items-end gap-3">
                  <label className="inline-flex items-center gap-2 text-sm text-[#1F2937] pb-2">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="accent-[#1B4332]"
                    />
                    Repeat weekly
                  </label>
                  {isRecurring && (
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      value={recurringWeeks}
                      onChange={(e) => setRecurringWeeks(e.target.value)}
                      className="w-20"
                      title="Number of additional weeks"
                    />
                  )}
                </div>
              </div>

              {/* Full-Day Guest Capacity */}
              <div>
                <label className="block text-sm font-medium text-[#1F2937] mb-1.5">
                  Total Daily Guest Capacity (Full-Day Stay)
                </label>
                <Input
                  type="number"
                  min={1}
                  value={dailyCapacity}
                  onChange={(e) => setDailyCapacity(e.target.value)}
                  placeholder="e.g. 10"
                />
                <p className="text-xs text-[#6B7280] mt-1">
                  Tourists book the full day without selecting separate time slots.
                </p>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Save Availability
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default function FarmerAvailabilityPage() {
  return (
    <ProtectedRoute allowedRoles={["farmer"]}>
      <Suspense fallback={<DashboardSkeleton />}>
        <FarmerAvailabilityContent />
      </Suspense>
    </ProtectedRoute>
  );
}
