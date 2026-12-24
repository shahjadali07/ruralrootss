const mongoose = require("mongoose");

const privateDocumentSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    resourceType: {
      type: String,
      enum: ["raw", "image"],
      required: true,
    },
    deliveryType: {
      type: String,
      enum: ["authenticated"],
      default: "authenticated",
    },
    format: {
      type: String,
      default: "",
      trim: true,
    },
    originalName: {
      type: String,
      default: "",
      trim: true,
    },
    mimeType: {
      type: String,
      default: "",
      trim: true,
    },
    bytes: {
      type: Number,
      default: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    farmerProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FarmerProfile",
      default: null,
      index: true,
    },
    artisanBusinessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ArtisanBusiness",
      default: null,
      index: true,
    },
    documentType: {
      type: String,
      enum: [
        "farmer-verification",
        "identity-documents",
        "farm-ownership",
      ],
      default: "identity-documents",
    },
    docLabel: {
      type: String,
      default: "Verification Document",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const PrivateDocument =
  mongoose.models.PrivateDocument ||
  mongoose.model("PrivateDocument", privateDocumentSchema);

module.exports = { PrivateDocument };
