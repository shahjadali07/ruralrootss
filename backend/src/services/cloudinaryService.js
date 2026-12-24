const crypto = require("crypto");
const path = require("path");
const cloudinary = require("cloudinary").v2;
const env = require("../config/env");
const ApiError = require("../utils/ApiError");

const FOLDERS = {
  FARM_IMAGES: "ruralroots/farm-images",
  PROFILE_IMAGES: "ruralroots/profile-images",
  ARTISAN_PRODUCTS: "ruralroots/artisan-products",
  PRIVATE_FARMER_VERIFICATION:
    "ruralroots/private-documents/farmer-verification",
  PRIVATE_IDENTITY_DOCUMENTS:
    "ruralroots/private-documents/identity-documents",
  PRIVATE_FARM_OWNERSHIP: "ruralroots/private-documents/farm-ownership",
};

// In-memory store used only during automated offline tests when Cloudinary keys are absent
const testBufferStore = new Map();

function isCloudinaryConfigured() {
  return Boolean(
    env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
  );
}

function configureCloudinary() {
  if (process.env.NODE_ENV === "test") return false;
  if (!isCloudinaryConfigured()) return false;
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
  return true;
}

configureCloudinary();

function validateMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    throw new ApiError(400, "Uploaded file is empty or corrupted.");
  }

  if (mimeType === "application/pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new ApiError(400, "Invalid PDF file signature.");
    }
    return;
  }

  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      throw new ApiError(400, "Invalid JPEG image signature.");
    }
    return;
  }

  if (mimeType === "image/png") {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (buffer.length < 8 || !pngSig.every((b, i) => buffer[i] === b)) {
      throw new ApiError(400, "Invalid PNG image signature.");
    }
    return;
  }

  if (mimeType === "image/webp") {
    const riff = buffer.subarray(0, 4).toString("ascii");
    const webp = buffer.length >= 12 ? buffer.subarray(8, 12).toString("ascii") : "";
    if (riff !== "RIFF" || webp !== "WEBP") {
      throw new ApiError(400, "Invalid WebP image signature.");
    }
  }
}

function generateUniqueAssetId(prefix = "asset") {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
}

function sanitizeExtension(originalname, mimeType) {
  const ext = path.extname(originalname || "").toLowerCase().replace(".", "");
  if (["jpg", "jpeg", "png", "webp", "pdf"].includes(ext)) return ext;
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

function uploadBufferToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      return resolve(result);
    });
    stream.end(buffer);
  });
}

