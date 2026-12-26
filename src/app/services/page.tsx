"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, MapPin, Star, Users, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  SERVICE_CATEGORIES,
  VEHICLE_TYPES,
  ServiceItem,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";
import { formatCurrency } from "@/lib/utils";

export default function ServicesMarketplacePage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [vehicleType, setVehicleType] = useState("all");
  const [acType, setAcType] = useState("all");
  const [minCapacity, setMinCapacity] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("recent");
  const [loading, setLoading] = useState(true);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await serviceProviderApi.getPublicServices({
        category,
        search,
        vehicleType,
        acType,
        minCapacity,
        maxPrice,
        sort,
      });
      setServices(res.services);
    } catch {
      setServices([]);
    } finally {
      setLoading(false);
    }
  }, [acType, category, maxPrice, minCapacity, search, sort, vehicleType]);

  useEffect(() => {
    const t = setTimeout(loadServices, 250);
    return () => clearTimeout(t);
  }, [loadServices]);

  return (
    <div className="pt-28 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      <div className="space-y-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#A47148]">
          Verified Rural Services
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1B4332]">
          Explore Local Guides, Transport &amp; Rural Experiences
        </h1>
        <p className="text-sm sm:text-base text-[#4B5563] max-w-2xl">
          Book trusted transportation, village guides, authentic catering, and
          outdoor activities directly from verified RuralRoots service partners.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-[#E6DFD1] p-4 space-y-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 absolute left-3 top-3 text-[#6B7280]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services, activities, or locations..."
              className="pl-9"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm"
          >
            <option value="recent">Recently Added</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
              category === "all"
                ? "bg-[#1B4332] text-white border-[#1B4332]"
                : "bg-[#FAF8F2] text-[#4B5563] border-[#E6DFD1]"
            }`}
          >
            All Categories
          </button>
          {SERVICE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                category === c
                  ? "bg-[#1B4332] text-white border-[#1B4332]"
                  : "bg-[#FAF8F2] text-[#4B5563] border-[#E6DFD1]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {(category === "Transportation" || category === "all") && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EFECE3]">
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              className="h-9 rounded-xl border border-[#E6DFD1] bg-[#FAF8F2] px-2.5 text-xs"
            >
              <option value="all">All Vehicle Types</option>
              {VEHICLE_TYPES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <select
              value={acType}
              onChange={(e) => setAcType(e.target.value)}
              className="h-9 rounded-xl border border-[#E6DFD1] bg-[#FAF8F2] px-2.5 text-xs"
            >
              <option value="all">AC / Non-AC (Any)</option>
              <option value="AC">AC Only</option>
              <option value="Non-AC">Non-AC</option>
            </select>
            <Input
              type="number"
              min={1}
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
              placeholder="Min Passengers"
              className="h-9 text-xs"
            />
            <Input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max Price (₹)"
              className="h-9 text-xs"
            />
          </div>
        )}
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-2xl bg-white border border-[#E6DFD1] animate-pulse"
            />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E6DFD1] p-12 text-center space-y-2">
          <p className="font-serif text-lg font-semibold text-[#1B4332]">
            No matching verified services found
          </p>
          <p className="text-sm text-[#6B7280]">
            Try clearing your filters or searching a different location.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((s) => {
            const prov =
              typeof s.providerId === "object" ? s.providerId : null;
            return (
              <div
                key={s._id}
                className="rounded-2xl bg-white border border-[#E6DFD1] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="h-44 bg-[#F8F5EC] relative overflow-hidden">
                    {s.images?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.images[0]}
                        alt={s.serviceName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#6B7280]">
                        {s.category}
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <Badge variant="forest">{s.category}</Badge>
                    </div>
                  </div>
                  <div className="p-5 space-y-2">
                    <h2 className="font-serif font-bold text-lg text-[#1B4332] line-clamp-1">
                      {s.serviceName}
                    </h2>
                    <p className="text-xs text-[#4B5563] line-clamp-2">
                      {s.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280] pt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#52B788]" />
                        {s.operatingLocation}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-[#52B788]" />
                        Max {s.maxCapacity}
                      </span>
                      {s.reviewCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                          <Star className="h-3.5 w-3.5 fill-amber-500" />
                          {s.averageRating} ({s.reviewCount})
                        </span>
                      )}
                    </div>
                    {s.category === "Transportation" && s.categoryDetails && (
                      <p className="text-[11px] text-[#1B4332] font-medium">
                        {String(s.categoryDetails.vehicleModel || s.categoryDetails.vehicleType || "Car")} ·{" "}
                        {String(s.categoryDetails.acType || "AC")} · Driver:{" "}
                        {String(s.categoryDetails.driverName || prov?.fullName || "Verified Driver")}
                      </p>
                    )}
                    {prov && (
                      <p className="text-[11px] text-[#A47148] font-medium">
                        Provider: {prov.businessName || prov.fullName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-[#EFECE3] flex items-center justify-between">
                  <div>
                    <span className="text-lg font-bold text-[#1B4332]">
                      {formatCurrency(s.price)}
                    </span>{" "}
                    <span className="text-xs text-[#6B7280]">
                      {s.pricingUnit}
                    </span>
                  </div>
                  <Button size="sm" asChild>
                    <Link href={`/services/${s._id}`}>
                      Book Service
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
