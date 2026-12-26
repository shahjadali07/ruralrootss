const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const adminService = require("../controllers/adminServiceController");

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/", adminService.getAllServicesAdmin);
router.patch("/:id/approve", adminService.approveServiceAdmin);
router.patch("/:id/reject", adminService.rejectServiceAdmin);
router.patch("/:id/request-modifications", adminService.requestServiceModificationsAdmin);
router.patch("/:id/suspend", adminService.suspendServiceAdmin);

module.exports = router;
