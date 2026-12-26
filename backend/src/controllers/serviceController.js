const mongoose = require("mongoose");
const { Service, SERVICE_CATEGORIES } = require("../models/Service");
const { ServiceProvider } = require("../models/ServiceProvider");
const { ServiceAvailability } = require("../models/ServiceAvailability");
const { ServiceReview } = require("../models/ServiceReview");
const { PrivateDocument } = require("../models/PrivateDocument");
const {
  FOLDERS,
  uploadPublicImage,
  uploadPrivateDocument,
  deletePublicUrls,
} = require("../services/cloudinaryService");
const { notifyAdmins } = require("../services/notificationService");
const { optionalProtect } = require("../middleware/authMiddleware");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

function parseJsonField(val, fallback) {
  if (val === undefined || val === null) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(String(val));
  } catch {
    return fallback;
  }
}

async function requireProviderProfile(userId) {
  const provider = await ServiceProvider.findOne({ userId });
  if (!provider) {
    throw new ApiError(
      400,
      "Please complete your Service Provider profile before managing services."
    );
  }
  return provider;
}

// GET /api/services/categories
const getServiceCategories = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    categories: SERVICE_CATEGORIES,
  });
});

// GET /api/services (Public approved & verified-provider services)
const getPublicServices = asyncHandler(async (req, res) => {
  const {
    category,
    location,
    search,
    minPrice,
    maxPrice,
    vehicleType,
    minCapacity,
    acType,
    serviceType,
    sort = "recent",
    page = 1,
    limit = 12,
  } = req.query;

  const verifiedProviders = await ServiceProvider.find(
    { verificationStatus: "Verified" },
    "_id"
  ).lean();
  const verifiedProviderIds = verifiedProviders.map((p) => p._id);

  const query = {
    status: "Approved",
    providerId: { $in: verifiedProviderIds },
  };

  if (category && category !== "all") {
    query.category = category;
  }
  if (location && String(location).trim()) {
    const locRegex = new RegExp(String(location).trim(), "i");
    query.$or = [{ operatingLocation: locRegex }, { serviceArea: locRegex }];
  }
  if (search && String(search).trim()) {
    const sRegex = new RegExp(String(search).trim(), "i");
    query.$and = [
      ...(query.$and || []),
      {
        $or: [
          { serviceName: sRegex },
          { description: sRegex },
          { operatingLocation: sRegex },
          { category: sRegex },
        ],
      },
    ];
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    query.price = {};
    if (minPrice !== undefined && minPrice !== "")
      query.price.$gte = Number(minPrice) || 0;
    if (maxPrice !== undefined && maxPrice !== "")
      query.price.$lte = Number(maxPrice) || 1000000;
  }
  if (vehicleType && vehicleType !== "all") {
    query["categoryDetails.vehicleType"] = vehicleType;
  }
  if (acType && acType !== "all") {
    query["categoryDetails.acType"] = acType;
  }
  if (serviceType && serviceType !== "all") {
    query["categoryDetails.serviceType"] = serviceType;
  }
  if (minCapacity !== undefined && minCapacity !== "") {
    query.maxCapacity = { $gte: Math.max(1, Number(minCapacity) || 1) };
  }

  let sortObj = { createdAt: -1 };
  if (sort === "price_asc") sortObj = { price: 1 };
  else if (sort === "price_desc") sortObj = { price: -1 };
  else if (sort === "rating") sortObj = { averageRating: -1, reviewCount: -1 };

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));

  const [services, total] = await Promise.all([
    Service.find(query)
      .populate(
        "providerId",
        "fullName businessName businessType operatingLocation profileImage verificationStatus"
      )
      .sort(sortObj)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Service.countDocuments(query),
  ]);

  res.status(200).json({
    success: true,
    services,
    categories: SERVICE_CATEGORIES,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

// GET /api/services/my
const getMyServices = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    return res.status(200).json({
      success: true,
      services: [],
    });
  }

  const { status = "all", category = "all" } = req.query;
  const query = { providerId: provider._id };
  if (status !== "all") query.status = status;
  if (category !== "all") query.category = category;

  const services = await Service.find(query)
    .select("+privateVerification")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    services,
    providerVerificationStatus: provider.verificationStatus,
  });
});

