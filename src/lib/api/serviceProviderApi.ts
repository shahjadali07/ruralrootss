import { ApiClientError } from "./authApi";

export const SERVICE_CATEGORIES = [
  "Transportation",
  "Local Guide",
  "Food and Catering",
  "Equipment Rental",
  "Adventure and Outdoor Activities",
  "Cultural Experiences",
  "Accommodation",
  "Other Services",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const TRANSPORTATION_SERVICE_TYPES = [
  "Car Rental",
  "Taxi Service",
  "Local Pickup and Drop",
  "Railway Station Pickup",
  "Airport Pickup and Drop",
  "Farm-to-Farm Transportation",
  "Outstation Travel",
] as const;

export const VEHICLE_TYPES = [
  "Hatchback",
  "Sedan",
  "SUV",
  "MUV",
  "Tempo Traveller",
] as const;

export const PROVIDER_BUSINESS_TYPES = [
  "Individual Service Provider",
  "Registered Business",
  "Local Organization",
  "Cooperative / Group",
] as const;

export type ProviderBusinessType = (typeof PROVIDER_BUSINESS_TYPES)[number];

export interface SupportingDocument {
  _id: string;
  docLabel: string;
  docStatus?: "Pending Verification" | "Verified" | "Rejected";
  adminNote?: string;
  documentId?: string;
  originalName?: string;
  mimeType?: string;
  uploadedAt?: string;
}

export interface ProfileCompletion {
  percentage: number;
  breakdown: {
    personal: number;
    business: number;
    address: number;
    profilePicture: number;
    documents: number;
  };
  missingItems: string[];
}

export interface ServiceProviderProfile {
  _id: string;
  userId:
    | string
    | {
        _id: string;
        name: string;
        email: string;
        phone: string;
        accountStatus: string;
        isVerified: boolean;
      };
  fullName: string;
  email: string;
  phoneNumber: string;
  businessName?: string;
  businessType: ProviderBusinessType;
  serviceDescription: string;
  operatingLocation: string;
  completeAddress: string;
  profileImage?: string;
  gender?: string;
  dateOfBirth?: string;
  shortBio?: string;
  preferredLanguage?: string;
  businessLogo?: string;
  businessWebsite?: string;
  businessEmail?: string;
  businessContactNumber?: string;
  yearOfEstablishment?: string;
  country?: string;
  state?: string;
  district?: string;
  cityOrVillage?: string;
  pincode?: string;
  landmark?: string;
  googleMapsUrl?: string;
  supportingDocuments?: SupportingDocument[];
  verificationStatus: "Pending" | "Verified" | "Rejected" | "Suspended";
  rejectionReason?: string;
  requestedInfoNote?: string;
  reviewedAt?: string;
  notificationPreferences?: {
    emailAlerts: boolean;
    bookingAlerts: boolean;
    smsAlerts: boolean;
  };
  deactivationRequest?: { status: string; reason?: string };
  deletionRequest?: { status: string; reason?: string };
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  _id: string;
  providerId: string | ServiceProviderProfile;
  userId: string;
  serviceName: string;
  category: ServiceCategory;
  description: string;
  images: string[];
  price: number;
  pricingUnit: string;
  operatingLocation: string;
  serviceArea?: string;
  maxCapacity: number;
  availabilitySummary?: string;
  additionalInfo?: string;
  categoryDetails?: Record<string, unknown>;
  privateVerification?: {
    drivingLicenceNumber?: string;
    driverProfileImage?: string;
    documents?: Array<{
      _id?: string;
      docRole: string;
      documentId?: string;
      originalName?: string;
    }>;
  };
  status:
    | "Draft"
    | "Pending"
    | "Approved"
    | "Rejected"
    | "Suspended"
    | "Unpublished";
  rejectionReason?: string;
  modificationNote?: string;
  averageRating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceAvailability {
  _id?: string;
  serviceId: string;
  availableWeekdays: number[];
  workingHours: { start: string; end: string };
  timeSlots: string[];
  maxDailyCapacity: number;
  maxBookingsPerSlot: number;
  seasonalAvailability: { startDate: string; endDate: string };
  availableDates: string[];
  unavailableDates: string[];
}

export interface ServiceBookingItem {
  _id: string;
  bookingCode: string;
  serviceId: ServiceItem | string;
  providerId: ServiceProviderProfile | string;
  touristId:
    | { _id: string; name: string; email?: string; phone?: string }
    | string;
  bookingDate: string;
  timeSlot: string;
  guestsOrQuantity: number;
  unitPrice: number;
  totalAmount: number;
  specialRequests?: string;
  tripDetails?: {
    pickupLocation?: string;
    dropLocation?: string;
    pickupTime?: string;
    tripType?: "One-Way" | "Round Trip";
    estimatedDistanceKm?: number;
    fareBreakdown?: {
      baseFare: number;
      distanceFare: number;
      driverAllowance: number;
      additionalCharges: number;
      estimatedTotal: number;
    };
    finalFareConfirmed?: boolean;
  } | null;
  status: "Pending" | "Confirmed" | "Rejected" | "Cancelled" | "Completed";
  paymentStatus: "UNPAID" | "PENDING" | "PAID" | "REFUNDED";
  paymentReference?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  createdAt: string;
}

export interface ServiceReviewItem {
  _id: string;
  bookingId: string;
  serviceId: { _id: string; serviceName: string; category: string } | string;
  touristId: { _id: string; name: string; profileImage?: string } | string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ServiceComplaintItem {
  _id: string;
  providerId: { _id: string; fullName: string; businessName?: string } | string;
  serviceId?: { _id: string; serviceName: string } | string | null;
  touristId: { _id: string; name: string; email?: string } | string;
  subject: string;
  description: string;
  status: "Open" | "Under Review" | "Resolved" | "Rejected";
  providerResponse?: string;
  adminNote?: string;
  createdAt: string;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      data.message || `Request failed (${res.status})`,
      res.status,
      data.errors
    );
  }
  return data as T;
}

export const serviceProviderApi = {
  // Provider registration & profile
  registerProvider(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      user: { _id: string; email: string; role: string };
      provider: ServiceProviderProfile;
      requiresEmailVerification: boolean;
      devOtp?: string;
    }>("/api/service-providers/register", {
      method: "POST",
      body: formData,
    });
  },
  getMyProfile() {
    return requestJson<{
      success: boolean;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
      accountStatus: string;
    }>("/api/service-providers/profile");
  },
  saveMyProfile(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion?: ProfileCompletion;
    }>("/api/service-providers/profile", {
      method: "PUT",
      body: formData,
    });
  },
  updatePersonalInfo(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
    }>("/api/service-providers/profile/personal", {
      method: "PUT",
      body: formData,
    });
  },
  updateBusinessInfo(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
    }>("/api/service-providers/profile/business", {
      method: "PUT",
      body: formData,
    });
  },
  updateAddressInfo(data: Record<string, string>) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
    }>("/api/service-providers/profile/address", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  uploadDocuments(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
    }>("/api/service-providers/profile/documents", {
      method: "POST",
      body: formData,
    });
  },
  replaceDocument(docId: string, formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
    }>(`/api/service-providers/profile/documents/${docId}`, {
      method: "PUT",
      body: formData,
    });
  },
  deleteDocument(docId: string) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
      profileCompletion: ProfileCompletion;
    }>(`/api/service-providers/profile/documents/${docId}`, {
      method: "DELETE",
    });
  },
  updateNotificationPreferences(prefs: {
    emailAlerts: boolean;
    bookingAlerts: boolean;
    smsAlerts: boolean;
  }) {
    return requestJson<{ success: boolean; message: string }>(
      "/api/service-providers/account/preferences",
      { method: "PUT", body: JSON.stringify(prefs) }
    );
  },
  requestAccountAction(type: "deactivate" | "delete", reason: string) {
    return requestJson<{
      success: boolean;
      message: string;
      provider: ServiceProviderProfile;
    }>("/api/service-providers/account/deactivate-request", {
      method: "POST",
      body: JSON.stringify({ type, reason }),
    });
  },
  changePassword(data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    return requestJson<{ success: boolean; message: string }>(
      "/api/auth/change-password",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },
  getDashboard() {
    return requestJson<{
      success: boolean;
      profileExists: boolean;
      provider: ServiceProviderProfile | null;
      stats: {
        totalServices: number;
        approvedServices: number;
        pendingServices: number;
        totalBookings: number;
        pendingBookings: number;
        confirmedBookings: number;
        completedBookings: number;
        cancelledBookings: number;
        totalEarnings: number;
      };
      monthlyRevenue: Array<{ month: string; revenue: number }>;
      recentBookings: ServiceBookingItem[];
    }>("/api/service-providers/dashboard");
  },
  getEarnings() {
    return requestJson<{
      success: boolean;
      isSimulated: boolean;
      summary: {
        totalRevenue: number;
        completedRevenue: number;
        pendingPayments: number;
        cancelledAmount: number;
      };
      monthlyRevenue: Array<{ month: string; revenue: number }>;
      transactions: Array<{
        _id: string;
        bookingCode: string;
        serviceName: string;
        category: string;
        touristName: string;
        bookingDate: string;
        totalAmount: number;
        status: string;
        paymentStatus: string;
        paymentReference?: string;
        createdAt: string;
      }>;
    }>("/api/service-providers/earnings");
  },

  // Services
  getPublicServices(params?: {
    category?: string;
    location?: string;
    search?: string;
    maxPrice?: string;
    vehicleType?: string;
    minCapacity?: string;
    acType?: string;
    serviceType?: string;
    sort?: string;
    page?: number;
  }) {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== "all")
      qs.set("category", params.category);
    if (params?.location) qs.set("location", params.location);
    if (params?.search) qs.set("search", params.search);
    if (params?.maxPrice) qs.set("maxPrice", params.maxPrice);
    if (params?.vehicleType && params.vehicleType !== "all")
      qs.set("vehicleType", params.vehicleType);
    if (params?.minCapacity) qs.set("minCapacity", params.minCapacity);
    if (params?.acType && params.acType !== "all")
      qs.set("acType", params.acType);
    if (params?.serviceType && params.serviceType !== "all")
      qs.set("serviceType", params.serviceType);
    if (params?.sort) qs.set("sort", params.sort);
    if (params?.page) qs.set("page", String(params.page));
    const q = qs.toString();
    return requestJson<{
      success: boolean;
      services: ServiceItem[];
      categories: string[];
      pagination: { page: number; total: number; totalPages: number };
    }>(`/api/services${q ? `?${q}` : ""}`);
  },
  getServiceById(id: string) {
    return requestJson<{
      success: boolean;
      service: ServiceItem;
      availability: ServiceAvailability | null;
      reviews: ServiceReviewItem[];
    }>(`/api/services/${id}`);
  },
  getMyServices(params?: { status?: string; category?: string }) {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "all")
      qs.set("status", params.status);
    if (params?.category && params.category !== "all")
      qs.set("category", params.category);
    const q = qs.toString();
    return requestJson<{
      success: boolean;
      services: ServiceItem[];
      providerVerificationStatus?: string;
    }>(`/api/services/my${q ? `?${q}` : ""}`);
  },
  createService(formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      service: ServiceItem;
    }>("/api/services", {
      method: "POST",
      body: formData,
    });
  },
  updateService(id: string, formData: FormData) {
    return requestJson<{
      success: boolean;
      message: string;
      service: ServiceItem;
    }>(`/api/services/${id}`, {
      method: "PUT",
      body: formData,
    });
  },
  submitService(id: string) {
    return requestJson<{
      success: boolean;
      message: string;
      service: ServiceItem;
    }>(`/api/services/${id}/submit`, { method: "PATCH" });
  },
  togglePublish(id: string) {
    return requestJson<{
      success: boolean;
      message: string;
      service: ServiceItem;
    }>(`/api/services/${id}/publish`, { method: "PATCH" });
  },
  deleteService(id: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/services/${id}`,
      { method: "DELETE" }
    );
  },

  // Availability
  getAvailability(serviceId: string, date?: string) {
    const q = date ? `?date=${encodeURIComponent(date)}` : "";
    return requestJson<{
      success: boolean;
      availability: ServiceAvailability;
      dateCheck: {
        date: string;
        isAvailable: boolean;
        bookedCapacity: number;
        remainingCapacity: number;
      } | null;
    }>(`/api/service-availability/${serviceId}${q}`);
  },
  updateAvailability(serviceId: string, data: Partial<ServiceAvailability>) {
    return requestJson<{
      success: boolean;
      message: string;
      availability: ServiceAvailability;
    }>(`/api/service-availability/${serviceId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  // Bookings
  createBooking(data: {
    serviceId: string;
    bookingDate: string;
    timeSlot: string;
    guestsOrQuantity: number;
    specialRequests?: string;
    tripDetails?: {
      pickupLocation: string;
      dropLocation: string;
      pickupTime: string;
      tripType: "One-Way" | "Round Trip";
      estimatedDistanceKm: number;
    };
  }) {
    return requestJson<{
      success: boolean;
      message: string;
      booking: ServiceBookingItem;
    }>("/api/service-bookings", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  getMyBookings() {
    return requestJson<{ success: boolean; bookings: ServiceBookingItem[] }>(
      "/api/service-bookings/my"
    );
  },
  getProviderBookings(status = "all") {
    return requestJson<{ success: boolean; bookings: ServiceBookingItem[] }>(
      `/api/service-bookings/provider?status=${encodeURIComponent(status)}`
    );
  },
  updateBookingStatus(id: string, status: string, reason = "") {
    return requestJson<{
      success: boolean;
      message: string;
      booking: ServiceBookingItem;
    }>(`/api/service-bookings/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
    });
  },
  simulateBookingPayment(id: string) {
    return requestJson<{
      success: boolean;
      message: string;
      booking: ServiceBookingItem;
    }>(`/api/service-bookings/${id}/simulate-payment`, { method: "POST" });
  },

  // Reviews & Complaints
  createReview(data: { bookingId: string; rating: number; comment: string }) {
    return requestJson<{ success: boolean; message: string }>(
      "/api/service-reviews",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },
  getProviderReviews() {
    return requestJson<{ success: boolean; reviews: ServiceReviewItem[] }>(
      "/api/service-reviews/provider"
    );
  },
  createComplaint(data: {
    providerId: string;
    serviceId?: string;
    bookingId?: string;
    subject: string;
    description: string;
  }) {
    return requestJson<{ success: boolean; message: string }>(
      "/api/service-complaints",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },
  getMyComplaints() {
    return requestJson<{
      success: boolean;
      complaints: ServiceComplaintItem[];
    }>("/api/service-complaints/my");
  },
  getProviderComplaints() {
    return requestJson<{
      success: boolean;
      complaints: ServiceComplaintItem[];
    }>("/api/service-complaints/provider");
  },
  respondComplaint(id: string, response: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/service-complaints/${id}/respond`,
      {
        method: "PATCH",
        body: JSON.stringify({ response }),
      }
    );
  },

  // Admin Provider & Service Management
  adminGetProviders(params?: { status?: string; search?: string }) {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "all")
      qs.set("status", params.status);
    if (params?.search) qs.set("search", params.search);
    const q = qs.toString();
    return requestJson<{
      success: boolean;
      providers: ServiceProviderProfile[];
      counts: Record<string, number>;
    }>(`/api/admin/service-providers${q ? `?${q}` : ""}`);
  },
  adminGetProviderDetails(id: string) {
    return requestJson<{
      success: boolean;
      provider: ServiceProviderProfile;
      services: ServiceItem[];
      bookingCount: number;
      actionHistory: Array<{
        _id: string;
        actionType: string;
        description: string;
        createdAt: string;
        adminId?: { name: string; email: string };
      }>;
    }>(`/api/admin/service-providers/${id}`);
  },
  adminVerifyProvider(id: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/service-providers/${id}/verify`,
      { method: "PATCH" }
    );
  },
  adminRejectProvider(id: string, reason: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/service-providers/${id}/reject`,
      { method: "PATCH", body: JSON.stringify({ reason }) }
    );
  },
  adminRequestProviderInfo(id: string, note: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/service-providers/${id}/request-info`,
      { method: "PATCH", body: JSON.stringify({ note }) }
    );
  },
  adminSuspendProvider(id: string, reason = "") {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/service-providers/${id}/suspend`,
      { method: "PATCH", body: JSON.stringify({ reason }) }
    );
  },
  adminReactivateProvider(id: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/service-providers/${id}/reactivate`,
      { method: "PATCH" }
    );
  },
  adminGetServices(params?: {
    status?: string;
    category?: string;
    search?: string;
  }) {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "all")
      qs.set("status", params.status);
    if (params?.category && params.category !== "all")
      qs.set("category", params.category);
    if (params?.search) qs.set("search", params.search);
    const q = qs.toString();
    return requestJson<{
      success: boolean;
      services: ServiceItem[];
      counts: Record<string, number>;
    }>(`/api/admin/services${q ? `?${q}` : ""}`);
  },
  adminApproveService(id: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/services/${id}/approve`,
      { method: "PATCH" }
    );
  },
  adminRejectService(id: string, reason: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/services/${id}/reject`,
      { method: "PATCH", body: JSON.stringify({ reason }) }
    );
  },
  adminRequestServiceMods(id: string, note: string) {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/services/${id}/request-modifications`,
      { method: "PATCH", body: JSON.stringify({ note }) }
    );
  },
  adminSuspendService(id: string, reason = "") {
    return requestJson<{ success: boolean; message: string }>(
      `/api/admin/services/${id}/suspend`,
      { method: "PATCH", body: JSON.stringify({ reason }) }
    );
  },
  adminGetComplaints() {
    return requestJson<{
      success: boolean;
      complaints: ServiceComplaintItem[];
    }>("/api/service-complaints/admin");
  },
  adminResolveComplaint(id: string, status: string, adminNote = "") {
    return requestJson<{ success: boolean; message: string }>(
      `/api/service-complaints/${id}/resolve`,
      { method: "PATCH", body: JSON.stringify({ status, adminNote }) }
    );
  },
};
