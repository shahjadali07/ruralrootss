const { Service } = require("../models/Service");
const { ServiceProvider } = require("../models/ServiceProvider");
const { ServiceBooking } = require("../models/ServiceBooking");
const { ServiceReview } = require("../models/ServiceReview");
const { ServiceComplaint } = require("../models/ServiceComplaint");
const { AdminActivityLog } = require("../models/AdminActivityLog");
const { notifyUser, notifyAdmins } = require("../services/notificationService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/service-reviews
const createServiceReview = asyncHandler(async (req, res) => {
  const { bookingId, rating, comment } = req.body;
  if (!bookingId || !rating || !comment) {
    throw new ApiError(400, "bookingId, rating, and comment are required.");
  }

  const booking = await ServiceBooking.findById(bookingId).populate("serviceId");
  if (!booking) throw new ApiError(404, "Service booking not found.");
  if (booking.touristId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You can only review your own completed bookings.");
  }
  if (booking.status !== "Completed") {
    throw new ApiError(
      400,
      "Only completed bookings can be reviewed."
    );
  }

  const existing = await ServiceReview.findOne({ bookingId });
  if (existing) {
    throw new ApiError(400, "You have already submitted a review for this booking.");
  }

  const review = await ServiceReview.create({
    bookingId: booking._id,
    serviceId: booking.serviceId._id,
    providerId: booking.providerId,
    touristId: req.user._id,
    rating: Math.min(5, Math.max(1, Number(rating))),
    comment: String(comment).trim(),
  });

  // Update aggregate rating on Service
  const stats = await ServiceReview.aggregate([
    { $match: { serviceId: booking.serviceId._id } },
    {
      $group: {
        _id: "$serviceId",
        avg: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);
  if (stats[0]) {
    await Service.updateOne(
      { _id: booking.serviceId._id },
      {
        $set: {
          averageRating: Math.round(stats[0].avg * 10) / 10,
          reviewCount: stats[0].count,
        },
      }
    );
  }

  if (booking.serviceId?.userId) {
    await notifyUser({
      recipientId: booking.serviceId.userId,
      recipientRole: "service_provider",
      title: "New Service Review",
      message: `${req.user.name} rated "${booking.serviceId.serviceName}" ${review.rating}/5 stars.`,
      type: "review",
      relatedId: review._id,
    });
  }

  res.status(201).json({
    success: true,
    message: "Review submitted successfully.",
    review: review.toJSON(),
  });
});

// GET /api/service-reviews/provider
const getProviderReviews = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) return res.status(200).json({ success: true, reviews: [] });

  const reviews = await ServiceReview.find({ providerId: provider._id })
    .populate("serviceId", "serviceName category")
    .populate("touristId", "name")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, reviews });
});

// POST /api/service-complaints
const createServiceComplaint = asyncHandler(async (req, res) => {
  const { providerId, serviceId = null, bookingId = null, subject, description } =
    req.body;
  if (!providerId || !subject || !description) {
    throw new ApiError(400, "providerId, subject, and description are required.");
  }

  const provider = await ServiceProvider.findById(providerId);
  if (!provider) throw new ApiError(404, "Service provider not found.");

  const complaint = await ServiceComplaint.create({
    providerId: provider._id,
    serviceId: serviceId || null,
    bookingId: bookingId || null,
    touristId: req.user._id,
    subject: String(subject).trim(),
    description: String(description).trim(),
    status: "Open",
    statusHistory: [
      {
        status: "Open",
        note: "Complaint submitted by tourist",
        changedBy: req.user._id,
      },
    ],
  });

  await notifyUser({
    recipientId: provider.userId,
    recipientRole: "service_provider",
    title: "New Service Complaint Received",
    message: `${req.user.name} submitted a complaint: "${complaint.subject}".`,
    type: "system",
    relatedId: complaint._id,
  });

  await notifyAdmins({
    title: "New Service Provider Complaint",
    message: `Complaint "${complaint.subject}" filed against ${provider.fullName}.`,
    type: "system",
    relatedId: complaint._id,
  });

  res.status(201).json({
    success: true,
    message: "Complaint submitted successfully.",
    complaint: complaint.toJSON(),
  });
});

