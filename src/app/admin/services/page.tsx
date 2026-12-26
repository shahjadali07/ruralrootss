"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Ban,
  MessageSquare,
  Search,
  FileText,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/adminNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import {
  SERVICE_CATEGORIES,
  ServiceItem,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";
import { formatCurrency } from "@/lib/utils";

const STATUS_TABS = [
  { key: "all", label: "All Services" },
  { key: "Pending", label: "Pending Approval" },
  { key: "Approved", label: "Approved Services" },
  { key: "Rejected", label: "Rejected Services" },
  { key: "Suspended", label: "Suspended Services" },
];

function AdminServicesContent() {
  const { toast } = useToast();
  const [statusTab, setStatusTab] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await serviceProviderApi.adminGetServices({
        status: statusTab,
        category: categoryFilter,
        search,
      });
      setServices(res.services);
      setCounts(res.counts);
    } catch {
      toast({ title: "Failed to load services", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search, statusTab, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const runAction = async (id: string, fn: () => Promise<{ message: string }>) => {
    setBusyId(id);
    try {
      const res = await fn();
      toast({ title: "Updated", description: res.message, variant: "success" });
      await load();
    } catch (err) {
      toast({
        title: "Action Failed",
        description:
          err instanceof ApiClientError ? err.message : "Operation failed.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell
      portalTitle="Admin Console"
      portalSubtitle="Service Approval Management"
      navItems={ADMIN_NAV_ITEMS}
      headerTitle="Service Approvals"
      headerSubtitle="Review service listings, inspect pricing & images, and manage publication."
      headerBadge={`${counts.Pending || 0} Pending`}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusTab(t.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                  statusTab === t.key
                    ? "bg-[#1B4332] text-white border-[#1B4332]"
                    : "bg-white text-[#4B5563] border-[#E6DFD1]"
                }`}
              >
                {t.label}
                {t.key !== "all" && counts[t.key] !== undefined
                  ? ` (${counts[t.key]})`
                  : ""}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-xs"
            >
              <option value="all">All Categories</option>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="relative flex-1 sm:w-56">
              <Search className="h-4 w-4 absolute left-3 top-3 text-[#6B7280]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search service..."
                className="pl-9 h-10"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center text-sm text-[#6B7280]">
            Loading services...
          </div>
        ) : services.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center text-sm text-[#6B7280]">
            No services match the current filter.
          </div>
        ) : (
          <div className="space-y-4">
            {services.map((s) => {
              const prov =
                typeof s.providerId === "object" ? s.providerId : null;
              return (
                <div
                  key={s._id}
                  className="rounded-2xl bg-white border border-[#E6DFD1] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A47148]">
                          {s.category}
                        </span>
                        <Badge
                          variant={
                            s.status === "Approved"
                              ? "forest"
                              : s.status === "Pending"
                              ? "earth"
                              : "outline"
                          }
                        >
                          {s.status}
                        </Badge>
                      </div>
                      <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                        {s.serviceName}
                      </h3>
                      <p className="text-xs text-[#4B5563]">
                        {formatCurrency(s.price)} {s.pricingUnit} ·{" "}
                        {s.operatingLocation} · Capacity: {s.maxCapacity}
                      </p>
                      {prov && (
                        <p className="text-xs text-[#6B7280]">
                          Provider: <strong>{prov.fullName}</strong> (
                          {prov.verificationStatus}) · {prov.email}
                        </p>
                      )}
                      <p className="text-xs text-[#374151] pt-1">
                        {s.description}
                      </p>
                      {s.category === "Transportation" && s.categoryDetails && (
                        <div className="rounded-xl bg-[#FAF8F2] border border-[#E6DFD1] p-3 text-xs space-y-1.5 mt-2">
                          <p className="font-semibold text-[#1B4332]">
                            Vehicle &amp; Driver Verification Details
                          </p>
                          <p className="text-[#4B5563]">
                            Driver: {String(s.categoryDetails.driverName || "—")} · Exp:{" "}
                            {String(s.categoryDetails.drivingExperience || "—")} · Vehicle:{" "}
                            {String(s.categoryDetails.vehicleBrand || "")}{" "}
                            {String(s.categoryDetails.vehicleModel || "")} (
                            {String(s.categoryDetails.vehicleType || "—")}) · Reg:{" "}
                            {String(s.categoryDetails.vehicleRegistrationNumber || "—")} ·{" "}
                            {String(s.categoryDetails.acType || "AC")}
                          </p>
                          {s.privateVerification?.drivingLicenceNumber && (
                            <p className="text-[#A47148] font-medium">
                              Driving Licence No: {s.privateVerification.drivingLicenceNumber}
                            </p>
                          )}
                          {s.privateVerification?.documents &&
                            s.privateVerification.documents.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {s.privateVerification.documents.map((doc, idx) => (
                                  <a
                                    key={doc._id || idx}
                                    href={
                                      doc.documentId
                                        ? `/api/documents/${doc.documentId}?redirect=1`
                                        : "#"
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E6DFD1] px-2.5 py-1 text-[11px] font-medium text-[#1B4332] hover:bg-[#D8F3DC]"
                                  >
                                    <FileText className="h-3 w-3 text-[#52B788]" />
                                    {doc.docRole || doc.originalName}
                                  </a>
                                ))}
                              </div>
                            )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {s.status !== "Approved" && (
                        <Button
                          size="sm"
                          disabled={busyId === s._id}
                          onClick={() =>
                            runAction(s._id, () =>
                              serviceProviderApi.adminApproveService(s._id)
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Approve
                        </Button>
                      )}
                      {s.status === "Pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === s._id}
                            onClick={() => {
                              const note = window.prompt(
                                "Enter modification instructions:"
                              );
                              if (!note?.trim()) return;
                              runAction(s._id, () =>
                                serviceProviderApi.adminRequestServiceMods(
                                  s._id,
                                  note
                                )
                              );
                            }}
                          >
                            <MessageSquare className="h-3.5 w-3.5 mr-1" />
                            Request Changes
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 border-red-200"
                            disabled={busyId === s._id}
                            onClick={() => {
                              const reason = window.prompt(
                                "Enter rejection reason:"
                              );
                              if (!reason?.trim()) return;
                              runAction(s._id, () =>
                                serviceProviderApi.adminRejectService(
                                  s._id,
                                  reason
                                )
                              );
                            }}
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" />
                            Reject
                          </Button>
                        </>
                      )}
                      {s.status === "Approved" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-amber-700 border-amber-200"
                          disabled={busyId === s._id}
                          onClick={() => {
                            const reason = window.prompt("Suspension reason:");
                            if (!reason?.trim()) return;
                            runAction(s._id, () =>
                              serviceProviderApi.adminSuspendService(
                                s._id,
                                reason
                              )
                            );
                          }}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" />
                          Suspend
                        </Button>
                      )}
                    </div>
                  </div>

                  {s.images && s.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {s.images.map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={url}
                          src={url}
                          alt={s.serviceName}
                          className="h-16 w-24 object-cover rounded-lg border border-[#E6DFD1]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

export default function AdminServicesPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminServicesContent />
    </ProtectedRoute>
  );
}