// GET /api/services/:id
const getServiceById = [
  optionalProtect,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, "Invalid service identifier.");
    }

    const service = await Service.findById(id)
      .select("+privateVerification")
      .populate(
        "providerId",
        "fullName businessName businessType operatingLocation serviceDescription profileImage verificationStatus userId"
      );

    if (!service) {
      throw new ApiError(404, "Service not found.");
    }

    const isPubliclyVisible =
      service.status === "Approved" &&
      service.providerId?.verificationStatus === "Verified";

    const isOwner =
      req.user && service.userId.toString() === req.user._id.toString();
    const isAdmin = req.user && req.user.role === "admin";

    if (!isPubliclyVisible && !isOwner && !isAdmin) {
      throw new ApiError(403, "This service is not publicly available.");
    }

    const serviceObj = service.toJSON();
    if (!isOwner && !isAdmin) {
      delete serviceObj.privateVerification;
    }

    const [availability, reviews] = await Promise.all([
      ServiceAvailability.findOne({ serviceId: service._id }).lean(),
      ServiceReview.find({ serviceId: service._id })
        .populate("touristId", "name profileImage")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      service: serviceObj,
      availability: availability || null,
      reviews,
    });
  }),
];

// POST /api/services
const createService = asyncHandler(async (req, res) => {
  const provider = await requireProviderProfile(req.user._id);
  const {
    serviceName,
    category,
    description,
    price,
    pricingUnit = "per person",
    operatingLocation,
    serviceArea = "",
    maxCapacity,
    availabilitySummary = "",
    additionalInfo = "",
    status: requestedStatus = "Draft",
  } = req.body;

  if (!serviceName || !category || !description || !operatingLocation) {
    throw new ApiError(
      400,
      "Service name, category, description, and operating location are required."
    );
  }
  if (!SERVICE_CATEGORIES.includes(category)) {
    throw new ApiError(400, "Invalid service category.");
  }

  let targetStatus = "Draft";
  if (requestedStatus === "Pending") {
    if (provider.verificationStatus !== "Verified") {
      throw new ApiError(
        403,
        "Only verified Service Providers can submit services for approval. You can save as Draft while verification is pending."
      );
    }
    targetStatus = "Pending";
  }

  const imageFiles = Array.isArray(req.files)
    ? req.files
    : req.files?.images || [];
  const uploadedImages = await Promise.all(
    imageFiles.map((file) =>
      uploadPublicImage(file, FOLDERS.FARM_IMAGES).then((r) => r.url)
    )
  );

  let driverProfileImage = "";
  const driverProfileFile = !Array.isArray(req.files)
    ? req.files?.driverProfileImage?.[0]
    : null;
  if (driverProfileFile) {
    const up = await uploadPublicImage(driverProfileFile, FOLDERS.PROFILE_IMAGES);
    driverProfileImage = up.url;
  }

  const docEntries = [];
  const docFieldMap = [
    ["drivingLicenceDoc", "Driving Licence"],
    ["vehicleRcDoc", "Vehicle RC"],
    ["vehicleInsuranceDoc", "Vehicle Insurance"],
  ];
  if (!Array.isArray(req.files) && req.files) {
    for (const [field, label] of docFieldMap) {
      const f = req.files[field]?.[0];
      if (f) {
        const up = await uploadPrivateDocument(
          f,
          FOLDERS.PRIVATE_IDENTITY_DOCUMENTS
        );
        const priv = await PrivateDocument.create({
          publicId: up.publicId,
          resourceType: up.resourceType,
          deliveryType: "authenticated",
          format: up.format,
          originalName: up.originalName,
          mimeType: up.mimeType,
          bytes: up.bytes,
          uploadedBy: req.user._id,
          documentType: "farmer-verification",
          docLabel: label,
        });
        docEntries.push({
          docRole: label,
          documentId: priv._id,
          originalName: up.originalName,
          mimeType: up.mimeType,
        });
      }
    }
  }

  const categoryDetails = parseJsonField(req.body.categoryDetails, {});
  const drivingLicenceNumber = String(
    req.body.drivingLicenceNumber || ""
  ).trim();

  const service = await Service.create({
    providerId: provider._id,
    userId: req.user._id,
    serviceName: String(serviceName).trim(),
    category,
    description: String(description).trim(),
    images: uploadedImages,
    price: Math.max(0, Number(price) || 0),
    pricingUnit: String(pricingUnit || "per person").trim(),
    operatingLocation: String(operatingLocation).trim(),
    serviceArea: String(serviceArea || "").trim(),
    maxCapacity: Math.max(1, Number(maxCapacity) || 1),
    availabilitySummary: String(availabilitySummary || "").trim(),
    additionalInfo: String(additionalInfo || "").trim(),
    categoryDetails,
    privateVerification: {
      drivingLicenceNumber,
      driverProfileImage,
      documents: docEntries,
    },
    status: targetStatus,
  });

  // Create default availability schedule for this service
  await ServiceAvailability.create({
    serviceId: service._id,
    providerId: provider._id,
    maxDailyCapacity: service.maxCapacity,
    maxBookingsPerSlot: service.maxCapacity,
  });

  if (targetStatus === "Pending") {
    await notifyAdmins({
      title: "New Service Submitted for Approval",
      message: `${provider.fullName} submitted "${service.serviceName}" (${service.category}) for approval.`,
      type: "system",
      relatedId: service._id,
    });
  }

  res.status(201).json({
    success: true,
    message:
      targetStatus === "Pending"
        ? "Service submitted for admin approval."
        : "Service saved as draft.",
    service: service.toJSON(),
  });
});

