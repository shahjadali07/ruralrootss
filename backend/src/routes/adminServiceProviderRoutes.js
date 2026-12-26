const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const adminSp = require("../controllers/adminServiceProviderController");

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/", adminSp.getAllProvidersAdmin);
router.get("/:id", adminSp.getProviderDetailsAdmin);
router.patch("/:id/verify", adminSp.verifyProviderAdmin);
router.patch("/:id/reject", adminSp.rejectProviderAdmin);
router.patch("/:id/request-info", adminSp.requestProviderInfoAdmin);
router.patch("/:id/suspend", adminSp.suspendProviderAdmin);
router.patch("/:id/reactivate", adminSp.reactivateProviderAdmin);

module.exports = router;
