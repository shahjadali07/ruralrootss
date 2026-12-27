"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sprout,
  Search,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Loader2,
  Eye,
  MapPin,
  BedDouble,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/adminNav";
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
import { adminApi, AdminFarmRecord, AdminStayRecord } from "@/lib/api/adminApi";
import { formatCurrency } from "@/lib/utils";

function AdminFarmsContent() {
  const { toast } = useToast();

  const [activeSection, setActiveSection] = useState<"farms" | "stays">("farms");
  const [loading, setLoading] = useState(true);
  const [farms, setFarms] = useState<AdminFarmRecord[]>([]);
  const [stays, setStays] = useState<AdminStayRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [stayStatusFilter, setStayStatusFilter] = useState("Pending");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [galleryFarm, setGalleryFarm] = useState<AdminFarmRecord | null>(null);
  const [detailStay, setDetailStay] = useState<AdminStayRecord | null>(null);

  const loadFarms = useCallback(async () => {
    try {
      const [farmRes, stayRes] = await Promise.all([
        adminApi.getAllFarms({
          status: statusFilter,
          search: search.trim(),
        }),
        adminApi.getAllStays({
          status: stayStatusFilter,
          search: search.trim(),
        }),
      ]);
      setFarms(farmRes.farms);
      setStays(stayRes.stays);
    } catch (err) {
      toast({
        title: "Failed to load listings",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, stayStatusFilter, search, toast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi.getAllFarms({
        status: statusFilter,
        search: search.trim(),
      }),
      adminApi.getAllStays({
        status: stayStatusFilter,
        search: search.trim(),
      }),
    ])
      .then(([farmRes, stayRes]) => {
        if (!active) return;
        setFarms(farmRes.farms);
        setStays(stayRes.stays);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: "Failed to load listings",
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
  }, [statusFilter, stayStatusFilter, search, toast]);

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      const res = await adminApi.approveFarm(id);
      toast({ title: "Farm Approved", description: res.message, variant: "success" });
      await loadFarms();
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
        description: "Please enter a mandatory rejection reason.",
        variant: "error",
      });
      return;
    }
    setBusyId(id);
    try {
      const res = await adminApi.rejectFarm(id, reason);
      toast({ title: "Farm Rejected", description: res.message, variant: "info" });
      await loadFarms();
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

  const handleRequestMod = async (id: string) => {
    const note = (noteMap[id] || "").trim();
    if (note.length < 5) {
      toast({
        title: "Modification note required",
        description: "Describe what changes the farmer should make.",
        variant: "error",
      });
      return;
    }
    setBusyId(id);
    try {
      const res = await adminApi.requestFarmModifications(id, note);
      toast({
        title: "Modifications Requested",
        description: res.message,
        variant: "info",
      });
      await loadFarms();
    } catch (err) {
      toast({
        title: "Request failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeactivate = async (id: string) => {
    if (!window.confirm("Temporarily deactivate this approved farm listing?")) {
      return;
    }
    setBusyId(id);
    try {
      const res = await adminApi.deactivateFarm(id);
      toast({ title: "Farm Deactivated", description: res.message, variant: "info" });
      await loadFarms();
    } catch (err) {
      toast({
        title: "Deactivation failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveStay = async (id: string) => {
    setBusyId(id);
    try {
      const res = await adminApi.approveStay(id);
      toast({ title: "Farm Stay Approved", description: res.message, variant: "success" });
      await loadFarms();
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

  const handleRejectStay = async (id: string) => {
    const reason = (noteMap[id] || "").trim();
    if (reason.length < 5) {
      toast({
        title: "Rejection reason required",
        description: "Please enter a mandatory rejection reason (min 5 characters).",
        variant: "error",
      });
      return;
    }
    setBusyId(id);
    try {
      const res = await adminApi.rejectStay(id, reason);
      toast({ title: "Farm Stay Rejected", description: res.message, variant: "info" });
      await loadFarms();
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

  return (
    <DashboardShell
      portalTitle="RuralRoots Admin"
      portalSubtitle="Farm & Stay Approvals"
      navItems={ADMIN_NAV_ITEMS}
      headerTitle="Farm & Farm Stay Verification"
      headerSubtitle="Review farm listings and Farm Stay accommodation submissions before publishing to tourists."
    >
      <div className="space-y-6">
        {/* Section Switcher: Farm Listings vs Farm Stay Verification */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E6DFD1] bg-white p-2">
          <button
            type="button"
            onClick={() => setActiveSection("farms")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              activeSection === "farms"
                ? "bg-[#1B4332] text-white"
                : "text-[#52606D] hover:bg-[#F8F5EC]"
            }`}
          >
            <Sprout className="h-4 w-4" />
            <span>Farm Listings ({farms.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("stays")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              activeSection === "stays"
                ? "bg-[#1B4332] text-white"
                : "text-[#52606D] hover:bg-[#F8F5EC]"
            }`}
          >
            <BedDouble className="h-4 w-4" />
            <span>Farm Stay Verification ({stays.length})</span>
          </button>
        </div>

        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeSection === "farms"
                  ? "Search farms by name, village, district, or state..."
                  : "Search farm stays by name, type, or description..."
              }
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(activeSection === "farms"
              ? ["all", "Pending", "Under Review", "Approved", "Rejected", "Inactive"]
              : ["all", "Pending", "Approved", "Rejected"]
            ).map((st) => {
              const current =
                activeSection === "farms" ? statusFilter : stayStatusFilter;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    activeSection === "farms"
                      ? setStatusFilter(st)
                      : setStayStatusFilter(st)
                  }
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium border ${
                    current === st
                      ? "bg-[#1B4332] text-white border-[#1B4332]"
                      : "bg-white text-[#1F2937] border-[#D8D0C0]"
                  }`}
                >
                  {st === "all" ? "All" : st}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <DashboardSkeleton />
        ) : activeSection === "stays" ? (
          stays.length === 0 ? (
            <EmptyState
              icon={BedDouble}
              title="No Farm Stays match this filter"
              description="Submitted Farm Stays awaiting verification or matching your search will appear here."
            />
          ) : (
            <div className="space-y-4">
              {stays.map((stay) => (
                <article
                  key={stay._id}
                  className="rounded-2xl border border-[#E6DFD1] bg-white p-5 sm:p-6 space-y-4"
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
                        <p className="text-xs text-[#6B7280] flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {stay.farmId?.farmName || "Farm"} ·{" "}
                          {stay.farmId?.location?.district || ""}
                          {stay.farmId?.location?.state
                            ? `, ${stay.farmId.location.state}`
                            : ""}{" "}
                          · Host: {stay.farmerId?.fullName || "Farmer"}
                        </p>
                        <p className="text-xs text-[#1F2937]/80">
                          {stay.totalRooms} rooms · Up to {stay.maxGuests} guests ·{" "}
                          <strong>{formatCurrency(stay.pricePerNight)}/night</strong>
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
                      <Button
                        size="sm"
                        disabled={
                          busyId === stay._id ||
                          stay.verificationStatus === "Approved"
                        }
                        onClick={() => handleApproveStay(stay._id)}
                      >
                        {busyId === stay._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        )}
                        Approve
                      </Button>
                    </div>
                  </div>

                  {stay.verificationStatus !== "Approved" && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#E6DFD1]">
                      <Input
                        value={noteMap[stay._id] || ""}
                        onChange={(e) =>
                          setNoteMap((p) => ({
                            ...p,
                            [stay._id]: e.target.value,
                          }))
                        }
                        placeholder="Mandatory rejection reason (e.g. incomplete photos or pricing mismatch)..."
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50 shrink-0"
                        disabled={busyId === stay._id}
                        onClick={() => handleRejectStay(stay._id)}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Reject Stay
                      </Button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )
        ) : farms.length === 0 ? (
          <EmptyState
            icon={Sprout}
            title="No farms match your filter"
            description="Adjust the verification status or search query."
          />
        ) : (
          <div className="space-y-4">
            {farms.map((farm) => {
              const busy = busyId === farm._id;
              return (
                <div
                  key={farm._id}
                  className="rounded-2xl border border-[#E6DFD1] bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F3EFE4] pb-3">
                    <div>
                      <h3 className="font-semibold text-base text-[#1B4332]">
                        {farm.farmName}
                      </h3>
                      <p className="text-xs text-[#6B7280] flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3.5 w-3.5 text-[#52B788]" />
                        {farm.location.village}, {farm.location.district},{" "}
                        {farm.location.state} • {farm.landArea}{" "}
                        {farm.landAreaUnit} ({farm.farmingType})
                      </p>
                      {farm.farmerId && (
                        <p className="text-xs text-[#4B5563] mt-1">
                          Farmer: <strong>{farm.farmerId.fullName}</strong> (
                          {farm.farmerId.mobileNumber})
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={
                        farm.verificationStatus === "Approved"
                          ? "forest"
                          : farm.verificationStatus === "Rejected" ||
                              farm.verificationStatus === "Inactive"
                            ? "outline"
                            : "earth"
                      }
                    >
                      {farm.verificationStatus}
                    </Badge>
                  </div>

                  {farm.description && (
                    <p className="text-xs text-[#4B5563]">{farm.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#A47148]">Crops:</span>
                    {farm.cultivatedCrops.map((c) => (
                      <Badge key={c} variant="cream">
                        {c}
                      </Badge>
                    ))}
                    {farm.farmImages && farm.farmImages.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setGalleryFarm(farm)}
                        className="ml-auto text-xs"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1.5" />
                        Preview {farm.farmImages.length} Image(s)
                      </Button>
                    )}
                  </div>

                  {farm.rejectionReason && (
                    <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                      Rejection Reason: {farm.rejectionReason}
                    </p>
                  )}
                  {farm.modificationNote && (
                    <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                      Modification Note: {farm.modificationNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Input
                      value={noteMap[farm._id] || ""}
                      onChange={(e) =>
                        setNoteMap((prev) => ({
                          ...prev,
                          [farm._id]: e.target.value,
                        }))
                      }
                      placeholder="Rejection reason or modification note..."
                      className="max-w-sm h-9 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleApprove(farm._id)}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      )}
                      Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleRequestMod(farm._id)}
                    >
                      Request Edits
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleReject(farm._id)}
                      className="text-red-600 border-red-200 hover:bg-red-50"
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1" />
                      Reject
                    </Button>
                    {farm.verificationStatus === "Approved" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => handleDeactivate(farm._id)}
                        className="text-amber-700 border-amber-200"
                      >
                        <PauseCircle className="h-3.5 w-3.5 mr-1" />
                        Deactivate
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Preview Modal */}
      <Dialog
        open={Boolean(galleryFarm)}
        onOpenChange={(open) => !open && setGalleryFarm(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{galleryFarm?.farmName} — Uploaded Images</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 max-h-[480px] overflow-y-auto">
            {galleryFarm?.farmImages.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${src}-${i}`}
                src={src}
                alt={`${galleryFarm.farmName} ${i + 1}`}
                className="w-full h-48 object-cover rounded-xl border border-[#E6DFD1]"
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Farm Stay Complete Detail Modal */}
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
                <p><strong>Stay Type:</strong> {detailStay.stayType}</p>
                <p><strong>Price / Night:</strong> {formatCurrency(detailStay.pricePerNight)}</p>
                <p><strong>Total Rooms:</strong> {detailStay.totalRooms}</p>
                <p><strong>Max Guests:</strong> {detailStay.maxGuests}</p>
                <p><strong>Check-in:</strong> {detailStay.checkInTime}</p>
                <p><strong>Check-out:</strong> {detailStay.checkOutTime}</p>
                <p><strong>Linked Farm:</strong> {detailStay.farmId?.farmName || "N/A"}</p>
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
                <p><strong>Host:</strong> {detailStay.farmerId?.fullName || "N/A"}</p>
                <p><strong>Host Contact:</strong> {detailStay.farmerId?.mobileNumber || detailStay.farmerId?.email || "N/A"}</p>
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

export default function AdminFarmsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminFarmsContent />
    </ProtectedRoute>
  );
}