// PUT /api/services/:id
const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");

  if (service.userId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You can only update your own services.");
  }
  const provider = await requireProviderProfile(req.user._id);

  const wasApproved = service.status === "Approved";
  let majorListingChange = false;

  const {
    serviceName,
    category,
    description,
    price,
    pricingUnit,
    operatingLocation,
    serviceArea,
    maxCapacity,
    availabilitySummary,
    additionalInfo,
    status: requestedStatus,
  } = req.body;

  if (serviceName !== undefined && String(serviceName).trim() !== service.serviceName) {
    service.serviceName = String(serviceName).trim();
    majorListingChange = true;
  }
  if (category !== undefined && SERVICE_CATEGORIES.includes(category) && category !== service.category) {
    service.category = category;
    majorListingChange = true;
  }
  if (description !== undefined && String(description).trim() !== service.description) {
    service.description = String(description).trim();
    majorListingChange = true;
  }
  if (price !== undefined && Number(price) !== service.price) {
    service.price = Math.max(0, Number(price) || 0);
    majorListingChange = true;
  }
  if (pricingUnit !== undefined) service.pricingUnit = String(pricingUnit).trim();
  if (operatingLocation !== undefined && String(operatingLocation).trim() !== service.operatingLocation) {
    service.operatingLocation = String(operatingLocation).trim();
    majorListingChange = true;
  }
  if (serviceArea !== undefined) service.serviceArea = String(serviceArea).trim();
  if (maxCapacity !== undefined) {
    const nextCap = Math.max(1, Number(maxCapacity) || 1);
    if (nextCap !== service.maxCapacity) majorListingChange = true;
    service.maxCapacity = nextCap;
  }
  if (availabilitySummary !== undefined) service.availabilitySummary = String(availabilitySummary).trim();
  if (additionalInfo !== undefined) service.additionalInfo = String(additionalInfo).trim();
  if (req.body.categoryDetails !== undefined) {
    service.categoryDetails = parseJsonField(req.body.categoryDetails, service.categoryDetails);
  }

  let removedImages = [];
  if (req.body.retainedImages !== undefined) {
    const retained = parseJsonField(req.body.retainedImages, []);
    const retainedSet = new Set(Array.isArray(retained) ? retained : []);
    removedImages = service.images.filter((url) => !retainedSet.has(url));
    service.images = service.images.filter((url) => retainedSet.has(url));
    if (removedImages.length > 0) majorListingChange = true;
  }

  const newImageFiles = Array.isArray(req.files)
    ? req.files
    : req.files?.images || [];
  if (newImageFiles.length > 0) {
    const newUrls = await Promise.all(
      newImageFiles.map((file) =>
        uploadPublicImage(file, FOLDERS.FARM_IMAGES).then((r) => r.url)
      )
    );
    service.images = [...service.images, ...newUrls].slice(0, 6);
    majorListingChange = true;
  }

  if (requestedStatus === "Draft") {
    service.status = "Draft";
  } else if (requestedStatus === "Pending") {
    if (provider.verificationStatus !== "Verified") {
      throw new ApiError(
        403,
        "Only verified Service Providers can submit services for approval."
      );
    }
    service.status = "Pending";
    service.rejectionReason = "";
    service.modificationNote = "";
  } else if (wasApproved && majorListingChange) {
    // Editing key listing details on an approved service sends it for reapproval
    service.status = "Pending";
  }

  await service.save();
  if (removedImages.length > 0) {
    await deletePublicUrls(removedImages);
  }

  if (service.status === "Pending") {
    await notifyAdmins({
      title: "Service Queued for Reapproval",
      message: `${provider.fullName} updated "${service.serviceName}" and submitted it for approval.`,
      type: "system",
      relatedId: service._id,
    });
  }

  res.status(200).json({
    success: true,
    message:
      service.status === "Pending"
        ? "Service updated and submitted for admin approval."
        : "Service updated successfully.",
    service: service.toJSON(),
  });
});

