const path = require("path");
const multer = require("multer");
const ApiError = require("../utils/ApiError");

const UPLOADS_DIR = path.resolve(__dirname, "../../uploads");
const PRIVATE_DOCS_DIR = path.resolve(__dirname, "../../private_docs");

const ALLOWED_DOC_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_DOC_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const ALLOWED_IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const memoryStorage = multer.memoryStorage();

function hasValidExtension(filename, allowedExts) {
  if (!filename) return false;
  const ext = path.extname(path.basename(filename)).toLowerCase();
  return allowedExts.has(ext);
}

function fileFilter(_req, file, cb) {
  if (
    !ALLOWED_MIME_TYPES.has(file.mimetype) ||
    !hasValidExtension(file.originalname, ALLOWED_IMAGE_EXTS)
  ) {
    return cb(
      new ApiError(
        400,
        "Invalid image type. Only JPEG, PNG, and WebP images are allowed."
      )
    );
  }
  return cb(null, true);
}

function docFilter(_req, file, cb) {
  if (
    !ALLOWED_DOC_MIME_TYPES.has(file.mimetype) ||
    !hasValidExtension(file.originalname, ALLOWED_DOC_EXTS)
  ) {
    return cb(
      new ApiError(
        400,
        "Invalid document type. Only PDF, JPEG, PNG, and WebP files are allowed."
      )
    );
  }
  return cb(null, true);
}

const uploader = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 6,
  },
});

const docUploader = multer({
  storage: memoryStorage,
  fileFilter: docFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 4,
  },
});

const artisanUploader = multer({
  storage: memoryStorage,
  fileFilter(req, file, cb) {
    if (file.fieldname === "businessDocuments") {
      return docFilter(req, file, cb);
    }
    return fileFilter(req, file, cb);
  },
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 23,
  },
});

const providerUploader = multer({
  storage: memoryStorage,
  fileFilter(req, file, cb) {
    if (
      file.fieldname === "supportingDocuments" ||
      file.fieldname === "document"
    ) {
      return docFilter(req, file, cb);
    }
    return fileFilter(req, file, cb);
  },
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 6,
  },
});

const serviceUploader = multer({
  storage: memoryStorage,
  fileFilter(req, file, cb) {
    if (
      file.fieldname === "drivingLicenceDoc" ||
      file.fieldname === "vehicleRcDoc" ||
      file.fieldname === "vehicleInsuranceDoc"
    ) {
      return docFilter(req, file, cb);
    }
    return fileFilter(req, file, cb);
  },
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 10,
  },
});

function handleMulterUpload(middleware) {
  return (req, res, next) => {
    middleware(req, res, (err) => {
      if (!err) return next();
      if (err instanceof ApiError) return next(err);
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(
          new ApiError(400, "Each uploaded file must be 5 MB or smaller.")
        );
      }
      if (err.code === "LIMIT_FILE_COUNT") {
        return next(
          new ApiError(400, "Too many files uploaded at once.")
        );
      }
      return next(new ApiError(400, err.message || "File upload failed."));
    });
  };
}

module.exports = {
  UPLOADS_DIR,
  PRIVATE_DOCS_DIR,
  uploadSingleProfileImage: handleMulterUpload(uploader.single("profileImage")),
  uploadFarmImages: handleMulterUpload(uploader.array("farmImages", 6)),
  uploadCropImages: handleMulterUpload(uploader.array("images", 6)),
  uploadProductImages: handleMulterUpload(uploader.array("images", 6)),
  uploadStayImages: handleMulterUpload(uploader.array("images", 6)),
  uploadServiceImages: handleMulterUpload(
    serviceUploader.fields([
      { name: "images", maxCount: 6 },
      { name: "driverProfileImage", maxCount: 1 },
      { name: "drivingLicenceDoc", maxCount: 1 },
      { name: "vehicleRcDoc", maxCount: 1 },
      { name: "vehicleInsuranceDoc", maxCount: 1 },
    ])
  ),
  uploadProviderProfileMedia: handleMulterUpload(
    providerUploader.fields([
      { name: "profileImage", maxCount: 1 },
      { name: "businessLogo", maxCount: 1 },
      { name: "supportingDocuments", maxCount: 4 },
      { name: "document", maxCount: 1 },
    ])
  ),
  uploadArtisanBusinessMedia: handleMulterUpload(
    artisanUploader.fields([
      { name: "businessLogo", maxCount: 1 },
      { name: "workshopImages", maxCount: 6 },
      { name: "productImages", maxCount: 6 },
      { name: "processImages", maxCount: 6 },
      { name: "businessDocuments", maxCount: 4 },
    ])
  ),
  uploadFarmerDocuments: handleMulterUpload(
    docUploader.array("documents", 4)
  ),
  uploadIdentityDocuments: handleMulterUpload(
    docUploader.array("documents", 4)
  ),
};
