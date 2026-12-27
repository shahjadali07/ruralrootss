import { ApiClientError } from "@/lib/api/authApi";
import { RuralExperienceRecord } from "@/lib/api/experienceApi";

export type StayType =
  | "Cottage"
  | "Farmhouse"
  | "Tent"
  | "Mud House"
  | "Guest Room";

export const STAY_TYPE_OPTIONS: StayType[] = [
  "Cottage",
  "Farmhouse",
  "Tent",
  "Mud House",
  "Guest Room",
];

export const STAY_AMENITY_OPTIONS: string[] = [
  "Wi-Fi",
  "Organic Meals",
  "Hot Water",
  "Private Veranda",
  "Woodfire Hearth",
  "Air Conditioning",
  "Farm Tour Included",
  "Bonfire Area",
  "Parking",
  "Pet Friendly",
];

export interface StayFarmRef {
  _id: string;
  farmName: string;
  location?: {
    state?: string;
    district?: string;
    village?: string;
  };
  verificationStatus?: string;
  farmingType?: string;
  cultivatedCrops?: string[];
  experiences?: string[];
  farmImages?: string[];
}

export interface StayFarmerRef {
  _id: string;
  fullName: string;
  state?: string;
  district?: string;
  village?: string;
}

export interface StayRecord {
  _id: string;
  farmerId: string | StayFarmerRef;
  farmId: string | StayFarmRef;
  stayName: string;
  stayType: StayType;
  description: string;
  totalRooms: number;
  maxGuests: number;
  pricePerNight: number;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  images: string[];
  experiences?: RuralExperienceRecord[];
  isAvailable: boolean;
  isFeatured?: boolean;
  verificationStatus?: "Pending" | "Approved" | "Rejected" | "Suspended";
  rejectionReason?: string;
  reviewedAt?: string | null;
  farmBookingStats?: {
    total: number;
    confirmed: number;
    pending: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface StayDashboardStats {
  totalStays: number;
  availableStays: number;
  totalRooms: number;
  averagePrice: number;
  totalFarmBookings: number;
  confirmedBookings: number;
  pendingBookings: number;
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

export const stayApi = {
  getMyStays() {
    return requestJson<{
      success: boolean;
      stays: StayRecord[];
      stats: StayDashboardStats;
    }>("/api/stays/my-stays");
  },

  getStayById(id: string) {
    return requestJson<{
      success: boolean;
      stay: StayRecord;
    }>(`/api/stays/${id}`);
  },

  createStay(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      stay: StayRecord;
    }>("/api/stays", {
      method: "POST",
      body: formData,
    });
  },

  updateStay(id: string, formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      stay: StayRecord;
    }>(`/api/stays/${id}`, {
      method: "PUT",
      body: formData,
    });
  },

  toggleAvailability(id: string, isAvailable: boolean) {
    return requestJson<{
      success: boolean;
      message: string;
      stay: StayRecord;
    }>(`/api/stays/${id}/availability`, {
      method: "PATCH",
      body: JSON.stringify({ isAvailable }),
    });
  },

  deleteStay(id: string) {
    return requestJson<{
      success: boolean;
      message: string;
    }>(`/api/stays/${id}`, {
      method: "DELETE",
    });
  },

  getPublicStaysByFarm(farmId: string) {
    return requestJson<{
      success: boolean;
      stays: StayRecord[];
    }>(`/api/farms/${farmId}/stays`);
  },

  getPublicStays(params?: {
    search?: string;
    state?: string;
    maxPrice?: number;
    guests?: number;
  }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.state && params.state !== "All") qs.set("state", params.state);
    if (params?.maxPrice !== undefined) qs.set("maxPrice", String(params.maxPrice));
    if (params?.guests !== undefined && params.guests > 0)
      qs.set("guests", String(params.guests));
    const q = qs.toString();
    return requestJson<{
      success: boolean;
      stays: StayRecord[];
    }>(`/api/stays/public${q ? `?${q}` : ""}`);
  },
};
