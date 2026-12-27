"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  PlusCircle,
  Edit3,
  Trash2,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  Lock,
  Loader2,
  Eye,
  BedDouble,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { FARMER_NAV_ITEMS } from "@/components/farmer/farmerNav";
import { ImageUploadField } from "@/components/farmer/ImageUploadField";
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
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/authApi";
import { farmerApi, FarmRecord } from "@/lib/api/farmerApi";
import {
  DIFFICULTY_LEVEL_OPTIONS,
  DifficultyLevel,
  EXPERIENCE_CATEGORY_OPTIONS,
  ExperienceCategory,
  experienceApi,
  RuralExperienceRecord,
} from "@/lib/api/experienceApi";
import { formatCurrency } from "@/lib/utils";

function MyRuralExperiencesContent() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [experiences, setExperiences] = useState<RuralExperienceRecord[]>([]);
  const [completeCount, setCompleteCount] = useState(0);
  const [canRegisterStay, setCanRegisterStay] = useState(false);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingExp, setEditingExp] = useState<RuralExperienceRecord | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [detailExp, setDetailExp] = useState<RuralExperienceRecord | null>(
    null
  );

  // Form fields
  const [experienceName, setExperienceName] = useState("");
  const [category, setCategory] = useState<ExperienceCategory>(
    "Agricultural Activities"
  );
  const [shortDescription, setShortDescription] = useState("");
  const [detailedDescription, setDetailedDescription] = useState("");
  const [duration, setDuration] = useState("2 Hours");
  const [suitableAgeGroup, setSuitableAgeGroup] = useState("All Ages");
  const [difficultyLevel, setDifficultyLevel] =
    useState<DifficultyLevel>("Easy");
  const [seasonalAvailability, setSeasonalAvailability] =
    useState("Year-round");
  const [bestTimeToExperience, setBestTimeToExperience] = useState("Morning");
  const [maxParticipants, setMaxParticipants] = useState("10");
  const [isFree, setIsFree] = useState(false);
  const [pricePerPerson, setPricePerPerson] = useState("500");
  const [additionalCharges, setAdditionalCharges] = useState("");
  const [location, setLocation] = useState("");
  const [farmId, setFarmId] = useState("");
  const [whatVisitorsWillDo, setWhatVisitorsWillDo] = useState("");
  const [whatIsIncluded, setWhatIsIncluded] = useState("");
  const [whatVisitorsShouldBring, setWhatVisitorsShouldBring] = useState("");
  const [safetyInstructions, setSafetyInstructions] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [expRes, farmsRes] = await Promise.all([
        experienceApi.getMyExperiences(),
        farmerApi.getMyFarms().catch(() => ({ farms: [] })),
      ]);
      setExperiences(expRes.experiences || []);
      setCompleteCount(expRes.completeCount || 0);
      setCanRegisterStay(Boolean(expRes.canRegisterStay));
      setFarms(farmsRes.farms || []);
    } catch (err) {
      toast({
        title: "Could Not Load Experiences",
        description:
          err instanceof ApiClientError
            ? err.message
            : "Please complete your farmer profile first.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingExp(null);
    setExperienceName("");
    setCategory("Agricultural Activities");
    setShortDescription("");
    setDetailedDescription("");
    setDuration("2 Hours");
    setSuitableAgeGroup("All Ages");
    setDifficultyLevel("Easy");
    setSeasonalAvailability("Year-round");
    setBestTimeToExperience("Morning");
    setMaxParticipants("10");
    setIsFree(false);
    setPricePerPerson("500");
    setAdditionalCharges("");
    setLocation(
      farms[0]?.location
        ? `${farms[0].location.village}, ${farms[0].location.district}`
        : ""
    );
    setFarmId(farms[0]?._id || "");
    setWhatVisitorsWillDo("");
    setWhatIsIncluded("");
    setWhatVisitorsShouldBring("");
    setSafetyInstructions("");
    setFiles([]);
    setExistingImages([]);
    setFormOpen(true);
  };

  const openEditModal = (exp: RuralExperienceRecord) => {
    setEditingExp(exp);
    setExperienceName(exp.experienceName);
    setCategory(exp.category);
    setShortDescription(exp.shortDescription);
    setDetailedDescription(exp.detailedDescription);
    setDuration(exp.duration);
    setSuitableAgeGroup(exp.suitableAgeGroup || "All Ages");
    setDifficultyLevel(exp.difficultyLevel || "Easy");
    setSeasonalAvailability(exp.seasonalAvailability || "Year-round");
    setBestTimeToExperience(exp.bestTimeToExperience || "Morning");
    setMaxParticipants(String(exp.maxParticipants || 10));
    setIsFree(Boolean(exp.isFree));
    setPricePerPerson(String(exp.pricePerPerson || 0));
    setAdditionalCharges(exp.additionalCharges || "");
    setLocation(exp.location);
    setFarmId(
      exp.farmId && typeof exp.farmId === "object"
        ? exp.farmId._id
        : String(exp.farmId || "")
    );
    setWhatVisitorsWillDo(exp.whatVisitorsWillDo);
    setWhatIsIncluded(exp.whatIsIncluded || "");
    setWhatVisitorsShouldBring(exp.whatVisitorsShouldBring || "");
    setSafetyInstructions(exp.safetyInstructions || "");
    setFiles([]);
    setExistingImages(exp.images || []);
    setFormOpen(true);
  };

  const handleSaveExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (experienceName.trim().length < 2) {
      toast({ title: "Experience name is required", variant: "error" });
      return;
    }
    if (shortDescription.trim().length < 10) {
      toast({
        title: "Short description must be at least 10 characters",
        variant: "error",
      });
      return;
    }
    if (detailedDescription.trim().length < 20) {
      toast({
        title: "Detailed description must be at least 20 characters",
        variant: "error",
      });
      return;
    }
    if (!isFree && Number(pricePerPerson) <= 0) {
      toast({
        title: "Enter price per person for paid experiences",
        variant: "error",
      });
      return;
    }

    const formData = new FormData();
    formData.append("experienceName", experienceName.trim());
    formData.append("category", category);
    formData.append("shortDescription", shortDescription.trim());
    formData.append("detailedDescription", detailedDescription.trim());
    formData.append("duration", duration.trim());
    formData.append("suitableAgeGroup", suitableAgeGroup.trim());
    formData.append("difficultyLevel", difficultyLevel);
    formData.append("seasonalAvailability", seasonalAvailability.trim());
    formData.append("bestTimeToExperience", bestTimeToExperience.trim());
    formData.append("maxParticipants", String(Number(maxParticipants) || 10));
    formData.append("isFree", String(isFree));
    formData.append(
      "pricePerPerson",
      String(isFree ? 0 : Number(pricePerPerson) || 0)
    );
    formData.append("additionalCharges", additionalCharges.trim());
    formData.append("location", location.trim());
    formData.append("farmId", farmId);
    formData.append("whatVisitorsWillDo", whatVisitorsWillDo.trim());
    formData.append("whatIsIncluded", whatIsIncluded.trim());
    formData.append("whatVisitorsShouldBring", whatVisitorsShouldBring.trim());
    formData.append("safetyInstructions", safetyInstructions.trim());

    if (editingExp) {
      formData.append("retainedImages", JSON.stringify(existingImages));
    }
    files.forEach((f) => formData.append("images", f));

    setSaving(true);
    try {
      const res = editingExp
        ? await experienceApi.updateExperience(editingExp._id, formData)
        : await experienceApi.createExperience(formData);
      toast({
        title: editingExp ? "Experience Updated" : "Experience Added!",
        description: res.message,
        variant: "success",
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast({
        title: "Save Failed",
        description:
          err instanceof ApiClientError ? err.message : "Could not save.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp: RuralExperienceRecord) => {
    if (!window.confirm(`Delete "${exp.experienceName}"?`)) return;
    setBusyId(exp._id);
    try {
      const res = await experienceApi.deleteExperience(exp._id);
      toast({ title: "Deleted", description: res.message, variant: "info" });
      await loadData();
    } catch (err) {
      toast({
        title: "Cannot Delete Experience",
        description:
          err instanceof ApiClientError ? err.message : "Delete failed.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell
      portalTitle="Farmer Portal"
      portalSubtitle={user?.email || "Farmer"}
      navItems={FARMER_NAV_ITEMS}
      headerBadge="My Rural Experiences"
      headerTitle="Rural Experiences Manager"
      headerSubtitle="Create hands-on village activities and farm experiences. At least 2 experiences are required before registering a Farm Stay."
      headerActions={
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={openCreateModal}>
            <PlusCircle className="h-4 w-4 mr-1.5" />
            Add Rural Experience
          </Button>
          {canRegisterStay && (
            <Button asChild size="sm" variant="outline">
              <Link href="/farmer/stays/add">
                <BedDouble className="h-4 w-4 mr-1.5" />
                Register Farm Stay
              </Link>
            </Button>
          )}
        </div>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Mandatory 2-Experience Counter Banner */}
          <div
            className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              canRegisterStay
                ? "border-[#1B4332]/20 bg-[#D8F3DC]/40"
                : "border-amber-200 bg-amber-50/70"
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  canRegisterStay
                    ? "bg-[#1B4332] text-white"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {canRegisterStay ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-heading text-base font-bold text-[#1F2933]">
                    Rural Experiences: {completeCount}/2
                  </h2>
                  <Badge variant={canRegisterStay ? "forest" : "cream"}>
                    {canRegisterStay
                      ? "Farm Stay Registration Unlocked"
                      : "Farm Stay Registration Locked"}
                  </Badge>
                </div>
                <p className="text-xs text-[#52606D] mt-1">
                  {canRegisterStay
                    ? "You meet the minimum 2 rural experiences requirement. You can register Farm Stays and continue adding more experiences anytime."
                    : "To register a Farm Stay, you must first create at least two rural experiences. These experiences help tourists understand what they can explore and enjoy during their stay."}
                </p>
              </div>
            </div>

            {canRegisterStay ? (
              <Button asChild size="sm" className="shrink-0">
                <Link href="/farmer/stays/add">Register Farm Stay</Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                className="shrink-0"
                onClick={openCreateModal}
              >
                Add Rural Experience
              </Button>
            )}
          </div>

          {experiences.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No Rural Experiences Yet"
              description="Add at least 2 rural experiences (e.g., Organic Farming Walk, Village Cooking, Pottery Workshop) to unlock Farm Stay registration."
              actionLabel="Add Rural Experience"
              onAction={openCreateModal}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {experiences.map((exp) => (
                <article
                  key={exp._id}
                  className="rounded-3xl bg-white border border-[#1B4332]/10 overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 bg-[#F8F5EC]">
                      {exp.images?.[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={exp.images[0]}
                          alt={exp.experienceName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#1B4332]/25">
                          <Sparkles className="h-10 w-10" />
                        </div>
                      )}
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        <Badge variant="cream">{exp.category}</Badge>
                        <Badge variant="forest">
                          {exp.isFree
                            ? "Free"
                            : `${formatCurrency(exp.pricePerPerson)} / person`}
                        </Badge>
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <h3 className="font-serif text-lg font-bold text-[#1B4332]">
                        {exp.experienceName}
                      </h3>
                      <p className="text-xs text-[#52606D] line-clamp-2">
                        {exp.shortDescription}
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs text-[#52606D]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#52B788]" />
                          {exp.duration}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#A47148]" />
                          {exp.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[#52B788]" />
                          Max {exp.maxParticipants}
                        </span>
                      </div>

                      {exp.usedInStays && exp.usedInStays.length > 0 && (
                        <div className="pt-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A47148] mb-1">
                            Used in Farm Stays:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {exp.usedInStays.map((s) => (
                              <Badge key={s._id} variant="outline">
                                {s.stayName} ({s.verificationStatus})
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-[#1B4332]/10 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setDetailExp(exp)}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1" />
                      Details
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEditModal(exp)}
                    >
                      <Edit3 className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === exp._id}
                      onClick={() => handleDelete(exp)}
                      className="text-red-600 border-red-200 hover:bg-red-50 ml-auto"
                    >
                      {busyId === exp._id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                      )}
                      Delete
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Rural Experience Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingExp ? "Edit Rural Experience" : "Add Rural Experience"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveExperience} className="space-y-5 text-sm">
            {/* Basic Information */}
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A47148]">
                1. Basic Information
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Experience Name *
                  </label>
                  <Input
                    value={experienceName}
                    onChange={(e) => setExperienceName(e.target.value)}
                    placeholder="e.g. Organic Spice & Coffee Walk"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ExperienceCategory)
                    }
                    className="w-full h-10 rounded-xl border border-[#1B4332]/20 bg-white px-3 text-sm"
                  >
                    {EXPERIENCE_CATEGORY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Short Description *
                </label>
                <Input
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="One-line summary for tourists..."
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Detailed Description *
                </label>
                <textarea
                  rows={3}
                  value={detailedDescription}
                  onChange={(e) => setDetailedDescription(e.target.value)}
                  placeholder="Describe the experience in detail..."
                  className="w-full rounded-xl border border-[#1B4332]/20 p-3 text-sm"
                  required
                />
              </div>
              <ImageUploadField
                label="Experience Images (Up to 6)"
                multiple
                files={files}
                existingUrls={existingImages}
                onChange={setFiles}
                onRemoveExisting={(url) =>
                  setExistingImages((prev) => prev.filter((u) => u !== url))
                }
              />
            </div>

            {/* Experience Details */}
            <div className="space-y-3 pt-2 border-t border-[#1B4332]/10">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A47148]">
                2. Experience Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Duration *
                  </label>
                  <Input
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 2 Hours"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Suitable Age Group
                  </label>
                  <Input
                    value={suitableAgeGroup}
                    onChange={(e) => setSuitableAgeGroup(e.target.value)}
                    placeholder="e.g. All Ages / 8+"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Difficulty Level
                  </label>
                  <select
                    value={difficultyLevel}
                    onChange={(e) =>
                      setDifficultyLevel(e.target.value as DifficultyLevel)
                    }
                    className="w-full h-10 rounded-xl border border-[#1B4332]/20 bg-white px-3 text-sm"
                  >
                    {DIFFICULTY_LEVEL_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Seasonal Availability
                  </label>
                  <Input
                    value={seasonalAvailability}
                    onChange={(e) => setSeasonalAvailability(e.target.value)}
                    placeholder="e.g. Year-round / Oct-Mar"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Best Time to Experience
                  </label>
                  <Input
                    value={bestTimeToExperience}
                    onChange={(e) => setBestTimeToExperience(e.target.value)}
                    placeholder="e.g. Morning"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Max Participants
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Pricing & Location */}
            <div className="space-y-3 pt-2 border-t border-[#1B4332]/10">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A47148]">
                3. Pricing &amp; Location
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <label className="flex items-center gap-2 text-xs font-semibold pb-2.5">
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="accent-[#1B4332]"
                  />
                  Free Experience (Included with Stay)
                </label>
                {!isFree && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Price Per Person (₹) *
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={pricePerPerson}
                      onChange={(e) => setPricePerPerson(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Additional Charges (Optional)
                  </label>
                  <Input
                    value={additionalCharges}
                    onChange={(e) => setAdditionalCharges(e.target.value)}
                    placeholder="e.g. ₹200 for clay firing"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Experience Location *
                  </label>
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Madikeri, Kodagu"
                    required
                  />
                </div>
                {farms.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Associated Farm (Optional)
                    </label>
                    <select
                      value={farmId}
                      onChange={(e) => setFarmId(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#1B4332]/20 bg-white px-3 text-sm"
                    >
                      <option value="">Any / General Host Property</option>
                      {farms.map((f) => (
                        <option key={f._id} value={f._id}>
                          {f.farmName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Additional Information */}
            <div className="space-y-3 pt-2 border-t border-[#1B4332]/10">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A47148]">
                4. Additional Information
              </p>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  What Visitors Will Do *
                </label>
                <textarea
                  rows={2}
                  value={whatVisitorsWillDo}
                  onChange={(e) => setWhatVisitorsWillDo(e.target.value)}
                  placeholder="Step-by-step activities visitors will participate in..."
                  className="w-full rounded-xl border border-[#1B4332]/20 p-3 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    What Is Included
                  </label>
                  <Input
                    value={whatIsIncluded}
                    onChange={(e) => setWhatIsIncluded(e.target.value)}
                    placeholder="Tools, refreshments..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    What Visitors Should Bring
                  </label>
                  <Input
                    value={whatVisitorsShouldBring}
                    onChange={(e) => setWhatVisitorsShouldBring(e.target.value)}
                    placeholder="Walking shoes, hat..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Safety Instructions
                  </label>
                  <Input
                    value={safetyInstructions}
                    onChange={(e) => setSafetyInstructions(e.target.value)}
                    placeholder="Optional safety notes..."
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                {editingExp ? "Update Experience" : "Save Experience"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Experience Details Modal */}
      <Dialog
        open={Boolean(detailExp)}
        onOpenChange={(open) => !open && setDetailExp(null)}
      >
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detailExp?.experienceName}</DialogTitle>
          </DialogHeader>
          {detailExp && (
            <div className="space-y-3 text-sm text-[#1F2933]">
              <div className="flex flex-wrap gap-2">
                <Badge variant="cream">{detailExp.category}</Badge>
                <Badge variant="forest">
                  {detailExp.isFree
                    ? "Free"
                    : `${formatCurrency(detailExp.pricePerPerson)} / person`}
                </Badge>
                <Badge variant="outline">{detailExp.duration}</Badge>
              </div>
              <p>{detailExp.detailedDescription}</p>
              <div className="rounded-xl bg-[#F8F5EC] p-3.5 text-xs space-y-1">
                <p>
                  <strong>What Visitors Will Do:</strong>{" "}
                  {detailExp.whatVisitorsWillDo}
                </p>
                {detailExp.whatIsIncluded && (
                  <p>
                    <strong>Included:</strong> {detailExp.whatIsIncluded}
                  </p>
                )}
                {detailExp.whatVisitorsShouldBring && (
                  <p>
                    <strong>Bring:</strong> {detailExp.whatVisitorsShouldBring}
                  </p>
                )}
                {detailExp.safetyInstructions && (
                  <p>
                    <strong>Safety:</strong> {detailExp.safetyInstructions}
                  </p>
                )}
                <p>
                  <strong>Schedule:</strong> {detailExp.seasonalAvailability} ·{" "}
                  {detailExp.bestTimeToExperience} ·{" "}
                  {detailExp.suitableAgeGroup} ({detailExp.difficultyLevel})
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}

export default function FarmerExperiencesPage() {
  return (
    <ProtectedRoute allowedRoles={["farmer"]}>
      <MyRuralExperiencesContent />
    </ProtectedRoute>
  );
}
