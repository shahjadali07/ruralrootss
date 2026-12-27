"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BedDouble,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  Eye,
  MapPin,
  Clock,
  Ban,
  RotateCcw,
  Star,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/adminNav";
import { StatsCard } from "@/components/common/StatsCard";
import { DashboardSkeleton } from "@/components/common/SkeletonCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { adminApi, AdminStayRecord } from "@/lib/api/adminApi";
import { formatCurrency } from "@/lib/utils";

function AdminStaysContent() {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [stays, setStays] = useState<AdminStayRecord[]>([]);
  const [allCounts, setAllCounts] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [detailStay, setDetailStay] = useState<AdminStayRecord | null>(null);

  const loadStays = useCallback(async () => {
    try {
      const [filteredRes, allRes] = await Promise.all([
        adminApi.getAllStays({
          status: statusFilter,
          search: search.trim(),
        }),
        adminApi.getAllStays({ status: "all" }),
      ]);
      setStays(filteredRes.stays || []);
      const all = allRes.stays || [];
      setAllCounts({
        total: all.length,
        pending: all.filter((s) => s.verificationStatus === "Pending").length,
        approved: all.filter((s) => s.verificationStatus === "Approved").length,
        rejected: all.filter((s) => s.verificationStatus === "Rejected").length,
      });
    } catch (err) {
      toast({
        title: "Failed to load farm stays",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, toast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi.getAllStays({
        status: statusFilter,
        search: search.trim(),
      }),
      adminApi.getAllStays({ status: "all" }),
    ])
      .then(([filteredRes, allRes]) => {
        if (!active) return;
        setStays(filteredRes.stays || []);
        const all = allRes.stays || [];
        setAllCounts({
          total: all.length,
          pending: all.filter((s) => s.verificationStatus === "Pending").length,
          approved: all.filter((s) => s.verificationStatus === "Approved").length,
          rejected: all.filter((s) => s.verificationStatus === "Rejected").length,
        });
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: "Failed to load farm stays",
          description: err instanceof Error ? err.message : "Error",
          variant: "error",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, search, toast]);

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      const res = await adminApi.approveStay(id);
      toast({
        title: "Farm Stay Approved",
        description: res.message,
        variant: "success",
      });
      await loadStays();
    } catch (err) {
      toast({
        title: "Approval failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    const reason = (noteMap[id] || "").trim();
    if (reason.length < 5) {
      toast({
        title: "Rejection reason required",
        description: "Please enter a clear rejection reason (min 5 characters).",
        variant: "error",
      });
      return;
    }
    setBusyId(id);
    try {
      const res = await adminApi.rejectStay(id, reason);
      toast({
        title: "Farm Stay Rejected",
        description: res.message,
        variant: "info",
      });
      await loadStays();
    } catch (err) {
      toast({
        title: "Rejection failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspend = async (stay: AdminStayRecord) => {
    if (
      !window.confirm(
        `Suspend "${stay.stayName}"? It will be removed from public /farms immediately.`
      )
    ) {
      return;
    }
    setBusyId(stay._id);
    try {
      const res = await adminApi.suspendStay(stay._id);
      toast({
        title: "Farm Stay Suspended",
        description: res.message,
        variant: "info",
      });
      await loadStays();
    } catch (err) {
      toast({
        title: "Suspend failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReactivate = async (stay: AdminStayRecord) => {
    setBusyId(stay._id);
    try {
      const res = await adminApi.reactivateStay(stay._id);
      toast({
        title: "Farm Stay Reactivated",
        description: res.message,
        variant: "success",
      });
      await loadStays();
    } catch (err) {
      toast({
        title: "Reactivation failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (stay: AdminStayRecord) => {
    setBusyId(stay._id);
    try {
      const res = await adminApi.toggleStayFeatured(stay._id);
      toast({
        title: "Popular Status Updated",
        description: res.message,
        variant: "success",
      });
      await loadStays();
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell
      portalTitle="RuralRoots Admin"
      portalSubtitle="Farm Stay Management"
      navItems={ADMIN_NAV_ITEMS}
      headerBadge="Farm Stays"
      headerTitle="Farm Stay Verification & Listings"
      headerSubtitle="Review newly submitted Farm Stays, inspect accommodation details, and view all listed Farm Stays."
    >
      <div className="space-y-6">
        {/* KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            label="Total Farm Stays"
            value={allCounts.total}
            icon={BedDouble}
            accent="earth"
          />
          <StatsCard
            label="Pending Verification"
            value={allCounts.pending}
            icon={Clock}
            accent={allCounts.pending > 0 ? "earth" : "forest"}
          />
          <StatsCard
            label="Approved & Listed"
            value={allCounts.approved}
            icon={CheckCircle2}
            accent="forest"
          />
          <StatsCard
            label="Rejected"
            value={allCounts.rejected}
            icon={XCircle}
            accent="sage"
          />
        </div>

        {/* Search & Filter Toolbar */}
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search farm stays by name, type, or description..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {["all", "Pending", "Approved", "Suspended", "Rejected"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                  statusFilter === st
                    ? "bg-[#1B4332] text-white border-[#1B4332]"
                    : "bg-white text-[#1F2937] border-[#D8D0C0] hover:bg-[#F8F5EC]"
                }`}
              >
                {st === "all" ? "All Stays" : st}
              </button>
            ))}
          </div>
        </div>

        {/* Stays List */}
        {loading ? (
          <DashboardSkeleton />
        ) : stays.length === 0 ? (
          <EmptyState
            icon={BedDouble}
            title="No Farm Stays Found"
            description="Submitted Farm Stays awaiting verification or matching your filter will appear here."
          />
        ) : (
          <div className="space-y-4">
            {stays.map((stay) => (
              <article
                key={stay._id}
                className="rounded-2xl border border-[#E6DFD1] bg-white p-5 sm:p-6 space-y-4 shadow-xs"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex gap-4">
                    {stay.images?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={stay.images[0]}
                        alt={stay.stayName}
                        className="h-20 w-24 rounded-xl object-cover shrink-0 border border-[#E6DFD1]"
                      />
                    ) : (
                      <div className="h-20 w-24 rounded-xl bg-[#F8F5EC] flex items-center justify-center shrink-0 border border-[#E6DFD1]">
                        <BedDouble className="h-7 w-7 text-[#1B4332]/40" />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-serif text-lg font-bold text-[#1B4332]">
                          {stay.stayName}
                        </h2>
                        <Badge variant="cream">{stay.stayType}</Badge>
                        <Badge
                          variant={
                            stay.verificationStatus === "Approved"
                              ? "forest"
                              : stay.verificationStatus === "Rejected"
                                ? "earth"
                                : "outline"
                          }
                        >
                          {stay.verificationStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#6B7280] flex items-center gap-1 flex-wrap">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{stay.farmId?.farmName || "Farm"}</span>
                        {stay.farmId?.location?.district && (
                          <span>
                            · {stay.farmId.location.district},{" "}
                            {stay.farmId.location.state}
                          </span>
                        )}
                        <span>
                          · Host: {stay.farmerId?.fullName || "Farmer"}
                        </span>
                      </p>
                      <p className="text-xs text-[#1F2937]/80">
                        {stay.totalRooms} rooms · Up to {stay.maxGuests} guests ·{" "}
                        <strong>{formatCurrency(stay.pricePerNight)}/night</strong>{" "}
                        · Submitted {new Date(stay.createdAt).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-[#52606D] line-clamp-2">
                        {stay.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDetailStay(stay)}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1.5" />
                      View Details
                    </Button>
                    {stay.verificationStatus === "Approved" ? (
                      <>
                        <Button
                          size="sm"
                          variant={stay.isFeatured ? "default" : "outline"}
                          disabled={busyId === stay._id}
                          onClick={() => handleToggleFeatured(stay)}
                        >
                          <Star
                            className={`h-3.5 w-3.5 mr-1 ${
                              stay.isFeatured ? "fill-current" : ""
                            }`}
                          />
                          {stay.isFeatured ? "Popular" : "Mark Popular"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-amber-300 text-amber-800 hover:bg-amber-50"
                          disabled={busyId === stay._id}
                          onClick={() => handleSuspend(stay)}
                        >
                          {busyId === stay._id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                          ) : (
                            <Ban className="h-3.5 w-3.5 mr-1" />
                          )}
                          Suspend
                        </Button>
                      </>
                    ) : stay.verificationStatus === "Suspended" ? (
                      <Button
                        size="sm"
                        disabled={busyId === stay._id}
                        onClick={() => handleReactivate(stay)}
                      >
                        {busyId === stay._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />
                        )}
                        Reactivate
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busyId === stay._id}
                        onClick={() => handleApprove(stay._id)}
                      >
                        {busyId === stay._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        )}
                        Approve
                      </Button>
                    )}
                  </div>
                </div>

                {stay.verificationStatus === "Rejected" && stay.rejectionReason && (
                  <p className="text-xs text-red-600 bg-red-50 rounded-xl px-3.5 py-2">
                    <strong>Rejection Reason:</strong> {stay.rejectionReason}
                  </p>
                )}

                {stay.verificationStatus !== "Approved" &&
                  stay.verificationStatus !== "Suspended" && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#E6DFD1]">
                    <Input
                      value={noteMap[stay._id] || ""}
                      onChange={(e) =>
                        setNoteMap((p) => ({
                          ...p,
                          [stay._id]: e.target.value,
                        }))
                      }
                      placeholder="Mandatory rejection reason (min 5 characters)..."
                      className="flex-1"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-200 text-red-600 hover:bg-red-50 shrink-0"
                      disabled={busyId === stay._id}
                      onClick={() => handleReject(stay._id)}
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1" />
                      Reject Stay
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Complete Farm Stay Details Modal */}
      <Dialog
        open={Boolean(detailStay)}
        onOpenChange={(open) => !open && setDetailStay(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detailStay?.stayName} - Complete Details</DialogTitle>
          </DialogHeader>
          {detailStay && (
            <div className="space-y-4 text-sm text-[#1F2933]">
              {detailStay.images?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {detailStay.images.map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`${src}-${i}`}
                      src={src}
                      alt={`${detailStay.stayName} ${i + 1}`}
                      className="w-full h-40 object-cover rounded-xl border border-[#E6DFD1]"
                    />
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-[#F8F5EC] p-4 text-xs">
                <p>
                  <strong>Stay Type:</strong> {detailStay.stayType}
                </p>
                <p>
                  <strong>Price / Night:</strong>{" "}
                  {formatCurrency(detailStay.pricePerNight)}
                </p>
                <p>
                  <strong>Total Rooms:</strong> {detailStay.totalRooms}
                </p>
                <p>
                  <strong>Max Guests:</strong> {detailStay.maxGuests}
                </p>
                <p>
                  <strong>Check-in:</strong> {detailStay.checkInTime}
                </p>
                <p>
                  <strong>Check-out:</strong> {detailStay.checkOutTime}
                </p>
                <p>
                  <strong>Linked Farm:</strong>{" "}
                  {detailStay.farmId?.farmName || "N/A"}
                </p>
                <p>
                  <strong>Location:</strong>{" "}
                  {[
                    detailStay.farmId?.location?.village,
                    detailStay.farmId?.location?.district,
                    detailStay.farmId?.location?.state,
                  ]
                    .filter(Boolean)
                    .join(", ") || "N/A"}
                </p>
                <p>
                  <strong>Host:</strong> {detailStay.farmerId?.fullName || "N/A"}
                </p>
                <p>
                  <strong>Host Contact:</strong>{" "}
                  {detailStay.farmerId?.mobileNumber ||
                    detailStay.farmerId?.email ||
                    "N/A"}
                </p>
              </div>
              <div>
                <p className="font-semibold text-xs uppercase tracking-wide text-[#52606D] mb-1">
                  Description
                </p>
                <p className="text-sm text-[#1F2933]">{detailStay.description}</p>
              </div>
              {detailStay.amenities?.length > 0 && (
                <div>
                  <p className="font-semibold text-xs uppercase tracking-wide text-[#52606D] mb-1.5">
                    Facilities &amp; Amenities
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {detailStay.amenities.map((a) => (
                      <Badge key={a} variant="cream">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="font-semibold text-xs uppercase tracking-wide text-[#52606D] mb-1.5">
                  Associated Rural Experiences ({detailStay.experiences?.length || 0})
                </p>
                {detailStay.experiences && detailStay.experiences.length > 0 ? (
                  <div className="space-y-2">
                    {detailStay.experiences.map((exp, idx) => (
                      <div
                        key={`${exp._id}-${idx}`}
                        className="rounded-xl border border-[#E6DFD1] bg-[#FAF8F2] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1B4332]">
                            {exp.experienceName}
                          </span>
                          <Badge variant="cream">{exp.category}</Badge>
                        </div>
                        <p className="text-[#52606D]">{exp.shortDescription}</p>
                        <p className="text-[11px] text-[#A47148]">
                          {exp.duration} ·{" "}
                          {exp.isFree
                            ? "Free"
                            : `${formatCurrency(exp.pricePerPerson)}/person`}{" "}
                          · {exp.location}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-amber-700">
                    No rural experiences linked (legacy submission).
                  </p>
                )}
              </div>
              {detailStay.rejectionReason && (
                <p className="text-xs text-red-600">
                  <strong>Rejection Reason:</strong> {detailStay.rejectionReason}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}

export default function AdminStaysPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminStaysContent />
    </ProtectedRoute>
  );
}