// PATCH /api/services/:id/submit
const submitServiceForApproval = asyncHandler(async (req, res) => {
  const provider = await requireProviderProfile(req.user._id);
  if (provider.verificationStatus !== "Verified") {
    throw new ApiError(
      403,
      "Your provider account must be verified by an admin before submitting services for approval."
    );
  }

  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");
  if (service.providerId.toString() !== provider._id.toString()) {
    throw new ApiError(403, "You can only submit your own services.");
  }

  service.status = "Pending";
  service.rejectionReason = "";
  service.modificationNote = "";
  await service.save();

  await notifyAdmins({
    title: "Service Submitted for Approval",
    message: `${provider.fullName} submitted "${service.serviceName}" for approval.`,
    type: "system",
    relatedId: service._id,
  });

  res.status(200).json({
    success: true,
    message: "Service submitted for admin approval.",
    service: service.toJSON(),
  });
});

// PATCH /api/services/:id/publish
const toggleServicePublish = asyncHandler(async (req, res) => {
  const provider = await requireProviderProfile(req.user._id);
  if (provider.verificationStatus !== "Verified") {
    throw new ApiError(403, "Only verified providers can publish services.");
  }

  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");
  if (service.providerId.toString() !== provider._id.toString()) {
    throw new ApiError(403, "You can only manage your own services.");
  }

  if (service.status === "Approved") {
    service.status = "Unpublished";
  } else if (service.status === "Unpublished") {
    service.status = "Approved";
  } else {
    throw new ApiError(
      400,
      "Only approved or unpublished services can be toggled. Submit for approval first."
    );
  }

  await service.save();
  res.status(200).json({
    success: true,
    message:
      service.status === "Approved"
        ? "Service published."
        : "Service unpublished.",
    service: service.toJSON(),
  });
});

// DELETE /api/services/:id
const deleteService = asyncHandler(async (req, res) => {
  const provider = await requireProviderProfile(req.user._id);
  const service = await Service.findById(req.params.id);
  if (!service) throw new ApiError(404, "Service not found.");

  if (service.providerId.toString() !== provider._id.toString()) {
    throw new ApiError(403, "You can only delete your own services.");
  }

  const imagesToDelete = [...(service.images || [])];
  await ServiceAvailability.deleteOne({ serviceId: service._id });
  await service.deleteOne();
  if (imagesToDelete.length > 0) {
    await deletePublicUrls(imagesToDelete);
  }

  res.status(200).json({
    success: true,
    message: "Service deleted successfully.",
  });
});

module.exports = {
  getServiceCategories,
  getPublicServices,
  getMyServices,
  getServiceById,
  createService,
  updateService,
  submitServiceForApproval,
  toggleServicePublish,
  deleteService,
};
