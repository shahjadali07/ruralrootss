const crypto = require("crypto");
const mongoose = require("mongoose");
const { Service } = require("../models/Service");
const { ServiceProvider } = require("../models/ServiceProvider");
const { ServiceAvailability } = require("../models/ServiceAvailability");
const { ServiceBooking } = require("../models/ServiceBooking");
const { notifyUser } = require("../services/notificationService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/service-bookings (Tourist creates booking)
const createServiceBooking = asyncHandler(async (req, res) => {
  const {
    serviceId,
    bookingDate,
    timeSlot = "09:00 AM",
    guestsOrQuantity = 1,
    specialRequests = "",
    tripDetails = null,
  } = req.body;

  if (!serviceId || !mongoose.Types.ObjectId.isValid(serviceId)) {
    throw new ApiError(400, "Valid serviceId is required.");
  }
  if (!bookingDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(bookingDate))) {
    throw new ApiError(400, "Valid bookingDate (YYYY-MM-DD) is required.");
  }

  const qty = Math.max(1, Number(guestsOrQuantity) || 1);

  const service = await Service.findById(serviceId).populate("providerId");
  if (!service || service.status !== "Approved") {
    throw new ApiError(404, "Approved service not found.");
  }
  if (service.providerId?.verificationStatus !== "Verified") {
    throw new ApiError(
      403,
      "This service provider is not currently active for bookings."
    );
  }

  if (qty > service.maxCapacity) {
    throw new ApiError(
      400,
      `Maximum capacity for this service is ${service.maxCapacity}.`
    );
  }

  // Validate availability schedule
  const availability = await ServiceAvailability.findOne({ serviceId }).lean();
  if (availability) {
    if ((availability.unavailableDates || []).includes(bookingDate)) {
      throw new ApiError(400, "The selected date is marked unavailable.");
    }
    if (
      (availability.availableDates || []).length > 0 &&
      !availability.availableDates.includes(bookingDate)
    ) {
      throw new ApiError(400, "The selected date is not open for booking.");
    }
    const d = new Date(`${bookingDate}T00:00:00Z`);
    const weekday = d.getUTCDay();
    if (
      (availability.availableWeekdays || []).length > 0 &&
      !availability.availableWeekdays.includes(weekday)
    ) {
      throw new ApiError(400, "This service does not operate on the selected weekday.");
    }
    const sStart = availability.seasonalAvailability?.startDate;
    const sEnd = availability.seasonalAvailability?.endDate;
    if ((sStart && bookingDate < sStart) || (sEnd && bookingDate > sEnd)) {
      throw new ApiError(400, "Selected date is outside seasonal availability.");
    }
  }

  // Prevent duplicate booking by same tourist for same service, date & slot
  const duplicate = await ServiceBooking.findOne({
    serviceId,
    touristId: req.user._id,
    bookingDate,
    timeSlot,
    status: { $in: ["Pending", "Confirmed"] },
  });
  if (duplicate) {
    throw new ApiError(
      400,
      "You already have an active booking for this service, date, and time slot."
    );
  }

  // Capacity check across existing active bookings
  const existingBookings = await ServiceBooking.find({
    serviceId,
    bookingDate,
    status: { $in: ["Pending", "Confirmed"] },
  }).lean();

  const dailyBooked = existingBookings.reduce(
    (sum, b) => sum + (b.guestsOrQuantity || 0),
    0
  );
  const maxDaily = availability
    ? Math.min(availability.maxDailyCapacity || service.maxCapacity, service.maxCapacity)
    : service.maxCapacity;

  if (dailyBooked + qty > maxDaily) {
    throw new ApiError(
      400,
      `Insufficient capacity on ${bookingDate}. Remaining spots: ${Math.max(
        0,
        maxDaily - dailyBooked
      )}.`
    );
  }

  if (availability && availability.maxBookingsPerSlot) {
    const slotBooked = existingBookings
      .filter((b) => b.timeSlot === timeSlot)
      .reduce((sum, b) => sum + (b.guestsOrQuantity || 0), 0);
    if (slotBooked + qty > availability.maxBookingsPerSlot) {
      throw new ApiError(
        400,
        `Time slot ${timeSlot} has reached maximum capacity.`
      );
    }
  }

  // Prevent overlapping confirmed trips for Transportation on same date & slot
  if (service.category === "Transportation") {
    const confirmedOverlap = await ServiceBooking.findOne({
      serviceId,
      bookingDate,
      timeSlot,
      status: "Confirmed",
    });
    if (confirmedOverlap) {
      throw new ApiError(
        400,
        `This vehicle already has a confirmed trip on ${bookingDate} at ${timeSlot}.`
      );
    }
  }

  let unitPrice = service.price;
  let totalAmount = Math.round(unitPrice * qty);
  let computedTripDetails = null;

  if (service.category === "Transportation" && tripDetails && typeof tripDetails === "object") {
    const pricingModels = service.categoryDetails?.pricingModels || {};
    const tripType = tripDetails.tripType === "Round Trip" ? "Round Trip" : "One-Way";
    const estKm = Math.max(0, Number(tripDetails.estimatedDistanceKm) || 0);
    const perKm = Number(pricingModels.perKm) || 0;
    const fixedRoutePrice = Number(pricingModels.fixedRoutePrice) || 0;
    const driverAllowance = Number(pricingModels.driverAllowance) || 0;
    const additionalCharges = Number(pricingModels.additionalCharges) || 0;

    let baseFare = service.price;
    let distanceFare = 0;
    if (fixedRoutePrice > 0 && estKm === 0) {
      baseFare = fixedRoutePrice;
    } else if (perKm > 0 && estKm > 0) {
      const effectiveKm = tripType === "Round Trip" ? estKm * 2 : estKm;
      baseFare = 0;
      distanceFare = Math.round(perKm * effectiveKm);
    } else if (tripType === "Round Trip") {
      baseFare = Math.round(service.price * 1.8);
    }

    totalAmount = Math.round(
      baseFare + distanceFare + driverAllowance + additionalCharges
    );
    unitPrice = totalAmount;
    computedTripDetails = {
      pickupLocation: String(tripDetails.pickupLocation || "").trim(),
      dropLocation: String(tripDetails.dropLocation || "").trim(),
      pickupTime: String(tripDetails.pickupTime || timeSlot).trim(),
      tripType,
      estimatedDistanceKm: estKm,
      fareBreakdown: {
        baseFare,
        distanceFare,
        driverAllowance,
        additionalCharges,
        estimatedTotal: totalAmount,
      },
      finalFareConfirmed: fixedRoutePrice > 0,
    };
  }

  const bookingCode = `RRS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const booking = await ServiceBooking.create({
    bookingCode,
    serviceId: service._id,
    providerId: service.providerId._id,
    touristId: req.user._id,
    bookingDate,
    timeSlot,
    guestsOrQuantity: qty,
    unitPrice,
    totalAmount,
    specialRequests: String(specialRequests || "").trim(),
    tripDetails: computedTripDetails,
    status: "Pending",
    statusHistory: [
      {
        status: "Pending",
        changedBy: req.user._id,
        note: "Booking request submitted by tourist",
      },
    ],
  });

  await notifyUser({
    recipientId: service.userId,
    recipientRole: "service_provider",
    title: "New Service Booking Request",
    message: `${req.user.name} requested ${service.serviceName} on ${bookingDate} (${timeSlot}).`,
    type: "booking",
    relatedId: booking._id,
  });

  res.status(201).json({
    success: true,
    message: "Service booking request submitted successfully.",
    booking: booking.toJSON(),
  });
});

// GET /api/service-bookings/my (Tourist)
const getMyServiceBookings = asyncHandler(async (req, res) => {
  const bookings = await ServiceBooking.find({ touristId: req.user._id })
    .populate("serviceId", "serviceName category operatingLocation images price pricingUnit")
    .populate("providerId", "fullName businessName phoneNumber operatingLocation")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    bookings,
  });
});

// GET /api/service-bookings/provider (Service Provider)
const getProviderServiceBookings = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    return res.status(200).json({ success: true, bookings: [] });
  }

  const { status = "all" } = req.query;
  const query = { providerId: provider._id };
  if (status && status !== "all") query.status = status;

  const bookings = await ServiceBooking.find(query)
    .populate("serviceId", "serviceName category operatingLocation pricingUnit")
    .populate("touristId", "name email phone")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    bookings,
  });
});

// GET /api/service-bookings/admin (Admin monitoring)
const getAllServiceBookingsAdmin = asyncHandler(async (req, res) => {
  const { status = "all" } = req.query;
  const query = {};
  if (status && status !== "all") query.status = status;

  const bookings = await ServiceBooking.find(query)
    .populate("serviceId", "serviceName category")
    .populate("providerId", "fullName businessName verificationStatus")
    .populate("touristId", "name email")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({
    success: true,
    bookings,
  });
});

// PATCH /api/service-bookings/:id/status
const updateServiceBookingStatus = asyncHandler(async (req, res) => {
  const { status, reason = "", confirmedFare } = req.body;
  const booking = await ServiceBooking.findById(req.params.id).populate("serviceId");
  if (!booking) throw new ApiError(404, "Service booking not found.");

  const isTourist = booking.touristId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  let isProvider = false;
  let provider = null;

  if (req.user.role === "service_provider") {
    provider = await ServiceProvider.findOne({ userId: req.user._id });
    if (provider && booking.providerId.toString() === provider._id.toString()) {
      isProvider = true;
    }
  }

  if (!isTourist && !isProvider && !isAdmin) {
    throw new ApiError(403, "You are not authorized to update this booking.");
  }

  if (isTourist && !isAdmin) {
    if (status !== "Cancelled") {
      throw new ApiError(403, "Tourists can only cancel their own bookings.");
    }
    if (!["Pending", "Confirmed"].includes(booking.status)) {
      throw new ApiError(400, "Only pending or confirmed bookings can be cancelled.");
    }
    booking.status = "Cancelled";
    booking.cancellationReason = String(reason || "Cancelled by tourist").trim();
  } else if (isProvider || isAdmin) {
    if (
      isProvider &&
      status === "Confirmed" &&
      provider.verificationStatus === "Suspended"
    ) {
      throw new ApiError(
        403,
        "Suspended providers cannot accept new booking requests."
      );
    }
    if (!["Confirmed", "Rejected", "Completed", "Cancelled"].includes(status)) {
      throw new ApiError(400, "Invalid booking status update.");
    }
    if (status === "Rejected" && !String(reason).trim()) {
      throw new ApiError(400, "Please provide a reason for rejecting this booking.");
    }
    booking.status = status;
    if (status === "Confirmed" && confirmedFare !== undefined && Number(confirmedFare) >= 0) {
      booking.totalAmount = Math.round(Number(confirmedFare));
      if (booking.tripDetails) {
        booking.tripDetails = {
          ...booking.tripDetails,
          finalFareConfirmed: true,
        };
      }
    }
    if (status === "Rejected") booking.rejectionReason = String(reason).trim();
    if (status === "Cancelled") booking.cancellationReason = String(reason).trim();
  }

  booking.statusHistory.push({
    status: booking.status,
    changedBy: req.user._id,
    note: String(reason || `Status updated to ${booking.status}`).trim(),
  });
  await booking.save();

  const serviceName = booking.serviceId?.serviceName || "Service";
  await notifyUser({
    recipientId: booking.touristId,
    recipientRole: "tourist",
    title: `Service Booking ${booking.status}`,
    message: `Your booking (${booking.bookingCode}) for "${serviceName}" is now ${booking.status}.`,
    type: "booking",
    relatedId: booking._id,
  });

  if (isTourist && booking.serviceId?.userId) {
    await notifyUser({
      recipientId: booking.serviceId.userId,
      recipientRole: "service_provider",
      title: "Service Booking Cancelled",
      message: `Booking ${booking.bookingCode} for "${serviceName}" was cancelled by the tourist.`,
      type: "booking",
      relatedId: booking._id,
    });
  }

  res.status(200).json({
    success: true,
    message: `Booking marked as ${booking.status}.`,
    booking: booking.toJSON(),
  });
});

// POST /api/service-bookings/:id/simulate-payment
const simulateServicePayment = asyncHandler(async (req, res) => {
  const booking = await ServiceBooking.findById(req.params.id);
  if (!booking) throw new ApiError(404, "Service booking not found.");
  if (booking.touristId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You can only pay for your own bookings.");
  }
  if (booking.paymentStatus === "PAID") {
    throw new ApiError(400, "This booking is already marked as paid.");
  }
  if (["Cancelled", "Rejected"].includes(booking.status)) {
    throw new ApiError(400, "Cannot pay for a cancelled or rejected booking.");
  }

  booking.paymentStatus = "PAID";
  booking.paymentReference = `DEMO-SRV-${crypto
    .randomBytes(4)
    .toString("hex")
    .toUpperCase()}`;
  booking.statusHistory.push({
    status: booking.status,
    changedBy: req.user._id,
    note: `Simulated demo payment completed (${booking.paymentReference})`,
  });
  await booking.save();

  res.status(200).json({
    success: true,
    message: "Simulated payment completed (DEMO MODE).",
    booking: booking.toJSON(),
  });
});

module.exports = {
  createServiceBooking,
  getMyServiceBookings,
  getProviderServiceBookings,
  getAllServiceBookingsAdmin,
  updateServiceBookingStatus,
  simulateServicePayment,
};
