"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Tractor,
  Sprout,
  ShieldCheck,
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  Clock,
  BarChart3,
  ClipboardList,
  ArrowRight,
  RefreshCw,
  Briefcase,
  UserPlus,
  Activity,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ADMIN_NAV_ITEMS } from "@/components/admin/adminNav";
import { StatsCard } from "@/components/common/StatsCard";
import { DashboardSkeleton } from "@/components/common/SkeletonCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import { adminApi, AdminDashboardResponse } from "@/lib/api/adminApi";
import { formatCurrency } from "@/lib/utils";

function AdminDashboardContent() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dash, setDash] = useState<AdminDashboardResponse | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const statsRes = await adminApi.getDashboardStats();
      setDash(statsRes);
    } catch (err) {
      toast({
        title: "Failed to load admin dashboard",
        description:
          err instanceof ApiClientError ? err.message : "Please refresh.",
        variant: "error",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    adminApi
      .getDashboardStats()
      .then((statsRes) => {
        if (!active) return;
        setDash(statsRes);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          title: "Failed to load admin dashboard",
          description:
            err instanceof Error ? err.message : "Please try again.",
          variant: "error",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleRefresh = () => {
    setRefreshing(true);
    void loadAll();
  };

  const maxReg = Math.max(
    1,
    ...(dash?.charts.monthlyRegistrations.map(
      (m) => m.farmers + m.tourists
    ) || [1])
  );
  const maxBookStat = Math.max(
    1,
    ...(dash?.charts.bookingStatistics.map((b) => b.count) || [1])
  );

  const completionRate =
    dash && dash.stats.totalBookings > 0
      ? Math.round((dash.stats.completedBookings / dash.stats.totalBookings) * 100)
      : 0;

  return (
    <DashboardShell
      portalTitle="RuralRoots Admin"
      portalSubtitle={user?.email || "Administrator"}
      navItems={ADMIN_NAV_ITEMS}
      headerBadge="Role: Admin"
      headerTitle="Platform Overview & Analytics"
      headerSubtitle="Centralized platform metrics, revenue overview, bookings, and system activity."
      headerActions={
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/analytics">
              <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
              Analytics
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/registrations">
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Registration Management
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      }
    >
      {loading || !dash ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-8">
          {/* Primary KPI Overview Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              label="Total Users"
              value={dash.stats.totalUsers}
              icon={Users}
              accent="earth"
              helper="All registered platform accounts"
            />
            <StatsCard
              label="Total Farmers"
              value={dash.stats.totalFarmers}
              icon={Tractor}
              accent="forest"
              helper="Registered farmer hosts"
            />
            <StatsCard
              label="Total Tourists"
              value={dash.stats.totalTourists}
              icon={Users}
              accent="sage"
              helper="Traveler & guest accounts"
            />
            <StatsCard
              label="Total Service Providers"
              value={dash.stats.totalServiceProviders}
              icon={Briefcase}
              accent="earth"
              helper="Local guides, transport & hosts"
            />
            <StatsCard
              label="Total Farms"
              value={dash.stats.totalFarms}
              icon={Sprout}
              accent="forest"
              helper="Listed rural properties"
            />
            <StatsCard
              label="Total Bookings"
              value={dash.stats.totalBookings}
              icon={CalendarCheck}
              accent="sage"
              helper={`${dash.stats.completedBookings} completed (${completionRate}%)`}
            />
            <StatsCard
              label="Pending Approvals"
              value={dash.stats.pendingApprovals}
              icon={Clock}
              accent={dash.stats.pendingApprovals > 0 ? "earth" : "forest"}
              helper="Combined verifications awaiting review"
            />
            <StatsCard
              label="Revenue Overview"
              value={formatCurrency(dash.stats.totalRevenue)}
              icon={IndianRupee}
              accent="forest"
              helper="Confirmed bookings & farm orders"
            />
          </div>

          {/* Pending Approvals Breakdown + Quick Navigation */}
          <div className="rounded-2xl border border-[#1B4332]/10 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#1F2933]">
                  Pending Approvals Summary
                </h2>
                <p className="text-xs text-[#52606D] mt-0.5">
                  Combined verification queue across farmers, providers, businesses, and listings.
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/registrations">
                  Open Registration Management
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <Link
                href="/admin/registrations?tab=farmers"
                className="flex items-center justify-between rounded-xl border border-[#1B4332]/10 bg-[#F8F5EC]/60 p-4 hover:border-[#1B4332]/30 hover:bg-[#D8F3DC]/30 transition-colors"
              >
                <div>
                  <p className="text-xs font-medium text-[#52606D]">
                    Farmer KYC
                  </p>
                  <p className="text-xl font-bold text-[#1F2933] mt-0.5">
                    {dash.stats.pendingFarmerVerifications}
                  </p>
                </div>
                <ShieldCheck className="h-5 w-5 text-[#1B4332]" />
              </Link>

              <Link
                href="/admin/registrations?tab=providers"
                className="flex items-center justify-between rounded-xl border border-[#1B4332]/10 bg-[#F8F5EC]/60 p-4 hover:border-[#1B4332]/30 hover:bg-[#D8F3DC]/30 transition-colors"
              >
                <div>
                  <p className="text-xs font-medium text-[#52606D]">
                    Service Providers
                  </p>
                  <p className="text-xl font-bold text-[#1F2933] mt-0.5">
                    {dash.stats.pendingServiceProviders}
                  </p>
                </div>
                <Briefcase className="h-5 w-5 text-[#A47148]" />
              </Link>

              <Link
                href="/admin/registrations?tab=artisans"
                className="flex items-center justify-between rounded-xl border border-[#1B4332]/10 bg-[#F8F5EC]/60 p-4 hover:border-[#1B4332]/30 hover:bg-[#D8F3DC]/30 transition-colors"
              >
                <div>
                  <p className="text-xs font-medium text-[#52606D]">
                    Artisan Businesses
                  </p>
                  <p className="text-xl font-bold text-[#1F2933] mt-0.5">
                    {dash.stats.pendingArtisanBusinesses}
                  </p>
                </div>
                <UserPlus className="h-5 w-5 text-[#1B4332]" />
              </Link>

              <Link
                href="/admin/applications"
                className="flex items-center justify-between rounded-xl border border-[#1B4332]/10 bg-[#F8F5EC]/60 p-4 hover:border-[#1B4332]/30 hover:bg-[#D8F3DC]/30 transition-colors"
              >
                <div>
                  <p className="text-xs font-medium text-[#52606D]">
                    Farm Listings
                  </p>
                  <p className="text-xl font-bold text-[#1F2933] mt-0.5">
                    {dash.stats.pendingFarmApprovals}
                  </p>
                </div>
                <Sprout className="h-5 w-5 text-[#2D6A4F]" />
              </Link>

              <Link
                href="/admin/services"
                className="flex items-center justify-between rounded-xl border border-[#1B4332]/10 bg-[#F8F5EC]/60 p-4 hover:border-[#1B4332]/30 hover:bg-[#D8F3DC]/30 transition-colors"
              >
                <div>
                  <p className="text-xs font-medium text-[#52606D]">
                    Service Listings
                  </p>
                  <p className="text-xl font-bold text-[#1F2933] mt-0.5">
                    {dash.stats.pendingServices}
                  </p>
                </div>
                <CheckCircle2 className="h-5 w-5 text-[#52B788]" />
              </Link>
            </div>
          </div>

          {/* Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#1B4332]/10 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#1F2933]">
                    Monthly Registrations
                  </h2>
                  <p className="text-xs text-[#52606D]">
                    Farmers vs Tourists onboarding trend
                  </p>
                </div>
                <BarChart3 className="h-5 w-5 text-[#1B4332]" />
              </div>
              {dash.charts.monthlyRegistrations.length === 0 ? (
                <p className="text-sm text-[#52606D] py-8 text-center">
                  No registration history yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {dash.charts.monthlyRegistrations.map((row) => {
                    const fPct = Math.round((row.farmers / maxReg) * 100);
                    const tPct = Math.round((row.tourists / maxReg) * 100);
                    return (
                      <div key={row.month} className="space-y-1">
                        <div className="flex justify-between text-xs text-[#52606D]">
                          <span className="font-medium text-[#1F2933]">
                            {row.month}
                          </span>
                          <span>
                            {row.farmers} farmers - {row.tourists} tourists
                          </span>
                        </div>
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F8F5EC]">
                          <div
                            className="bg-[#1B4332] transition-all"
                            style={{ width: `${fPct}%` }}
                          />
                          <div
                            className="bg-[#52B788] transition-all"
                            style={{ width: `${tPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#1B4332]/10 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#1F2933]">
                    Booking Statistics
                  </h2>
                  <p className="text-xs text-[#52606D]">
                    Distribution across booking statuses
                  </p>
                </div>
                <CalendarCheck className="h-5 w-5 text-[#1B4332]" />
              </div>
              <div className="space-y-3">
                {dash.charts.bookingStatistics.map((b) => {
                  const pct = Math.round((b.count / maxBookStat) * 100);
                  return (
                    <div key={b.status} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="capitalize font-medium text-[#1F2933]">
                          {b.status}
                        </span>
                        <span className="text-[#52606D]">{b.count}</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#F8F5EC]">
                        <div
                          className="h-full rounded-full bg-[#2D6A4F] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Bookings & Recent Platform Activities */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Bookings */}
            <div className="rounded-2xl border border-[#1B4332]/10 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-[#1B4332]" />
                  <h2 className="font-heading text-lg font-bold text-[#1F2933]">
                    Recent Bookings
                  </h2>
                </div>
                <Link
                  href="/admin/bookings"
                  className="text-xs font-semibold text-[#1B4332] hover:underline"
                >
                  View All
                </Link>
              </div>
              {dash.recentBookings.length === 0 ? (
                <p className="text-sm text-[#52606D] py-6 text-center">
                  No bookings recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[#1B4332]/10">
                  {dash.recentBookings.map((booking) => (
                    <div
                      key={booking._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1F2933] truncate">
                          {booking.farm?.farmName || "Farm Stay Booking"}
                        </p>
                        <p className="text-xs text-[#52606D] truncate">
                          {booking.customer?.name || "Guest"} -{" "}
                          {new Date(booking.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-[#1F2933]">
                          {formatCurrency(booking.totalAmount || 0)}
                        </span>
                        <Badge
                          variant={
                            booking.status === "completed" ||
                            booking.status === "confirmed"
                              ? "forest"
                              : booking.status === "cancelled" ||
                                booking.status === "rejected"
                              ? "earth"
                              : "cream"
                          }
                        >
                          {booking.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activities */}
            <div className="rounded-2xl border border-[#1B4332]/10 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-[#1B4332]" />
                  <h2 className="font-heading text-lg font-bold text-[#1F2933]">
                    Recent Activities
                  </h2>
                </div>
                <Link
                  href="/admin/logs"
                  className="text-xs font-semibold text-[#1B4332] hover:underline"
                >
                  Audit Logs
                </Link>
              </div>
              {!dash.recentActivities || dash.recentActivities.length === 0 ? (
                <p className="text-sm text-[#52606D] py-6 text-center">
                  No recent admin activity logged.
                </p>
              ) : (
                <div className="divide-y divide-[#1B4332]/10">
                  {dash.recentActivities.map((log) => (
                    <div
                      key={log._id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1F2933]">
                          {log.description}
                        </p>
                        <p className="text-xs text-[#52606D] mt-0.5">
                          {log.adminId?.name || "Admin"} -{" "}
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {log.targetModel}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Platform Quick Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              href="/admin/registrations"
              className="group rounded-2xl border border-[#1B4332]/10 bg-white p-5 shadow-xs hover:border-[#1B4332]/30 transition-all"
            >
              <div className="flex items-center justify-between">
                <UserPlus className="h-5 w-5 text-[#1B4332]" />
                <ArrowRight className="h-4 w-4 text-[#52606D] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-[#1F2933]">
                Registration Management
              </h3>
              <p className="text-xs text-[#52606D] mt-1">
                Review farmers, tourists, service providers, drivers & artisan businesses
              </p>
            </Link>

            <Link
              href="/admin/bookings"
              className="group rounded-2xl border border-[#1B4332]/10 bg-white p-5 shadow-xs hover:border-[#1B4332]/30 transition-all"
            >
              <div className="flex items-center justify-between">
                <CalendarCheck className="h-5 w-5 text-[#2D6A4F]" />
                <ArrowRight className="h-4 w-4 text-[#52606D] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-[#1F2933]">
                Monitor Bookings
              </h3>
              <p className="text-xs text-[#52606D] mt-1">
                {dash.stats.totalBookings} total platform bookings
              </p>
            </Link>

            <Link
              href="/admin/analytics"
              className="group rounded-2xl border border-[#1B4332]/10 bg-white p-5 shadow-xs hover:border-[#1B4332]/30 transition-all"
            >
              <div className="flex items-center justify-between">
                <BarChart3 className="h-5 w-5 text-[#A47148]" />
                <ArrowRight className="h-4 w-4 text-[#52606D] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-[#1F2933]">
                Reports & Analytics
              </h3>
              <p className="text-xs text-[#52606D] mt-1">
                Deep dive into growth, revenue & top destinations
              </p>
            </Link>

            <Link
              href="/admin/logs"
              className="group rounded-2xl border border-[#1B4332]/10 bg-white p-5 shadow-xs hover:border-[#1B4332]/30 transition-all"
            >
              <div className="flex items-center justify-between">
                <ClipboardList className="h-5 w-5 text-[#1B4332]" />
                <ArrowRight className="h-4 w-4 text-[#52606D] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-[#1F2933]">
                Activity Audit Logs
              </h3>
              <p className="text-xs text-[#52606D] mt-1">
                Track all admin verifications and moderation actions
              </p>
            </Link>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminDashboardContent />
    </ProtectedRoute>
  );
}
