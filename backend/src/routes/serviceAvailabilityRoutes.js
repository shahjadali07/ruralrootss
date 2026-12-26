const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const availCtrl = require("../controllers/serviceAvailabilityController");

const router = express.Router();

router.get("/:serviceId", availCtrl.getServiceAvailability);
router.put(
  "/:serviceId",
  protect,
  authorizeRoles("service_provider"),
  availCtrl.upsertServiceAvailability
);

module.exports = router;
