const mongoose = require("mongoose");

const PROVIDER_BUSINESS_TYPES = [
  "Individual Service Provider",
  "Registered Business",
  "Local Organization",
  "Cooperative / Group",
];

const PROVIDER_VERIFICATION_STATUSES = [
  "Pending",
  "Verified",
  "Rejected",
  "Suspended",
];

const serviceProviderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email address is required"],
      trim: true,
      lowercase: true,
    },
    phoneNumber: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      maxlength: 20,
    },
    businessName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120,
    },
    businessType: {
      type: String,
      enum: PROVIDER_BUSINESS_TYPES,
      default: "Individual Service Provider",
    },
    serviceDescription: {
      type: String,
      required: [true, "Service description is required"],
      trim: true,
      maxlength: 1500,
    },
    operatingLocation: {
      type: String,
      required: [true, "Operating location is required"],
      trim: true,
      maxlength: 150,
      index: true,
    },
    completeAddress: {
      type: String,
      required: [true, "Complete address is required"],
      trim: true,
      maxlength: 400,
    },
    profileImage: {
      type: String,
      default: "",
      trim: true,
    },
    gender: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    dateOfBirth: {
      type: String,
      trim: true,
      default: "",
      maxlength: 20,
    },
    shortBio: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    preferredLanguage: {
      type: String,
      trim: true,
      default: "English",
      maxlength: 40,
    },
    businessLogo: {
      type: String,
      default: "",
      trim: true,
    },
    businessWebsite: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200,
    },
    businessEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      maxlength: 120,
    },
    businessContactNumber: {
      type: String,
      trim: true,
      default: "",
      maxlength: 20,
    },
    yearOfEstablishment: {
      type: String,
      trim: true,
      default: "",
      maxlength: 10,
    },
    country: {
      type: String,
      trim: true,
      default: "India",
      maxlength: 80,
    },
    state: {
      type: String,
      trim: true,
      default: "",
      maxlength: 80,
    },
    district: {
      type: String,
      trim: true,
      default: "",
      maxlength: 80,
    },
    cityOrVillage: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    pincode: {
      type: String,
      trim: true,
      default: "",
      maxlength: 12,
    },
    landmark: {
      type: String,
      trim: true,
      default: "",
      maxlength: 150,
    },
    googleMapsUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 400,
    },
    supportingDocuments: {
      type: [
        {
          docLabel: {
            type: String,
            trim: true,
            default: "Supporting Document",
          },
          docStatus: {
            type: String,
            enum: ["Pending Verification", "Verified", "Rejected"],
            default: "Pending Verification",
          },
          adminNote: { type: String, trim: true, default: "" },
          documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PrivateDocument",
            default: null,
          },
          publicId: { type: String, default: "" },
          resourceType: { type: String, default: "raw" },
          deliveryType: { type: String, default: "authenticated" },
          format: { type: String, default: "" },
          originalName: { type: String, default: "" },
          mimeType: { type: String, default: "" },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    notificationPreferences: {
      emailAlerts: { type: Boolean, default: true },
      bookingAlerts: { type: Boolean, default: true },
      smsAlerts: { type: Boolean, default: false },
    },
    deactivationRequest: {
      status: { type: String, enum: ["None", "Requested"], default: "None" },
      reason: { type: String, trim: true, default: "" },
      requestedAt: { type: Date, default: null },
    },
    deletionRequest: {
      status: { type: String, enum: ["None", "Requested"], default: "None" },
      reason: { type: String, trim: true, default: "" },
      requestedAt: { type: Date, default: null },
    },
    verificationStatus: {
      type: String,
      enum: PROVIDER_VERIFICATION_STATUSES,
      default: "Pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    requestedInfoNote: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

function computeProfileCompletion(provider) {
  if (!provider) {
    return {
      percentage: 0,
      breakdown: {
        personal: 0,
        business: 0,
        address: 0,
        profilePicture: 0,
        documents: 0,
      },
      missingItems: [
        "Personal Information",
        "Business Information",
        "Address Information",
        "Profile Picture",
        "Verification Documents",
      ],
    };
  }

  const personalOk = Boolean(provider.fullName && provider.phoneNumber);
  const businessOk = Boolean(provider.businessType && provider.serviceDescription);
  const addressOk = Boolean(
    provider.operatingLocation && provider.completeAddress
  );
  const pictureOk = Boolean(provider.profileImage);
  const docsOk =
    Array.isArray(provider.supportingDocuments) &&
    provider.supportingDocuments.length > 0;

  const breakdown = {
    personal: personalOk ? 20 : 0,
    business: businessOk ? 20 : 0,
    address: addressOk ? 20 : 0,
    profilePicture: pictureOk ? 10 : 0,
    documents: docsOk ? 30 : 0,
  };

  const percentage =
    breakdown.personal +
    breakdown.business +
    breakdown.address +
    breakdown.profilePicture +
    breakdown.documents;

  const missingItems = [];
  if (!personalOk) missingItems.push("Personal Information");
  if (!businessOk) missingItems.push("Business Information");
  if (!addressOk) missingItems.push("Address Information");
  if (!pictureOk) missingItems.push("Profile Picture");
  if (!docsOk) missingItems.push("Verification Documents");

  return { percentage, breakdown, missingItems };
}

const ServiceProvider =
  mongoose.models.ServiceProvider ||
  mongoose.model("ServiceProvider", serviceProviderSchema);

module.exports = {
  ServiceProvider,
  PROVIDER_BUSINESS_TYPES,
  PROVIDER_VERIFICATION_STATUSES,
  computeProfileCompletion,
};
