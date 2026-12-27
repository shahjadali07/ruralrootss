const mongoose = require("mongoose");

const ADMIN_ACTION_TYPES = [
  "FARMER_VERIFIED",
  "FARMER_REJECTED",
  "FARMER_DOCS_REQUESTED",
  "FARMER_SUSPENDED",
  "FARMER_REACTIVATED",
  "FARM_APPROVED",
  "FARM_REJECTED",
  "FARM_MODIFICATIONS_REQUESTED",
  "FARM_DEACTIVATED",
  "STAY_APPROVED",
  "STAY_REJECTED",
  "STAY_SUSPENDED",
  "STAY_REACTIVATED",
  "STAY_FEATURED_UPDATED",
  "USER_STATUS_UPDATED",
  "CROP_APPROVED",
  "CROP_REJECTED",
  "ARTISAN_BUSINESS_APPROVED",
  "ARTISAN_BUSINESS_REJECTED",
  "APPLICATION_APPROVED",
  "APPLICATION_REJECTED",
  "APPLICATION_CHANGES_REQUESTED",
  "PROVIDER_VERIFIED",
  "PROVIDER_REJECTED",
  "PROVIDER_INFO_REQUESTED",
  "PROVIDER_SUSPENDED",
  "PROVIDER_REACTIVATED",
  "SERVICE_APPROVED",
  "SERVICE_REJECTED",
  "SERVICE_MODIFICATIONS_REQUESTED",
  "SERVICE_SUSPENDED",
  "COMPLAINT_UPDATED",
];

const adminActivityLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    actionType: {
      type: String,
      enum: ADMIN_ACTION_TYPES,
      required: true,
      index: true,
    },
    targetModel: {
      type: String,
      enum: [
        "FarmerProfile",
        "Farm",
        "User",
        "CropListing",
        "ArtisanBusiness",
        "ServiceProvider",
        "Service",
        "ServiceComplaint",
        "Stay",
      ],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

adminActivityLogSchema.index({ createdAt: -1 });

const AdminActivityLog =
  mongoose.models.AdminActivityLog ||
  mongoose.model("AdminActivityLog", adminActivityLogSchema);

module.exports = { AdminActivityLog, ADMIN_ACTION_TYPES };
