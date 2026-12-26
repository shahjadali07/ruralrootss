const { Service } = require("../models/Service");
const { AdminActivityLog } = require("../models/AdminActivityLog");
const { notifyUser } = require("../services/notificationService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/admin/services
const getAllServicesAdmin = asyncHandler(async (req, res) => {
  const {
    status = "all",
    category = "all",
    search = "",
    page = 1,
    limit = 20,
  } = req.query;

  const query = {};
  if (status && status !== "all") query.status = status;
  if (category && category !== "all") query.category = category;
  if (String(search).trim()) {
    const regex = new RegExp(String(search).trim(), "i");
    query.$or = [
      { serviceName: regex },
      { operatingLocation: regex },
      { category: regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));

  const [services, total, countsRaw] = await Promise.all([
    Service.find(query)
      .select("+privateVerification")
      .populate(
        "providerId",
        "fullName businessName businessType operatingLocation verificationStatus email phoneNumber"
      )
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Service.countDocuments(query),
    Service.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const counts = {
    Draft: 0,
    Pending: 0,
    Approved: 0,
    Rejected: 0,
    Suspended: 0,
    Unpublished: 0,
  };
  for (const c of countsRaw) {
    if (c._id && c._id in counts) counts[c._id] = c.count;
  }

  res.status(200).json({
    success: true,
    services,
    counts,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

// PATCH /api/admin/services/:id/approve
const approveServiceAdmin = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).populate("providerId");
  if (!service) throw new ApiError(404, "Service not found.");

  if (service.providerId?.verificationStatus !== "Verified") {
    throw new ApiError(
      400,
      "Cannot approve service until its Service Provider account is verified."
    );
  }

  service.status = "Approved";
  service.rejectionReason = "";
  service.modificationNote = "";
  service.reviewedBy = req.user._id;
  service.reviewedAt = new Date();
  await service.save();

  await AdminActivityLog.create({
    adminId: req.user._id,
    actionType: "SERVICE_APPROVED",
    targetModel: "Service",
    targetId: service._id,
    description: `Approved service "${service.serviceName}"`,
  });

  await notifyUser({
    recipientId: service.userId,
    recipientRole: "service_provider",
    title: "Service Approved",
    message: `Your service "${service.serviceName}" is now approved and live for tourists.`,
    type: "system",
    relatedId: service._id,
  });

  res.status(200).json({
    success: true,
    message: "Service approved successfully.",
    service: service.toJSON(),
  });
});

// PATCH /api/admin/services/:id/reject
const rejectServiceAdmin = asyncHandler(async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (!reason) {
    throw new ApiError(400, "A rejection reason is required.");
  }

  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");

  service.status = "Rejected";
  service.rejectionReason = reason;
  service.reviewedBy = req.user._id;
  service.reviewedAt = new Date();
  await service.save();

  await AdminActivityLog.create({
    adminId: req.user._id,
    actionType: "SERVICE_REJECTED",
    targetModel: "Service",
    targetId: service._id,
    description: `Rejected service "${service.serviceName}": ${reason}`,
    metadata: { reason },
  });

  await notifyUser({
    recipientId: service.userId,
    recipientRole: "service_provider",
    title: "Service Rejected",
    message: `Your service "${service.serviceName}" was rejected: ${reason}`,
    type: "system",
    relatedId: service._id,
  });

  res.status(200).json({
    success: true,
    message: "Service rejected.",
    service: service.toJSON(),
  });
});

// PATCH /api/admin/services/:id/request-modifications
const requestServiceModificationsAdmin = asyncHandler(async (req, res) => {
  const note = String(req.body?.note || "").trim();
  if (!note) {
    throw new ApiError(400, "Please provide modification instructions.");
  }

  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");

  service.status = "Rejected";
  service.modificationNote = note;
  service.rejectionReason = note;
  service.reviewedBy = req.user._id;
  service.reviewedAt = new Date();
  await service.save();

  await AdminActivityLog.create({
    adminId: req.user._id,
    actionType: "SERVICE_MODIFICATIONS_REQUESTED",
    targetModel: "Service",
    targetId: service._id,
    description: `Requested modifications for "${service.serviceName}": ${note}`,
    metadata: { note },
  });

  await notifyUser({
    recipientId: service.userId,
    recipientRole: "service_provider",
    title: "Service Modifications Requested",
    message: `Admin requested changes to "${service.serviceName}": ${note}`,
    type: "system",
    relatedId: service._id,
  });

  res.status(200).json({
    success: true,
    message: "Modification request sent to provider.",
    service: service.toJSON(),
  });
});

// PATCH /api/admin/services/:id/suspend
const suspendServiceAdmin = asyncHandler(async (req, res) => {
  const reason = String(req.body?.reason || "Suspended by administrator").trim();
  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");

  service.status = "Suspended";
  service.rejectionReason = reason;
  service.reviewedBy = req.user._id;
  service.reviewedAt = new Date();
  await service.save();

  await AdminActivityLog.create({
    adminId: req.user._id,
    actionType: "SERVICE_SUSPENDED",
    targetModel: "Service",
    targetId: service._id,
    description: `Suspended service "${service.serviceName}": ${reason}`,
    metadata: { reason },
  });

  await notifyUser({
    recipientId: service.userId,
    recipientRole: "service_provider",
    title: "Service Suspended",
    message: `Your service "${service.serviceName}" has been suspended: ${reason}`,
    type: "system",
    relatedId: service._id,
  });

  res.status(200).json({
    success: true,
    message: "Service suspended.",
    service: service.toJSON(),
  });
});

module.exports = {
  getAllServicesAdmin,
  approveServiceAdmin,
  rejectServiceAdmin,
  requestServiceModificationsAdmin,
  suspendServiceAdmin,
};
