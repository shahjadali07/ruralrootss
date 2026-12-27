"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  PlusCircle,
  Edit3,
  Trash2,
  Users,
  DoorOpen,
  IndianRupee,
  CalendarCheck,
  Clock,
  Power,
  CalendarDays,
  Sparkles,
  Check,
  Loader2,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { FARMER_NAV_ITEMS } from "@/components/farmer/farmerNav";
import { StatsCard } from "@/components/common/StatsCard";
import { EmptyState } from "@/components/common/EmptyState";
import { DashboardSkeleton } from "@/components/common/SkeletonCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import {
  stayApi,
  StayDashboardStats,
  StayRecord,
} from "@/lib/api/stayApi";
import {
  experienceApi,
  RuralExperienceRecord,
} from "@/lib/api/experienceApi";
import { formatCurrency } from "@/lib/utils";

function ManageStaysContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const [stays, setStays] = useState<StayRecord[]>([]);
  const [hostExperiences, setHostExperiences] = useState<
    RuralExperienceRecord[]
  >([]);
  const [canRegisterStay, setCanRegisterStay] = useState(false);
  const [completeExpCount, setCompleteExpCount] = useState(0);
  const [expModalStay, setExpModalStay] = useState<StayRecord | null>(null);
  const [modalExpIds, setModalExpIds] = useState<string[]>([]);
  const [savingExp, setSavingExp] = useState(false);
  const [stats, setStats] = useState<StayDashboardStats>({
    totalStays: 0,
    availableStays: 0,
    totalRooms: 0,
    averagePrice: 0,
    totalFarmBookings: 0,
    confirmedBookings: 0,
    pendingBookings: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadStays = useCallback(async () => {
    try {
      const [res, expRes] = await Promise.all([
        stayApi.getMyStays(),
        experienceApi.getMyExperiences().catch(() => ({
          experiences: [] as RuralExperienceRecord[],
          completeCount: 0,
          canRegisterStay: false,
        })),
      ]);
      setStays(res.stays || []);
      setStats(res.stats);
      setHostExperiences(expRes.experiences || []);
      setCompleteExpCount(expRes.completeCount || 0);
      setCanRegisterStay(Boolean(expRes.canRegisterStay));
    } catch (err) {
      toast({
        title: "Could Not Load Farm Stays",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Please complete your farmer profile first.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadStays();
  }, [loadStays]);

  const openManageExperiences = (stay: StayRecord) => {
    setExpModalStay(stay);
    setModalExpIds(
      (stay.experiences || []).map((ex) =>
        typeof ex === "object" ? ex._id : String(ex)
      )
    );
  };

  const handleSaveStayExperiences = async () => {
    if (!expModalStay) return;
    if (modalExpIds.length < 2) {
      toast({
        title: "Minimum 2 Experiences Required",
        description: "Each Farm Stay must keep at least 2 rural experiences.",
        variant: "error",
      });
      return;
    }
    setSavingExp(true);
    try {
      const fd = new FormData();
      fd.append("experiences", JSON.stringify(modalExpIds));
      await stayApi.updateStay(expModalStay._id, fd);
      toast({
        title: "Experiences Updated",
        description: `Updated rural experiences for "${expModalStay.stayName}".`,
        variant: "success",
      });
      setExpModalStay(null);
      await loadStays();
    } catch (err) {
      toast({
        title: "Update Failed",
        description:
          err instanceof ApiClientError ? err.message : "Could not update.",
        variant: "error",
      });
    } finally {
      setSavingExp(false);
    }
  };

  const handleToggleAvailability = async (stay: StayRecord) => {
    setBusyId(stay._id);
    try {
      const res = await stayApi.toggleAvailability(stay._id, !stay.isAvailable);
      setStays((prev) =>
        prev.map((item) =>
          item._id === stay._id
            ? { ...item, isAvailable: res.stay.isAvailable }
            : item
        )
      );
      setStats((prev) => ({
        ...prev,
        availableStays: res.stay.isAvailable
          ? prev.availableStays + 1
          : Math.max(0, prev.availableStays - 1),
      }));
      toast({
        title: res.stay.isAvailable ? "Stay Enabled" : "Stay Disabled",
        description: res.message,
      });
    } catch (err) {
      toast({
        title: "Update Failed",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Could not update stay availability.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (stay: StayRecord) => {
    if (!window.confirm(`Delete "${stay.stayName}"? This cannot be undone.`)) {
      return;
    }
    setBusyId(stay._id);
    try {
      await stayApi.deleteStay(stay._id);
      toast({
        title: "Stay Deleted",
        description: `"${stay.stayName}" has been removed.`,
      });
      await loadStays();
    } catch (err) {
      toast({
        title: "Delete Failed",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Could not delete stay.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell
      portalTitle="Farmer Portal"
      portalSubtitle={user?.email || "Farmer"}
      navItems={FARMER_NAV_ITEMS}
      headerBadge="Accommodation"
      headerTitle="Manage Farm Stays"
      headerSubtitle="Create, edit, and manage cottages, farmhouses, tents, and guest rooms across your farms."
      headerActions={
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/farmer/experiences">
              <Sparkles className="h-4 w-4 mr-1" />
              <span>Rural Experiences ({completeExpCount}/2)</span>
            </Link>
          </Button>
          {canRegisterStay ? (
            <Button asChild size="sm">
              <Link href="/farmer/stays/add">
                <PlusCircle className="h-4 w-4" />
                <span>Add Farm Stay</span>
              </Link>
            </Button>
          ) : (
            <Button
              size="sm"
              disabled
              title="Add at least 2 rural experiences before registering a Farm Stay"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Farm Stay</span>
            </Button>
          )}
        </div>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatsCard
              label="Total Stays"
              value={stats.totalStays}
              helper={`${stats.availableStays} available for booking`}
              icon={BedDouble}
            />
            <StatsCard
              label="Total Rooms"
              value={stats.totalRooms}
              helper="Across all accommodations"
              icon={DoorOpen}
            />
            <StatsCard
              label="Avg. Nightly Rate"
              value={formatCurrency(stats.averagePrice)}
              helper="Per night average"
              icon={IndianRupee}
            />
            <StatsCard
              label="Farm Bookings"
              value={stats.totalFarmBookings}
              helper={`${stats.confirmedBookings} confirmed · ${stats.pendingBookings} pending`}
              icon={CalendarCheck}
            />
          </div>

          {stays.length === 0 ? (
            <EmptyState
              icon={BedDouble}
              title="No farm stays added yet"
              description="Add a cottage, farmhouse, tent, mud house, or guest room to start hosting overnight guests."
              actionLabel="Add First Farm Stay"
              onAction={() => {
                router.push("/farmer/stays/add");
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {stays.map((stay) => {
                const farmRef =
                  typeof stay.farmId === "object" ? stay.farmId : null;
                const bookingStats = stay.farmBookingStats;

                return (
                  <article
                    key={stay._id}
                    className="rounded-3xl bg-white border border-[#1B4332]/10 overflow-hidden shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-48 bg-[#F8F5EC]">
                        {stay.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={stay.images[0]}
                            alt={stay.stayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#1B4332]/30">
                            <BedDouble className="h-12 w-12" />
                          </div>
                        )}
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          <Badge variant="cream">{stay.stayType}</Badge>
                          <Badge
                            className={
                              stay.verificationStatus === "Approved"
                                ? "bg-[#D8F3DC] text-[#1B4332]"
                                : stay.verificationStatus === "Rejected" ||
                                    stay.verificationStatus === "Suspended"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-amber-100 text-amber-800"
                            }
                          >
                            {stay.verificationStatus === "Approved"
                              ? "Approved"
                              : stay.verificationStatus === "Rejected"
                                ? "Rejected"
                                : stay.verificationStatus === "Suspended"
                                  ? "Suspended"
                                  : "Pending Verification"}
                          </Badge>
                          {stay.verificationStatus === "Approved" && (
                            <Badge
                              className={
                                stay.isAvailable
                                  ? "bg-[#D8F3DC] text-[#1B4332]"
                                  : "bg-gray-100 text-gray-700"
                              }
                            >
                              {stay.isAvailable ? "Available" : "Unavailable"}
                            </Badge>
                          )}
                        </div>
                        <div className="absolute bottom-3 right-3 rounded-full bg-[#1B4332]/90 px-3 py-1 text-xs font-bold text-white">
                          {formatCurrency(stay.pricePerNight)} / night
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <div>
                          <h2 className="font-sans text-lg font-bold text-[#1B4332]">
                            {stay.stayName}
                          </h2>
                          {farmRef && (
                            <p className="text-xs text-[#A47148] font-medium mt-0.5">
                              {farmRef.farmName}
                              {farmRef.location?.district
                                ? ` · ${farmRef.location.district}, ${farmRef.location.state}`
                                : ""}
                            </p>
                          )}
                        </div>

                        <p className="text-sm text-[#1F2937]/75 line-clamp-2">
                          {stay.description}
                        </p>

                        <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[#F8F5EC] p-3 text-xs">
                          <div className="flex items-center gap-1.5 text-[#1B4332]">
                            <DoorOpen className="h-3.5 w-3.5 text-[#52B788]" />
                            <span className="font-semibold">
                              {stay.totalRooms}{" "}
                              {stay.totalRooms === 1 ? "Room" : "Rooms"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[#1B4332]">
                            <Users className="h-3.5 w-3.5 text-[#52B788]" />
                            <span className="font-semibold">
                              Up to {stay.maxGuests} Guests
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[#1F2937]/75">
                            <Clock className="h-3.5 w-3.5 text-[#A47148]" />
                            <span>In: {stay.checkInTime}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[#1F2937]/75">
                            <Clock className="h-3.5 w-3.5 text-[#A47148]" />
                            <span>Out: {stay.checkOutTime}</span>
                          </div>
                        </div>

                        {stay.amenities?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {stay.amenities.slice(0, 5).map((amenity) => (
                              <Badge key={amenity} variant="cream">
                                {amenity}
                              </Badge>
                            ))}
                            {stay.amenities.length > 5 && (
                              <Badge variant="cream">
                                +{stay.amenities.length - 5} more
                              </Badge>
                            )}
                          </div>
                        )}

                        {stay.experiences && stay.experiences.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A47148]">
                              Rural Experiences ({stay.experiences.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {stay.experiences.map((exp, i) => (
                                <Badge
                                  key={`${
                                    typeof exp === "object" ? exp._id : exp
                                  }-${i}`}
                                  variant="forest"
                                >
                                  {typeof exp === "object"
                                    ? exp.experienceName
                                    : String(exp)}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Dedicated Verification Status Section */}
                        <div
                          className={`rounded-2xl p-3 text-xs border ${
                            stay.verificationStatus === "Approved"
                              ? "bg-[#D8F3DC]/40 border-[#1B4332]/15 text-[#1B4332]"
                              : stay.verificationStatus === "Rejected"
                                ? "bg-red-50 border-red-200 text-red-800"
                                : "bg-amber-50 border-amber-200 text-amber-900"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>
                              {stay.verificationStatus === "Approved"
                                ? "Approved for Tourists"
                                : stay.verificationStatus === "Rejected"
                                  ? "Verification Rejected"
                                  : stay.verificationStatus === "Suspended"
                                    ? "Suspended by Admin"
                                    : "Pending Verification"}
                            </span>
                            <span className="text-[11px] font-normal opacity-80">
                              Submitted {new Date(stay.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="mt-1 leading-relaxed">
                            {stay.verificationStatus === "Approved"
                              ? "Your Farm Stay has been verified and is now available to tourists."
                              : stay.verificationStatus === "Rejected"
                                ? stay.rejectionReason
                                  ? `Reason: ${stay.rejectionReason}`
                                  : "Your Farm Stay was rejected by admin. Please edit and resubmit."
                                : stay.verificationStatus === "Suspended"
                                  ? "Your Farm Stay is currently suspended by admin and hidden from tourists."
                                  : "Your Farm Stay registration has been submitted and is awaiting admin verification."}
                          </p>
                        </div>

                        {bookingStats && stay.verificationStatus === "Approved" && (
                          <p className="text-[11px] text-[#1F2937]/65">
                            Farm bookings: {bookingStats.confirmed} confirmed ·{" "}
                            {bookingStats.pending} pending
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-[#1B4332]/10 flex flex-wrap gap-2">
                      {stay.verificationStatus === "Approved" && (
                        <Button
                          type="button"
                          size="sm"
                          variant={stay.isAvailable ? "outline" : "default"}
                          disabled={busyId === stay._id}
                          onClick={() => handleToggleAvailability(stay)}
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{stay.isAvailable ? "Disable" : "Enable"}</span>
                        </Button>
                      )}

                      <Button asChild size="sm" variant="outline">
                        <Link href={`/farmer/stays/add?edit=${stay._id}`}>
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>
                            {stay.verificationStatus === "Rejected"
                              ? "Edit & Resubmit"
                              : "Edit"}
                          </span>
                        </Link>
                      </Button>

                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`/farmer/availability${
                            farmRef?._id ? `?farmId=${farmRef._id}` : ""
                          }`}
                        >
                          <CalendarDays className="h-3.5 w-3.5" />
                          <span>Manage Calendar</span>
                        </Link>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openManageExperiences(stay)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Add Experience</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === stay._id}
                        onClick={() => handleDelete(stay)}
                        className="text-red-600 border-red-200 hover:bg-red-50 ml-auto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add / Manage Experiences for Existing Farm Stay */}
      <Dialog
        open={Boolean(expModalStay)}
        onOpenChange={(open) => !open && setExpModalStay(null)}
      >
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Manage Rural Experiences - {expModalStay?.stayName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between gap-2 text-xs text-[#52606D]">
              <span>
                Select at least 2 experiences ({modalExpIds.length} selected). Removing an experience here only unlinks it from this Farm Stay.
              </span>
              <Link
                href="/farmer/experiences"
                className="font-semibold text-[#1B4332] hover:underline shrink-0"
              >
                + Create New
              </Link>
            </div>
            <div className="space-y-2">
              {hostExperiences.map((exp) => {
                const selected = modalExpIds.includes(exp._id);
                return (
                  <button
                    key={exp._id}
                    type="button"
                    onClick={() =>
                      setModalExpIds((prev) =>
                        prev.includes(exp._id)
                          ? prev.filter((id) => id !== exp._id)
                          : [...prev, exp._id]
                      )
                    }
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs ${
                      selected
                        ? "bg-[#D8F3DC]/60 border-[#52B788] text-[#1B4332]"
                        : "bg-[#F8F5EC]/60 border-[#1B4332]/15 text-[#1F2937]"
                    }`}
                  >
                    <div>
                      <p className="font-semibold">{exp.experienceName}</p>
                      <p className="text-[11px] opacity-75">
                        {exp.category} · {exp.duration}
                      </p>
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border ${
                        selected
                          ? "bg-[#1B4332] border-[#1B4332] text-white"
                          : "border-[#1B4332]/30 bg-white"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setExpModalStay(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={savingExp || modalExpIds.length < 2}
                onClick={handleSaveStayExperiences}
              >
                {savingExp && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                Save Experiences
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}

export default function ManageStaysPage() {
  return (
    <ProtectedRoute allowedRoles={["farmer"]}>
      <ManageStaysContent />
    </ProtectedRoute>
  );
}
