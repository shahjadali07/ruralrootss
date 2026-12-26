const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const bookingCtrl = require("../controllers/serviceBookingController");

const router = express.Router();

router.use(protect);

router.post("/", authorizeRoles("tourist"), bookingCtrl.createServiceBooking);
router.get("/my", authorizeRoles("tourist"), bookingCtrl.getMyServiceBookings);
router.get(
  "/provider",
  authorizeRoles("service_provider"),
  bookingCtrl.getProviderServiceBookings
);
router.get(
  "/admin",
  authorizeRoles("admin"),
  bookingCtrl.getAllServiceBookingsAdmin
);
router.patch("/:id/status", bookingCtrl.updateServiceBookingStatus);
router.post(
  "/:id/simulate-payment",
  authorizeRoles("tourist"),
  bookingCtrl.simulateServicePayment
);

module.exports = router;
