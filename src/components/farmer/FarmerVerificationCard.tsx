"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Clock,
  XCircle,
  AlertCircle,
  ArrowRight,
  Ban,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FarmerProfileRecord } from "@/lib/api/farmerApi";

interface FarmerVerificationCardProps {
  profile: FarmerProfileRecord | null | undefined;
  showActionLink?: boolean;
}

export function FarmerVerificationCard({
  profile,
  showActionLink = true,
}: FarmerVerificationCardProps) {
  if (!profile || !profile.profileCompleted) {
    return (
      <div className="rounded-2xl border border-[#A47148]/30 bg-[#F8F5EC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#A47148]/15 text-[#A47148]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-base font-bold text-[#1F2933]">
                Profile Required Before Farm Registration
              </h3>
              <Badge variant="cream">Incomplete</Badge>
            </div>
            <p className="text-sm text-[#52606D] mt-1">
              Complete your farmer/host profile to submit it for admin verification. You can register farms once your profile is approved.
            </p>
          </div>
        </div>
        {showActionLink && (
          <Button asChild size="sm" className="shrink-0">
            <Link href="/farmer/profile">
              Complete Profile <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
      </div>
    );
  }

  const status = profile.verificationStatus || "Pending";

  if (status === "Verified") {
    return (
      <div className="rounded-2xl border border-[#1B4332]/20 bg-[#D8F3DC]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-base font-bold text-[#1B4332]">
                Profile Verified
              </h3>
              <Badge variant="forest">Approved</Badge>
            </div>
            <p className="text-sm text-[#1F2933]/80 mt-1">
              Your farmer/host profile is verified. Farm registration is enabled for your account.
            </p>
          </div>
        </div>
        {showActionLink && (
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link href="/farmer/profile">View Profile</Link>
          </Button>
        )}
      </div>
    );
  }

  if (status === "Rejected") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-base font-bold text-red-900">
                Profile Verification Rejected
              </h3>
              <Badge variant="earth">Rejected</Badge>
            </div>
            <p className="text-sm text-red-800 mt-1">
              {profile.rejectionReason
                ? `Reason: ${profile.rejectionReason}`
                : "Your profile did not pass admin verification."}
            </p>
            <p className="text-xs text-red-700 mt-1">
              Please update your profile details and save to resubmit for admin review.
            </p>
          </div>
        </div>
        {showActionLink && (
          <Button
            asChild
            size="sm"
            className="shrink-0 bg-red-600 hover:bg-red-700 text-white"
          >
            <Link href="/farmer/profile">
              Update &amp; Resubmit <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
      </div>
    );
  }

  if (status === "Suspended") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
            <Ban className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-base font-bold text-red-900">
                Profile Suspended
              </h3>
              <Badge variant="earth">Suspended</Badge>
            </div>
            <p className="text-sm text-red-800 mt-1">
              Your farmer/host profile is currently suspended. Farm registration is disabled.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-heading text-base font-bold text-amber-950">
              Profile Verification Pending
            </h3>
            <Badge variant="cream">{status}</Badge>
          </div>
          <p className="text-sm text-amber-900 mt-1">
            Your profile is currently awaiting admin verification. You will be able to register your farm once your profile has been approved.
          </p>
        </div>
      </div>
      {showActionLink && (
        <Button asChild size="sm" variant="outline" className="shrink-0">
          <Link href="/farmer/profile">
            View Profile Verification Status
          </Link>
        </Button>
      )}
    </div>
  );
}
