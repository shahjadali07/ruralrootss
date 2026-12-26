const { ServiceProvider } = require("../models/ServiceProvider");
const { Service } = require("../models/Service");
const { ServiceBooking } = require("../models/ServiceBooking");
const { AdminActivityLog } = require("../models/AdminActivityLog");
const { notifyUser } = require("../services/notificationService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

async function logProviderAdminAction({
  adminId,
  actionType,
  targetModel,
  targetId,
  description,
  metadata = {},
}) {
  await AdminActivityLog.create({
    adminId,
    actionType,
    targetModel,
    targetId,
    description,
    metadata,
  });
}

// GET /api/admin/service-providers
const getAllProvidersAdmin = asyncHandler(async (req, res) => {
  const { status = "all", search = "", page = 1, limit = 20 } = req.query;
  const query = {};
  if (status && status !== "all") {
    query.verificationStatus = status;
  }
  if (String(search).trim()) {
    const regex = new RegExp(String(search).trim(), "i");
    query.$or = [
      { fullName: regex },
      { email: regex },
      { businessName: regex },
      { operatingLocation: regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));

  const [providers, total, countsRaw] = await Promise.all([
    ServiceProvider.find(query)
      .populate("userId", "name email phone accountStatus isVerified")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    ServiceProvider.countDocuments(query),
    ServiceProvider.aggregate([
      { $group: { _id: "$verificationStatus", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = { Pending: 0, Verified: 0, Rejected: 0, Suspended: 0 };
  for (const c of countsRaw) {
    if (c._id && c._id in counts) counts[c._id] = c.count;
  }

  res.status(200).json({
    success: true,
    providers,
    counts,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

// GET /api/admin/service-providers/:id
const getProviderDetailsAdmin = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findById(req.params.id).populate(
    "userId",
    "name email phone accountStatus isVerified"
  );
  if (!provider) {
    throw new ApiError(404, "Service provider not found.");
  }

  const [services, bookingCount, logs] = await Promise.all([
    Service.find({ providerId: provider._id }).sort({ createdAt: -1 }).lean(),
    ServiceBooking.countDocuments({ providerId: provider._id }),
    AdminActivityLog.find({ targetId: provider._id })
      .populate("adminId", "name email")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    provider: provider.toJSON(),
    services,
    bookingCount,
    actionHistory: logs,
  });
});

// PATCH /api/admin/service-providers/:id/verify
const verifyProviderAdmin = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findById(req.params.id);
  if (!provider) throw new ApiError(404, "Service provider not found.");

  provider.verificationStatus = "Verified";
  provider.rejectionReason = "";
  provider.requestedInfoNote = "";
  provider.reviewedBy = req.user._id;
  provider.reviewedAt = new Date();
  await provider.save();

  await logProviderAdminAction({
    adminId: req.user._id,
    actionType: "PROVIDER_VERIFIED",
    targetModel: "ServiceProvider",
    targetId: provider._id,
    description: `Verified service provider ${provider.fullName}`,
  });

  await notifyUser({
    recipientId: provider.userId,
    recipientRole: "service_provider",
    title: "Provider Account Verified",
    message:
      "Congratulations! Your Service Provider account has been verified. You can now submit services for approval.",
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: "Service provider verified successfully.",
    provider: provider.toJSON(),
  });
});

// PATCH /api/admin/service-providers/:id/reject
const rejectProviderAdmin = asyncHandler(async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (!reason) {
    throw new ApiError(400, "A rejection reason is required.");
  }

  const provider = await ServiceProvider.findById(req.params.id);
  if (!provider) throw new ApiError(404, "Service provider not found.");

  provider.verificationStatus = "Rejected";
  provider.rejectionReason = reason;
  provider.reviewedBy = req.user._id;
  provider.reviewedAt = new Date();
  await provider.save();

  await logProviderAdminAction({
    adminId: req.user._id,
    actionType: "PROVIDER_REJECTED",
    targetModel: "ServiceProvider",
    targetId: provider._id,
    description: `Rejected service provider ${provider.fullName}: ${reason}`,
    metadata: { reason },
  });

  await notifyUser({
    recipientId: provider.userId,
    recipientRole: "service_provider",
    title: "Provider Verification Rejected",
    message: `Your Service Provider verification was rejected: ${reason}`,
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: "Service provider rejected.",
    provider: provider.toJSON(),
  });
});

// PATCH /api/admin/service-providers/:id/request-info
const requestProviderInfoAdmin = asyncHandler(async (req, res) => {
  const note = String(req.body?.note || "").trim();
  if (!note) {
    throw new ApiError(400, "Please provide details of the requested information.");
  }

  const provider = await ServiceProvider.findById(req.params.id);
  if (!provider) throw new ApiError(404, "Service provider not found.");

  provider.verificationStatus = "Pending";
  provider.requestedInfoNote = note;
  provider.reviewedBy = req.user._id;
  provider.reviewedAt = new Date();
  await provider.save();

  await logProviderAdminAction({
    adminId: req.user._id,
    actionType: "PROVIDER_INFO_REQUESTED",
    targetModel: "ServiceProvider",
    targetId: provider._id,
    description: `Requested additional info from ${provider.fullName}: ${note}`,
    metadata: { note },
  });

  await notifyUser({
    recipientId: provider.userId,
    recipientRole: "service_provider",
    title: "Additional Information Requested",
    message: `Admin requested additional verification details: ${note}`,
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: "Additional information requested from provider.",
    provider: provider.toJSON(),
  });
});

// PATCH /api/admin/service-providers/:id/suspend
const suspendProviderAdmin = asyncHandler(async (req, res) => {
  const reason = String(req.body?.reason || "Account suspended by admin").trim();
  const provider = await ServiceProvider.findById(req.params.id);
  if (!provider) throw new ApiError(404, "Service provider not found.");

  provider.verificationStatus = "Suspended";
  provider.rejectionReason = reason;
  provider.reviewedBy = req.user._id;
  provider.reviewedAt = new Date();
  await provider.save();

  await logProviderAdminAction({
    adminId: req.user._id,
    actionType: "PROVIDER_SUSPENDED",
    targetModel: "ServiceProvider",
    targetId: provider._id,
    description: `Suspended service provider ${provider.fullName}: ${reason}`,
    metadata: { reason },
  });

  await notifyUser({
    recipientId: provider.userId,
    recipientRole: "service_provider",
    title: "Provider Account Suspended",
    message: `Your Service Provider account has been suspended: ${reason}`,
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: "Service provider suspended.",
    provider: provider.toJSON(),
  });
});

// PATCH /api/admin/service-providers/:id/reactivate
const reactivateProviderAdmin = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findById(req.params.id);
  if (!provider) throw new ApiError(404, "Service provider not found.");

  provider.verificationStatus = "Verified";
  provider.rejectionReason = "";
  provider.reviewedBy = req.user._id;
  provider.reviewedAt = new Date();
  await provider.save();

  await logProviderAdminAction({
    adminId: req.user._id,
    actionType: "PROVIDER_REACTIVATED",
    targetModel: "ServiceProvider",
    targetId: provider._id,
    description: `Reactivated service provider ${provider.fullName}`,
  });

  await notifyUser({
    recipientId: provider.userId,
    recipientRole: "service_provider",
    title: "Provider Account Reactivated",
    message: "Your Service Provider account has been reactivated.",
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: "Service provider reactivated.",
    provider: provider.toJSON(),
  });
});

module.exports = {
  getAllProvidersAdmin,
  getProviderDetailsAdmin,
  verifyProviderAdmin,
  rejectProviderAdmin,
  requestProviderInfoAdmin,
  suspendProviderAdmin,
  reactivateProviderAdmin,
};
