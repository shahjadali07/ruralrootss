const authService = require("../services/authService");
const {
  ServiceProvider,
  PROVIDER_BUSINESS_TYPES,
  computeProfileCompletion,
} = require("../models/ServiceProvider");
const { User } = require("../models/User");
const { Service } = require("../models/Service");
const { ServiceBooking } = require("../models/ServiceBooking");
const { PrivateDocument } = require("../models/PrivateDocument");
const {
  FOLDERS,
  uploadPublicImage,
  uploadPrivateDocument,
  deleteAsset,
  deletePublicUrls,
} = require("../services/cloudinaryService");
const { notifyUser, notifyAdmins } = require("../services/notificationService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/service-providers/register
const registerServiceProvider = asyncHandler(async (req, res) => {
  const {
    fullName,
    email,
    phoneNumber,
    password,
    businessName = "",
    businessType = "Individual Service Provider",
    serviceDescription,
    operatingLocation,
    completeAddress,
  } = req.body;

  if (!fullName || !email || !phoneNumber || !password) {
    throw new ApiError(
      400,
      "Full name, email, phone number, and password are required."
    );
  }
  if (!serviceDescription || !operatingLocation || !completeAddress) {
    throw new ApiError(
      400,
      "Service description, operating location, and complete address are required."
    );
  }
  if (!PROVIDER_BUSINESS_TYPES.includes(businessType)) {
    throw new ApiError(400, "Invalid business type.");
  }

  // Reuse existing authService.registerUser (hashes password, sets isVerified: false, sends OTP)
  const authResult = await authService.registerUser({
    name: fullName,
    email,
    phone: phoneNumber,
    password,
    role: "service_provider",
  });

  const userId = authResult.user._id;
  const profileFile = req.files?.profileImage?.[0];
  const docFiles = req.files?.supportingDocuments || [];

  let profileImage = "";
  if (profileFile) {
    const uploaded = await uploadPublicImage(profileFile, FOLDERS.PROFILE_IMAGES);
    profileImage = uploaded.url;
  }

  const provider = await ServiceProvider.create({
    userId,
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    phoneNumber: phoneNumber.trim(),
    businessName: String(businessName || "").trim(),
    businessType,
    serviceDescription: serviceDescription.trim(),
    operatingLocation: operatingLocation.trim(),
    completeAddress: completeAddress.trim(),
    profileImage,
    verificationStatus: "Pending",
  });

  if (docFiles.length > 0) {
    const uploadedDocs = await Promise.all(
      docFiles.map((file) =>
        uploadPrivateDocument(file, FOLDERS.PRIVATE_IDENTITY_DOCUMENTS)
      )
    );
    const privateDocs = await PrivateDocument.insertMany(
      uploadedDocs.map((u) => ({
        publicId: u.publicId,
        resourceType: u.resourceType,
        deliveryType: "authenticated",
        format: u.format,
        originalName: u.originalName,
        mimeType: u.mimeType,
        bytes: u.bytes,
        uploadedBy: userId,
        documentType: "farmer-verification",
        docLabel: "Service Provider Supporting Document",
      }))
    );

    provider.supportingDocuments = uploadedDocs.map((u, idx) => ({
      docLabel: "Supporting Document",
      documentId: privateDocs[idx]._id,
      publicId: u.publicId,
      resourceType: u.resourceType,
      deliveryType: "authenticated",
      format: u.format,
      originalName: u.originalName,
      mimeType: u.mimeType,
      uploadedAt: new Date(),
    }));
    await provider.save();
  }

  await notifyUser({
    recipientId: userId,
    recipientRole: "service_provider",
    title: "Service Provider Registration Submitted",
    message:
      "Your service provider profile has been submitted and is pending admin verification.",
    type: "system",
    relatedId: provider._id,
  });

  await notifyAdmins({
    title: "New Service Provider Registration",
    message: `${provider.fullName} (${provider.operatingLocation}) registered as a Service Provider.`,
    type: "system",
    relatedId: provider._id,
  });

  res.status(201).json({
    success: true,
    message:
      "Service Provider registered successfully. Please verify your email OTP to access your dashboard.",
    user: authResult.user,
    provider: provider.toJSON(),
    requiresEmailVerification: true,
    ...(authResult.devOtp ? { devOtp: authResult.devOtp } : {}),
  });
});

// GET /api/service-providers/profile
const getMyProviderProfile = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    return res.status(404).json({
      success: false,
      message: "Service provider profile not found.",
      provider: null,
      profileCompletion: computeProfileCompletion(null),
      accountStatus: req.user.accountStatus,
    });
  }
  return res.status(200).json({
    success: true,
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
    accountStatus: req.user.accountStatus,
  });
});

