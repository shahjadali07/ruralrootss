"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  UserPlus,
  Tractor,
  Users,
  Briefcase,
  Car,
  Palette,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  Loader2,
  ChevronDown,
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
import { ApiClientError, authApi } from "@/lib/api/authApi";
import {
  adminApi,
  AdminBookingRecord,
  AdminFarmerVerificationRecord,
  AdminTouristRecord,
} from "@/lib/api/adminApi";
import {
  serviceProviderApi,
  ServiceItem,
  ServiceProviderProfile,
} from "@/lib/api/serviceProviderApi";
import {
  artisanBusinessApi,
  ArtisanBusinessRecord,
} from "@/lib/api/artisanBusinessApi";

type RegistrationTab =
  | "farmers"
  | "tourists"
  | "providers"
  | "drivers"
  | "artisans";

const TAB_CONFIG: Array<{
  id: RegistrationTab;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
  requiresVerification: boolean;
}> = [
  {
    id: "farmers",
    label: "Farmer Registrations",
    shortLabel: "Farmers",
    icon: Tractor,
    requiresVerification: true,
  },
  {
    id: "tourists",
    label: "Tourist Registrations",
    shortLabel: "Tourists",
    icon: Users,
    requiresVerification: false,
  },
  {
    id: "providers",
    label: "Service Provider Registrations",
    shortLabel: "Service Providers",
    icon: Briefcase,
    requiresVerification: true,
  },
  {
    id: "drivers",
    label: "Driver Registrations",
    shortLabel: "Drivers",
    icon: Car,
    requiresVerification: true,
  },
  {
    id: "artisans",
    label: "Artisan Business Registrations",
    shortLabel: "Artisan Businesses",
    icon: Palette,
    requiresVerification: true,
  },
];

const STATUS_FILTERS: Record<
  RegistrationTab,
  Array<{ value: string; label: string }>
> = {
  farmers: [
    { value: "all", label: "All Statuses" },
    { value: "Pending", label: "Pending" },
    { value: "Under Review", label: "Under Review" },
    { value: "Verified", label: "Approved / Verified" },
    { value: "Rejected", label: "Rejected" },
    { value: "Suspended", label: "Suspended" },
  ],
  tourists: [
    { value: "all", label: "All Statuses" },
    { value: "active", label: "Active" },
    { value: "suspended", label: "Suspended" },
    { value: "inactive", label: "Inactive" },
  ],
  providers: [
    { value: "all", label: "All Statuses" },
    { value: "Pending", label: "Pending" },
    { value: "Verified", label: "Approved / Verified" },
    { value: "Rejected", label: "Rejected" },
    { value: "Suspended", label: "Suspended" },
  ],
  drivers: [
    { value: "all", label: "All Statuses" },
    { value: "Pending", label: "Pending" },
    { value: "Approved", label: "Approved" },
    { value: "Rejected", label: "Rejected" },
    { value: "Suspended", label: "Suspended" },
    { value: "Draft", label: "Draft" },
  ],
  artisans: [
    { value: "all", label: "All Statuses" },
    { value: "Pending", label: "Pending" },
    { value: "Approved", label: "Approved" },
    { value: "Rejected", label: "Rejected" },
  ],
};

const PAGE_SIZE = 10;

function statusBadgeVariant(
  status: string
): "forest" | "cream" | "earth" | "outline" {
  const s = status.toLowerCase();
  if (s === "verified" || s === "approved" || s === "active") return "forest";
  if (s === "pending" || s === "under review") return "cream";
  if (s === "rejected" || s === "suspended") return "earth";
  return "outline";
}

interface ConfirmActionState {
  type: "reject" | "suspend";
  tab: RegistrationTab;
  id: string;
  title: string;
  requireReason: boolean;
}

function RegistrationManagementContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") as RegistrationTab | null;

  const [activeTab, setActiveTab] = useState<RegistrationTab>(
    initialTab && TAB_CONFIG.some((t) => t.id === initialTab)
      ? initialTab
      : "farmers"
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Raw datasets per tab (fetched cleanly from existing APIs)
  const [farmers, setFarmers] = useState<AdminFarmerVerificationRecord[]>([]);
  const [tourists, setTourists] = useState<AdminTouristRecord[]>([]);
  const [providers, setProviders] = useState<ServiceProviderProfile[]>([]);
  const [drivers, setDrivers] = useState<ServiceItem[]>([]);
  const [artisans, setArtisans] = useState<ArtisanBusinessRecord[]>([]);

  // Detail modal states
  const [detailModal, setDetailModal] = useState<{
    tab: RegistrationTab;
    record: unknown;
    extra?: { bookings?: AdminBookingRecord[]; services?: ServiceItem[] };
  } | null>(null);

  // Confirmation + Rejection Reason modal
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState | null>(
    null
  );
  const [actionReason, setActionReason] = useState("");

  const loadTabData = useCallback(
    async (tab: RegistrationTab) => {
      setLoading(true);
      setError(null);
      try {
        if (tab === "farmers") {
          const res = await adminApi.getFarmerVerifications({ page: 1 });
          setFarmers(res.farmers || []);
        } else if (tab === "tourists") {
          const res = await adminApi.getTourists({ page: 1 });
          setTourists(res.tourists || []);
        } else if (tab === "providers") {
          const res = await serviceProviderApi.adminGetProviders({});
          setProviders(res.providers || []);
        } else if (tab === "drivers") {
          const res = await serviceProviderApi.adminGetServices({
            category: "Transportation",
          });
          setDrivers(res.services || []);
        } else if (tab === "artisans") {
          const res = await artisanBusinessApi.adminList({ page: 1 });
          setArtisans(res.businesses || []);
        }
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : err instanceof Error
            ? err.message
            : "Failed to load registrations.";
        setError(msg);
        toast({ title: "Load Failed", description: msg, variant: "error" });
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void loadTabData(activeTab);
  }, [activeTab, loadTabData]);

  const handleTabChange = (tab: RegistrationTab) => {
    setActiveTab(tab);
    setStatusFilter("all");
    setSearch("");
    setPage(1);
    setStatusMenuOpen(false);
  };

  // Compute KPI counts for active tab
  const kpiCounts = useMemo(() => {
    if (activeTab === "farmers") {
      return {
        total: farmers.length,
        pending: farmers.filter(
          (f) =>
            f.verificationStatus === "Pending" ||
            f.verificationStatus === "Under Review"
        ).length,
        approved: farmers.filter((f) => f.verificationStatus === "Verified")
          .length,
        rejected: farmers.filter((f) => f.verificationStatus === "Rejected")
          .length,
      };
    }
    if (activeTab === "tourists") {
      return {
        total: tourists.length,
        pending: 0,
        approved: tourists.filter((t) => t.accountStatus === "active").length,
        rejected: tourists.filter((t) => t.accountStatus === "suspended").length,
      };
    }
    if (activeTab === "providers") {
      return {
        total: providers.length,
        pending: providers.filter((p) => p.verificationStatus === "Pending")
          .length,
        approved: providers.filter((p) => p.verificationStatus === "Verified")
          .length,
        rejected: providers.filter((p) => p.verificationStatus === "Rejected")
          .length,
      };
    }
    if (activeTab === "drivers") {
      return {
        total: drivers.length,
        pending: drivers.filter((d) => d.status === "Pending").length,
        approved: drivers.filter((d) => d.status === "Approved").length,
        rejected: drivers.filter((d) => d.status === "Rejected").length,
      };
    }
    return {
      total: artisans.length,
      pending: artisans.filter((a) => a.verificationStatus === "Pending").length,
      approved: artisans.filter((a) => a.verificationStatus === "Approved")
        .length,
      rejected: artisans.filter((a) => a.verificationStatus === "Rejected")
        .length,
    };
  }, [activeTab, farmers, tourists, providers, drivers, artisans]);

  // Filtered rows for active tab
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (activeTab === "farmers") {
      return farmers.filter((f) => {
        const matchStatus =
          statusFilter === "all" || f.verificationStatus === statusFilter;
        const matchQuery =
          !q ||
          f.fullName.toLowerCase().includes(q) ||
          f.email.toLowerCase().includes(q) ||
          f.mobileNumber.toLowerCase().includes(q) ||
          `${f.district} ${f.state}`.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });
    }
    if (activeTab === "tourists") {
      return tourists.filter((t) => {
        const matchStatus =
          statusFilter === "all" || t.accountStatus === statusFilter;
        const matchQuery =
          !q ||
          t.name.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          (t.phone || "").toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });
    }
    if (activeTab === "providers") {
      return providers.filter((p) => {
        const matchStatus =
          statusFilter === "all" || p.verificationStatus === statusFilter;
        const matchQuery =
          !q ||
          p.fullName.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          (p.businessName || "").toLowerCase().includes(q) ||
          p.operatingLocation.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });
    }
    if (activeTab === "drivers") {
      return drivers.filter((d) => {
        const matchStatus = statusFilter === "all" || d.status === statusFilter;
        const providerName =
          typeof d.providerId === "object" ? d.providerId.fullName : "";
        const driverName = String(
          (d.categoryDetails as Record<string, unknown>)?.driverName || ""
        );
        const vehicleNo = String(
          (d.categoryDetails as Record<string, unknown>)?.vehicleNumber || ""
        );
        const matchQuery =
          !q ||
          d.serviceName.toLowerCase().includes(q) ||
          providerName.toLowerCase().includes(q) ||
          driverName.toLowerCase().includes(q) ||
          vehicleNo.toLowerCase().includes(q) ||
          d.operatingLocation.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });
    }
    return artisans.filter((a) => {
      const matchStatus =
        statusFilter === "all" || a.verificationStatus === statusFilter;
      const matchQuery =
        !q ||
        a.businessName.toLowerCase().includes(q) ||
        a.ownerName.toLowerCase().includes(q) ||
        a.businessCategory.toLowerCase().includes(q) ||
        `${a.location?.district || ""} ${a.location?.state || ""}`
          .toLowerCase()
          .includes(q);
      return matchStatus && matchQuery;
    });
  }, [
    activeTab,
    farmers,
    tourists,
    providers,
    drivers,
    artisans,
    search,
    statusFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleApprove = async (tab: RegistrationTab, id: string) => {
    setBusyId(id);
    try {
      let msg = "Registration approved.";
      if (tab === "farmers") {
        const res = await adminApi.verifyFarmer(id);
        msg = res.message;
      } else if (tab === "providers") {
        const res = await serviceProviderApi.adminVerifyProvider(id);
        msg = res.message;
      } else if (tab === "drivers") {
        const res = await serviceProviderApi.adminApproveService(id);
        msg = res.message;
      } else if (tab === "artisans") {
        const res = await artisanBusinessApi.adminApprove(id);
        msg = res.message;
      }
      toast({ title: "Approved", description: msg, variant: "success" });
      await loadTabData(tab);
    } catch (err) {
      toast({
        title: "Approval Failed",
        description:
          err instanceof ApiClientError ? err.message : "Operation failed.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReactivateTourist = async (id: string) => {
    setBusyId(id);
    try {
      const res = await authApi.adminUpdateUserStatus(id, "active");
      toast({ title: "Activated", description: res.message, variant: "success" });
      await loadTabData("tourists");
    } catch (err) {
      toast({
        title: "Update Failed",
        description:
          err instanceof ApiClientError ? err.message : "Operation failed.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    if (confirmAction.requireReason && !actionReason.trim()) {
      toast({
        title: "Reason Required",
        description: "Please enter a rejection reason before proceeding.",
        variant: "error",
      });
      return;
    }

    const { type, tab, id } = confirmAction;
    setBusyId(id);
    try {
      let msg = "Action completed.";
      if (type === "reject") {
        if (tab === "farmers") {
          const res = await adminApi.rejectFarmer(id, actionReason.trim());
          msg = res.message;
        } else if (tab === "providers") {
          const res = await serviceProviderApi.adminRejectProvider(
            id,
            actionReason.trim()
          );
          msg = res.message;
        } else if (tab === "drivers") {
          const res = await serviceProviderApi.adminRejectService(
            id,
            actionReason.trim()
          );
          msg = res.message;
        } else if (tab === "artisans") {
          const res = await artisanBusinessApi.adminReject(
            id,
            actionReason.trim()
          );
          msg = res.message;
        }
      } else if (type === "suspend") {
        if (tab === "tourists") {
          const res = await authApi.adminUpdateUserStatus(id, "suspended");
          msg = res.message;
        } else if (tab === "providers") {
          const res = await serviceProviderApi.adminSuspendProvider(
            id,
            actionReason.trim()
          );
          msg = res.message;
        } else if (tab === "drivers") {
          const res = await serviceProviderApi.adminSuspendService(
            id,
            actionReason.trim()
          );
          msg = res.message;
        } else if (tab === "farmers") {
          const res = await adminApi.updateFarmerAccountStatus(id, "suspend");
          msg = res.message;
        }
      }
      toast({ title: "Success", description: msg, variant: "success" });
      setConfirmAction(null);
      setActionReason("");
      await loadTabData(tab);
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

  const openDetail = async (tab: RegistrationTab, record: unknown) => {
    if (tab === "tourists") {
      const t = record as AdminTouristRecord;
      try {
        const res = await adminApi.getTouristDetails(t._id);
        setDetailModal({
          tab,
          record: res.tourist,
          extra: { bookings: res.bookings },
        });
        return;
      } catch {
        // Fallback to existing record
      }
    }
    if (tab === "providers") {
      const p = record as ServiceProviderProfile;
      try {
        const res = await serviceProviderApi.adminGetProviderDetails(p._id);
        setDetailModal({
          tab,
          record: res.provider,
          extra: { services: res.services },
        });
        return;
      } catch {
        // Fallback
      }
    }
    setDetailModal({ tab, record });
  };

  const activeTabMeta = TAB_CONFIG.find((t) => t.id === activeTab)!;
  const activeStatusLabel =
    STATUS_FILTERS[activeTab].find((s) => s.value === statusFilter)?.label ||
    "All Statuses";

  return (
    <DashboardShell
      portalTitle="RuralRoots Admin"
      portalSubtitle="Registration & Verification Hub"
      navItems={ADMIN_NAV_ITEMS}
      headerBadge="Registration Management"
      headerTitle="User & Partner Registrations"
      headerSubtitle="Review, filter, and verify Farmer, Tourist, Service Provider, Driver, and Artisan registrations."
    >
      <div className="space-y-6">
        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-[#1B4332]/10 bg-white p-2 shadow-xs">
          {TAB_CONFIG.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[#1B4332] text-white shadow-xs"
                    : "text-[#52606D] hover:bg-[#F8F5EC] hover:text-[#1F2933]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">{tab.label}</span>
                <span className="md:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Per-Tab KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            label={`Total ${activeTabMeta.shortLabel}`}
            value={kpiCounts.total}
            icon={UserPlus}
            accent="earth"
          />
          <StatsCard
            label="Pending Verification"
            value={activeTabMeta.requiresVerification ? kpiCounts.pending : "N/A"}
            icon={Clock}
            accent={
              activeTabMeta.requiresVerification && kpiCounts.pending > 0
                ? "earth"
                : "forest"
            }
            helper={
              activeTabMeta.requiresVerification
                ? "Awaiting admin review"
                : "Auto-active on signup"
            }
          />
          <StatsCard
            label={activeTab === "tourists" ? "Active Accounts" : "Approved / Verified"}
            value={kpiCounts.approved}
            icon={CheckCircle2}
            accent="forest"
          />
          <StatsCard
            label={activeTab === "tourists" ? "Suspended Accounts" : "Rejected"}
            value={kpiCounts.rejected}
            icon={XCircle}
            accent={kpiCounts.rejected > 0 ? "earth" : "sage"}
          />
        </div>

        {/* Search & Status Filter Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between rounded-2xl border border-[#1B4332]/10 bg-white p-4 shadow-xs">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52606D]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`Search ${activeTabMeta.shortLabel.toLowerCase()} by name, email, or location...`}
              className="pl-9"
            />
          </div>

          {/* Custom React Status Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((v) => !v)}
              className="flex w-full sm:w-52 items-center justify-between rounded-xl border border-[#1B4332]/20 bg-[#F8F5EC]/60 px-3.5 py-2 text-sm font-medium text-[#1F2933] hover:border-[#1B4332]/40 transition-colors"
            >
              <span className="truncate">{activeStatusLabel}</span>
              <ChevronDown className="h-4 w-4 text-[#52606D] shrink-0" />
            </button>
            {statusMenuOpen && (
              <div className="absolute right-0 z-20 mt-1.5 w-full sm:w-52 rounded-xl border border-[#1B4332]/15 bg-white py-1 shadow-lg">
                {STATUS_FILTERS[activeTab].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setStatusFilter(opt.value);
                      setPage(1);
                      setStatusMenuOpen(false);
                    }}
                    className={`flex w-full items-center px-3.5 py-2 text-left text-sm transition-colors ${
                      statusFilter === opt.value
                        ? "bg-[#D8F3DC]/60 font-semibold text-[#1B4332]"
                        : "text-[#1F2933] hover:bg-[#F8F5EC]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="rounded-2xl border border-[#1B4332]/10 bg-white shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-6">
              <DashboardSkeleton />
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <AlertTriangle className="h-8 w-8 text-red-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#1F2933]">{error}</p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => void loadTabData(activeTab)}
              >
                Retry
              </Button>
            </div>
          ) : paginatedRows.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={UserPlus}
                title={`No ${activeTabMeta.shortLabel} Found`}
                description="Try adjusting your search query or status filter."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1B4332]/10 bg-[#F8F5EC]/70 text-xs font-semibold uppercase tracking-wide text-[#52606D]">
                      <th className="py-3.5 px-4">Applicant / Name</th>
                      <th className="py-3.5 px-4">Contact</th>
                      <th className="py-3.5 px-4">Details / Location</th>
                      <th className="py-3.5 px-4">Registered</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1B4332]/10 text-sm">
                    {activeTab === "farmers" &&
                      (paginatedRows as AdminFarmerVerificationRecord[]).map(
                        (f) => {
                          const canVerify =
                            f.verificationStatus === "Pending" ||
                            f.verificationStatus === "Under Review";
                          return (
                            <tr key={f._id} className="hover:bg-[#F8F5EC]/40">
                              <td className="py-3.5 px-4 font-semibold text-[#1F2933]">
                                {f.fullName}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#52606D]">
                                <div>{f.email}</div>
                                <div>{f.mobileNumber}</div>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#52606D]">
                                {f.village}, {f.district}, {f.state}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#52606D] whitespace-nowrap">
                                {new Date(f.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-3.5 px-4">
                                <Badge
                                  variant={statusBadgeVariant(
                                    f.verificationStatus
                                  )}
                                >
                                  {f.verificationStatus}
                                </Badge>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openDetail("farmers", f)}
                                  >
                                    <Eye className="h-3.5 w-3.5 mr-1" />
                                    View
                                  </Button>
                                  {canVerify && (
                                    <>
                                      <Button
                                        size="sm"
                                        disabled={busyId === f._id}
                                        onClick={() =>
                                          handleApprove("farmers", f._id)
                                        }
                                      >
                                        {busyId === f._id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                        )}
                                        Approve
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="border-red-200 text-red-600 hover:bg-red-50"
                                        disabled={busyId === f._id}
                                        onClick={() => {
                                          setActionReason("");
                                          setConfirmAction({
                                            type: "reject",
                                            tab: "farmers",
                                            id: f._id,
                                            title: `Reject Farmer: ${f.fullName}`,
                                            requireReason: true,
                                          });
                                        }}
                                      >
                                        <XCircle className="h-3.5 w-3.5 mr-1" />
                                        Reject
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        }
                      )}

                    {activeTab === "tourists" &&
                      (paginatedRows as AdminTouristRecord[]).map((t) => (
                        <tr key={t._id} className="hover:bg-[#F8F5EC]/40">
                          <td className="py-3.5 px-4 font-semibold text-[#1F2933]">
                            {t.name}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D]">
                            <div>{t.email}</div>
                            <div>{t.phone || "No phone"}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D]">
                            Bookings: {t.bookingsCount ?? 0}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D] whitespace-nowrap">
                            {new Date(t.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge variant={statusBadgeVariant(t.accountStatus)}>
                              {t.accountStatus}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openDetail("tourists", t)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                View
                              </Button>
                              {t.accountStatus === "suspended" ? (
                                <Button
                                  size="sm"
                                  disabled={busyId === t._id}
                                  onClick={() => handleReactivateTourist(t._id)}
                                >
                                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                                  Activate
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-red-200 text-red-600 hover:bg-red-50"
                                  disabled={busyId === t._id}
                                  onClick={() => {
                                    setActionReason("");
                                    setConfirmAction({
                                      type: "suspend",
                                      tab: "tourists",
                                      id: t._id,
                                      title: `Suspend Tourist: ${t.name}`,
                                      requireReason: false,
                                    });
                                  }}
                                >
                                  <Ban className="h-3.5 w-3.5 mr-1" />
                                  Suspend
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}

                    {activeTab === "providers" &&
                      (paginatedRows as ServiceProviderProfile[]).map((p) => (
                        <tr key={p._id} className="hover:bg-[#F8F5EC]/40">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#1F2933]">
                              {p.fullName}
                            </div>
                            {p.businessName && (
                              <div className="text-xs text-[#52606D]">
                                {p.businessName}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D]">
                            <div>{p.email}</div>
                            <div>{p.phoneNumber}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D]">
                            <div>{p.businessType}</div>
                            <div>{p.operatingLocation}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D] whitespace-nowrap">
                            {new Date(p.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge
                              variant={statusBadgeVariant(p.verificationStatus)}
                            >
                              {p.verificationStatus}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openDetail("providers", p)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                View
                              </Button>
                              {p.verificationStatus === "Pending" && (
                                <>
                                  <Button
                                    size="sm"
                                    disabled={busyId === p._id}
                                    onClick={() =>
                                      handleApprove("providers", p._id)
                                    }
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-red-200 text-red-600 hover:bg-red-50"
                                    disabled={busyId === p._id}
                                    onClick={() => {
                                      setActionReason("");
                                      setConfirmAction({
                                        type: "reject",
                                        tab: "providers",
                                        id: p._id,
                                        title: `Reject Provider: ${p.fullName}`,
                                        requireReason: true,
                                      });
                                    }}
                                  >
                                    <XCircle className="h-3.5 w-3.5 mr-1" />
                                    Reject
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}

                    {activeTab === "drivers" &&
                      (paginatedRows as ServiceItem[]).map((d) => {
                        const details = (d.categoryDetails || {}) as Record<
                          string,
                          unknown
                        >;
                        const provider =
                          typeof d.providerId === "object" ? d.providerId : null;
                        return (
                          <tr key={d._id} className="hover:bg-[#F8F5EC]/40">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-[#1F2933]">
                                {String(
                                  details.driverName ||
                                    provider?.fullName ||
                                    d.serviceName
                                )}
                              </div>
                              <div className="text-xs text-[#52606D]">
                                {d.serviceName}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#52606D]">
                              <div>
                                {String(
                                  details.driverPhone ||
                                    provider?.phoneNumber ||
                                    "N/A"
                                )}
                              </div>
                              <div>{provider?.email || ""}</div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#52606D]">
                              <div>
                                {String(details.vehicleType || "Vehicle")}{" "}
                                {details.vehicleNumber
                                  ? `(${String(details.vehicleNumber)})`
                                  : ""}
                              </div>
                              <div>{d.operatingLocation}</div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#52606D] whitespace-nowrap">
                              {new Date(d.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4">
                              <Badge variant={statusBadgeVariant(d.status)}>
                                {d.status}
                              </Badge>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openDetail("drivers", d)}
                                >
                                  <Eye className="h-3.5 w-3.5 mr-1" />
                                  View
                                </Button>
                                {d.status === "Pending" && (
                                  <>
                                    <Button
                                      size="sm"
                                      disabled={busyId === d._id}
                                      onClick={() =>
                                        handleApprove("drivers", d._id)
                                      }
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="border-red-200 text-red-600 hover:bg-red-50"
                                      disabled={busyId === d._id}
                                      onClick={() => {
                                        setActionReason("");
                                        setConfirmAction({
                                          type: "reject",
                                          tab: "drivers",
                                          id: d._id,
                                          title: `Reject Driver Service: ${d.serviceName}`,
                                          requireReason: true,
                                        });
                                      }}
                                    >
                                      <XCircle className="h-3.5 w-3.5 mr-1" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {activeTab === "artisans" &&
                      (paginatedRows as ArtisanBusinessRecord[]).map((a) => (
                        <tr key={a._id} className="hover:bg-[#F8F5EC]/40">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#1F2933]">
                              {a.businessName}
                            </div>
                            <div className="text-xs text-[#52606D]">
                              Owner: {a.ownerName}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D]">
                            <div>{a.businessPhone || "N/A"}</div>
                            <div>
                              {typeof a.ownerId === "object"
                                ? a.ownerId.email || ""
                                : ""}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D]">
                            <div>{a.businessCategory}</div>
                            <div>
                              {a.location?.district}, {a.location?.state}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#52606D] whitespace-nowrap">
                            {new Date(a.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge
                              variant={statusBadgeVariant(a.verificationStatus)}
                            >
                              {a.verificationStatus}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openDetail("artisans", a)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                View
                              </Button>
                              {a.verificationStatus === "Pending" && (
                                <>
                                  <Button
                                    size="sm"
                                    disabled={busyId === a._id}
                                    onClick={() =>
                                      handleApprove("artisans", a._id)
                                    }
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-red-200 text-red-600 hover:bg-red-50"
                                    disabled={busyId === a._id}
                                    onClick={() => {
                                      setActionReason("");
                                      setConfirmAction({
                                        type: "reject",
                                        tab: "artisans",
                                        id: a._id,
                                        title: `Reject Business: ${a.businessName}`,
                                        requireReason: true,
                                      });
                                    }}
                                  >
                                    <XCircle className="h-3.5 w-3.5 mr-1" />
                                    Reject
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#1B4332]/10 px-4 py-3 text-xs text-[#52606D]">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1} to{" "}
                  {Math.min(safePage * PAGE_SIZE, filteredRows.length)} of{" "}
                  {filteredRows.length} registrations
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="font-medium text-[#1F2933]">
                    Page {safePage} of {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Registration Detail Dialog */}
      <Dialog
        open={Boolean(detailModal)}
        onOpenChange={(open) => {
          if (!open) setDetailModal(null);
        }}
      >
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Registration Profile Details</DialogTitle>
          </DialogHeader>
          {detailModal && (
            <div className="space-y-3 text-sm text-[#1F2933]">
              {detailModal.tab === "farmers" &&
                (() => {
                  const f = detailModal.record as AdminFarmerVerificationRecord;
                  return (
                    <div className="space-y-2">
                      <p>
                        <strong>Full Name:</strong> {f.fullName}
                      </p>
                      <p>
                        <strong>Email:</strong> {f.email}
                      </p>
                      <p>
                        <strong>Mobile:</strong> {f.mobileNumber}
                      </p>
                      <p>
                        <strong>Address:</strong> {f.address}, {f.village},{" "}
                        {f.district}, {f.state} - {f.pincode}
                      </p>
                      <div className="flex items-center gap-2">
                        <strong>Status:</strong>
                        <Badge variant={statusBadgeVariant(f.verificationStatus)}>
                          {f.verificationStatus}
                        </Badge>
                      </div>
                      {f.rejectionReason && (
                        <p className="text-red-600">
                          <strong>Rejection Reason:</strong> {f.rejectionReason}
                        </p>
                      )}
                      <p className="text-xs text-[#52606D]">
                        Registered: {new Date(f.createdAt).toLocaleString()}
                      </p>
                    </div>
                  );
                })()}

              {detailModal.tab === "tourists" &&
                (() => {
                  const t = detailModal.record as AdminTouristRecord;
                  return (
                    <div className="space-y-2">
                      <p>
                        <strong>Name:</strong> {t.name}
                      </p>
                      <p>
                        <strong>Email:</strong> {t.email}
                      </p>
                      <p>
                        <strong>Phone:</strong> {t.phone || "N/A"}
                      </p>
                      <div className="flex items-center gap-2">
                        <strong>Account Status:</strong>
                        <Badge variant={statusBadgeVariant(t.accountStatus)}>
                          {t.accountStatus}
                        </Badge>
                      </div>
                      <p>
                        <strong>Total Bookings:</strong>{" "}
                        {detailModal.extra?.bookings?.length ??
                          t.bookingsCount ??
                          0}
                      </p>
                      <p className="text-xs text-[#52606D]">
                        Joined: {new Date(t.createdAt).toLocaleString()}
                      </p>
                    </div>
                  );
                })()}

              {detailModal.tab === "providers" &&
                (() => {
                  const p = detailModal.record as ServiceProviderProfile;
                  return (
                    <div className="space-y-2">
                      <p>
                        <strong>Full Name:</strong> {p.fullName}
                      </p>
                      <p>
                        <strong>Business:</strong> {p.businessName || "Individual"}{" "}
                        ({p.businessType})
                      </p>
                      <p>
                        <strong>Email / Phone:</strong> {p.email} /{" "}
                        {p.phoneNumber}
                      </p>
                      <p>
                        <strong>Operating Location:</strong>{" "}
                        {p.operatingLocation}
                      </p>
                      <p>
                        <strong>Address:</strong> {p.completeAddress}
                      </p>
                      <p>
                        <strong>Description:</strong> {p.serviceDescription}
                      </p>
                      <div className="flex items-center gap-2">
                        <strong>Status:</strong>
                        <Badge variant={statusBadgeVariant(p.verificationStatus)}>
                          {p.verificationStatus}
                        </Badge>
                      </div>
                      {p.rejectionReason && (
                        <p className="text-red-600">
                          <strong>Rejection Reason:</strong> {p.rejectionReason}
                        </p>
                      )}
                      <p className="text-xs text-[#52606D]">
                        Registered: {new Date(p.createdAt).toLocaleString()}
                      </p>
                    </div>
                  );
                })()}

              {detailModal.tab === "drivers" &&
                (() => {
                  const d = detailModal.record as ServiceItem;
                  const details = (d.categoryDetails || {}) as Record<
                    string,
                    unknown
                  >;
                  return (
                    <div className="space-y-2">
                      <p>
                        <strong>Service Name:</strong> {d.serviceName}
                      </p>
                      <p>
                        <strong>Driver Name:</strong>{" "}
                        {String(details.driverName || "N/A")}
                      </p>
                      <p>
                        <strong>Driver Phone:</strong>{" "}
                        {String(details.driverPhone || "N/A")}
                      </p>
                      <p>
                        <strong>Vehicle Type / Number:</strong>{" "}
                        {String(details.vehicleType || "N/A")} -{" "}
                        {String(details.vehicleNumber || "N/A")}
                      </p>
                      <p>
                        <strong>Operating Location:</strong>{" "}
                        {d.operatingLocation}
                      </p>
                      <div className="flex items-center gap-2">
                        <strong>Status:</strong>
                        <Badge variant={statusBadgeVariant(d.status)}>
                          {d.status}
                        </Badge>
                      </div>
                      {d.rejectionReason && (
                        <p className="text-red-600">
                          <strong>Rejection Reason:</strong> {d.rejectionReason}
                        </p>
                      )}
                      <p className="text-xs text-[#52606D]">
                        Submitted: {new Date(d.createdAt).toLocaleString()}
                      </p>
                    </div>
                  );
                })()}

              {detailModal.tab === "artisans" &&
                (() => {
                  const a = detailModal.record as ArtisanBusinessRecord;
                  return (
                    <div className="space-y-2">
                      <p>
                        <strong>Business Name:</strong> {a.businessName}
                      </p>
                      <p>
                        <strong>Owner Name:</strong> {a.ownerName}
                      </p>
                      <p>
                        <strong>Category:</strong> {a.businessCategory}
                      </p>
                      <p>
                        <strong>Location:</strong> {a.location?.address},{" "}
                        {a.location?.villageOrCity}, {a.location?.district},{" "}
                        {a.location?.state} - {a.location?.pincode}
                      </p>
                      <p>
                        <strong>Description:</strong> {a.businessDescription}
                      </p>
                      <div className="flex items-center gap-2">
                        <strong>Status:</strong>
                        <Badge variant={statusBadgeVariant(a.verificationStatus)}>
                          {a.verificationStatus}
                        </Badge>
                      </div>
                      {a.rejectionReason && (
                        <p className="text-red-600">
                          <strong>Rejection Reason:</strong> {a.rejectionReason}
                        </p>
                      )}
                      <p className="text-xs text-[#52606D]">
                        Submitted: {new Date(a.createdAt).toLocaleString()}
                      </p>
                    </div>
                  );
                })()}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation & Rejection Reason Dialog */}
      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAction(null);
            setActionReason("");
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmAction?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-[#52606D]">
              {confirmAction?.type === "reject"
                ? "Please provide a clear rejection reason. The applicant will see this reason."
                : "Are you sure you want to suspend this account? They will not be able to access platform features until reactivated."}
            </p>
            {confirmAction?.requireReason && (
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Enter rejection reason..."
                className="w-full rounded-xl border border-[#1B4332]/20 p-3 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setConfirmAction(null);
                  setActionReason("");
                }}
              >
                Cancel
              </Button>
              <Button
                className="bg-red-600 hover:bg-red-700 text-white"
                disabled={Boolean(busyId)}
                onClick={executeConfirmedAction}
              >
                {busyId ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : null}
                Confirm {confirmAction?.type === "reject" ? "Rejection" : "Suspension"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}

export default function AdminRegistrationsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <Suspense fallback={<DashboardSkeleton />}>
        <RegistrationManagementContent />
      </Suspense>
    </ProtectedRoute>
  );
}
