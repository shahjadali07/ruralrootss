const mongoose = require("mongoose");

const SERVICE_BOOKING_STATUSES = [
  "Pending",
  "Confirmed",
  "Rejected",
  "Cancelled",
  "Completed",
];

const serviceBookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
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
    bookingDate: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    timeSlot: {
      type: String,
      trim: true,
      default: "Full Day",
    },
    guestsOrQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    specialRequests: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    tripDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: SERVICE_BOOKING_STATUSES,
      default: "Pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PENDING", "PAID", "REFUNDED"],
      default: "UNPAID",
    },
    paymentReference: {
      type: String,
      trim: true,
      default: "",
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    statusHistory: {
      type: [
        {
          status: { type: String, required: true },
          changedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
          },
          note: { type: String, default: "" },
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

serviceBookingSchema.index({ serviceId: 1, bookingDate: 1, timeSlot: 1 });

const ServiceBooking =
  mongoose.models.ServiceBooking ||
  mongoose.model("ServiceBooking", serviceBookingSchema);

module.exports = { ServiceBooking, SERVICE_BOOKING_STATUSES };
