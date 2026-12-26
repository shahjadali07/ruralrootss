const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { uploadProviderProfileMedia } = require("../middleware/uploadMiddleware");
const serviceProviderController = require("../controllers/serviceProviderController");

const router = express.Router();

// Public Service Provider registration (creates User + ServiceProvider profile + sends OTP)
router.post(
  "/register",
  uploadProviderProfileMedia,
  serviceProviderController.registerServiceProvider
);

// Protected Service Provider routes
router.use(protect, authorizeRoles("service_provider"));

router.get("/profile", serviceProviderController.getMyProviderProfile);
router.post(
  "/profile",
  uploadProviderProfileMedia,
  serviceProviderController.createOrUpdateProviderProfile
);
router.put(
  "/profile",
  uploadProviderProfileMedia,
  serviceProviderController.createOrUpdateProviderProfile
);
router.put(
  "/profile/personal",
  uploadProviderProfileMedia,
  serviceProviderController.updatePersonalInfo
);
router.put(
  "/profile/business",
  uploadProviderProfileMedia,
  serviceProviderController.updateBusinessInfo
);
router.put("/profile/address", serviceProviderController.updateAddressInfo);
router.post(
  "/profile/documents",
  uploadProviderProfileMedia,
  serviceProviderController.uploadProviderDocuments
);
router.put(
  "/profile/documents/:docId",
  uploadProviderProfileMedia,
  serviceProviderController.replaceProviderDocument
);
router.delete(
  "/profile/documents/:docId",
  serviceProviderController.deleteProviderDocument
);
router.get("/verification", serviceProviderController.getVerificationStatus);
router.put(
  "/account/preferences",
  serviceProviderController.updateNotificationPreferences
);
router.post(
  "/account/deactivate-request",
  serviceProviderController.requestAccountAction
);
router.get("/dashboard", serviceProviderController.getProviderDashboard);
router.get("/earnings", serviceProviderController.getProviderEarnings);

module.exports = router;
