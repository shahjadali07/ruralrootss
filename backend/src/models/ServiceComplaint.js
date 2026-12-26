const mongoose = require("mongoose");

const COMPLAINT_STATUSES = ["Open", "Under Review", "Resolved", "Rejected"];

const serviceComplaintSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceBooking",
      default: null,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      default: null,
      index: true,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceProvider",
      required: true,
      index: true,
    },
    touristId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: "Open",
      index: true,
    },
    providerResponse: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    adminNote: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    statusHistory: {
      type: [
        {
          status: { type: String, required: true },
          note: { type: String, default: "" },
          changedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
          },
          changedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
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

const ServiceComplaint =
  mongoose.models.ServiceComplaint ||
  mongoose.model("ServiceComplaint", serviceComplaintSchema);

module.exports = { ServiceComplaint, COMPLAINT_STATUSES };
