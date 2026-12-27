import { ApiClientError } from "@/lib/api/authApi";

export const EXPERIENCE_CATEGORY_OPTIONS = [
  "Agricultural Activities",
  "Culinary & Village Cooking",
  "Arts, Pottery & Crafts",
  "Nature & Wildlife Walks",
  "Cultural & Heritage",
  "Dairy & Livestock",
  "Wellness & Slow Living",
  "Adventure & Trails",
] as const;

export type ExperienceCategory = (typeof EXPERIENCE_CATEGORY_OPTIONS)[number];

export const DIFFICULTY_LEVEL_OPTIONS = [
  "Easy",
  "Moderate",
  "Challenging",
  "All Levels",
] as const;

export type DifficultyLevel = (typeof DIFFICULTY_LEVEL_OPTIONS)[number];

export interface RuralExperienceRecord {
  _id: string;
  farmerId: string;
  userId: string;
  farmId?:
    | string
    | {
        _id: string;
        farmName: string;
        location?: { state?: string; district?: string; village?: string };
      }
    | null;
  experienceName: string;
  category: ExperienceCategory;
  shortDescription: string;
  detailedDescription: string;
  images: string[];
  duration: string;
  suitableAgeGroup: string;
  difficultyLevel: DifficultyLevel;
  seasonalAvailability: string;
  bestTimeToExperience: string;
  maxParticipants: number;
  isFree: boolean;
  pricePerPerson: number;
  additionalCharges?: string;
  location: string;
  whatVisitorsWillDo: string;
  whatIsIncluded?: string;
  whatVisitorsShouldBring?: string;
  safetyInstructions?: string;
  isComplete: boolean;
  usedInStays?: Array<{
    _id: string;
    stayName: string;
    verificationStatus: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: isFormData
      ? options.headers
      : {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
  });

  const text = await res.text();
  let payload: {
    success?: boolean;
    message?: string;
    errors?: Record<string, string>;
  } | null = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!res.ok) {
    throw new ApiClientError(
      payload?.message || `Request failed with status ${res.status}.`,
      res.status,
      payload?.errors
    );
  }

  return payload as T;
}

export const experienceApi = {
  getMyExperiences() {
    return requestJson<{
      success: boolean;
      experiences: RuralExperienceRecord[];
      totalCount: number;
      completeCount: number;
      minimumRequired: number;
      canRegisterStay: boolean;
    }>("/api/experiences/my-experiences");
  },

  createExperience(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      experience: RuralExperienceRecord;
    }>("/api/experiences", {
      method: "POST",
      body: formData,
    });
  },

  updateExperience(id: string, formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      experience: RuralExperienceRecord;
    }>(`/api/experiences/${id}`, {
      method: "PUT",
      body: formData,
    });
  },

  deleteExperience(id: string) {
    return requestJson<{
      success: boolean;
      message: string;
    }>(`/api/experiences/${id}`, {
      method: "DELETE",
    });
  },
};
