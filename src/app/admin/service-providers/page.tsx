"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  FileText,
  Search,
  MessageSquare,
  Eye,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/adminNav";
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
import { ApiClientError } from "@/lib/api/authApi";
import {
  ServiceItem,
  ServiceProviderProfile,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";

const TABS = [
  { key: "all", label: "All Providers" },
  { key: "Pending", label: "Pending Verification" },
  { key: "Verified", label: "Active Providers" },
  { key: "Suspended", label: "Suspended Providers" },
  { key: "Rejected", label: "Rejected Providers" },
];

function AdminServiceProvidersContent() {
  const { toast } = useToast();
  const [statusTab, setStatusTab] = useState("all");
  const [search, setSearch] = useState("");
  const [providers, setProviders] = useState<ServiceProviderProfile[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<{
    provider: ServiceProviderProfile;
    services: ServiceItem[];
    bookingCount: number;
    actionHistory: Array<{
      _id: string;
      actionType: string;
      description: string;
      createdAt: string;
      adminId?: { name: string; email: string };
    }>;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await serviceProviderApi.adminGetProviders({
        status: statusTab,
        search,
      });
      setProviders(res.providers);
      setCounts(res.counts);
    } catch {
      toast({
        title: "Failed to load providers",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusTab, toast]);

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
      toast({ title: "Success", description: res.message, variant: "success" });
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
      portalSubtitle="Service Provider Verification"
      navItems={ADMIN_NAV_ITEMS}
      headerTitle="Service Provider Management"
      headerSubtitle="Verify provider accounts, inspect supporting documents, and manage account status."
      headerBadge={`${counts.Pending || 0} Pending`}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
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

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 absolute left-3 top-3 text-[#6B7280]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, business, location..."
              className="pl-9 h-10"
            />
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center text-sm text-[#6B7280]">
            Loading service providers...
          </div>
        ) : providers.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center text-sm text-[#6B7280]">
            No service providers found.
          </div>
        ) : (
          <div className="space-y-4">
            {providers.map((p) => (
              <div
                key={p._id}
                className="rounded-2xl bg-white border border-[#E6DFD1] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                        {p.fullName}
                      </h3>
                      {p.businessName && (
                        <span className="text-xs font-medium text-[#A47148]">
                          · {p.businessName}
                        </span>
                      )}
                      <Badge
                        variant={
                          p.verificationStatus === "Verified"
                            ? "forest"
                            : p.verificationStatus === "Pending"
                            ? "earth"
                            : "outline"
                        }
                      >
                        {p.verificationStatus}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#4B5563]">
                      {p.businessType} · {p.operatingLocation} · {p.email} ·{" "}
                      {p.phoneNumber}
                    </p>
                    <p className="text-xs text-[#374151] pt-1">
                      {p.serviceDescription}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      Address: {p.completeAddress}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          const res =
                            await serviceProviderApi.adminGetProviderDetails(
                              p._id
                            );
                          setDetailData(res);
                        } catch {
                          toast({
                            title: "Could not load full details",
                            variant: "error",
                          });
                        }
                      }}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1" />
                      View Full Details
                    </Button>
                    {p.verificationStatus !== "Verified" && (
                      <Button
                        size="sm"
                        disabled={busyId === p._id}
                        onClick={() =>
                          runAction(p._id, () =>
                            serviceProviderApi.adminVerifyProvider(p._id)
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Verify
                      </Button>
                    )}
                    {p.verificationStatus === "Pending" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === p._id}
                          onClick={() => {
                            const note = window.prompt(
                              "Enter additional information needed:"
                            );
                            if (!note?.trim()) return;
                            runAction(p._id, () =>
                              serviceProviderApi.adminRequestProviderInfo(
                                p._id,
                                note
                              )
                            );
                          }}
                        >
                          <MessageSquare className="h-3.5 w-3.5 mr-1" />
                          Request Info
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 border-red-200"
                          disabled={busyId === p._id}
                          onClick={() => {
                            const reason = window.prompt(
                              "Enter mandatory rejection reason:"
                            );
                            if (!reason?.trim()) return;
                            runAction(p._id, () =>
                              serviceProviderApi.adminRejectProvider(
                                p._id,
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
                    {p.verificationStatus === "Verified" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-amber-700 border-amber-200"
                        disabled={busyId === p._id}
                        onClick={() => {
                          const reason = window.prompt("Suspension reason:");
                          if (!reason?.trim()) return;
                          runAction(p._id, () =>
                            serviceProviderApi.adminSuspendProvider(
                              p._id,
                              reason
                            )
                          );
                        }}
                      >
                        <Ban className="h-3.5 w-3.5 mr-1" />
                        Suspend
                      </Button>
                    )}
                    {p.verificationStatus === "Suspended" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === p._id}
                        onClick={() =>
                          runAction(p._id, () =>
                            serviceProviderApi.adminReactivateProvider(p._id)
                          )
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5 mr-1" />
                        Reactivate
                      </Button>
                    )}
                  </div>
                </div>

                {p.supportingDocuments && p.supportingDocuments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EFECE3]">
                    {p.supportingDocuments.map((doc) => (
                      <a
                        key={doc._id}
                        href={
                          doc.documentId
                            ? `/api/documents/${doc.documentId}?redirect=1`
                            : "#"
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F2] border border-[#E6DFD1] px-3 py-1 text-xs font-medium text-[#1B4332] hover:bg-[#D8F3DC]"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#52B788]" />
                        {doc.originalName || doc.docLabel}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Service Provider Details Modal */}
      <Dialog
        open={Boolean(detailData)}
        onOpenChange={(open) => !open && setDetailData(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {detailData?.provider.fullName} — Full Service Provider Details
            </DialogTitle>
          </DialogHeader>
          {detailData && (
            <div className="space-y-4 mt-2 max-h-[70vh] overflow-y-auto text-xs">
              <div className="rounded-xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 grid sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[#6B7280]">Full Name: </span>
                  <strong className="text-[#1B4332]">
                    {detailData.provider.fullName}
                  </strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">Email: </span>
                  <strong>{detailData.provider.email}</strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">Phone: </span>
                  <strong>{detailData.provider.phoneNumber}</strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">Business Name: </span>
                  <strong>{detailData.provider.businessName || "—"}</strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">Business Type: </span>
                  <strong>{detailData.provider.businessType}</strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">Verification Status: </span>
                  <Badge variant="outline">
                    {detailData.provider.verificationStatus}
                  </Badge>
                </div>
                <div>
                  <span className="text-[#6B7280]">Operating Location: </span>
                  <strong>{detailData.provider.operatingLocation}</strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">PIN Code: </span>
                  <strong>{detailData.provider.pincode || "—"}</strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#6B7280]">Complete Address: </span>
                  <strong>{detailData.provider.completeAddress}</strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#6B7280]">Service Description: </span>
                  <span>{detailData.provider.serviceDescription}</span>
                </div>
                <div>
                  <span className="text-[#6B7280]">Total Services: </span>
                  <strong>{detailData.services.length}</strong>
                </div>
                <div>
                  <span className="text-[#6B7280]">Total Bookings: </span>
                  <strong>{detailData.bookingCount}</strong>
                </div>
              </div>

              {detailData.services.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-[#1B4332]">
                    Registered Services ({detailData.services.length})
                  </p>
                  <div className="space-y-1.5">
                    {detailData.services.map((s) => (
                      <div
                        key={s._id}
                        className="rounded-lg bg-[#FAF8F2] border border-[#E6DFD1] p-2.5 flex justify-between"
                      >
                        <span>
                          <strong>{s.serviceName}</strong> ({s.category})
                        </span>
                        <Badge variant="outline">{s.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailData.actionHistory.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-[#1B4332]">
                    Admin Action History
                  </p>
                  <div className="space-y-1.5">
                    {detailData.actionHistory.map((log) => (
                      <div
                        key={log._id}
                        className="rounded-lg border border-[#E6DFD1] p-2.5"
                      >
                        <p className="font-medium text-[#1B4332]">
                          {log.description}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}

export default function AdminServiceProvidersPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminServiceProvidersContent />
    </ProtectedRoute>
  );
}
