"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { DashboardSkeleton } from "@/components/common/SkeletonCard";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/authApi";
import { stayApi, StayRecord } from "@/lib/api/stayApi";
import { MongoStayDetailsClient } from "@/components/farms/MongoStayDetailsClient";
import { MongoFarmDetailsClient } from "@/components/farms/MongoFarmDetailsClient";

export function MongoEntityDetailsRouter({ id }: { id: string }) {
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "stay"; stay: StayRecord }
    | { kind: "farm" }
    | { kind: "forbidden"; message: string }
  >({ kind: "loading" });

  useEffect(() => {
    let active = true;
    stayApi
      .getStayById(id)
      .then((res) => {
        if (!active) return;
        setState({ kind: "stay", stay: res.stay });
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 403) {
          setState({
            kind: "forbidden",
            message:
              err.message ||
              "This Farm Stay is currently awaiting admin approval or unavailable.",
          });
          return;
        }
        // 404 from /api/stays/:id means this ObjectId belongs to a Farm (or doesn't exist)
        setState({ kind: "farm" });
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (state.kind === "loading") {
    return (
      <div className="pt-28 pb-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl">
        <DashboardSkeleton />
      </div>
    );
  }

  if (state.kind === "stay") {
    return <MongoStayDetailsClient stay={state.stay} />;
  }

  if (state.kind === "forbidden") {
    return (
      <div className="pt-32 pb-20 px-4 sm:px-6 lg:px-8 mx-auto max-w-2xl text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="font-serif text-3xl font-bold text-[#1B4332]">
          Farm Stay Not Publicly Available
        </h1>
        <p className="text-sm text-[#52606D]">{state.message}</p>
        <Button asChild>
          <Link href="/farms">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Explore Farms
          </Link>
        </Button>
      </div>
    );
  }

  return <MongoFarmDetailsClient farmId={id} />;
}