// GET /api/service-complaints/my
const getMyComplaints = asyncHandler(async (req, res) => {
  const complaints = await ServiceComplaint.find({ touristId: req.user._id })
    .populate("providerId", "fullName businessName")
    .populate("serviceId", "serviceName")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, complaints });
});

// GET /api/service-complaints/provider
const getProviderComplaints = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) return res.status(200).json({ success: true, complaints: [] });

  const complaints = await ServiceComplaint.find({ providerId: provider._id })
    .populate("touristId", "name email")
    .populate("serviceId", "serviceName")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, complaints });
});

// PATCH /api/service-complaints/:id/respond
const respondToComplaint = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) throw new ApiError(404, "Service provider profile not found.");

  const complaint = await ServiceComplaint.findById(req.params.id);
  if (!complaint) throw new ApiError(404, "Complaint not found.");
  if (complaint.providerId.toString() !== provider._id.toString()) {
    throw new ApiError(403, "You can only respond to your own complaints.");
  }

  const responseText = String(req.body?.response || "").trim();
  if (!responseText) {
    throw new ApiError(400, "Response text is required.");
  }

  complaint.providerResponse = responseText;
  if (complaint.status === "Open") complaint.status = "Under Review";
  complaint.statusHistory.push({
    status: complaint.status,
    note: `Provider responded: ${responseText}`,
    changedBy: req.user._id,
  });
  await complaint.save();

  res.status(200).json({
    success: true,
    message: "Response submitted.",
    complaint: complaint.toJSON(),
  });
});

// GET /api/service-complaints/admin
const getAllComplaintsAdmin = asyncHandler(async (req, res) => {
  const complaints = await ServiceComplaint.find({})
    .populate("providerId", "fullName businessName")
    .populate("touristId", "name email")
    .populate("serviceId", "serviceName")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, complaints });
});

// PATCH /api/service-complaints/:id/resolve
const resolveComplaintAdmin = asyncHandler(async (req, res) => {
  const { status, adminNote = "" } = req.body;
  if (!["Under Review", "Resolved", "Rejected"].includes(status)) {
    throw new ApiError(400, "Invalid complaint status.");
  }

  const complaint = await ServiceComplaint.findById(req.params.id).populate(
    "providerId"
  );
  if (!complaint) throw new ApiError(404, "Complaint not found.");

  complaint.status = status;
  complaint.adminNote = String(adminNote || "").trim();
  complaint.statusHistory.push({
    status,
    note: complaint.adminNote || `Admin updated status to ${status}`,
    changedBy: req.user._id,
  });
  await complaint.save();

  await AdminActivityLog.create({
    adminId: req.user._id,
    actionType: "COMPLAINT_UPDATED",
    targetModel: "ServiceComplaint",
    targetId: complaint._id,
    description: `Updated complaint "${complaint.subject}" to ${status}`,
  });

  await notifyUser({
    recipientId: complaint.touristId,
    recipientRole: "tourist",
    title: `Complaint ${status}`,
    message: `Your complaint "${complaint.subject}" has been marked ${status}.`,
    type: "system",
    relatedId: complaint._id,
  });

  if (complaint.providerId?.userId) {
    await notifyUser({
      recipientId: complaint.providerId.userId,
      recipientRole: "service_provider",
      title: `Complaint ${status}`,
      message: `Complaint "${complaint.subject}" was marked ${status} by Admin.`,
      type: "system",
      relatedId: complaint._id,
    });
  }

  res.status(200).json({
    success: true,
    message: "Complaint updated.",
    complaint: complaint.toJSON(),
  });
});

module.exports = {
  createServiceReview,
  getProviderReviews,
  createServiceComplaint,
  getMyComplaints,
  getProviderComplaints,
  respondToComplaint,
  getAllComplaintsAdmin,
  resolveComplaintAdmin,
};
