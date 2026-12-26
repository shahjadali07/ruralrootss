const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { uploadServiceImages } = require("../middleware/uploadMiddleware");
const serviceController = require("../controllers/serviceController");

const router = express.Router();

// Public discovery routes
router.get("/categories", serviceController.getServiceCategories);
router.get("/", serviceController.getPublicServices);

// Protected provider routes
router.get(
  "/my",
  protect,
  authorizeRoles("service_provider"),
  serviceController.getMyServices
);

router.post(
  "/",
  protect,
  authorizeRoles("service_provider"),
  uploadServiceImages,
  serviceController.createService
);

router.put(
  "/:id",
  protect,
  authorizeRoles("service_provider"),
  uploadServiceImages,
  serviceController.updateService
);

router.patch(
  "/:id/submit",
  protect,
  authorizeRoles("service_provider"),
  serviceController.submitServiceForApproval
);

router.patch(
  "/:id/publish",
  protect,
  authorizeRoles("service_provider"),
  serviceController.toggleServicePublish
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("service_provider"),
  serviceController.deleteService
);

// Public or owner/admin service details
router.get("/:id", serviceController.getServiceById);

module.exports = router;
