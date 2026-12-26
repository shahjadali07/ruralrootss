const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const rcCtrl = require("../controllers/serviceReviewComplaintController");

const router = express.Router();

router.use(protect);

router.post("/", authorizeRoles("tourist"), rcCtrl.createServiceComplaint);
router.get("/my", authorizeRoles("tourist"), rcCtrl.getMyComplaints);
router.get(
  "/provider",
  authorizeRoles("service_provider"),
  rcCtrl.getProviderComplaints
);
router.patch(
  "/:id/respond",
  authorizeRoles("service_provider"),
  rcCtrl.respondToComplaint
);
router.get("/admin", authorizeRoles("admin"), rcCtrl.getAllComplaintsAdmin);
router.patch(
  "/:id/resolve",
  authorizeRoles("admin"),
  rcCtrl.resolveComplaintAdmin
);

module.exports = router;