async function uploadPublicImage(file, folder = FOLDERS.FARM_IMAGES) {
  if (!file || !file.buffer) {
    throw new ApiError(400, "No image file buffer provided.");
  }

  validateMagicBytes(file.buffer, file.mimetype);
  const assetName = generateUniqueAssetId("img");
  const format = sanitizeExtension(file.originalname, file.mimetype);

  if (!configureCloudinary()) {
    if (process.env.NODE_ENV === "test" || env.nodeEnv === "test") {
      const publicId = `${folder}/${assetName}`;
      return {
        url: `https://res.cloudinary.com/ruralroots-test/image/upload/${publicId}.${format}`,
        publicId,
        resourceType: "image",
        deliveryType: "upload",
        format,
      };
    }
    throw new ApiError(500, "Cloudinary cloud storage is not configured.");
  }

  try {
    const result = await uploadBufferToCloudinary(file.buffer, {
      folder,
      public_id: assetName,
      resource_type: "image",
      type: "upload",
      quality: "auto",
      fetch_format: "auto",
      timeout: 30000,
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: "image",
      deliveryType: "upload",
      format: result.format || format,
    };
  } catch (err) {
    console.error("[Cloudinary] Public image upload failed:", err?.message);
    throw new ApiError(502, "Failed to upload image to cloud storage.");
  }
}

async function uploadPrivateDocument(
  file,
  folder = FOLDERS.PRIVATE_IDENTITY_DOCUMENTS
) {
  if (!file || !file.buffer) {
    throw new ApiError(400, "No document file buffer provided.");
  }

  validateMagicBytes(file.buffer, file.mimetype);
  const isPdf = file.mimetype === "application/pdf";
  const resourceType = isPdf ? "raw" : "image";
  const format = sanitizeExtension(file.originalname, file.mimetype);
  const assetName = generateUniqueAssetId("doc");

  if (!configureCloudinary()) {
    if (process.env.NODE_ENV === "test" || env.nodeEnv === "test") {
      const publicId = `${folder}/${assetName}${isPdf ? ".pdf" : ""}`;
      testBufferStore.set(publicId, {
        buffer: file.buffer,
        mimeType: file.mimetype,
        originalName: file.originalname || `${assetName}.${format}`,
      });
      return {
        publicId,
        resourceType,
        deliveryType: "authenticated",
        format,
        originalName: file.originalname || `${assetName}.${format}`,
        mimeType: file.mimetype,
        bytes: file.buffer.length,
      };
    }
    throw new ApiError(500, "Cloudinary cloud storage is not configured.");
  }

  try {
    const result = await uploadBufferToCloudinary(file.buffer, {
      folder,
      public_id: isPdf ? `${assetName}.pdf` : assetName,
      resource_type: resourceType,
      type: "authenticated",
      timeout: 30000,
    });

    return {
      publicId: result.public_id,
      resourceType,
      deliveryType: "authenticated",
      format: result.format || format,
      originalName: file.originalname || `${assetName}.${format}`,
      mimeType: file.mimetype,
      bytes: result.bytes || file.buffer.length,
    };
  } catch (err) {
    console.error("[Cloudinary] Private document upload failed:", err?.message);
    throw new ApiError(502, "Failed to upload private document to cloud storage.");
  }
}

function generateSignedDocumentUrl(doc, expiresInSeconds = 300) {
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  if (!configureCloudinary()) {
    if (process.env.NODE_ENV === "test" || env.nodeEnv === "test") {
      const sig = crypto
        .createHmac("sha256", env.jwtSecret)
        .update(`${doc.publicId}:${expiresAt}`)
        .digest("hex")
        .slice(0, 16);
      return {
        signedUrl: `https://res.cloudinary.com/ruralroots-test/${doc.resourceType}/authenticated/s--${sig}--/v1/${doc.publicId}?expires_at=${expiresAt}`,
        expiresAt,
      };
    }
    throw new ApiError(500, "Cloudinary cloud storage is not configured.");
  }

  const signedUrl = cloudinary.url(doc.publicId, {
    resource_type: doc.resourceType || "raw",
    type: "authenticated",
    sign_url: true,
    secure: true,
    expires_at: expiresAt,
  });

  return { signedUrl, expiresAt };
}

async function deleteAsset(
  publicId,
  { resourceType = "image", deliveryType = "upload" } = {}
) {
  if (!publicId) return { result: "skipped" };

  if (!configureCloudinary()) {
    testBufferStore.delete(publicId);
    return { result: "ok" };
  }

  try {
    return await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      type: deliveryType,
      invalidate: true,
    });
  } catch (err) {
    console.error("[Cloudinary] Asset deletion warning:", {
      publicId,
      message: err?.message,
    });
    return { result: "error" };
  }
}

function extractPublicIdFromUrl(url) {
  if (!url || typeof url !== "string") return null;
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return null;
  }
  try {
    const afterUpload = url.split("/upload/")[1];
    if (!afterUpload) return null;
    const withoutVersion = afterUpload.replace(/^v\d+\//, "");
    return withoutVersion.replace(/\.[^/.]+$/, "");
  } catch {
    return null;
  }
}

async function deletePublicUrls(urls = []) {
  const list = Array.isArray(urls) ? urls : [urls];
  await Promise.all(
    list
      .map((u) => extractPublicIdFromUrl(u))
      .filter(Boolean)
      .map((publicId) =>
        deleteAsset(publicId, { resourceType: "image", deliveryType: "upload" })
      )
  );
}

function getTestBuffer(publicId) {
  return testBufferStore.get(publicId) || null;
}

module.exports = {
  FOLDERS,
  isCloudinaryConfigured,
  validateMagicBytes,
  uploadPublicImage,
  uploadPrivateDocument,
  generateSignedDocumentUrl,
  deleteAsset,
  extractPublicIdFromUrl,
  deletePublicUrls,
  getTestBuffer,
};
