const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const rcCtrl = require("../controllers/serviceReviewComplaintController");

const router = express.Router();

router.use(protect);

router.post("/", authorizeRoles("tourist"), rcCtrl.createServiceReview);
router.get(
  "/provider",
  authorizeRoles("service_provider"),
  rcCtrl.getProviderReviews
);

module.exports = router;
