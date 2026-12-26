const mongoose = require("mongoose");
const { Service } = require("../models/Service");
const { ServiceProvider } = require("../models/ServiceProvider");
const { ServiceAvailability } = require("../models/ServiceAvailability");
const { ServiceBooking } = require("../models/ServiceBooking");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/service-availability/:serviceId?date=YYYY-MM-DD
const getServiceAvailability = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(serviceId)) {
    throw new ApiError(400, "Invalid service identifier.");
  }

  const service = await Service.findById(serviceId).lean();
  if (!service) throw new ApiError(404, "Service not found.");

  let availability = await ServiceAvailability.findOne({ serviceId }).lean();
  if (!availability) {
    availability = {
      serviceId,
      availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
      workingHours: { start: "08:00", end: "19:00" },
      timeSlots: ["09:00 AM", "02:00 PM"],
      maxDailyCapacity: service.maxCapacity || 10,
      maxBookingsPerSlot: service.maxCapacity || 5,
      seasonalAvailability: { startDate: "", endDate: "" },
      availableDates: [],
      unavailableDates: [],
    };
  }

  let dateCheck = null;
  if (req.query.date) {
    const dateStr = String(req.query.date).trim();
    const d = new Date(`${dateStr}T00:00:00Z`);
    const weekday = Number.isNaN(d.getTime()) ? -1 : d.getUTCDay();

    const isUnavailable = (availability.unavailableDates || []).includes(dateStr);
    const hasWhitelist = (availability.availableDates || []).length > 0;
    const inWhitelist =
      !hasWhitelist || availability.availableDates.includes(dateStr);
    const weekdayAllowed =
      weekday >= 0 && (availability.availableWeekdays || []).includes(weekday);

    const sStart = availability.seasonalAvailability?.startDate;
    const sEnd = availability.seasonalAvailability?.endDate;
    const inSeason =
      (!sStart || dateStr >= sStart) && (!sEnd || dateStr <= sEnd);

    const activeBookings = await ServiceBooking.find({
      serviceId,
      bookingDate: dateStr,
      status: { $in: ["Pending", "Confirmed"] },
    }).lean();

    const bookedCapacity = activeBookings.reduce(
      (sum, b) => sum + (b.guestsOrQuantity || 0),
      0
    );
    const maxCap = Math.min(
      availability.maxDailyCapacity || service.maxCapacity,
      service.maxCapacity
    );

    dateCheck = {
      date: dateStr,
      isAvailable: !isUnavailable && inWhitelist && weekdayAllowed && inSeason,
      bookedCapacity,
      remainingCapacity: Math.max(0, maxCap - bookedCapacity),
    };
  }

  res.status(200).json({
    success: true,
    availability,
    dateCheck,
  });
});

// PUT /api/service-availability/:serviceId
const upsertServiceAvailability = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(serviceId)) {
    throw new ApiError(400, "Invalid service identifier.");
  }

  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) throw new ApiError(404, "Service provider profile not found.");

  const service = await Service.findById(serviceId);
  if (!service) throw new ApiError(404, "Service not found.");
  if (service.providerId.toString() !== provider._id.toString()) {
    throw new ApiError(
      403,
      "You can only manage availability for your own services."
    );
  }

  const {
    availableWeekdays,
    workingHours,
    timeSlots,
    maxDailyCapacity,
    maxBookingsPerSlot,
    seasonalAvailability,
    availableDates,
    unavailableDates,
  } = req.body;

  const update = { providerId: provider._id };
  if (Array.isArray(availableWeekdays))
    update.availableWeekdays = availableWeekdays.map(Number);
  if (workingHours && typeof workingHours === "object")
    update.workingHours = workingHours;
  if (Array.isArray(timeSlots)) update.timeSlots = timeSlots;
  if (maxDailyCapacity !== undefined)
    update.maxDailyCapacity = Math.max(1, Number(maxDailyCapacity) || 1);
  if (maxBookingsPerSlot !== undefined)
    update.maxBookingsPerSlot = Math.max(1, Number(maxBookingsPerSlot) || 1);
  if (seasonalAvailability && typeof seasonalAvailability === "object")
    update.seasonalAvailability = seasonalAvailability;
  if (Array.isArray(availableDates)) update.availableDates = availableDates;
  if (Array.isArray(unavailableDates)) update.unavailableDates = unavailableDates;

  const availability = await ServiceAvailability.findOneAndUpdate(
    { serviceId },
    { $set: update },
    { new: true, upsert: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    message: "Service availability updated successfully.",
    availability: availability.toJSON(),
  });
});

module.exports = {
  getServiceAvailability,
  upsertServiceAvailability,
};
