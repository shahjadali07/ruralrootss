const mongoose = require("mongoose");

const SERVICE_CATEGORIES = [
  "Transportation",
  "Local Guide",
  "Food and Catering",
  "Equipment Rental",
  "Adventure and Outdoor Activities",
  "Cultural Experiences",
  "Accommodation",
  "Other Services",
];

const SERVICE_STATUSES = [
  "Draft",
  "Pending",
  "Approved",
  "Rejected",
  "Suspended",
  "Unpublished",
];

const serviceSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceProvider",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    serviceName: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: SERVICE_CATEGORIES,
      required: [true, "Service category is required"],
      index: true,
    },
    description: {
      type: String,
      required: [true, "Service description is required"],
      trim: true,
      maxlength: 3000,
    },
    images: {
      type: [String],
      default: [],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    pricingUnit: {
      type: String,
      trim: true,
      default: "per person",
      maxlength: 50,
    },
    operatingLocation: {
      type: String,
      required: [true, "Operating location is required"],
      trim: true,
      maxlength: 150,
      index: true,
    },
    serviceArea: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200,
    },
    maxCapacity: {
      type: Number,
      required: [true, "Maximum capacity is required"],
      min: [1, "Maximum capacity must be at least 1"],
    },
    availabilitySummary: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
    additionalInfo: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    categoryDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    privateVerification: {
      type: {
        drivingLicenceNumber: { type: String, trim: true, default: "" },
        driverProfileImage: { type: String, trim: true, default: "" },
        documents: {
          type: [
            {
              docRole: { type: String, trim: true, default: "" },
              documentId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "PrivateDocument",
                default: null,
              },
              originalName: { type: String, default: "" },
              mimeType: { type: String, default: "" },
            },
          ],
          default: [],
        },
      },
      select: false,
      default: {},
    },
    status: {
      type: String,
      enum: SERVICE_STATUSES,
      default: "Draft",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    modificationNote: {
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
    averageRating: {
      type: Number,
      default: 0,
    },
    reviewCount: {
      type: Number,
      default: 0,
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

serviceSchema.index({ status: 1, category: 1, operatingLocation: 1 });

const Service =
  mongoose.models.Service || mongoose.model("Service", serviceSchema);

module.exports = {
  Service,
  SERVICE_CATEGORIES,
  SERVICE_STATUSES,
};
