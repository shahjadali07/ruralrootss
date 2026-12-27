const path = require("path");
const fs = require("fs");
const { FarmerProfile } = require("../models/FarmerProfile");
const { PrivateDocument } = require("../models/PrivateDocument");
const { PRIVATE_DOCS_DIR } = require("../middleware/uploadMiddleware");
const {
  FOLDERS,
  uploadPublicImage,
  uploadPrivateDocument,
  generateSignedDocumentUrl,
  deletePublicUrls,
  getTestBuffer,
  isCloudinaryConfigured,
} = require("../services/cloudinaryService");
const env = require("../config/env");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const createFarmerProfile = asyncHandler(async (req, res) => {
  const existing = await FarmerProfile.findOne({ userId: req.user._id });
  if (existing) {
    throw new ApiError(
      400,
      "Farmer profile already exists for this account. Use PUT /api/farmers/profile to update."
    );
  }

  const data = req.validatedBody;
  let profileImage = "";
  if (req.file) {
    const uploaded = await uploadPublicImage(req.file, FOLDERS.PROFILE_IMAGES);
    profileImage = uploaded.url;
  }

  const profile = await FarmerProfile.create({
    userId: req.user._id,
    fullName: data.fullName,
    mobileNumber: req.user.phone,
    email: data.email || "",
    profileImage,
    state: data.state,
    district: data.district,
    village: data.village,
    address: data.address,
    pincode: data.pincode,
    profileCompleted: true,
    verificationStatus: "Pending",
  });

  const payload = profile.toJSON();

  res.status(201).json({
    success: true,
    message: "Farmer profile created successfully",
    data: payload,
    profile: payload,
  });
});

const getFarmerProfile = asyncHandler(async (req, res) => {
  const profile = await FarmerProfile.findOne({
    userId: req.user._id,
  }).populate("userId", "name email phone isVerified role");

  if (!profile) {
    return res.status(404).json({
      success: false,
      message: "Farmer profile not found.",
      profile: null,
      accountDefaults: {
        fullName: req.user.name,
        mobileNumber: req.user.phone,
        email: req.user.email,
        isVerified: req.user.isVerified,
      },
    });
  }

  const payload = profile.toJSON();

  return res.status(200).json({
    success: true,
    message: "Farmer profile fetched successfully",
    data: payload,
    profile: payload,
    accountDefaults: {
      fullName: req.user.name,
      mobileNumber: req.user.phone,
      email: req.user.email,
      isVerified: req.user.isVerified,
    },
  });
});

const updateFarmerProfile = asyncHandler(async (req, res) => {
  const profile = await FarmerProfile.findOne({ userId: req.user._id });
  if (!profile) {
    throw new ApiError(
      404,
      "Farmer profile not found. Please create your profile first."
    );
  }

  const data = req.validatedBody;
  const previousImage = profile.profileImage;
  let newImageUrl = null;

  if (req.file) {
    const uploaded = await uploadPublicImage(req.file, FOLDERS.PROFILE_IMAGES);
    newImageUrl = uploaded.url;
  }

  // Never allow modification of userId or verified mobileNumber
  Object.assign(profile, {
    fullName: data.fullName,
    email: data.email ?? profile.email,
    state: data.state,
    district: data.district,
    village: data.village,
    address: data.address,
    pincode: data.pincode,
  });

  if (newImageUrl) {
    profile.profileImage = newImageUrl;
  }

  profile.profileCompleted = true;

  // If previously rejected, resubmitting returns the profile to Pending verification
  if (profile.verificationStatus === "Rejected") {
    profile.verificationStatus = "Pending";
    profile.rejectionReason = "";
    profile.reviewedBy = null;
    profile.reviewedAt = null;
  }

  await profile.save();

  if (newImageUrl && previousImage && previousImage !== newImageUrl) {
    await deletePublicUrls([previousImage]);
  }

  const payload = profile.toJSON();

  res.status(200).json({
    success: true,
    message: "Farmer profile updated successfully",
    data: payload,
    profile: payload,
  });
});

const uploadIdentityDocuments = asyncHandler(async (req, res) => {
  const profile = await FarmerProfile.findOne({ userId: req.user._id });
  if (!profile) {
    throw new ApiError(
      404,
      "Farmer profile not found. Please create your profile first."
    );
  }

  const files = req.files || [];
  if (files.length === 0) {
    throw new ApiError(400, "Please upload at least one identity document.");
  }

  const docType = String(req.body?.docType || "Identity Document").trim();
  const uploadedResults = await Promise.all(
    files.map((file) =>
      uploadPrivateDocument(file, FOLDERS.PRIVATE_IDENTITY_DOCUMENTS)
    )
  );

  const privateDocs = await PrivateDocument.insertMany(
    uploadedResults.map((u) => ({
      publicId: u.publicId,
      resourceType: u.resourceType,
      deliveryType: "authenticated",
      format: u.format,
      originalName: u.originalName,
      mimeType: u.mimeType,
      bytes: u.bytes,
      uploadedBy: req.user._id,
      farmerProfileId: profile._id,
      documentType: "identity-documents",
      docLabel: docType,
    }))
  );

  const newDocs = uploadedResults.map((u, idx) => ({
    docType,
    filename: u.publicId,
    publicId: u.publicId,
    resourceType: u.resourceType,
    deliveryType: "authenticated",
    format: u.format,
    documentId: privateDocs[idx]._id,
    originalName: u.originalName,
    mimeType: u.mimeType,
    uploadedAt: new Date(),
  }));

  profile.identityDocuments.push(...newDocs);
  if (
    profile.verificationStatus === "Pending" ||
    profile.verificationStatus === "Rejected"
  ) {
    profile.verificationStatus = "Under Review";
    profile.rejectionReason = "";
  }
  await profile.save();

  res.status(200).json({
    success: true,
    message: "Identity document(s) uploaded and submitted for verification.",
    profile: profile.toJSON(),
  });
});

const getOwnIdentityDocument = asyncHandler(async (req, res) => {
  const profile = await FarmerProfile.findOne({ userId: req.user._id });
  if (!profile) {
    throw new ApiError(404, "Farmer profile not found.");
  }

  const doc = profile.identityDocuments.id(req.params.docId);
  if (!doc) {
    throw new ApiError(404, "Document not found.");
  }

  if (!doc.publicId && doc.filename) {
    const legacyPath = path.join(PRIVATE_DOCS_DIR, path.basename(doc.filename));
    if (fs.existsSync(legacyPath)) {
      if (doc.mimeType) res.type(doc.mimeType);
      return res.sendFile(legacyPath);
    }
  }

  const publicId = doc.publicId || doc.filename;
  if (process.env.NODE_ENV === "test") {
    const testBuf = getTestBuffer(publicId);
    if (testBuf) {
      if (testBuf.mimeType) res.type(testBuf.mimeType);
      return res.status(200).send(testBuf.buffer);
    }
  }

  const { signedUrl } = generateSignedDocumentUrl({
    publicId,
    resourceType:
      doc.resourceType || (doc.mimeType === "application/pdf" ? "raw" : "image"),
  });

  return res.redirect(302, signedUrl);
});

module.exports = {
  createFarmerProfile,
  getFarmerProfile,
  updateFarmerProfile,
  uploadIdentityDocuments,
  getOwnIdentityDocument,
};