// POST /api/service-providers/profile (if user already registered via /register as service_provider)
const createOrUpdateProviderProfile = asyncHandler(async (req, res) => {
  const {
    fullName,
    phoneNumber,
    businessName,
    businessType,
    serviceDescription,
    operatingLocation,
    completeAddress,
  } = req.body;

  let provider = await ServiceProvider.findOne({ userId: req.user._id });
  const profileFile = req.files?.profileImage?.[0];
  const docFiles = req.files?.supportingDocuments || [];

  let newProfileImage = null;
  if (profileFile) {
    const uploaded = await uploadPublicImage(profileFile, FOLDERS.PROFILE_IMAGES);
    newProfileImage = uploaded.url;
  }

  if (!provider) {
    if (!serviceDescription || !operatingLocation || !completeAddress) {
      throw new ApiError(
        400,
        "Service description, operating location, and complete address are required."
      );
    }
    provider = await ServiceProvider.create({
      userId: req.user._id,
      fullName: (fullName || req.user.name).trim(),
      email: req.user.email,
      phoneNumber: (phoneNumber || req.user.phone).trim(),
      businessName: String(businessName || "").trim(),
      businessType: PROVIDER_BUSINESS_TYPES.includes(businessType)
        ? businessType
        : "Individual Service Provider",
      serviceDescription: serviceDescription.trim(),
      operatingLocation: operatingLocation.trim(),
      completeAddress: completeAddress.trim(),
      profileImage: newProfileImage || "",
      verificationStatus: "Pending",
    });
  } else {
    const previousImage = provider.profileImage;
    if (fullName !== undefined) provider.fullName = String(fullName).trim();
    if (phoneNumber !== undefined)
      provider.phoneNumber = String(phoneNumber).trim();
    if (businessName !== undefined)
      provider.businessName = String(businessName).trim();
    if (
      businessType !== undefined &&
      PROVIDER_BUSINESS_TYPES.includes(businessType)
    ) {
      provider.businessType = businessType;
    }
    if (serviceDescription !== undefined)
      provider.serviceDescription = String(serviceDescription).trim();
    if (operatingLocation !== undefined)
      provider.operatingLocation = String(operatingLocation).trim();
    if (completeAddress !== undefined)
      provider.completeAddress = String(completeAddress).trim();
    if (newProfileImage) provider.profileImage = newProfileImage;

    await provider.save();
    if (newProfileImage && previousImage && previousImage !== newProfileImage) {
      await deletePublicUrls([previousImage]);
    }
  }

  if (docFiles.length > 0) {
    const uploadedDocs = await Promise.all(
      docFiles.map((file) =>
        uploadPrivateDocument(file, FOLDERS.PRIVATE_IDENTITY_DOCUMENTS)
      )
    );
    const privateDocs = await PrivateDocument.insertMany(
      uploadedDocs.map((u) => ({
        publicId: u.publicId,
        resourceType: u.resourceType,
        deliveryType: "authenticated",
        format: u.format,
        originalName: u.originalName,
        mimeType: u.mimeType,
        bytes: u.bytes,
        uploadedBy: req.user._id,
        documentType: "farmer-verification",
        docLabel: "Service Provider Supporting Document",
      }))
    );

    provider.supportingDocuments.push(
      ...uploadedDocs.map((u, idx) => ({
        docLabel: "Supporting Document",
        documentId: privateDocs[idx]._id,
        publicId: u.publicId,
        resourceType: u.resourceType,
        deliveryType: "authenticated",
        format: u.format,
        originalName: u.originalName,
        mimeType: u.mimeType,
        uploadedAt: new Date(),
      }))
    );
    await provider.save();
  }

  res.status(200).json({
    success: true,
    message: "Service provider profile saved successfully.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// PUT /api/service-providers/profile/personal
const updatePersonalInfo = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const { fullName, phoneNumber, gender, dateOfBirth, shortBio, preferredLanguage } =
    req.body;

  const previousImage = provider.profileImage;
  const profileFile = req.files?.profileImage?.[0];
  let newImageUrl = null;
  if (profileFile) {
    const up = await uploadPublicImage(profileFile, FOLDERS.PROFILE_IMAGES);
    newImageUrl = up.url;
  }

  if (fullName !== undefined && String(fullName).trim()) {
    provider.fullName = String(fullName).trim();
  }
  if (phoneNumber !== undefined && String(phoneNumber).trim()) {
    provider.phoneNumber = String(phoneNumber).trim();
  }
  if (gender !== undefined) provider.gender = String(gender).trim();
  if (dateOfBirth !== undefined) provider.dateOfBirth = String(dateOfBirth).trim();
  if (shortBio !== undefined) provider.shortBio = String(shortBio).trim();
  if (preferredLanguage !== undefined && String(preferredLanguage).trim()) {
    provider.preferredLanguage = String(preferredLanguage).trim();
  }
  if (newImageUrl) provider.profileImage = newImageUrl;

  await provider.save();

  // Keep User display name/phone/avatar synced
  await User.updateOne(
    { _id: req.user._id },
    {
      $set: {
        name: provider.fullName,
        phone: provider.phoneNumber,
        ...(newImageUrl ? { profileImage: newImageUrl } : {}),
      },
    }
  );

  if (newImageUrl && previousImage && previousImage !== newImageUrl) {
    await deletePublicUrls([previousImage]);
  }

  res.status(200).json({
    success: true,
    message: "Personal information updated successfully.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// PUT /api/service-providers/profile/business
const updateBusinessInfo = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const {
    businessName,
    businessType,
    serviceDescription,
    businessWebsite,
    businessEmail,
    businessContactNumber,
    yearOfEstablishment,
  } = req.body;

  const previousLogo = provider.businessLogo;
  const logoFile = req.files?.businessLogo?.[0];
  let newLogoUrl = null;
  if (logoFile) {
    const up = await uploadPublicImage(logoFile, FOLDERS.PROFILE_IMAGES);
    newLogoUrl = up.url;
  }

  // Trigger re-verification only if critical legal business identity changed on a Verified account
  const criticalChange =
    provider.verificationStatus === "Verified" &&
    ((businessType !== undefined &&
      PROVIDER_BUSINESS_TYPES.includes(businessType) &&
      businessType !== provider.businessType) ||
      (businessName !== undefined &&
        provider.businessName &&
        String(businessName).trim() !== provider.businessName));

  if (businessName !== undefined) provider.businessName = String(businessName).trim();
  if (businessType !== undefined && PROVIDER_BUSINESS_TYPES.includes(businessType)) {
    provider.businessType = businessType;
  }
  if (serviceDescription !== undefined && String(serviceDescription).trim()) {
    provider.serviceDescription = String(serviceDescription).trim();
  }
  if (businessWebsite !== undefined)
    provider.businessWebsite = String(businessWebsite).trim();
  if (businessEmail !== undefined)
    provider.businessEmail = String(businessEmail).trim().toLowerCase();
  if (businessContactNumber !== undefined)
    provider.businessContactNumber = String(businessContactNumber).trim();
  if (yearOfEstablishment !== undefined)
    provider.yearOfEstablishment = String(yearOfEstablishment).trim();
  if (newLogoUrl) provider.businessLogo = newLogoUrl;

  if (criticalChange) {
    provider.verificationStatus = "Pending";
    provider.requestedInfoNote =
      "Business identity updated; queued for admin re-verification.";
  }

  await provider.save();

  if (newLogoUrl && previousLogo && previousLogo !== newLogoUrl) {
    await deletePublicUrls([previousLogo]);
  }

  res.status(200).json({
    success: true,
    message: criticalChange
      ? "Business details updated and queued for re-verification."
      : "Business information updated successfully.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// PUT /api/service-providers/profile/address
const updateAddressInfo = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const {
    country,
    state,
    district,
    cityOrVillage,
    operatingLocation,
    completeAddress,
    pincode,
    landmark,
    googleMapsUrl,
  } = req.body;

  if (country !== undefined) provider.country = String(country).trim() || "India";
  if (state !== undefined) provider.state = String(state).trim();
  if (district !== undefined) provider.district = String(district).trim();
  if (cityOrVillage !== undefined)
    provider.cityOrVillage = String(cityOrVillage).trim();
  if (operatingLocation !== undefined && String(operatingLocation).trim()) {
    provider.operatingLocation = String(operatingLocation).trim();
  }
  if (completeAddress !== undefined && String(completeAddress).trim()) {
    provider.completeAddress = String(completeAddress).trim();
  }
  if (pincode !== undefined) provider.pincode = String(pincode).trim();
  if (landmark !== undefined) provider.landmark = String(landmark).trim();
  if (googleMapsUrl !== undefined)
    provider.googleMapsUrl = String(googleMapsUrl).trim();

  await provider.save();

  res.status(200).json({
    success: true,
    message: "Address and location updated successfully.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// POST /api/service-providers/profile/documents
const uploadProviderDocuments = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const docFiles =
    req.files?.supportingDocuments ||
    (req.files?.document ? req.files.document : []);
  if (docFiles.length === 0) {
    throw new ApiError(400, "Please upload at least one verification document.");
  }

  const docLabel = String(req.body?.docLabel || "Supporting Document").trim();
  const uploadedDocs = await Promise.all(
    docFiles.map((file) =>
      uploadPrivateDocument(file, FOLDERS.PRIVATE_IDENTITY_DOCUMENTS)
    )
  );
  const privateDocs = await PrivateDocument.insertMany(
    uploadedDocs.map((u) => ({
      publicId: u.publicId,
      resourceType: u.resourceType,
      deliveryType: "authenticated",
      format: u.format,
      originalName: u.originalName,
      mimeType: u.mimeType,
      bytes: u.bytes,
      uploadedBy: req.user._id,
      documentType: "farmer-verification",
      docLabel,
    }))
  );

  provider.supportingDocuments.push(
    ...uploadedDocs.map((u, idx) => ({
      docLabel,
      docStatus: "Pending Verification",
      documentId: privateDocs[idx]._id,
      publicId: u.publicId,
      resourceType: u.resourceType,
      deliveryType: "authenticated",
      format: u.format,
      originalName: u.originalName,
      mimeType: u.mimeType,
      uploadedAt: new Date(),
    }))
  );

  if (provider.verificationStatus === "Rejected") {
    provider.verificationStatus = "Pending";
    provider.rejectionReason = "";
  }

  await provider.save();

  await notifyAdmins({
    title: "Provider Verification Documents Uploaded",
    message: `${provider.fullName} uploaded "${docLabel}" for verification.`,
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: "Verification document(s) uploaded securely.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// PUT /api/service-providers/profile/documents/:docId
const replaceProviderDocument = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const subdoc = provider.supportingDocuments.id(req.params.docId);
  if (!subdoc) {
    throw new ApiError(404, "Document not found.");
  }

  const file =
    req.files?.document?.[0] || req.files?.supportingDocuments?.[0];
  if (!file) {
    throw new ApiError(400, "Please attach a replacement document file.");
  }

  const oldPublicId = subdoc.publicId;
  const oldResourceType = subdoc.resourceType || "raw";
  const oldPrivateDocId = subdoc.documentId;

  const uploaded = await uploadPrivateDocument(
    file,
    FOLDERS.PRIVATE_IDENTITY_DOCUMENTS
  );
  const newPrivateDoc = await PrivateDocument.create({
    publicId: uploaded.publicId,
    resourceType: uploaded.resourceType,
    deliveryType: "authenticated",
    format: uploaded.format,
    originalName: uploaded.originalName,
    mimeType: uploaded.mimeType,
    bytes: uploaded.bytes,
    uploadedBy: req.user._id,
    documentType: "farmer-verification",
    docLabel: String(req.body?.docLabel || subdoc.docLabel).trim(),
  });

  subdoc.docLabel = newPrivateDoc.docLabel;
  subdoc.docStatus = "Pending Verification";
  subdoc.adminNote = "";
  subdoc.documentId = newPrivateDoc._id;
  subdoc.publicId = uploaded.publicId;
  subdoc.resourceType = uploaded.resourceType;
  subdoc.deliveryType = "authenticated";
  subdoc.format = uploaded.format;
  subdoc.originalName = uploaded.originalName;
  subdoc.mimeType = uploaded.mimeType;
  subdoc.uploadedAt = new Date();

  await provider.save();

  // Delete old asset only after successful replacement & save
  if (oldPublicId) {
    await deleteAsset(oldPublicId, {
      resourceType: oldResourceType,
      deliveryType: "authenticated",
    });
  }
  if (oldPrivateDocId) {
    await PrivateDocument.deleteOne({ _id: oldPrivateDocId });
  }

  res.status(200).json({
    success: true,
    message: "Document replaced and queued for verification.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// DELETE /api/service-providers/profile/documents/:docId
const deleteProviderDocument = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const subdoc = provider.supportingDocuments.id(req.params.docId);
  if (!subdoc) {
    throw new ApiError(404, "Document not found.");
  }

  const oldPublicId = subdoc.publicId;
  const oldResourceType = subdoc.resourceType || "raw";
  const oldPrivateDocId = subdoc.documentId;

  subdoc.deleteOne();
  await provider.save();

  if (oldPublicId) {
    await deleteAsset(oldPublicId, {
      resourceType: oldResourceType,
      deliveryType: "authenticated",
    });
  }
  if (oldPrivateDocId) {
    await PrivateDocument.deleteOne({ _id: oldPrivateDocId });
  }

  res.status(200).json({
    success: true,
    message: "Document deleted successfully.",
    provider: provider.toJSON(),
    profileCompletion: computeProfileCompletion(provider),
  });
});

// GET /api/service-providers/verification
const getVerificationStatus = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  res.status(200).json({
    success: true,
    verification: {
      verificationStatus: provider.verificationStatus,
      supportingDocuments: provider.supportingDocuments,
      submittedAt: provider.createdAt,
      reviewedAt: provider.reviewedAt,
      rejectionReason: provider.rejectionReason,
      requestedInfoNote: provider.requestedInfoNote,
    },
  });
});

// PUT /api/service-providers/account/preferences
const updateNotificationPreferences = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const { emailAlerts, bookingAlerts, smsAlerts } = req.body;
  provider.notificationPreferences = {
    emailAlerts:
      emailAlerts !== undefined
        ? Boolean(emailAlerts)
        : provider.notificationPreferences?.emailAlerts ?? true,
    bookingAlerts:
      bookingAlerts !== undefined
        ? Boolean(bookingAlerts)
        : provider.notificationPreferences?.bookingAlerts ?? true,
    smsAlerts:
      smsAlerts !== undefined
        ? Boolean(smsAlerts)
        : provider.notificationPreferences?.smsAlerts ?? false,
  };
  await provider.save();

  res.status(200).json({
    success: true,
    message: "Notification preferences updated.",
    notificationPreferences: provider.notificationPreferences,
  });
});

// POST /api/service-providers/account/deactivate-request
const requestAccountAction = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const { type = "deactivate", reason = "" } = req.body;
  const trimmedReason = String(reason || "").trim();
  if (!trimmedReason) {
    throw new ApiError(400, "Please provide a reason for your request.");
  }

  if (type === "delete") {
    provider.deletionRequest = {
      status: "Requested",
      reason: trimmedReason,
      requestedAt: new Date(),
    };
  } else {
    provider.deactivationRequest = {
      status: "Requested",
      reason: trimmedReason,
      requestedAt: new Date(),
    };
  }

  await provider.save();

  await notifyAdmins({
    title:
      type === "delete"
        ? "Service Provider Account Deletion Request"
        : "Service Provider Account Deactivation Request",
    message: `${provider.fullName} requested account ${type}: ${trimmedReason}`,
    type: "system",
    relatedId: provider._id,
  });

  res.status(200).json({
    success: true,
    message: `Your account ${type} request has been submitted to the admin team.`,
    provider: provider.toJSON(),
  });
});

// GET /api/service-providers/dashboard
const getProviderDashboard = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    return res.status(200).json({
      success: true,
      profileExists: false,
      provider: null,
      stats: {
        totalServices: 0,
        approvedServices: 0,
        pendingServices: 0,
        totalBookings: 0,
        pendingBookings: 0,
        confirmedBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        totalEarnings: 0,
      },
      monthlyRevenue: [],
      recentBookings: [],
    });
  }

  const [services, bookings] = await Promise.all([
    Service.find({ providerId: provider._id }).lean(),
    ServiceBooking.find({ providerId: provider._id })
      .populate("serviceId", "serviceName category")
      .populate("touristId", "name email phone")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const approvedServices = services.filter((s) => s.status === "Approved").length;
  const pendingServices = services.filter((s) => s.status === "Pending").length;
  const pendingBookings = bookings.filter((b) => b.status === "Pending").length;
  const confirmedBookings = bookings.filter((b) => b.status === "Confirmed").length;
  const completedBookings = bookings.filter((b) => b.status === "Completed").length;
  const cancelledBookings = bookings.filter(
    (b) => b.status === "Cancelled" || b.status === "Rejected"
  ).length;

  const totalEarnings = bookings
    .filter((b) => b.status === "Completed" || b.paymentStatus === "PAID")
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const monthMap = new Map();
  for (const b of bookings) {
    if (b.status === "Completed" || b.status === "Confirmed") {
      const month = new Date(b.createdAt).toLocaleString("en-US", {
        month: "short",
        year: "2-digit",
      });
      monthMap.set(month, (monthMap.get(month) || 0) + (b.totalAmount || 0));
    }
  }
  const monthlyRevenue = Array.from(monthMap.entries()).map(([month, revenue]) => ({
    month,
    revenue,
  }));

  return res.status(200).json({
    success: true,
    profileExists: true,
    provider: provider.toJSON(),
    stats: {
      totalServices: services.length,
      approvedServices,
      pendingServices,
      totalBookings: bookings.length,
      pendingBookings,
      confirmedBookings,
      completedBookings,
      cancelledBookings,
      totalEarnings,
    },
    monthlyRevenue,
    recentBookings: bookings.slice(0, 8),
  });
});

// GET /api/service-providers/earnings
const getProviderEarnings = asyncHandler(async (req, res) => {
  const provider = await ServiceProvider.findOne({ userId: req.user._id });
  if (!provider) {
    throw new ApiError(404, "Service provider profile not found.");
  }

  const bookings = await ServiceBooking.find({ providerId: provider._id })
    .populate("serviceId", "serviceName category")
    .populate("touristId", "name email")
    .sort({ createdAt: -1 })
    .lean();

  const completedRevenue = bookings
    .filter((b) => b.status === "Completed")
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const pendingPayments = bookings
    .filter(
      (b) =>
        (b.status === "Confirmed" || b.status === "Pending") &&
        b.paymentStatus !== "PAID"
    )
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const cancelledAmount = bookings
    .filter((b) => b.status === "Cancelled" || b.status === "Rejected")
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const totalRevenue = bookings
    .filter((b) => b.status === "Completed" || b.paymentStatus === "PAID")
    .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const monthMap = new Map();
  for (const b of bookings) {
    if (b.status === "Completed" || b.paymentStatus === "PAID") {
      const month = new Date(b.createdAt).toLocaleString("en-US", {
        month: "short",
        year: "2-digit",
      });
      monthMap.set(month, (monthMap.get(month) || 0) + (b.totalAmount || 0));
    }
  }

  res.status(200).json({
    success: true,
    isSimulated: true,
    summary: {
      totalRevenue,
      completedRevenue,
      pendingPayments,
      cancelledAmount,
    },
    monthlyRevenue: Array.from(monthMap.entries()).map(([month, revenue]) => ({
      month,
      revenue,
    })),
    transactions: bookings.map((b) => ({
      _id: b._id,
      bookingCode: b.bookingCode,
      serviceName: b.serviceId?.serviceName || "Service",
      category: b.serviceId?.category || "",
      touristName: b.touristId?.name || "Tourist",
      bookingDate: b.bookingDate,
      totalAmount: b.totalAmount,
      status: b.status,
      paymentStatus: b.paymentStatus,
      paymentReference: b.paymentReference,
      createdAt: b.createdAt,
    })),
  });
});

module.exports = {
  registerServiceProvider,
  getMyProviderProfile,
  createOrUpdateProviderProfile,
  updatePersonalInfo,
  updateBusinessInfo,
  updateAddressInfo,
  uploadProviderDocuments,
  replaceProviderDocument,
  deleteProviderDocument,
  getVerificationStatus,
  updateNotificationPreferences,
  requestAccountAction,
  getProviderDashboard,
  getProviderEarnings,
};
