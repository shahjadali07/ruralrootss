"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  User,
  Building2,
  MapPin,
  ShieldCheck,
  FileText,
  Settings,
  Upload,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import {
  PROVIDER_BUSINESS_TYPES,
  ProfileCompletion,
  ProviderBusinessType,
  ServiceProviderProfile,
  serviceProviderApi,
} from "@/lib/api/serviceProviderApi";

type ProfileSubTab =
  | "personal"
  | "business"
  | "address"
  | "verification"
  | "documents"
  | "settings";

const DOCUMENT_TYPES = [
  "Identity Proof",
  "Business Registration Certificate",
  "Address Proof",
  "Driving Licence",
  "Vehicle Registration Certificate",
  "Vehicle Insurance",
  "Other Supporting Documents",
];

export function ServiceProviderProfileSection({
  onProfileUpdated,
}: {
  onProfileUpdated?: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [subTab, setSubTab] = useState<ProfileSubTab>("personal");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [provider, setProvider] = useState<ServiceProviderProfile | null>(null);
  const [completion, setCompletion] = useState<ProfileCompletion>({
    percentage: 0,
    breakdown: {
      personal: 0,
      business: 0,
      address: 0,
      profilePicture: 0,
      documents: 0,
    },
    missingItems: [],
  });
  const [accountStatus, setAccountStatus] = useState("active");

  // Personal State
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [gender, setGender] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [shortBio, setShortBio] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [profilePicFile, setProfilePicFile] = useState<File | null>(null);

  // Business State
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<ProviderBusinessType>(
    "Individual Service Provider"
  );
  const [serviceDescription, setServiceDescription] = useState("");
  const [businessWebsite, setBusinessWebsite] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessContactNumber, setBusinessContactNumber] = useState("");
  const [yearOfEstablishment, setYearOfEstablishment] = useState("");
  const [businessLogoFile, setBusinessLogoFile] = useState<File | null>(null);

  // Address State
  const [country, setCountry] = useState("India");
  const [stateVal, setStateVal] = useState("");
  const [district, setDistrict] = useState("");
  const [cityOrVillage, setCityOrVillage] = useState("");
  const [operatingLocation, setOperatingLocation] = useState("");
  const [completeAddress, setCompleteAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [landmark, setLandmark] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");

  // Documents State
  const [newDocLabel, setNewDocLabel] = useState(DOCUMENT_TYPES[0]);
  const [newDocFiles, setNewDocFiles] = useState<File[]>([]);

  // Account Settings State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [bookingAlerts, setBookingAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(false);

  const syncFromProvider = useCallback((p: ServiceProviderProfile) => {
    setFullName(p.fullName || "");
    setPhoneNumber(p.phoneNumber || "");
    setGender(p.gender || "");
    setDateOfBirth(p.dateOfBirth || "");
    setShortBio(p.shortBio || "");
    setPreferredLanguage(p.preferredLanguage || "English");

    setBusinessName(p.businessName || "");
    setBusinessType(p.businessType || "Individual Service Provider");
    setServiceDescription(p.serviceDescription || "");
    setBusinessWebsite(p.businessWebsite || "");
    setBusinessEmail(p.businessEmail || "");
    setBusinessContactNumber(p.businessContactNumber || "");
    setYearOfEstablishment(p.yearOfEstablishment || "");

    setCountry(p.country || "India");
    setStateVal(p.state || "");
    setDistrict(p.district || "");
    setCityOrVillage(p.cityOrVillage || "");
    setOperatingLocation(p.operatingLocation || "");
    setCompleteAddress(p.completeAddress || "");
    setPincode(p.pincode || "");
    setLandmark(p.landmark || "");
    setGoogleMapsUrl(p.googleMapsUrl || "");

    if (p.notificationPreferences) {
      setEmailAlerts(p.notificationPreferences.emailAlerts);
      setBookingAlerts(p.notificationPreferences.bookingAlerts);
      setSmsAlerts(p.notificationPreferences.smsAlerts);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const res = await serviceProviderApi.getMyProfile();
      setProvider(res.provider);
      setCompletion(res.profileCompletion);
      setAccountStatus(res.accountStatus || "active");
      syncFromProvider(res.provider);
    } catch {
      if (user) {
        setFullName(user.name || "");
        setPhoneNumber(user.phone || "");
      }
    } finally {
      setLoading(false);
    }
  }, [syncFromProvider, user]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => clearTimeout(t);
  }, [loadProfile]);

  const handleSaveInitialProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceDescription.trim() || !operatingLocation.trim() || !completeAddress.trim()) {
      toast({
        title: "Missing Required Details",
        description: "Service description, operating location, and address are required.",
        variant: "error",
      });
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName.trim());
      fd.append("phoneNumber", phoneNumber.trim());
      fd.append("businessName", businessName.trim());
      fd.append("businessType", businessType);
      fd.append("serviceDescription", serviceDescription.trim());
      fd.append("operatingLocation", operatingLocation.trim());
      fd.append("completeAddress", completeAddress.trim());
      if (profilePicFile) fd.append("profileImage", profilePicFile);
      const res = await serviceProviderApi.saveMyProfile(fd);
      setProvider(res.provider);
      if (res.profileCompletion) setCompletion(res.profileCompletion);
      toast({ title: "Profile Created", description: res.message, variant: "success" });
      onProfileUpdated?.();
    } catch (err) {
      toast({
        title: "Failed",
        description: err instanceof ApiClientError ? err.message : "Could not create profile.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider) return handleSaveInitialProfile(e);
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName.trim());
      fd.append("phoneNumber", phoneNumber.trim());
      fd.append("gender", gender.trim());
      fd.append("dateOfBirth", dateOfBirth.trim());
      fd.append("shortBio", shortBio.trim());
      fd.append("preferredLanguage", preferredLanguage.trim());
      if (profilePicFile) fd.append("profileImage", profilePicFile);
      const res = await serviceProviderApi.updatePersonalInfo(fd);
      setProvider(res.provider);
      setCompletion(res.profileCompletion);
      setProfilePicFile(null);
      toast({ title: "Saved", description: res.message, variant: "success" });
      onProfileUpdated?.();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof ApiClientError ? err.message : "Update failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider) {
      toast({ title: "Create Profile First", description: "Save Personal Info first.", variant: "error" });
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("businessName", businessName.trim());
      fd.append("businessType", businessType);
      fd.append("serviceDescription", serviceDescription.trim());
      fd.append("businessWebsite", businessWebsite.trim());
      fd.append("businessEmail", businessEmail.trim());
      fd.append("businessContactNumber", businessContactNumber.trim());
      fd.append("yearOfEstablishment", yearOfEstablishment.trim());
      if (businessLogoFile) fd.append("businessLogo", businessLogoFile);
      const res = await serviceProviderApi.updateBusinessInfo(fd);
      setProvider(res.provider);
      setCompletion(res.profileCompletion);
      setBusinessLogoFile(null);
      toast({ title: "Saved", description: res.message, variant: "success" });
      onProfileUpdated?.();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof ApiClientError ? err.message : "Update failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider) {
      toast({ title: "Create Profile First", description: "Save Personal Info first.", variant: "error" });
      return;
    }
    setSaving(true);
    try {
      const res = await serviceProviderApi.updateAddressInfo({
        country,
        state: stateVal,
        district,
        cityOrVillage,
        operatingLocation,
        completeAddress,
        pincode,
        landmark,
        googleMapsUrl,
      });
      setProvider(res.provider);
      setCompletion(res.profileCompletion);
      toast({ title: "Saved", description: res.message, variant: "success" });
      onProfileUpdated?.();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof ApiClientError ? err.message : "Update failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDocuments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newDocFiles.length === 0) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("docLabel", newDocLabel);
      for (const f of newDocFiles) fd.append("supportingDocuments", f);
      const res = await serviceProviderApi.uploadDocuments(fd);
      setProvider(res.provider);
      setCompletion(res.profileCompletion);
      setNewDocFiles([]);
      toast({ title: "Uploaded", description: res.message, variant: "success" });
      onProfileUpdated?.();
    } catch (err) {
      toast({
        title: "Upload Failed",
        description: err instanceof ApiClientError ? err.message : "Upload failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: "Password Mismatch", description: "Passwords do not match.", variant: "error" });
      return;
    }
    setSaving(true);
    try {
      await serviceProviderApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({ title: "Password Updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed",
        description: err instanceof ApiClientError ? err.message : "Could not change password.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-[#E6DFD1] p-10 text-center text-sm text-[#6B7280]">
        Loading profile management...
      </div>
    );
  }

  const navButtons: Array<{ id: ProfileSubTab; label: string; icon: React.ElementType }> = [
    { id: "personal", label: "Personal Information", icon: User },
    { id: "business", label: "Business Information", icon: Building2 },
    { id: "address", label: "Address & Location", icon: MapPin },
    { id: "verification", label: "Verification Details", icon: ShieldCheck },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "settings", label: "Account Settings", icon: Settings },
  ];

  return (
    <div className="space-y-6">
      {/* Profile Overview Card */}
      <div className="rounded-2xl bg-white border border-[#E6DFD1] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-[#D8F3DC] border border-[#1B4332]/15 overflow-hidden flex items-center justify-center shrink-0">
            {provider?.profileImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={provider.profileImage} alt={fullName} className="h-full w-full object-cover" />
            ) : (
              <User className="h-7 w-7 text-[#1B4332]" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif font-bold text-xl text-[#1B4332]">
                {provider?.fullName || user?.name || "Service Provider"}
              </h2>
              <Badge
                variant={
                  provider?.verificationStatus === "Verified"
                    ? "forest"
                    : "earth"
                }
              >
                {provider?.verificationStatus || "Pending"}
              </Badge>
              <Badge variant="outline">{accountStatus}</Badge>
            </div>
            <p className="text-xs text-[#4B5563]">
              {provider?.businessName ? `${provider.businessName} · ` : ""}
              {provider?.businessType || "Individual Service Provider"} ·{" "}
              {provider?.email || user?.email} · {provider?.phoneNumber || user?.phone}
            </p>
            {provider && (
              <p className="text-[11px] text-[#6B7280] font-mono">
                Provider ID: {provider._id} · Joined{" "}
                {new Date(provider.createdAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>

        {/* Profile Completion Bar */}
        <div className="w-full sm:w-64 space-y-1.5">
          <div className="flex justify-between text-xs font-semibold text-[#1B4332]">
            <span>Profile Completion</span>
            <span>{completion.percentage}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#EFECE3] overflow-hidden">
            <div
              className="h-full bg-[#1B4332] transition-all duration-300"
              style={{ width: `${completion.percentage}%` }}
            />
          </div>
          {completion.missingItems.length > 0 && (
            <p className="text-[11px] text-[#A47148]">
              Missing: {completion.missingItems.join(", ")}
            </p>
          )}
        </div>
      </div>

      {/* Left Navigation + Main Content */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 rounded-2xl bg-white border border-[#E6DFD1] p-2.5 space-y-1">
          {navButtons.map((b) => {
            const Icon = b.icon;
            const active = subTab === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSubTab(b.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1B4332] text-white"
                    : "text-[#4B5563] hover:bg-[#FAF8F2]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-9 rounded-2xl bg-white border border-[#E6DFD1] p-6">
          {/* 1. PERSONAL INFORMATION */}
          {subTab === "personal" && (
            <form onSubmit={handleSavePersonal} className="space-y-4">
              <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                Personal Information
              </h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Full Name *</label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Email Address (Read-only)
                  </label>
                  <Input value={provider?.email || user?.email || ""} disabled className="bg-[#FAF8F2]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Phone Number *</label>
                  <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Preferred Language</label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] px-3 text-sm"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Marathi">Marathi</option>
                    <option value="Kannada">Kannada</option>
                    <option value="Malayalam">Malayalam</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Gender (Optional)</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] px-3 text-sm"
                  >
                    <option value="">Prefer not to say</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Date of Birth (Optional)</label>
                  <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">Short Bio</label>
                <textarea
                  rows={2}
                  value={shortBio}
                  onChange={(e) => setShortBio(e.target.value)}
                  placeholder="Tell travelers about your background..."
                  className="w-full rounded-xl border border-[#E6DFD1] p-3 text-sm"
                />
              </div>

              {!provider && (
                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFECE3]">
                  <Input
                    value={operatingLocation}
                    onChange={(e) => setOperatingLocation(e.target.value)}
                    placeholder="Operating Location *"
                    required
                  />
                  <Input
                    value={completeAddress}
                    onChange={(e) => setCompleteAddress(e.target.value)}
                    placeholder="Complete Address *"
                    required
                  />
                  <div className="sm:col-span-2">
                    <Input
                      value={serviceDescription}
                      onChange={(e) => setServiceDescription(e.target.value)}
                      placeholder="Service Description *"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">Profile Picture</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setProfilePicFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-[#4B5563] file:mr-3 file:py-2 file:px-3 file:rounded-full file:border-0 file:bg-[#D8F3DC] file:text-[#1B4332] file:font-semibold"
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
                {provider && (
                  <Button type="button" variant="outline" onClick={() => syncFromProvider(provider)}>
                    Reset
                  </Button>
                )}
              </div>
            </form>
          )}

          {/* 2. BUSINESS INFORMATION */}
          {subTab === "business" && (
            <form onSubmit={handleSaveBusiness} className="space-y-4">
              <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                Business Information
              </h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">
                    Business / Organization Name
                  </label>
                  <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Business Type</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as ProviderBusinessType)}
                    className="w-full h-10 rounded-xl border border-[#E6DFD1] px-3 text-sm"
                  >
                    {PROVIDER_BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Business Contact Number</label>
                  <Input value={businessContactNumber} onChange={(e) => setBusinessContactNumber(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Business Email (Optional)</label>
                  <Input type="email" value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Business Website (Optional)</label>
                  <Input value={businessWebsite} onChange={(e) => setBusinessWebsite(e.target.value)} placeholder="https://..." />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Year of Establishment</label>
                  <Input value={yearOfEstablishment} onChange={(e) => setYearOfEstablishment(e.target.value)} placeholder="2018" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">Business Description *</label>
                <textarea
                  rows={3}
                  value={serviceDescription}
                  onChange={(e) => setServiceDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DFD1] p-3 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">Business Logo</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setBusinessLogoFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs"
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Business Details"}
              </Button>
            </form>
          )}

          {/* 3. ADDRESS & LOCATION */}
          {subTab === "address" && (
            <form onSubmit={handleSaveAddress} className="space-y-4">
              <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                Address &amp; Location
              </h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Country</label>
                  <Input value={country} onChange={(e) => setCountry(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">State</label>
                  <Input value={stateVal} onChange={(e) => setStateVal(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">District</label>
                  <Input value={district} onChange={(e) => setDistrict(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">City / Village</label>
                  <Input value={cityOrVillage} onChange={(e) => setCityOrVillage(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Operating Location *</label>
                  <Input value={operatingLocation} onChange={(e) => setOperatingLocation(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">PIN Code</label>
                  <Input value={pincode} onChange={(e) => setPincode(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Landmark</label>
                  <Input value={landmark} onChange={(e) => setLandmark(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1B4332] mb-1">Google Maps Location (Optional)</label>
                  <Input value={googleMapsUrl} onChange={(e) => setGoogleMapsUrl(e.target.value)} placeholder="https://maps.google.com/..." />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1B4332] mb-1">Complete Address *</label>
                <Input value={completeAddress} onChange={(e) => setCompleteAddress(e.target.value)} required />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Address"}
              </Button>
            </form>
          )}

          {/* 4. VERIFICATION DETAILS */}
          {subTab === "verification" && (
            <div className="space-y-4">
              <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                Verification Details
              </h3>
              <div className="rounded-xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1B4332]">Current Status</span>
                  <Badge variant={provider?.verificationStatus === "Verified" ? "forest" : "earth"}>
                    {provider?.verificationStatus || "Pending"}
                  </Badge>
                </div>
                {provider?.createdAt && (
                  <p className="text-[#4B5563]">
                    Submitted: {new Date(provider.createdAt).toLocaleString()}
                  </p>
                )}
                {provider?.reviewedAt && (
                  <p className="text-[#4B5563]">
                    Reviewed: {new Date(provider.reviewedAt).toLocaleString()}
                  </p>
                )}
                {provider?.requestedInfoNote && (
                  <p className="text-amber-800 font-medium">
                    Admin Remarks: {provider.requestedInfoNote}
                  </p>
                )}
                {provider?.rejectionReason && (
                  <p className="text-red-700 font-medium">
                    Rejection Reason: {provider.rejectionReason}
                  </p>
                )}
              </div>
              <p className="text-xs text-[#6B7280]">
                Only RuralRoots administrators can approve or reject provider verification.
                Manage your supporting documents in the Documents tab.
              </p>
            </div>
          )}

          {/* 5. DOCUMENT MANAGEMENT */}
          {subTab === "documents" && (
            <div className="space-y-5">
              <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                Verification Documents
              </h3>
              <form onSubmit={handleUploadDocuments} className="rounded-xl bg-[#FAF8F2] border border-[#E6DFD1] p-4 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <select
                    value={newDocLabel}
                    onChange={(e) => setNewDocLabel(e.target.value)}
                    className="h-10 rounded-xl border border-[#E6DFD1] bg-white px-3 text-xs"
                  >
                    {DOCUMENT_TYPES.map((dt) => (
                      <option key={dt} value={dt}>{dt}</option>
                    ))}
                  </select>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setNewDocFiles(Array.from(e.target.files || []).slice(0, 4))}
                    className="block w-full text-xs"
                  />
                </div>
                <Button type="submit" size="sm" disabled={saving || newDocFiles.length === 0}>
                  <Upload className="h-3.5 w-3.5 mr-1.5" />
                  Upload Document(s)
                </Button>
              </form>

              <div className="space-y-2.5">
                {(!provider?.supportingDocuments || provider.supportingDocuments.length === 0) ? (
                  <p className="text-xs text-[#6B7280]">No verification documents uploaded yet.</p>
                ) : (
                  provider.supportingDocuments.map((doc) => (
                    <div
                      key={doc._id}
                      className="rounded-xl border border-[#E6DFD1] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#1B4332]">
                          {doc.docLabel} — {doc.originalName || "Document"}
                        </p>
                        <Badge variant={doc.docStatus === "Verified" ? "forest" : "earth"}>
                          {doc.docStatus || "Pending Verification"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        {doc.documentId && (
                          <a
                            href={`/api/documents/${doc.documentId}?redirect=1`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline text-[#1B4332] font-medium"
                          >
                            View
                          </a>
                        )}
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6DFD1] cursor-pointer hover:bg-[#FAF8F2]">
                          <RefreshCw className="h-3 w-3" />
                          Replace
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const fd = new FormData();
                              fd.append("document", file);
                              const res = await serviceProviderApi.replaceDocument(doc._id, fd);
                              setProvider(res.provider);
                              setCompletion(res.profileCompletion);
                              toast({ title: "Document Replaced", variant: "success" });
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await serviceProviderApi.deleteDocument(doc._id);
                            setProvider(res.provider);
                            setCompletion(res.profileCompletion);
                            toast({ title: "Document Deleted", variant: "info" });
                          }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          aria-label="Delete document"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 6. ACCOUNT SETTINGS */}
          {subTab === "settings" && (
            <div className="space-y-6">
              <form onSubmit={handleChangePassword} className="space-y-3 border-b border-[#EFECE3] pb-6">
                <h3 className="font-serif font-bold text-lg text-[#1B4332] flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  Change Password
                </h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  <Input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current Password"
                    required
                  />
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password (min 8)"
                    minLength={8}
                    required
                  />
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm New Password"
                    minLength={8}
                    required
                  />
                </div>
                <Button type="submit" size="sm" disabled={saving}>
                  Update Password
                </Button>
              </form>

              <div className="space-y-3 border-b border-[#EFECE3] pb-6">
                <h3 className="font-serif font-bold text-lg text-[#1B4332]">
                  Notification Preferences
                </h3>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emailAlerts}
                      onChange={(e) => setEmailAlerts(e.target.checked)}
                    />
                    Email Alerts
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bookingAlerts}
                      onChange={(e) => setBookingAlerts(e.target.checked)}
                    />
                    Booking Notifications
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smsAlerts}
                      onChange={(e) => setSmsAlerts(e.target.checked)}
                    />
                    SMS Alerts
                  </label>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await serviceProviderApi.updateNotificationPreferences({
                      emailAlerts,
                      bookingAlerts,
                      smsAlerts,
                    });
                    toast({ title: "Preferences Saved", variant: "success" });
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                  Save Preferences
                </Button>
              </div>

              <div className="space-y-3">
                <h3 className="font-serif font-bold text-lg text-red-700 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Account Deactivation / Deletion
                </h3>
                <div className="flex flex-wrap gap-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const reason = window.prompt("Reason for account deactivation:");
                      if (!reason?.trim()) return;
                      const res = await serviceProviderApi.requestAccountAction("deactivate", reason);
                      toast({ title: "Request Submitted", description: res.message, variant: "info" });
                    }}
                  >
                    Request Deactivation
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 border-red-200"
                    onClick={async () => {
                      const reason = window.prompt("Reason for account deletion request:");
                      if (!reason?.trim()) return;
                      const res = await serviceProviderApi.requestAccountAction("delete", reason);
                      toast({ title: "Request Submitted", description: res.message, variant: "info" });
                    }}
                  >
                    Request Account Deletion
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
