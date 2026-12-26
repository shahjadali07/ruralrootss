"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import {
  PROVIDER_BUSINESS_TYPES,
  ProviderBusinessType,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";

export default function ServiceProviderRegisterPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<ProviderBusinessType>(
    "Individual Service Provider"
  );
  const [serviceDescription, setServiceDescription] = useState("");
  const [operatingLocation, setOperatingLocation] = useState("");
  const [completeAddress, setCompleteAddress] = useState("");
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !fullName.trim() ||
      !email.trim() ||
      !phoneNumber.trim() ||
      !password ||
      !serviceDescription.trim() ||
      !operatingLocation.trim() ||
      !completeAddress.trim()
    ) {
      toast({
        title: "Missing Required Fields",
        description: "Please fill all required personal and business fields.",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName.trim());
      fd.append("email", email.trim());
      fd.append("phoneNumber", phoneNumber.trim());
      fd.append("password", password);
      fd.append("businessName", businessName.trim());
      fd.append("businessType", businessType);
      fd.append("serviceDescription", serviceDescription.trim());
      fd.append("operatingLocation", operatingLocation.trim());
      fd.append("completeAddress", completeAddress.trim());
      if (profileFile) fd.append("profileImage", profileFile);
      for (const f of docFiles) fd.append("supportingDocuments", f);

      const res = await serviceProviderApi.registerProvider(fd);
      toast({
        title: "Registration Submitted",
        description: res.message,
        variant: "success",
      });
      router.push(
        `/verify-email?email=${encodeURIComponent(res.user.email)}`
      );
    } catch (err) {
      toast({
        title: "Registration Failed",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Could not register service provider.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-28 pb-20 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
      <div className="rounded-3xl bg-white border border-[#E6DFD1] shadow-sm p-6 sm:p-10 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#D8F3DC] px-3 py-1 text-xs font-semibold text-[#1B4332]">
            <Briefcase className="h-3.5 w-3.5" />
            RuralRoots Service Provider Onboarding
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1B4332]">
            Register as a Service Provider
          </h1>
          <p className="text-sm text-[#4B5563]">
            Offer rural transportation, local guiding, catering, equipment
            rentals, or cultural experiences to verified travelers.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#A47148]">
              Personal Information
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Full Name *
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ramesh Verma"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Email Address *
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ramesh@example.in"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Phone Number *
                </label>
                <Input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Password *
                </label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  required
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-[#EFECE3] pt-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#A47148]">
              Business &amp; Service Details
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Business / Organization Name (Optional)
                </label>
                <Input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Kashi Heritage Guides"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Business Type *
                </label>
                <select
                  value={businessType}
                  onChange={(e) =>
                    setBusinessType(e.target.value as ProviderBusinessType)
                  }
                  className="w-full h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-sm text-[#1F2937]"
                >
                  {PROVIDER_BUSINESS_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Operating Location *
                </label>
                <Input
                  value={operatingLocation}
                  onChange={(e) => setOperatingLocation(e.target.value)}
                  placeholder="Varanasi, Uttar Pradesh"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Complete Address *
                </label>
                <Input
                  value={completeAddress}
                  onChange={(e) => setCompleteAddress(e.target.value)}
                  placeholder="Dashashwamedh Road, Ward 12"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1B4332] mb-1">
                Service Description *
              </label>
              <textarea
                rows={3}
                value={serviceDescription}
                onChange={(e) => setServiceDescription(e.target.value)}
                placeholder="Describe the rural tourism services you provide..."
                className="w-full rounded-xl border border-[#E6DFD1] p-3 text-sm text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#52B788]/40"
                required
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Profile Image (Optional)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setProfileFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-[#4B5563] file:mr-3 file:py-2 file:px-3 file:rounded-full file:border-0 file:bg-[#D8F3DC] file:text-[#1B4332] file:font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">
                  Supporting Verification Documents (Optional, PDF/Images)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) =>
                    setDocFiles(Array.from(e.target.files || []).slice(0, 4))
                  }
                  className="block w-full text-xs text-[#4B5563] file:mr-3 file:py-2 file:px-3 file:rounded-full file:border-0 file:bg-[#F8F5EC] file:text-[#1B4332] file:font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-[#6B7280]">
              Already registered?{" "}
              <Link href="/login" className="text-[#1B4332] font-semibold underline">
                Sign in
              </Link>
            </p>
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Creating Account...
                </>
              ) : (
                <>
                  Submit Registration
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
