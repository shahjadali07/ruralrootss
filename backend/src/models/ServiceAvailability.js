const mongoose = require("mongoose");

const serviceAvailabilitySchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
      unique: true,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceProvider",
      required: true,
      index: true,
    },
    availableWeekdays: {
      type: [Number], // 0 (Sun) - 6 (Sat)
      default: [0, 1, 2, 3, 4, 5, 6],
    },
    workingHours: {
      start: { type: String, default: "08:00" },
      end: { type: String, default: "19:00" },
    },
    timeSlots: {
      type: [String],
      default: ["09:00 AM", "02:00 PM"],
    },
    maxDailyCapacity: {
      type: Number,
      default: 10,
      min: 1,
    },
    maxBookingsPerSlot: {
      type: Number,
      default: 5,
      min: 1,
    },
    seasonalAvailability: {
      startDate: { type: String, default: "" },
      endDate: { type: String, default: "" },
    },
    availableDates: {
      type: [String],
      default: [],
    },
    unavailableDates: {
      type: [String],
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

const ServiceAvailability =
  mongoose.models.ServiceAvailability ||
  mongoose.model("ServiceAvailability", serviceAvailabilitySchema);

module.exports = { ServiceAvailability };
