const { PrivateDocument } = require("../models/PrivateDocument");
const { FarmerProfile } = require("../models/FarmerProfile");
const { ArtisanBusiness } = require("../models/ArtisanBusiness");
const {
  generateSignedDocumentUrl,
  deleteAsset,
  getTestBuffer,
  isCloudinaryConfigured,
} = require("../services/cloudinaryService");
const env = require("../config/env");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

async function resolvePrivateDocument(documentId) {
  let doc = await PrivateDocument.findById(documentId);
  if (doc) return { doc, subdocProfile: null };

  // Fallback: match FarmerProfile.identityDocuments subdoc _id
  const profile = await FarmerProfile.findOne({
    "identityDocuments._id": documentId,
  });
  if (!profile) return { doc: null, subdocProfile: null };

  const sub = profile.identityDocuments.id(documentId);
  if (!sub) return { doc: null, subdocProfile: null };

  if (sub.documentId) {
    doc = await PrivateDocument.findById(sub.documentId);
    if (doc) return { doc, subdocProfile: profile };
  }

  return {
    doc: {
      _id: sub._id,
      publicId: sub.publicId || sub.filename,
      resourceType: sub.resourceType || (sub.mimeType === "application/pdf" ? "raw" : "image"),
      deliveryType: sub.deliveryType || "authenticated",
      format: sub.format || "",
      originalName: sub.originalName || sub.filename,
      mimeType: sub.mimeType || "",
      uploadedBy: profile.userId,
      farmerProfileId: profile._id,
      documentType: "identity-documents",
      docLabel: sub.docType,
    },
    subdocProfile: profile,
  };
}

// GET /api/documents/:documentId
const getPrivateDocument = asyncHandler(async (req, res) => {
  const { doc } = await resolvePrivateDocument(req.params.documentId);
  if (!doc) {
    throw new ApiError(404, "Document not found.");
  }

  const isOwner = doc.uploadedBy.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, "You are not authorized to access this document.");
  }

  const expiresIn = Math.min(Math.max(Number(req.query.expiresIn) || 300, 60), 900);
  const { signedUrl, expiresAt } = generateSignedDocumentUrl(doc, expiresIn);

  if (req.query.redirect === "1" || req.query.raw === "1") {
    if (process.env.NODE_ENV === "test") {
      const testBuf = getTestBuffer(doc.publicId);
      if (testBuf) {
        if (testBuf.mimeType) res.type(testBuf.mimeType);
        return res.status(200).send(testBuf.buffer);
      }
    }
    return res.redirect(302, signedUrl);
  }

  return res.status(200).json({
    success: true,
    signedUrl,
    expiresAt,
    document: {
      id: doc._id,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      format: doc.format,
      resourceType: doc.resourceType,
      documentType: doc.documentType,
      docLabel: doc.docLabel,
    },
  });
});

// DELETE /api/documents/:documentId
const deletePrivateDocument = asyncHandler(async (req, res) => {
  const { doc } = await resolvePrivateDocument(req.params.documentId);
  if (!doc) {
    throw new ApiError(404, "Document not found.");
  }

  const isOwner = doc.uploadedBy.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, "You are not authorized to delete this document.");
  }

  await deleteAsset(doc.publicId, {
    resourceType: doc.resourceType || "raw",
    deliveryType: "authenticated",
  });

  if (doc._id) {
    await PrivateDocument.deleteOne({ _id: doc._id });
  }

  await FarmerProfile.updateMany(
    {
      $or: [
        { "identityDocuments.documentId": req.params.documentId },
        { "identityDocuments._id": req.params.documentId },
      ],
    },
    {
      $pull: {
        identityDocuments: {
          $or: [
            { documentId: req.params.documentId },
            { _id: req.params.documentId },
          ],
        },
      },
    }
  );

  if (doc.artisanBusinessId) {
    await ArtisanBusiness.updateOne(
      { _id: doc.artisanBusinessId },
      { $pull: { businessDocuments: String(doc._id) } }
    );
  }

  return res.status(200).json({
    success: true,
    message: "Private document deleted successfully.",
  });
});

module.exports = {
  getPrivateDocument,
  deletePrivateDocument,
};
